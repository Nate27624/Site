// labs/engine-slice/pixi-renderer.mjs; Pixi v8.24.0 official npm, no custom WebGL.
export function assertPhysicalGl(gl) {
  if(!gl || gl.isContextLost()) throw new Error("HOLD: no live WebGL2 context");
  const ext=gl.getExtension("WEBGL_debug_renderer_info");
  if(!ext) throw new Error("HOLD: GPU identity unavailable");
  const renderer=String(gl.getParameter(ext.UNMASKED_RENDERER_WEBGL));
  const vendor=String(gl.getParameter(ext.UNMASKED_VENDOR_WEBGL));
  if(!renderer || /(^|\W)(warp|swiftshader|llvmpipe|softpipe|software|basic render driver|virtualbox|svga3d|virgl)(\W|$)/i.test(renderer+" "+vendor))
    throw new Error("HOLD: software or virtual renderer: "+renderer);
  if(!/(intel|nvidia|amd|radeon|apple|adreno|mali|powervr|tegra|qualcomm|arc|geforce)/i.test(renderer+" "+vendor))
    throw new Error("HOLD: unrecognized GPU: "+renderer);
  return Object.freeze({renderer,vendor,version:String(gl.getParameter(gl.VERSION)),maxTextureSize:gl.getParameter(gl.MAX_TEXTURE_SIZE)});
}
export function commandMatrix(c) {
  const s=c.source,q=c.quad;
  if(c.parentLocal!==null || !Array.isArray(s)||!Array.isArray(q)||s.length!==4||q.length!==8||
      ![...s,...q,c.alpha].every(Number.isFinite)||s[2]<=0||s[3]<=0||s[0]<0||s[1]<0||c.alpha<0||c.alpha>1)
    throw new Error("Unsupported command or clip");
  const a=(q[2]-q[0])/s[2],b=(q[3]-q[1])/s[2],m=(q[4]-q[0])/s[3],d=(q[5]-q[1])/s[3];
  if(Math.abs(q[6]-(q[2]+q[4]-q[0]))>1e-6||Math.abs(q[7]-(q[3]+q[5]-q[1]))>1e-6||
    Math.abs(a*d-b*m)<1e-12)throw new Error("Unsupported affine quad");
  return [a,b,m,d,q[0],q[1]];
}
// Explicit dependency injection is only for deterministic source unit tests; production uses official imports.
export function makeSpriteList({Sprite,Texture,Rectangle,Matrix,Container},assets,{capacity}) {
  if(!Number.isInteger(capacity)||capacity<=0)throw new Error("Invalid pool capacity");
  const root=new Container({isRenderGroup:true});
  root.eventMode="none";root.interactiveChildren=false;root.sortableChildren=false;
  const pool=[],frames=new Map(),baseTextures=new Map(Object.entries(assets));
  const matrix=new Matrix();
  for(let i=0;i<capacity;i++){
    const node=new Sprite({texture:Texture.EMPTY});
    node.anchor.set(0);node.eventMode="none";node.visible=false;root.addChild(node);pool.push(node);
  }
  function frame(key,s) {
    const base=baseTextures.get(key);
    if(!base||!base.source||base.source.resolution!==1||s[0]+s[2]>base.source.width||s[1]+s[3]>base.source.height)
      throw new Error("Unrecognized/out-of-bounds frozen source: "+key);
    const id=JSON.stringify([key,...s]);
    let t=frames.get(id);
    if(!t) {t=new Texture({source:base.source,frame:new Rectangle(...s)});frames.set(id,t);}
    return t;
  }
  // Preparation must cover all frames described in exact source manifests, not just first sampled pose.
  let sealed=false;
  function prepare(commands){
    if(sealed)throw new Error("Preparation sealed");
    for(const c of commands){commandMatrix(c);frame(c.key,c.source);}
  }
  function seal(){sealed=true;}
  function sync(commands) {
    if(!sealed||commands.length>capacity)throw new Error("Unexpected command count or unsealed assets");
    const validated=commands.map(c=>{
      const transform=commandMatrix(c),id=JSON.stringify([c.key,...c.source]);
      const texture=frames.get(id);
      if(!texture)throw new Error("HOLD: unknown frame "+id);
      return [transform,texture,c.alpha];
    });
    for(let i=0;i<capacity;i++){
      const p=pool[i],row=validated[i];
      if(!row){p.visible=false;continue;}
      const [m,t,alpha]=row;
      if(p.texture!==t)p.texture=t;
      matrix.set(...m);p.setFromMatrix(matrix);p.alpha=alpha;p.visible=alpha!==0;
    }
  }
  return {root,prepare,seal,sync,frameCount:()=>frames.size};
}
export async function initPixiSlice(Pixi,{canvas,assets,prepareCommands,capacity,width,height,resolution,camera,correctnessOnly=false}) {
  if(!Number.isInteger(width)||!Number.isInteger(height)||!Number.isFinite(resolution)||resolution<=0)
    throw new Error("Invalid matched viewport");
  const gl=canvas.getContext("webgl2",{alpha:false,antialias:false,depth:false,stencil:true,preserveDrawingBuffer:false,failIfMajorPerformanceCaveat:!correctnessOnly});
  let witness;try{witness={...assertPhysicalGl(gl),physicalCandidate:true};}catch(error){if(!correctnessOnly||!gl)throw error;witness={physicalCandidate:false,reason:String(error),correctnessOnly:true};}
  const renderer=new Pixi.WebGLRenderer();
  await renderer.init({canvas,context:gl,width,height,resolution,backgroundAlpha:1,antialias:false,roundPixels:false,
    autoDensity:true,preferWebGLVersion:2,eventMode:"none",});
  if(renderer.gl!==gl)throw new Error("HOLD: unexpected context");
  const sprites=makeMixedList(Pixi,assets,{capacity});
  sprites.prepare(prepareCommands);sprites.seal();
  sprites.root.setFromMatrix(new Pixi.Matrix(...camera));
  const stage=new Pixi.Container();stage.addChild(sprites.root);
  let lost=false;
  canvas.addEventListener("webglcontextlost",event=>{event.preventDefault();lost=true;});
  function draw(commands){
    if(lost||gl.isContextLost())throw new Error("HOLD: context lost");
    sprites.sync(commands);
    renderer.render({container:stage});
  }
  // No benchmark readback, Canvas2D, render textures, or ticker installed.
  return {draw,witness,renderer,sprites,stage,lost:()=>lost};
}

