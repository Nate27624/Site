// Original c75 shoreline actors. Single pond clock and ordered painter slots.
// Authored endpoint PNGs stay in a verified registry lease, never in the large
// immutable atlas. Only the original local device-space art is rasterized.
import {drawPondFrogFlight} from "../../src/rooms/pond/frog.js";
import {drawPondTurtle} from "../../src/rooms/pond/turtle.js";
import {worldPaintHelpers} from "./paint-helpers.js";
import {paintInBox} from "./painter-slots.js";
import {createSceneProgram} from "../../src/engine/render/scene-v2/gpu-backend.js";
import {isVerifiedShoreSource} from "./native-asset-registry.js";
const F=Object.freeze,need=(v,m)=>{if(!v)throw Error("Original shore actors: "+m);};
export const SHORE_CAP="native-original-shore-raster";
export const SHORE_KEYS=F(["frog","frog-flight","frog-splash","turtle"]);
export const SHORE_PINS=F({
 frogPerched:F(["830b4358ff350799b8920b8f001ad4fa1d7011597a168d3c3c6427d03a84bca0",40,36]),
 frogRock:F(["2fd628be08bd2128aa8f68fadc34a67a5de009c80d51c782b53661aa496fb2fc",40,36]),
 turtleBank:F(["d3aee74bbbee4dbf7e4f10c4754163e6ab3f302751dd144972ac18e03ff91560",40,29]),
 turtlePosed:F(["c168780782fa3e4f4d277921f18a7c8a151708eb505a21737f777d78b1c6eb10",40,29])
});
const BOX=F({frog:F([415,579,39.984375,36]),"frog-flight":F([349,526,110,85]),"frog-splash":F([349,526,110,85]),turtle:F([109,483,39.984375,29])});
const eq=(a,b)=>a?.length===b.length&&a.every((x,i)=>x===b[i]);
export function validateShoreMap(map){need(SHORE_KEYS.every(k=>eq(map.boxes[k],BOX[k]))&&eq(map.boxes["frog-hit"],[421,581.984375,25,22])&&eq(map.boxes["turtle-hit"],[111,487,34.984375,23.984375]),"exact map boxes");}
const admitted=new WeakSet();
export function shoreRasterCommand(key,clock,actors){
 need(SHORE_KEYS.includes(key)&&clock.visible&&Number.isSafeInteger(clock.revision)&&actors?.frog&&actors?.turtle,"original source clock");
 const a=key==="turtle"?actors.turtle:actors.frog;
 if(key==="frog-flight"&&(!a.active||a.phase>=.7)||key==="frog-splash"&&(!a.active||a.phase<.7))return null;
 const c=F({kind:SHORE_CAP,key,revision:clock.revision,state:F({...a,time:clock.t,reduced:clock.reduced})});
 admitted.add(c);return c;
}
export function ownsShoreRaster(c,id,rev,t,reduced){return admitted.has(c)&&c.key===id&&c.revision===rev&&c.state.time===t&&c.state.reduced===reduced;}
const VERT=`#version 300 es
precision highp float;uniform vec4 uRect;uniform vec2 uSize;out vec2 uv;
void main(){int n=gl_VertexID;vec2 c=vec2(n==1||n==4||n==5?1.:0.,n==2||n==3||n==5?1.:0.);vec2 p=uRect.xy+c*uRect.zw;gl_Position=vec4(p/uSize*vec2(2.,-2.)+vec2(-1.,1.),0.,1.);uv=c;}`;
const FRAG=`#version 300 es
precision highp float;uniform sampler2D uTexture;in vec2 uv;out vec4 color;
void main(){color=texture(uTexture,uv);}`;
// Conservative original art support: the frog body occupies source <20x15,
// rotates at most .35 rad and stretches by <=1.15. A 42x42 translated bound
// covers all poses including stroke margins, and splash support is bounded
// by ring radius21 plus droplets. Use a source-world integer crop with an
// additional two device pixels of antialias gutter. No full 110x85 upload.
export function shoreSupport(c){
 const s=c.state;
 if(c.key==="frog"||c.key==="turtle")return BOX[c.key];
 if(c.key==="frog-splash")return [354,550,48,42];
 const phase=s.phase;let x=435,y=594;
 need(phase>=0&&phase<.7,"flight phase");
 if(phase<.12){const u=phase/.12,p=u*u*(3-2*u);y+=2*p;}
 else{const q=Math.max(0,Math.min(1,(phase-.12)/(.7-.12)));const progress=q*(.80+.34*q-.14*q*q);x+=(378-x)*progress;y+=2+(572-y-2)*q-25*4*q*(1-q);}
 const l=Math.max(349,x-21),t=Math.max(526,y-21),r=Math.min(459,x+21),b=Math.min(611,y+21);
 return [l,t,r-l,b-t];
}
export function paintShoreRaster(g,c,source){
 const s=c.state,key=c.key;
 g.globalAlpha=1;g.globalCompositeOperation="source-over";
 if(key==="frog"){source.paint(g,s.state==="perched"?"frogPerched":"frogRock",BOX.frog);return;}
 if(key==="turtle"&&!s.active){source.paint(g,s.target?"turtlePosed":"turtleBank",BOX.turtle);return;}
 if(key==="turtle")paintInBox(g,BOX.turtle,40,29,()=>{g.lineCap=g.lineJoin="round";drawPondTurtle(g,s.pose,worldPaintHelpers(g));});
 else paintInBox(g,BOX[key],110,85,()=>{g.lineCap="butt";g.lineJoin="miter";g.miterLimit=10;drawPondFrogFlight(g,s.phase,worldPaintHelpers(g));});
}
export function createShoreRasterGpu(gl,{hidden=()=>false,source}={}){
 need(isVerifiedShoreSource(source),"exact verified original endpoints");
 let program=null,vao=null,closed=false,uploads=0,bytes=0,samples=0,maxPatchPixels=0;
 const targets=new Map();
 function free(r){if(r.tex)gl.deleteTexture(r.tex);if(r.canvas)r.canvas.width=r.canvas.height=1;}
 function park(){for(const r of targets.values())free(r);targets.clear();}
 function dispose(){if(closed)return;closed=true;park();if(vao)gl.deleteVertexArray(vao);if(program)gl.deleteProgram(program);}
 try{
 program=createSceneProgram(gl,VERT,FRAG);vao=gl.createVertexArray();need(program&&vao,"program");
 const loc=Object.fromEntries(["uRect","uSize","uTexture"].map(k=>[k,gl.getUniformLocation(program,k)]));need(Object.values(loc).every(Boolean),"shader ABI");
 function prepare(commands,projection){
  need(!closed&&!hidden()&&commands.length>=2&&commands.length<=3&&commands.every(c=>admitted.has(c))&&new Set(commands.map(c=>c.key)).size===commands.length&&commands.some(c=>c.key==="frog")&&commands.some(c=>c.key==="turtle")&&!(commands.some(c=>c.key==="frog-flight")&&commands.some(c=>c.key==="frog-splash")),"exact shoreline command inventory");
  const [sx,sy,ox,oy]=projection,cap=Math.sqrt(2100000/(1344*862))+1e-9;need(projection.length===4&&projection.every(Number.isFinite)&&sx>0&&sy>0&&sx<=cap&&sy<=cap,"projection cap");
  const active=new Set(commands.map(c=>c.key));
  for(const [key,r] of targets)if(!active.has(key)){free(r);targets.delete(key);}
  for(const c of commands){
   const [x,y,w,h]=shoreSupport(c),l=Math.floor(x*sx+ox)-2,t=Math.floor(y*sy+oy)-2,right=Math.ceil((x+w)*sx+ox)+2,bottom=Math.ceil((y+h)*sy+oy)+2,nw=right-l,nh=bottom-t;
   need(nw>0&&nh>0&&nw<=72&&nh<=64&&nw*nh<=4608,"bounded projected shore art");
   const s=c.state,sig=JSON.stringify([c.key==="turtle"?[s.active,s.active?s.pose:s.target]:c.key==="frog"?s.state==="perched":s.phase,...projection,l,t,nw,nh]);
   let r=targets.get(c.key);
   if(!r){r={tex:gl.createTexture(),canvas:new OffscreenCanvas(nw,nh),rect:null,sig:null,prepared:null,uploads:0,bytes:0,samples:0};need(r.tex,"texture");targets.set(c.key,r);
    gl.activeTexture(gl.TEXTURE0);gl.bindTexture(gl.TEXTURE_2D,r.tex);for(const k of [gl.TEXTURE_MIN_FILTER,gl.TEXTURE_MAG_FILTER])gl.texParameteri(gl.TEXTURE_2D,k,gl.NEAREST);for(const k of [gl.TEXTURE_WRAP_S,gl.TEXTURE_WRAP_T])gl.texParameteri(gl.TEXTURE_2D,k,gl.CLAMP_TO_EDGE);}
   if(r.sig!==sig){
    if(r.canvas.width!==nw||r.canvas.height!==nh){r.canvas.width=nw;r.canvas.height=nh;}
    const g=r.canvas.getContext("2d",{alpha:true,colorSpace:"srgb"});need(g,"scratch context");
    g.resetTransform();g.clearRect(0,0,nw,nh);g.setTransform(sx,0,0,sy,ox-l,oy-t);paintShoreRaster(g,c,source);
    gl.activeTexture(gl.TEXTURE0);gl.bindTexture(gl.TEXTURE_2D,r.tex);
    const keys=[gl.UNPACK_FLIP_Y_WEBGL,gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL,gl.UNPACK_ROW_LENGTH,gl.UNPACK_SKIP_PIXELS,gl.UNPACK_SKIP_ROWS],saved=keys.map(k=>gl.getParameter(k));
    try{gl.pixelStorei(keys[0],false);gl.pixelStorei(keys[1],true);for(const k of keys.slice(2))gl.pixelStorei(k,0);
     if(!r.rect||r.rect[2]!==nw||r.rect[3]!==nh)gl.texImage2D(gl.TEXTURE_2D,0,gl.RGBA8,gl.RGBA,gl.UNSIGNED_BYTE,r.canvas);else gl.texSubImage2D(gl.TEXTURE_2D,0,0,0,gl.RGBA,gl.UNSIGNED_BYTE,r.canvas);
    }finally{keys.forEach((k,i)=>gl.pixelStorei(k,saved[i]));}
    need(!gl.isContextLost()&&gl.getError()===gl.NO_ERROR,"bounded original transfer");
    uploads++;bytes+=nw*nh*4;r.uploads++;r.bytes+=nw*nh*4;maxPatchPixels=Math.max(maxPatchPixels,nw*nh);r.rect=[l,t,nw,nh];r.sig=sig;
   }
   r.prepared=c;
  }
  return true;
 }
 function sample(c,w,h){const r=targets.get(c.key);need(!closed&&!hidden()&&r?.prepared===c&&r.rect,"current prepared shoreline");gl.useProgram(program);gl.bindVertexArray(vao);gl.activeTexture(gl.TEXTURE0);gl.bindTexture(gl.TEXTURE_2D,r.tex);gl.uniform1i(loc.uTexture,0);gl.uniform2f(loc.uSize,w,h);gl.uniform4f(loc.uRect,...r.rect);gl.drawArrays(gl.TRIANGLES,0,6);need(!gl.isContextLost()&&gl.getError()===gl.NO_ERROR,"ordered shore sample");samples++;r.samples++;}
 return F({prepare,sample,park,dispose,snapshot:()=>F({uploads,bytes,samples,maxPatchPixels,targets:Object.fromEntries([...targets].map(([k,r])=>[k,{rect:r.rect,uploads:r.uploads,bytes:r.bytes,samples:r.samples,state:r.prepared?.state??null,revision:r.prepared?.revision??null}])),allocatedPixels:[...targets.values()].reduce((n,r)=>n+(r.rect?r.rect[2]*r.rect[3]:0),0),closed})});
 }catch(e){dispose();throw e;}
}
