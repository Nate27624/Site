// Original source-local copper flywheel, exact immutable native cel and hit capture.
import {createSceneProgram} from "../../src/engine/render/scene-v2/gpu-backend.js";
import {createNativeScenePlan} from "./native-scene-order.js";
import {COFFEE_COMPOSED_TABLE_PLATE_ROW} from "./native-coffee-table-composed-source.js";
import {COMPOSED_TABLE_PLATE_ROW} from "./native-study-workshop-table.js";
const F=Object.freeze,eq=(a,b)=>JSON.stringify(a)===JSON.stringify(b),need=(v,m)=>{if(!v)throw Error("Original lab gear: "+m);};
export const GEAR_ID="lab-gear",GEAR_CAP="native-original-lab-gear-cels",GEAR_SLOT="effect:"+GEAR_ID,GEAR_SUFFIX="-lab-gear-cels";
export const GEAR_BOX=F([1088.234375,545.375,67.5,91.453125]),GEAR_DURATION=2.25,GEAR_FPS=60,GEAR_COUNT=136;
export const GEAR_MAP_ROW=F({"destination":"test/gear-variant/world.json","bytes":147403,"sha256":"3ef88259cdd55f641e26a4552e2da99da017f1236301aa6125273835feac2183"});
export const GEAR_PLATE_ROW=F({"destination":"test/gear-variant/table-consolidated-2.webp","bytes":564844,"sha256":"09afbf3a6dc43fba88d803d65e6de5e3efa4a0df9e99196bae5de0cd710e6430","decodedSha256":"35be588e7f33aa0ca0646bd88bebaf8e3d7a4775edc3b11fdba4d83f98e53e07","dimensions":[1793,957]});
export const GEAR_CELS_ROW=F({destination:"test/gear-variant/gear-cels.webp",bytes:986922,sha256:"0783a9617e4a608d74cc50a15da9fbaee9c1789aa6b86e014cf3a98a92a92fb7",dimensions:F([828,1116])});
export const GEAR_HIT_ROW=F({destination:"test/gear-variant/gear-hit.bin",bytes:106352,sha256:"4330962bfbb3155f897d4bdaff8563c4cf7d6172f18f69aeddb787ff2a81e6cf"});
export const GEAR_PLANTER_ROW=F({destination:"test/gear-variant/lab-planter-alpha.bin",bytes:2744,sha256:"76749a0164e6e18e175c733105b1ed08f45c12a31974cb1b0ba2c3e1ff6d0cd9"});
export const GEAR_ASSETS=F({gearCels:GEAR_CELS_ROW,gearHit:GEAR_HIT_ROW,gearPlanterAlpha:GEAR_PLANTER_ROW});
const GEAR_INPUTS=F(["worldMap","gearCels","gearHit","gearPlanterAlpha"]),GEAR_ROUTE_ASSETS=F(["worldMap","gearHit","gearPlanterAlpha"]);
const sourceRow=F({id:"layered-lab-gear",band:"table",z:1050,order:158,box:GEAR_BOX,visible:true,originallyHidden:false,axisAligned:true,nativeSmallMotion:GEAR_ID});
const seal=F({parentSha256:COFFEE_COMPOSED_TABLE_PLATE_ROW.sha256,support:F([1511,674,1621,820]),affectedPixels:6523,priorChanged:18870,overlap:0});
const group=m=>m?.staticMerge?.groups?.find(g=>g.name==="table-consolidated-2");
function stripGear(map,runtime=false){
 const m=map?.labGearMotion,g=group(map);
 need(m?.native==="465a3e0416a4e32a55339a77a1b290f27d6ffcc1"&&eq(m.box,GEAR_BOX)&&eq(m.sourceRect,[484,23,98,119])&&eq(m.size,[67,91])&&m.returnSeconds===GEAR_DURATION&&m.fps===GEAR_FPS&&m.captureArtifact===18446125776&&m.captureSHA256==="ad55fc61eec9ab6a6901be353eed967db48dd01e6e78a72df50262381348120c","exact original registered gear source");
 need(m.parentPlateSha256===COFFEE_COMPOSED_TABLE_PLATE_ROW.sha256&&m.cleanPlateSha256===GEAR_PLATE_ROW.sha256&&eq(m.support,seal.support)&&m.affectedPixels===6523&&eq(m.cels.atlasSize,GEAR_CELS_ROW.dimensions)&&m.cels.atlasSHA256===GEAR_CELS_ROW.sha256&&m.cels.atlasBytes===GEAR_CELS_ROW.bytes&&m.cels.count===136&&m.cels.hitRawSHA256===GEAR_HIT_ROW.sha256&&m.cels.hitRawBytes===GEAR_HIT_ROW.bytes&&eq(m.cels.hitGrid,[68,92])&&m.cels.hitFrameBytes===782&&m.blocker.sha256===GEAR_PLANTER_ROW.sha256&&m.blocker.id==="lab-planter"&&eq(m.blocker.box,[1074,606,49,56]),"exact original atlas/hit/clean source");
 need(g?.sha256===(runtime?COMPOSED_TABLE_PLATE_ROW.sha256:GEAR_PLATE_ROW.sha256)&&eq(g.nativeGear,seal)&&eq(map.boxes[GEAR_ID],GEAR_BOX),"exact gear-only composition seal");
 const copy=structuredClone(map),cg=group(copy);delete copy.labGearMotion;delete copy.boxes[GEAR_ID];delete cg.nativeGear;cg.sha256=runtime?COMPOSED_TABLE_PLATE_ROW.sha256:COFFEE_COMPOSED_TABLE_PLATE_ROW.sha256;
 const i=copy.painterBands.table.findIndex(r=>r.effect===GEAR_ID);
 need(i>0&&copy.painterBands.table[i-1]?.effect==="lab-scope"&&copy.painterBands.table[i+1]?.effect==="lab-puppy"&&copy.painterBands.table.filter(r=>r.effect===GEAR_ID).length===1,"original ordered gear slot");
 copy.painterBands.table.splice(i,1);const rows=copy.effectSources.filter(r=>r.nativeSmallMotion===GEAR_ID);need(rows.length===1&&eq(rows[0],sourceRow),"exact author row");
 copy.effectSources=copy.effectSources.filter(r=>r.nativeSmallMotion!==GEAR_ID);
 return copy;
}
export function reverseGearMap(map){return stripGear(map,false);}
export function reverseRuntimeGearMap(map){return stripGear(map,true);}
export function verifyGearMapPair(parent,map){need(eq(reverseGearMap(map),parent),"no unrelated gear map edits");return map;}
export function makeRuntimeGearMap(parent,raw){reverseGearMap(raw);need(!parent.labGearMotion&&group(parent)?.sha256===COMPOSED_TABLE_PLATE_ROW.sha256,"verified normalized coffee semantic map");const c=structuredClone(parent);c.labGearMotion=structuredClone(raw.labGearMotion);c.boxes[GEAR_ID]=[...GEAR_BOX];const i=c.painterBands.table.findIndex(x=>x.effect==="lab-scope");need(i>=0&&c.painterBands.table[i+1]?.effect==="lab-puppy","normalized original painter order");c.painterBands.table.splice(i+1,0,{effect:GEAR_ID});c.effectSources.push(structuredClone(sourceRow));group(c).nativeGear=structuredClone(seal);need(eq(reverseRuntimeGearMap(c),parent),"exact normalized gear extension");return c;}
export function gearIndex(age,active=true){need(Number.isFinite(age)&&age>=0,"finite source age");return !active||age>=GEAR_DURATION?135:Math.max(0,Math.min(135,Math.round(age*GEAR_FPS)));}
function localHit(box,w,h,p,fn){
 if(!Array.isArray(p)||p.length!==2||p.some(v=>!Number.isFinite(v)))return false;
 const u=(p[0]-box[0])/box[2],v=(p[1]-box[1])/box[3];
 return u>=0&&u<=1&&v>=0&&v<=1&&fn(Math.floor(u*w),Math.floor(v*h));
}
export function gearHit(mask,index,planter,p){
 need(mask instanceof Uint8Array&&mask.byteLength===106352&&planter instanceof Uint8Array&&planter.byteLength===2744&&Number.isInteger(index)&&index>=0&&index<136,"verified original hit arrays");
 if(!localHit(GEAR_BOX,67,91,p,()=>true))return null;
 // Later original fixed source must block the lower wheel even when its
 // own click has no authored animation. No reliance on opaque rectangle.
 const blocked=localHit([1074,606,49,56],49,56,p,(ix,iy)=>{
  for(let y=Math.max(0,iy-3);y<Math.min(56,iy+4);y++)for(let x=Math.max(0,ix-3);x<Math.min(49,ix+4);x++)if(planter[y*49+x]>20)return true;return false;
 });
 if(blocked)return "lab-planter";
 return localHit(GEAR_BOX,67,91,p,(x,y)=>{const k=y*68+x;return !!(mask[index*782+(k>>3)]&(1<<(k&7)));})?GEAR_ID:null;
}
const admitted=new WeakSet();
export function ownsGearCel(c,rev,t,reduced){return admitted.has(c)&&c.revision===rev&&c.state.t===t&&c.state.reduced===reduced&&Number.isInteger(c.state.index)&&c.state.index>=0&&c.state.index<136;}
export function extendNativeGearAssembly(base,map){
 reverseRuntimeGearMap(map);need(base.fixture&&base.capabilities.includes("native-original-table-constellation")&&!base.effects[GEAR_ID]&&!base.routes[GEAR_ID],"exact mounted gear predecessor");
 const selected=new Set([...base.fixture.slotKeys,GEAR_SLOT]),keys=createNativeScenePlan(map).filter(s=>selected.has(s.key)).map(s=>s.key),i=keys.indexOf(GEAR_SLOT);
 need(keys[i-1]==="effect:lab-scope"&&keys[i+1]==="effect:lab-puppy","original ordered gear source");
 const routes=[...base.fixture.routes],j=routes.indexOf("lab-scope");need(j>=0,"exact workshop hit order");routes.splice(j,0,GEAR_ID);
 const owner=F({create({assets,slotKeys}){
  need(eq(slotKeys[GEAR_ID],[GEAR_SLOT])&&assets.plan.inputKeys.includes("gearCels"),"single source slot and asset lease");
  const hit=assets.bytes("gearHit"),planter=assets.bytes("gearPlanterAlpha");
  need(hit instanceof Uint8Array&&hit.byteLength===106352&&planter instanceof Uint8Array&&planter.byteLength===2744,"exact alpha hit inputs");
  let clock=null,start=null,serial=0,index=135,time=0,reduced=false,parked=false,closed=false;
  function nextTime(c){return time+(!clock?c.reduced?0:c.t:!c.reduced&&!reduced?Math.max(0,c.t-clock.t):0);}
  function advance({clock:c}){need(!closed&&c.visible&&(!clock||c.revision>clock.revision&&c.t>=clock.t),"one monotonic shared visible source clock");
   time=nextTime(c);clock=c;reduced=c.reduced;parked=false;
   if(reduced||start!==null&&time-start>=GEAR_DURATION)start=null;
   index=gearIndex(start===null?0:Math.max(0,time-start),start!==null);
  }
  function routeHit(route,p){return !closed&&!parked&&route===GEAR_ID&&p?.point?gearHit(hit,index,planter,p.point):null;}
  function activate(route,target,p,ctx){const c=ctx.clock,now=nextTime(c);if(closed||parked||c.reduced||target!==GEAR_ID||routeHit(route,p)!==GEAR_ID||start!==null&&now-start<GEAR_DURATION)return false;start=now;serial++;return true;}
  function snapshot(ctx){const c=ctx.clock;need(clock?.revision===c.revision,"same source frame");const age=start===null?0:Math.max(0,time-start),state=F({revision:c.revision,t:c.t,reduced:c.reduced,age,index,active:start!==null,serial}),command=F({kind:GEAR_CAP,key:GEAR_ID,revision:c.revision,state});admitted.add(command);return F({state,slots:F({[GEAR_SLOT]:F({commands:F([command])})})});}
  return F({initialize:advance,advance,snapshot,hit:routeHit,activate,wantsFrame:f=>!f?.reduced&&start!==null,parkTransientEffects(){parked=true;},dispose(){closed=true;start=null;clock=null;}});
 }});
 const fixture=F({...base.fixture,id:base.fixture.id+GEAR_SUFFIX,effects:F([...base.fixture.effects,GEAR_ID]),routes:F(routes),slotKeys:F(keys),excludedSlotKeys:F(base.fixture.excludedSlotKeys.filter(k=>k!==GEAR_SLOT)),inputKeys:F([...new Set([...base.fixture.inputKeys,...GEAR_INPUTS])])});
 return F({...base,fixture,effects:F({...base.effects,[GEAR_ID]:F({owner:GEAR_ID,requires:F([GEAR_CAP]),maxCommands:1,assetKeys:GEAR_INPUTS})}),routes:F({...base.routes,[GEAR_ID]:F({owner:GEAR_ID,assetKeys:GEAR_ROUTE_ASSETS})}),owners:F({...base.owners,[GEAR_ID]:owner}),capabilities:F([...base.capabilities,GEAR_CAP]),maxCommands:base.maxCommands+1});
}
const VERT=`#version 300 es
precision highp float;uniform vec4 uBox,uProj,uUV;uniform vec2 uSize;out vec2 vUv;
void main(){int n=gl_VertexID;vec2 q=vec2(n==1||n==4||n==5?1.:0.,n==2||n==3||n==5?1.:0.);vUv=uUV.xy+q*uUV.zw;vec2 p=(uBox.xy+q*uBox.zw)*uProj.xy+uProj.zw;gl_Position=vec4(p/uSize*vec2(2.,-2.)+vec2(-1.,1.),0.,1.);}`;
const FRAG=`#version 300 es
precision highp float;uniform sampler2D uAtlas;in vec2 vUv;out vec4 color;
void main(){color=texture(uAtlas,vUv);}`;
export function createGearCelsGpu(gl,image,{hidden=()=>false}={}){
 let program=null,vao=null,tex=null,closed=false,lastIndex=-1,samples=0,prepared=null;
 function dispose(){if(closed)return;closed=true;prepared=null;if(tex)gl.deleteTexture(tex);if(vao)gl.deleteVertexArray(vao);if(program)gl.deleteProgram(program);}
 try{
  need(!hidden()&&image?.width===828&&image?.height===1116,"verified original atlas dimensions");
  program=createSceneProgram(gl,VERT,FRAG);vao=gl.createVertexArray();tex=gl.createTexture();need(program&&vao&&tex,"immutable source allocation");
  const loc=Object.fromEntries(["uBox","uProj","uUV","uSize","uAtlas"].map(k=>[k,gl.getUniformLocation(program,k)]));need(Object.values(loc).every(Boolean),"gear shader ABI");
  gl.activeTexture(gl.TEXTURE0);gl.bindTexture(gl.TEXTURE_2D,tex);
  for(const k of [gl.TEXTURE_MIN_FILTER,gl.TEXTURE_MAG_FILTER])gl.texParameteri(gl.TEXTURE_2D,k,gl.LINEAR);
  for(const k of [gl.TEXTURE_WRAP_S,gl.TEXTURE_WRAP_T])gl.texParameteri(gl.TEXTURE_2D,k,gl.CLAMP_TO_EDGE);
  const keys=[gl.UNPACK_FLIP_Y_WEBGL,gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL,gl.UNPACK_ROW_LENGTH,gl.UNPACK_SKIP_PIXELS,gl.UNPACK_SKIP_ROWS],saved=keys.map(k=>gl.getParameter(k));
  try{gl.pixelStorei(keys[0],false);gl.pixelStorei(keys[1],true);for(const k of keys.slice(2))gl.pixelStorei(k,0);gl.texImage2D(gl.TEXTURE_2D,0,gl.RGBA8,gl.RGBA,gl.UNSIGNED_BYTE,image);}finally{keys.forEach((k,i)=>gl.pixelStorei(k,saved[i]));}
  need(!gl.isContextLost()&&gl.getError()===gl.NO_ERROR,"one verified immutable atlas transfer");
  function prepare(c){need(!closed&&!hidden()&&admitted.has(c),"current original gear descriptor");prepared=c;return true;}
  function sample(c,proj,w,h){
   need(!closed&&!hidden()&&prepared===c&&proj?.length===4&&proj.every(Number.isFinite),"current ordered gear sample");
   const i=c.state.index;gl.useProgram(program);gl.bindVertexArray(vao);gl.activeTexture(gl.TEXTURE0);gl.bindTexture(gl.TEXTURE_2D,tex);gl.uniform1i(loc.uAtlas,0);gl.uniform4fv(loc.uBox,GEAR_BOX);gl.uniform4fv(loc.uProj,proj);gl.uniform2f(loc.uSize,w,h);gl.uniform4f(loc.uUV,((i%12)*69+1)/828,(Math.floor(i/12)*93+1)/1116,67/828,91/1116);gl.drawArrays(gl.TRIANGLES,0,6);need(!gl.isContextLost(),"ordered gear draw");samples++;lastIndex=i;
  }
  return F({prepare,sample,park(){prepared=null;},dispose,snapshot:()=>F({uploads:1,uploadedPixels:828*1116,allocatedPixels:closed?0:828*1116,samples,lastIndex,closed})});
 }catch(e){dispose();throw e;}
}
