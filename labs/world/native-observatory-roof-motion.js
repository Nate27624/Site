// Scoped original observatory roof illumination and curved rail lanterns.
// The two effects are one retained base-painter replacement because their
// authored source planes overlap. No independent clock/loop or upload.
import {createNativeScenePlan} from "./native-scene-order.js";
import {SAKURA_SUFFIX,SAKURA_CLEAN,reverseSakuraMap} from "./native-sakura-isle-room.js";
import {OUTER_SUFFIX,reverseOuterMap} from "./native-original-west-isle.js";
import {DIAL_SUFFIX,reverseStarDialMap} from "./native-star-dial-room.js";
import {createSceneProgram} from "../../src/engine/render/scene-v2/gpu-backend.js";
import {RIB_CAP,RIB_ROUTE,validRibPack,makeRibRaster,admitRibData,createRibGpu} from "./native-dome-rib-active.js";
import {nextPaintTime} from "../../src/engine/animation/paint-scheduler.js";
export {RIB_CAP,RIB_ROUTE};
const F=Object.freeze,need=(v,m)=>{if(!v)throw Error("Observatory roof: "+m);},eq=(a,b)=>JSON.stringify(a)===JSON.stringify(b);
export const ROOF_CAP="native-original-observatory-roof-motion",ROOF_ID="observatory-roof-motion",ROOF_SLOT="effect:"+ROOF_ID,ROOF_SUFFIX="-observatory-roof-motion";
export const ROOF_ASSET=F({destination:"test/roof-variant/dome-rail-endpoints.webp",bytes:626002,sha256:"5c6b26cb08ceb2d69184d1fcb28e117d352eb8907d74ec30d93692d0426a8537",dimensions:F([853,858])});
export const ROOF_PARENT="9e59ed9db971ce8520e76303c9c9ef44200d59c557fcadc9f201efb9645af1b3";
export const ROOF_CROP=F([811/1.5-28,76/1.5-53,716/1.5,427/1.5]);
export const ROOF_SUPPORT=F([(811+52)/1.5-28,(76+1)/1.5-53,(671-52)/1.5,(402-1)/1.5]);
const ROOT_ROWS=F([{id:"layered-dome-lights",z:80,order:76,originalBand:"base",capture:"base-1"},{id:"layered-observatory-rail",z:100,order:80,originalBand:"base",capture:"base-1"}]);
const metadata=()=>({native:"465a3e0416a4e32a55339a77a1b290f27d6ffcc1",canonicalBaseSHA256:ROOF_PARENT,endpointSHA256:ROOF_ASSET.sha256,sourceProofRun:53255995996,maskProofRun:53256787597,sourceEdgeProofRun:53257576092,sakuraCleanSHA256:SAKURA_CLEAN,sakuraDisjointProofRun:53258589757,sakuraGuardOverlap:0,plateRect:[750,54,1466,481],rows:ROOT_ROWS,opacity:[.94,1],railAlpha:[.52,.60]});
const effectRow=()=>({id:"layered-dome-lights+layered-observatory-rail",band:"base",z:80,order:76,box:[...ROOF_CROP],visible:true,originallyHidden:false,axisAligned:true,nativeSmallMotion:ROOF_ID});
const deep=x=>{if(x&&typeof x==="object"&&!Object.isFrozen(x)){for(const v of Object.values(x))deep(v);F(x);}return x;};
export function reverseRoofMap(map){
 need(eq(map.observatoryRoofMotion,metadata())&&eq(map.boxes[ROOF_ID],ROOF_CROP),"exact selected roof metadata");
 const m=structuredClone(map),slots=m.painterBands.base,n=slots.findIndex(c=>c.effect===ROOF_ID);
 need(n>=0&&slots[n+1]?.plate==="base-consolidated-0"&&slots.filter(c=>c.effect===ROOF_ID).length===1&&eq(m.effectSources.at(-1),effectRow()),"original merged roof painter boundary");
 slots.splice(n,1);m.effectSources.pop();delete m.observatoryRoofMotion;delete m.boxes[ROOF_ID];reverseStarDialMap(reverseSakuraMap(m.westIsleMotion?reverseOuterMap(m):m));return m;
}
export function makeRoofMap(base){
 reverseStarDialMap(reverseSakuraMap(base.westIsleMotion?reverseOuterMap(base):base));need(base.sakuraMotion?.cleanPlateSha256===SAKURA_CLEAN&&!base.observatoryRoofMotion&&!base.boxes[ROOF_ID]&&ROOT_ROWS.every(r=>eq(base.captureMembers.find(x=>x.id===r.id),r)),"exact original frozen dome and rail registration");
 const m=structuredClone(base),slots=m.painterBands.base,n=slots.findIndex(c=>c.plate==="base-consolidated-0");need(n>=0,"exact base group");slots.splice(n,0,{effect:ROOF_ID});m.boxes[ROOF_ID]=[...ROOF_CROP];m.observatoryRoofMotion=metadata();m.effectSources.push(effectRow());need(eq(reverseRoofMap(m),base),"only original roof source edits");return deep(m);
}
export function domeEase(time){
 const p=(time%8+8)%8,x=p<=4?p/4:(8-p)/4;
 // CSS ease-in-out = cubic-bezier(.42,0,.58,1), solve the monotone x.
 let lo=0,hi=1;for(let i=0;i<24;i++){const u=(lo+hi)*.5,k=1-u,z=3*k*k*u*.42+3*k*u*u*.58+u*u*u;if(z<x)lo=u;else hi=u;}
 const u=(lo+hi)*.5;return x===0?0:x===1?1:u*u*(3-2*u);
}
const admission=new WeakSet();
export const ownsRoof=(c,revision,t,reduced)=>admission.has(c)&&c.revision===revision&&c.state.time===t&&c.state.reduced===reduced&&Object.isFrozen(c.state);
export function extendRoofAssembly(base,map,ribPack=null){
 const ribs=!!ribPack;need(!ribs||validRibPack(ribPack),"verified original dome active pack");
 need((base.fixture.id.endsWith(DIAL_SUFFIX+SAKURA_SUFFIX)||base.fixture.id.endsWith(DIAL_SUFFIX+SAKURA_SUFFIX+OUTER_SUFFIX))&&!base.effects[ROOF_ID],"exact original dial predecessor");reverseRoofMap(map);
 const selected=new Set([...base.fixture.slotKeys,ROOF_SLOT]),keys=createNativeScenePlan(map).filter(s=>selected.has(s.key)).map(s=>s.key),n=keys.indexOf(ROOF_SLOT);need(n>=0&&keys[n+1]==="plate:base-consolidated-0","exact original base order");
 const owner=F({create({slotKeys}){need(eq(slotKeys[ROOF_ID],[ROOF_SLOT]),"one retained roof boundary");let clock=null,time=0,closed=false,at=-100,serial=0,pose=null,next=null,packed=null,raster=ribs?makeRibRaster(ribPack):null;
 function tick(c){return c.reduced?0:time+(clock&&!clock.reduced?c.t-clock.t:clock?0:c.t);}
 function advance({clock:c}){need(!closed&&c.visible&&(!clock||c.revision>clock.revision),"shared current clock");time=tick(c);if(c.reduced){at=-100;pose=next=packed=null;raster?.park();}clock=c;}
 function hit(route,p){return ribs&&route===RIB_ROUTE?raster.hit(p?.point):null;}
 function activate(route,target,p,ctx){if(!ribs||ctx.clock.reduced||target!==RIB_ROUTE||hit(route,p)!==RIB_ROUTE)return false;at=tick(ctx.clock);serial++;next=null;pose=null;return true;}
 function snapshot(ctx){
  need(clock?.revision===ctx.clock.revision,"current shared frame");const mix=clock.reduced?1:domeEase(time),rail=F([.5+.5*Math.sin(time+670),.5+.5*Math.sin(time+810)]),age=time-at,active=ribs&&!clock.reduced&&age>=0&&age<=2,stamp=ctx.paintMs;
  if(active){if(!pose||next===null||Number.isFinite(stamp)&&stamp+.4>=next){pose=F({t:time,age});next=Number.isFinite(stamp)?nextPaintTime(0,50,stamp):null;packed=raster.paint(pose.t,pose.age);}}
  else if(pose||packed){pose=next=packed=null;raster?.park();}
  const state=F({time:clock.t,t:time,reduced:clock.reduced,mix,rail,...(ribs&&serial?{serial,age,active,pose,signature:active?JSON.stringify([serial,pose.t,pose.age]):null,raster:raster.snapshot()}: {})});
  const c=F({kind:ROOF_CAP,key:ROOF_ID,revision:clock.revision,state});admission.add(c);if(active)admitRibData(c,packed);return F({slots:F({[ROOF_SLOT]:F({commands:F([c])})}),state});
 }
 return F({initialize:advance,advance,...(ribs?{hit,activate,parkTransientEffects(){pose=next=packed=null;raster.park();}}:{}),snapshot,wantsFrame:()=>!clock?.reduced,dispose(){closed=true;raster?.dispose();}});
 }});
 const routeOrder=[...base.fixture.routes];if(ribs){const ix=routeOrder.indexOf("sakura-isle");need(ix>=0,"original upper dome precedence before islands");routeOrder.splice(ix,0,RIB_ROUTE);}
 const fixture=F({...base.fixture,id:base.fixture.id+ROOF_SUFFIX,effects:F([...base.fixture.effects,ROOF_ID]),inputKeys:F([...base.fixture.inputKeys,"roofAtlas"]),routes:F(routeOrder),slotKeys:F(keys),excludedSlotKeys:F(base.fixture.excludedSlotKeys.filter(k=>k!==ROOF_SLOT))});
 return F({...base,fixture,effects:F({...base.effects,[ROOF_ID]:F({owner:ROOF_ID,requires:F([ROOF_CAP]),maxCommands:1,assetKeys:F(["worldMap","roofAtlas"])})}),owners:F({...base.owners,[ROOF_ID]:owner}),routes:F({...base.routes,...(ribs?{[RIB_ROUTE]:F({owner:ROOF_ID,assetKeys:F(["worldMap","roofAtlas"])})}:{})}),capabilities:F([...base.capabilities,ROOF_CAP,...(ribs?[RIB_CAP]:[])]),maxCommands:base.maxCommands+1});
}
export const projectRoof=(p,box=ROOF_CROP)=>F([p[2]+box[0]*p[0],p[3]+box[1]*p[1],box[2]*p[0],box[3]*p[1]]);
const VERT=`#version 300 es
precision highp float;uniform vec4 uRect;uniform vec2 uSize;out vec2 q;
void main(){int n=gl_VertexID;vec2 c=vec2(n==1||n==4||n==5?1.:0.,n==2||n==3||n==5?1.:0.);vec2 p=uRect.xy+c*uRect.zw;gl_Position=vec4(p/uSize*vec2(2.,-2.)+vec2(-1.,1.),0.,1.);q=c*vec2(716.,427.);}`;
const FRAG=`#version 300 es
precision highp float;uniform sampler2D uTexture;uniform vec3 uMix;in vec2 q;out vec4 color;
vec4 at(vec2 p){return texture(uTexture,p/vec2(853.,858.));}
void main(){vec4 a=at(vec2(1.,1.)+q),b=at(vec2(1.,430.)+q);vec2 h=q-vec2(205.,310.);if(h.x>=1.&&h.x<63.&&h.y>=1.&&h.y<61.){a=mix(a,at(vec2(721.,1.)+h),uMix.y);b=mix(b,at(vec2(721.,65.)+h),uMix.y);}h=q-vec2(415.,310.);if(h.x>=1.&&h.x<63.&&h.y>=1.&&h.y<61.){a=mix(a,at(vec2(787.,1.)+h),uMix.z);b=mix(b,at(vec2(787.,65.)+h),uMix.z);}color=mix(a,b,uMix.x);}`;
const MARK=`#version 300 es
precision highp float;precision highp int;uniform sampler2D uTexture;in vec2 q;out vec4 color;
void main(){ivec2 p=ivec2(floor(q));if(p.x<0||p.y<0||p.x>=716||p.y>=427)discard;int bits=int(round(texelFetch(uTexture,ivec2(721+p.x/8,131+p.y),0).r*255.));if((bits&(1<<(p.x%8)))==0)discard;color=vec4(0.);}
`;
export function createRoofGpu(gl,image,{hidden=()=>false,ribPack=null}={}){
 let program=null,markProgram=null,vao=null,tex=null,ribOwner=null,closed=false,samples=0,marks=0;
 function dispose(){if(closed)return;closed=true;ribOwner?.dispose();if(tex)gl.deleteTexture(tex);if(vao)gl.deleteVertexArray(vao);if(program)gl.deleteProgram(program);if(markProgram)gl.deleteProgram(markProgram);}
 try{
 need(!hidden()&&image?.width===853&&image?.height===858,"exact original endpoint atlas");
 program=createSceneProgram(gl,VERT,FRAG);markProgram=createSceneProgram(gl,VERT,MARK);vao=gl.createVertexArray();tex=gl.createTexture();need(program&&markProgram&&vao&&tex,"one immutable allocation");
 const loc=Object.fromEntries(["uRect","uSize","uTexture","uMix"].map(k=>[k,gl.getUniformLocation(program,k)]));need(Object.values(loc).every(Boolean),"shader ABI");const maskLoc=Object.fromEntries(["uRect","uSize","uTexture"].map(k=>[k,gl.getUniformLocation(markProgram,k)]));need(Object.values(maskLoc).every(Boolean),"packed source mask ABI");
 gl.activeTexture(gl.TEXTURE0);gl.bindTexture(gl.TEXTURE_2D,tex);for(const k of [gl.TEXTURE_MIN_FILTER,gl.TEXTURE_MAG_FILTER])gl.texParameteri(gl.TEXTURE_2D,k,gl.LINEAR);for(const k of [gl.TEXTURE_WRAP_S,gl.TEXTURE_WRAP_T])gl.texParameteri(gl.TEXTURE_2D,k,gl.CLAMP_TO_EDGE);
 const a=gl.getParameter(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL),b=gl.getParameter(gl.UNPACK_FLIP_Y_WEBGL);
 try{gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL,true);gl.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL,false);gl.texImage2D(gl.TEXTURE_2D,0,gl.RGBA8,gl.RGBA,gl.UNSIGNED_BYTE,image);}finally{gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL,a);gl.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL,b);}
 need(!gl.isContextLost()&&gl.getError()===gl.NO_ERROR,"verified immutable endpoint upload");if(ribPack)ribOwner=createRibGpu(gl,ribPack,{vert:VERT,frag:FRAG,vao,baseTexture:tex,hidden});
 function ambientSample(c,box,w,h){gl.useProgram(program);gl.bindVertexArray(vao);gl.activeTexture(gl.TEXTURE0);gl.bindTexture(gl.TEXTURE_2D,tex);gl.uniform1i(loc.uTexture,0);gl.uniform2f(loc.uSize,w,h);gl.uniform4f(loc.uRect,...box);gl.uniform3f(loc.uMix,c.state.mix,...c.state.rail);gl.drawArrays(gl.TRIANGLES,0,6);}
 function sample(c,box,w,h){need(!closed&&!hidden()&&ownsRoof(c,c.revision,c.state.time,c.state.reduced),"current roof receipt");
  if(c.state.active){
   need(ribOwner,"active original dome source missing");const old=128,extra=64,both=old|extra;
   // The original roof remains on bit 128. Bit 64 is a transient local
   // rank-support split only at this verified depth-zero base painter.
   try{
    gl.stencilMask(extra);gl.clearStencil(0);gl.clear(gl.STENCIL_BUFFER_BIT);gl.colorMask(false,false,false,false);gl.stencilFunc(gl.EQUAL,both,old);gl.stencilOp(gl.KEEP,gl.KEEP,gl.REPLACE);ribOwner.mark(c,box,w,h);
    gl.colorMask(true,true,true,true);gl.stencilMask(0);gl.stencilOp(gl.KEEP,gl.KEEP,gl.KEEP);gl.stencilFunc(gl.EQUAL,old,both);ambientSample(c,box,w,h);
    gl.stencilFunc(gl.EQUAL,both,both);ribOwner.sample(c,box,w,h);
   }finally{gl.colorMask(true,true,true,true);gl.stencilMask(extra);gl.clearStencil(0);gl.clear(gl.STENCIL_BUFFER_BIT);gl.stencilMask(0);gl.stencilFunc(gl.EQUAL,old,old);gl.stencilOp(gl.KEEP,gl.KEEP,gl.KEEP);}
  }else{ribOwner?.park();ambientSample(c,box,w,h);}
  samples++;
 }
 function mark(c,box,w,h){need(!closed&&!hidden()&&ownsRoof(c,c.revision,c.state.time,c.state.reduced),"current original roof mask receipt");gl.useProgram(markProgram);gl.bindVertexArray(vao);gl.activeTexture(gl.TEXTURE0);gl.bindTexture(gl.TEXTURE_2D,tex);gl.uniform1i(maskLoc.uTexture,0);gl.uniform2f(maskLoc.uSize,w,h);gl.uniform4f(maskLoc.uRect,...box);gl.drawArrays(gl.TRIANGLES,0,6);marks++;}
 return F({sample,mark,park:()=>ribOwner?.park(),dispose,snapshot:()=>F({uploads:1,allocatedPixels:closed?0:853*858,samples,marks,closed,...(ribOwner?{ribs:ribOwner.snapshot()}: {})})});
 }catch(e){dispose();throw e;}
}
