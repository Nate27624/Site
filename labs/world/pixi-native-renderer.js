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
  const sprites=makeSpriteList(Pixi,assets,{capacity});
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