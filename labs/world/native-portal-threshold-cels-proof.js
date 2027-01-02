import {createSceneProgram} from "../../src/engine/render/scene-v2/gpu-backend.js";
import {createThresholdCelOwner,THRESHOLD_CEL_ASSETS,HOUSE3_BOX,thresholdCelIndex,splitThresholdScissors} from "./native-portal-threshold-cels.js";
import {createViewportPlateCache} from "./viewport-plate-cache.js";
import {measurePrivateBootView} from "./native-static-projected-boot.js";
const need=(v,m)=>{if(!v)throw Error(m)};
const VERT=`#version 300 es
precision highp float;uniform vec4 uRect,uUv;uniform vec2 uSize;out vec2 uv;
void main(){int n=gl_VertexID;vec2 q=vec2(n==1||n==4||n==5?1.:0.,n==2||n==3||n==5?1.:0.);uv=uUv.xy+q*uUv.zw;gl_Position=vec4((uRect.xy+q*uRect.zw)/uSize*vec2(2.,-2.)+vec2(-1.,1.),0.,1.);}`;
const FRAG=`#version 300 es
precision highp float;uniform sampler2D uTexture;in vec2 uv;out vec4 frag;void main(){frag=texture(uTexture,uv);}`;
async function verified(path,sha){
 const r=await fetch(path);need(r.ok,"asset missing "+path);const a=await r.arrayBuffer(),hash=Array.from(new Uint8Array(await crypto.subtle.digest("SHA-256",a)),x=>x.toString(16).padStart(2,"0")).join("");need(hash===sha,"asset seal "+path);return a;
}
async function image(path,sha){return createImageBitmap(new Blob([await verified(path,sha)],{type:"image/webp"}),{premultiplyAlpha:"premultiply",colorSpaceConversion:"default"});}
function activePlate(old,sheets,index){
 const c=new OffscreenCanvas(956,650),g=c.getContext("2d",{alpha:true});g.drawImage(old,0,0);
 for(let i=0;i<sheets.length;i++){const a=THRESHOLD_CEL_ASSETS[i],[x,y]=a.rect,[w,h]=a.size;g.clearRect(x,y,w,h);g.drawImage(sheets[i],index%8*w,Math.floor(index/8)*h,w,h,x,y,w,h);}
 return c;
}
window.runThresholdProof=async()=>{
 const old=await image("house-3.webp","86e9c2f7e845f7bc9c631dcdca47fa2d7f78b7e475ce9dedd2b28f8f681033b7"),sheets=await Promise.all(THRESHOLD_CEL_ASSETS.map(a=>image(a.name,a.sha256))),map=JSON.parse(new TextDecoder().decode(await verified("world.json","2e0d8ef969e028270e086a205462d98bf7541941ad2d9bb51c793958a4786aa0")));
 const results=[];
 for(const [label,w,h,dpr,mode] of [["desktop-linear",1536,791,2.5,"linear"],["desktop-projected",1280,800,1,"projected"],["compact-projected",800,600,1,"projected"],["narrow-mobile-projected",390,844,1,"projected"]]){
  const v=measurePrivateBootView({w,h,dpr,visual:[w,h,1,0,0]}).view,W=v.width,H=v.height,projection=v.projection,cv=new OffscreenCanvas(W,H),gl=cv.getContext("webgl2",{alpha:false,antialias:false,depth:false,stencil:false,preserveDrawingBuffer:true,failIfMajorPerformanceCaveat:false});
  need(gl,"actual WebGL2");const ext=gl.getExtension("WEBGL_debug_renderer_info"),renderer=ext&&gl.getParameter(ext.UNMASKED_RENDERER_WEBGL);need(/swiftshader/i.test(renderer),"explicit software browser");
  const program=createSceneProgram(gl,VERT,FRAG),vao=gl.createVertexArray(),loc=Object.fromEntries(["uRect","uUv","uSize","uTexture"].map(k=>[k,gl.getUniformLocation(program,k)]));need(program&&vao,"source proof program");
  const owner=createThresholdCelOwner(gl,sheets,old),rows=[];
  function tex(image){const t=gl.createTexture();gl.activeTexture(gl.TEXTURE0);gl.bindTexture(gl.TEXTURE_2D,t);for(const k of [gl.TEXTURE_MIN_FILTER,gl.TEXTURE_MAG_FILTER])gl.texParameteri(gl.TEXTURE_2D,k,gl.LINEAR);for(const k of [gl.TEXTURE_WRAP_S,gl.TEXTURE_WRAP_T])gl.texParameteri(gl.TEXTURE_2D,k,gl.CLAMP_TO_EDGE);gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL,true);gl.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL,false);gl.texImage2D(gl.TEXTURE_2D,0,gl.RGBA8,gl.RGBA,gl.UNSIGNED_BYTE,image);gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL,false);need(gl.getError()===gl.NO_ERROR,"GPU proof upload");return t;}
  function source(image){
   if(mode==="linear"){const [sx,sy,ox,oy]=projection,[x,y,rw,rh]=HOUSE3_BOX,t=tex(image);return {rows:[{t,box:[ox+x*sx,oy+y*sy,rw*sx,rh*sy],uv:[0,0,1,1]}],dispose:()=>gl.deleteTexture(t)};}
   const cache=createViewportPlateCache({enabled:true,maxPixels:650000}),q=cache.prepareFullFrame(image,HOUSE3_BOX,projection,[W,H],map.alphaSupport["house-3"]);need(q,"actual canonical viewport cache");
   const out=[],ts=[];for(const part of q.parts){const t=tex(part.bitmap);ts.push(t);for(const c of part.copies){const [x,y,w,h]=c.source;out.push({t,box:c.dest,uv:[x/part.bitmap.width,y/part.bitmap.height,w/part.bitmap.width,h/part.bitmap.height]});}}
   return {rows:out,dispose:()=>{for(const t of ts)gl.deleteTexture(t);cache.reset();}};
  }
  const original=source(old);
  function clear(){gl.bindFramebuffer(gl.FRAMEBUFFER,null);gl.viewport(0,0,W,H);gl.disable(gl.SCISSOR_TEST);gl.clearColor(32/255,58/255,79/255,1);gl.clear(gl.COLOR_BUFFER_BIT);gl.enable(gl.BLEND);gl.blendFunc(gl.ONE,gl.ONE_MINUS_SRC_ALPHA);}
  function draw(s,rects){gl.useProgram(program);gl.bindVertexArray(vao);gl.uniform1i(loc.uTexture,0);gl.uniform2f(loc.uSize,W,H);
   for(const [l,t,r,b] of rects){gl.enable(gl.SCISSOR_TEST);gl.scissor(l,H-b,r-l,b-t);for(const p of s.rows){gl.activeTexture(gl.TEXTURE0);gl.bindTexture(gl.TEXTURE_2D,p.t);gl.uniform4f(loc.uRect,...p.box);gl.uniform4f(loc.uUv,...p.uv);gl.drawArrays(gl.TRIANGLES,0,6);}}
   gl.disable(gl.SCISSOR_TEST);
  }
  function read(){const a=new Uint8Array(W*H*4);gl.readPixels(0,0,W,H,gl.RGBA,gl.UNSIGNED_BYTE,a);need(gl.getError()===gl.NO_ERROR,"proof readback");return a;}
  const full=[0,0,W,H];clear();draw(original,[full]);const baseline=read();
  try{
   for(const age of [0,.03333333333333333,.4,.8,1.2,2,2.3666666666666667,2.4]){
    const idx=thresholdCelIndex(age),receipt=owner.prepare(age,projection,W,H,mode);
    if(!idx){need(!receipt,"idle original selected");clear();draw(original,[full]);const a=read();let peak=0;for(let k=0;k<a.length;k++)peak=Math.max(peak,Math.abs(a[k]-baseline[k]));rows.push({age,index:idx,idlePeak:peak,pass:peak===0});continue;}
    need(receipt?.index===idx,"exact admitted cel index");const holes=receipt.pieces.map(p=>p.clip),active=source(activePlate(old,sheets,idx));
    clear();draw(active,[full]);const ref=read();active.dispose();
    clear();draw(original,splitThresholdScissors(full,holes));owner.sample(receipt);const got=read();
    let peak=0,insidePeak=0,outsidePeak=0,changedOutside=0,changed=0,n=0,sum=0,gt1=0;
    for(let y=0;y<H;y++)for(let x=0;x<W;x++){
      const at=((H-1-y)*W+x)*4,inHole=holes.some(([l,t,r,b])=>x>=l&&x<r&&y>=t&&y<b);let d=0,d0=0;
      for(let c=0;c<4;c++){d=Math.max(d,Math.abs(ref[at+c]-got[at+c]));d0=Math.max(d0,Math.abs(got[at+c]-baseline[at+c]));}
      peak=Math.max(peak,d);if(inHole){insidePeak=Math.max(insidePeak,d);sum+=d;n++;if(d>1)gt1++;}else{outsidePeak=Math.max(outsidePeak,d);if(d0)changedOutside++;}if(d0)changed++;
    }
    rows.push({age,index:idx,holes,peak,insidePeak,outsidePeak,changedOutside,changed,gt1,mean:n?sum/n:0,pass:peak<=1&&changedOutside===0&&changed>0});
   }
   const end=owner.snapshot();results.push({label,mode,renderer,view:v,rows,resources:end,pass:rows.every(x=>x.pass)&&end.residentProjected===0&&!end.active&&end.uploads===2&&(mode==="linear"?end.projectedUploads===0:end.maxProjectedPixels<=32768)});
  }finally{owner.dispose();original.dispose();gl.deleteProgram(program);gl.deleteVertexArray(vao);}
 }
 old.close();for(const q of sheets)q.close();return {rows:results,pass:results.every(x=>x.pass)};
};