// Immutable CPU-authored numerical gradient lookup atlas, not Canvas or live tile.
// 128 alpha levels (worst alpha quantization 1/254); each 64px cell + one
// transparent outer texel. Premultiplied RGBA interpolated between native stops.
export function createShadowAtlas(Pixi){
 const cell=64,pitch=66,cols=16,levels=128,w=cols*pitch,h=8*pitch,bytes=new Uint8Array(w*h*4);
 for(let i=0;i<levels;i++)for(let y=0;y<cell;y++)for(let x=0;x<cell;x++){
  const d=Math.hypot((x+.5-cell/2)/(cell/2),(y+.5-cell/2)/(cell/2));if(d>=1)continue;
  const start=i/(levels-1),q=d<=.65?d/.65:(d-.65)/.35,
   a=d<=.65?start+(.22-start)*q:.22*(1-q),
   rgba=d<=.65?[30*start+(35*.22-30*start)*q,25*start+(29*.22-25*start)*q,35*start+(39*.22-35*start)*q]:[35*a,29*a,39*a],
   j=4*((Math.floor(i/cols)*pitch+y+1)*w+(i%cols)*pitch+x+1);
  bytes[j]=Math.round(rgba[0]);bytes[j+1]=Math.round(rgba[1]);bytes[j+2]=Math.round(rgba[2]);bytes[j+3]=Math.round(a*255);
 }
 const source=new Pixi.BufferImageSource({resource:bytes,width:w,height:h,resolution:1,format:"rgba8unorm",alphaMode:"premultiplied-alpha",scaleMode:"linear",autoGenerateMipmaps:false});
 const textures=Array.from({length:levels},(_,i)=>new Pixi.Texture({source,frame:new Pixi.Rectangle(i%cols*pitch+1,Math.floor(i/cols)*pitch+1,cell,cell)}));
 return {source,textures,cell,bytes:bytes.length};
}
function shapeTransform(c,dx=0,dy=0,sx=1,sy=1){
 if(!Array.isArray(c.matrix)||c.matrix.length!==6||!c.matrix.every(Number.isFinite)||!Array.isArray(c.rect)||c.rect.length!==4||!c.rect.every(Number.isFinite)||c.rect[2]<=0||c.rect[3]<=0||!Number.isFinite(c.alpha)||c.alpha<0||c.alpha>1)throw Error("Invalid native shape");
 const [a,b,m,d,x,y]=c.matrix;return [a*sx,b*sx,m*sy,d*sy,x+a*dx+m*dy,y+b*dx+d*dy];
}
export function makeMixedList(Pixi,assets,{capacity}){
 const {Sprite,Texture,Rectangle,Matrix,Container,Graphics,GraphicsContext,SmoothGraphics}=Pixi;
 const root=new Container({isRenderGroup:true});root.eventMode="none";root.sortableChildren=false;root.interactiveChildren=false;
 const nodes=[],matrix=new Matrix(),frames=new Map(),contexts=new Map(),base=new Map(Object.entries(assets)),shadow=createShadowAtlas(Pixi);
 let floorMask=null,clipKey=null,sealed=false;
 for(let i=0;i<capacity;i++){
  const group=new Container(),sprite=new Sprite({texture:Texture.EMPTY}),graphic=new SmoothGraphics({context:new GraphicsContext()});
  group.eventMode="none";sprite.anchor.set(0);sprite.visible=false;graphic.visible=false;
  group.addChild(sprite,graphic);root.addChild(group);nodes.push({group,sprite,graphic});
 }
 function frame(key,s){
  const b=base.get(key);
  if(!b||!b.source||b.source.resolution!==1||s[0]+s[2]>b.source.width||s[1]+s[3]>b.source.height)throw Error("Unknown native sprite source "+key);
  const id=JSON.stringify([key,...s]);let t=frames.get(id);
  if(!t){t=new Texture({source:b.source,frame:new Rectangle(...s)});frames.set(id,t);}return t;
 }
 function prepare(commands){if(sealed)throw Error("Prepared sprite frames sealed");for(const c of commands){commandMatrix(c);frame(c.key,c.source);}}
 function seal(){sealed=true;}
 function contour(c){
  const [x,y,w,h]=c.rect,key=JSON.stringify([c.shape,w,h,c.radius,c.stroke,c.color]);let ctx=contexts.get(key);
  if(!ctx){
   if(contexts.size>=128)throw Error("Unexpected changing native shape geometry");
   ctx=new GraphicsContext();
   if(!/^#[0-9a-f]{6}$/i.test(c.color)||!Number.isFinite(c.stroke)||c.stroke<0)throw Error("Unsupported source shape color/stroke");
   const outline=localStrokeOutline(c);
   if(outline){
    // Canvas transforms the completed local stroke outline. Avoid
    // SmoothGraphics scalar post-transform stroke-width approximation.
    appendOutlinePath(ctx,outline.outer);ctx.fill(c.color);
    if(outline.inner){appendOutlinePath(ctx,outline.inner);ctx.cut();}
   }else{
    if(c.shape==="rect")ctx.rect(0,0,w,h);
    else if(c.shape==="ellipse")ctx.ellipse(w/2,h/2,w/2,h/2);
    else if(c.shape==="roundRect")ctx.roundRect(0,0,w,h,c.radius);
    else throw Error("Unsupported native shape "+c.shape);
    if(c.stroke)ctx.stroke({color:c.color,width:c.stroke,alignment:.5,join:"miter"});else ctx.fill(c.color);
   }
   contexts.set(key,ctx);
  }
  return {ctx,m:shapeTransform(c,x,y)};
 }
 function floor(clip){
  const key=JSON.stringify(clip);
  if(floorMask){if(key!==clipKey)throw Error("Unexpected source floor polygons changed");return floorMask;}
  if(!Array.isArray(clip)||!clip.length)throw Error("Missing source floor clip");
  floorMask=new Graphics();for(const p of clip){
   if(!Array.isArray(p)||p.length<3||p.some(q=>!Array.isArray(q)||q.length!==2||q.some(n=>!Number.isFinite(n))))throw Error("Invalid native floor polygon");
   floorMask.poly(p.flat(),true).fill(0xffffff);
  }floorMask.eventMode="none";root.addChild(floorMask);clipKey=key;return floorMask;
 }
 function radial(c) {
  const g=c.gradient,[x,y,w,h]=c.rect;
  if(c.stroke!==0||!g||g.stops.length!==3||g.x!==0||g.y!==0||Math.abs(w-2*g.r)>1e-6||Math.abs(h-2*g.r)>1e-6||Math.abs(x+g.r)>1e-6||Math.abs(y+g.r)>1e-6||
     g.stops[0][0]!==0||g.stops[1][0]!==.65||g.stops[2][0]!==1||g.stops[1][1]!=="rgba(35,29,39,.22)"||g.stops[2][1]!=="rgba(35,29,39,0)")throw Error("Unexpected native radial shape");
  const match=/^rgba\(30,25,35,([0-9.eE+-]+)\)$/.exec(g.stops[0][1]),a=match?Number(match[1]):NaN;
  if(!Number.isFinite(a)||a<0||a>1)throw Error("Unexpected native shadow stop");
  return {m:shapeTransform(c,x,y,w/shadow.cell,h/shadow.cell),texture:shadow.textures[Math.round(a*127)],mask:floor(c.clip)};
 }
 function sync(commands){
  if(!sealed||commands.length>capacity)throw Error("Unsealed or unsupported mixed command count");
  for(let i=0;i<capacity;i++){
   const n=nodes[i],c=commands[i];n.sprite.visible=false;n.graphic.visible=false;
   if(!c)continue;
   if(c.kind==="shape"){
    if(c.shape==="radial"){
     const r=radial(c);n.sprite.texture=r.texture;n.sprite.mask=r.mask;matrix.set(...r.m);n.sprite.setFromMatrix(matrix);n.sprite.alpha=c.alpha;n.sprite.visible=c.alpha>0;
    }else{
     if(c.clip||c.gradient)throw Error("Unsupported clipped vector geometry");
     const r=contour(c);n.graphic.context=r.ctx;matrix.set(...r.m);n.graphic.setFromMatrix(matrix);n.graphic.alpha=c.alpha;n.graphic.visible=c.alpha>0;
    }
   }else{
    const t=frames.get(JSON.stringify([c.key,...c.source]));if(!t)throw Error("Unprepared native cell");
    n.sprite.mask=null;n.sprite.texture=t;matrix.set(...commandMatrix(c));n.sprite.setFromMatrix(matrix);n.sprite.alpha=c.alpha;n.sprite.visible=c.alpha>0;
   }
  }
  if(floorMask)floorMask.includeInBuild=false;
 }
 return {root,nodes,prepare,seal,sync,frameCount:()=>frames.size,shapeCount:()=>contexts.size,shadowAtlas:shadow};
}


// A centered Canvas stroke on a local rectangle, rounded rectangle or circle
// is exactly the region between offset contours. Preserve the original local
// shape and clamp the native corner radius before adding/subtracting thickness.
// Eccentric ellipse strokes (e.g. partial jet) are intentionally unchanged:
// their parallel curves are not ellipses, so replacing them would be inexact.
export function localStrokeOutline(c){
 const [, ,w,h]=c.rect,s=c.stroke/2;
 if(!s)return null;
 if(c.shape!=="rect"&&c.shape!=="roundRect"&&!(c.shape==="ellipse"&&Math.abs(w-h)<1e-9))return null;
 if(!(w>0&&h>0&&Number.isFinite(s)&&s>0))throw Error("Invalid local stroke dimensions");
 const Circle=c.shape==="ellipse",r=Circle?w/2:c.shape==="rect"?0:Math.min(Math.max(0,c.radius),w/2,h/2);
 const path=(inset)=>{
  const width=w-2*inset,height=h-2*inset;
  if(width<=0||height<=0)return null;
  if(Circle)return {kind:"ellipse",x:inset,y:inset,width,height,radius:width/2};
  // Zero-radius (mitered) corners remain square for both offsets.
  const radius=r>0?Math.max(0,r-inset):0;
  return {kind:radius>0?"roundRect":"rect",x:inset,y:inset,width,height,radius};
 };
 return {outer:path(-s),inner:path(s)};
}
function appendOutlinePath(ctx,p){
 if(p.kind==="ellipse")ctx.ellipse(p.x+p.width/2,p.y+p.height/2,p.width/2,p.height/2);
 else if(p.kind==="roundRect")ctx.roundRect(p.x,p.y,p.width,p.height,p.radius);
 else if(p.kind==="rect")ctx.rect(p.x,p.y,p.width,p.height);
 else throw Error("Unexpected local stroke contour");
}
