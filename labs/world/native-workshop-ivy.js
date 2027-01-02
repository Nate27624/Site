// Original hanging fern: authored angle sweep captured from the pinned browser.
// A sealed selected table removes only ivy source support; one transparent GPU cel follows it before the separate gear.
import {createSceneProgram} from "../../src/engine/render/scene-v2/gpu-backend.js";
import {createNativeScenePlan} from "./native-scene-order.js";
import {isCabinetDrawerMap} from "./native-cabinet-drawers.js";
import {GEAR_CAP,GEAR_SUFFIX,GEAR_PLATE_ROW} from "./native-original-lab-gear.js";
const F=Object.freeze,need=(v,m)=>{if(!v)throw Error("Original ivy: "+m);},eq=(a,b)=>JSON.stringify(a)===JSON.stringify(b);
export const IVY_ID="lab-ivy",IVY_KEY="effect:"+IVY_ID,IVY_CAP="native-original-workshop-ivy",IVY_SUFFIX="-workshop-ivy";
export const IVY_ASSET=F({destination:"test/workshop-ivy-direct/ivy-direct-cels.webp",bytes:675286,sha256:"42e01496b57a7e658fc050133df67202a5223f8627576746162375c2868c7eaa",dimensions:F([564,1032])});
export const IVY_DIRECT_PLATE_ROW=F({destination:"test/workshop-ivy-direct/table-consolidated-2.webp",bytes:562648,sha256:"ec0e8deedfca6408496fd86e6f98195196cbbe1a16ac89c6aa89695eb421b262",decodedSha256:"22dc84d7fd44561cd5938484741dd2dbfdb46fb07d923fb3f76df1a1f4fd8772",dimensions:F([1793,957]),parentSHA256:"09afbf3a6dc43fba88d803d65e6de5e3efa4a0df9e99196bae5de0cd710e6430",sourceChangedPixels:1984,sourceSupportPixels:2392,reducedAdditionalSupportPixels:3,outsideChangedPixels:0});
export const IVY_HIT=F({destination:"test/workshop-ivy/ivy-hit.bin",bytes:27048,sha256:"328627bf13e11f0eb2305f32c6ef38acfd3c26e5cbb6eb28927376e99c9b567b"});
export const IVY_SOURCE=F({box:F([1077,580,26,57]),crop:F([1075.3333333333333,579,28.666666666666668,54.666666666666664]),plateCrop:F([1496,729,1539,811]),deviceCrop:F([1655,948,1698,1030]),selectedGearSHA256:"09afbf3a6dc43fba88d803d65e6de5e3efa4a0df9e99196bae5de0cd710e6430",angleMin:-0.052773257950318994,angleMax:0.08405540113773603,count:138,reducedIndex:138,reducedCellSHA256:"5bc254df353954914b98c229757d723d7f67ffea94f134fad46f10b10d5d0ce7",reducedSourceRGBA256:"a801f44feec21d0739200d3cf7d522251bb4a06b870fb8a2d4d76c7470283209",cell:F([43,82]),stride:F([47,86]),padding:2,cols:12,hitFrameBytes:196});
const admitted=new WeakSet();
export function withIvyMap(map){
 need(isCabinetDrawerMap(map)&&!map.labIvyMotion&&!map.labGearMotion&&GEAR_PLATE_ROW.sha256===IVY_SOURCE.selectedGearSHA256&&IVY_DIRECT_PLATE_ROW.parentSHA256===GEAR_PLATE_ROW.sha256&&IVY_DIRECT_PLATE_ROW.sourceChangedPixels===1984&&IVY_DIRECT_PLATE_ROW.sourceSupportPixels===2392&&IVY_DIRECT_PLATE_ROW.reducedAdditionalSupportPixels===3&&IVY_DIRECT_PLATE_ROW.outsideChangedPixels===0&&map.layers.some(r=>eq(r,["table-consolidated-2",159,219,1952,1176])),"exact cabinet/selected gear predecessor");
 need(eq(map.captureMembers.find(x=>x.id==="layered-lab-ivy"),{id:"layered-lab-ivy",z:1040,order:157,originalBand:"table",capture:"table-4"})&&eq(map.captureMembers.find(x=>x.id==="layered-lab-gear"),{id:"layered-lab-gear",z:1050,order:158,originalBand:"table",capture:"table-4"}),"exact original ivy then gear source order");
 return F({...map,labIvyMotion:F({atlasSHA256:IVY_ASSET.sha256,selectedPlateSHA256:IVY_DIRECT_PLATE_ROW.sha256,parentGearSHA256:IVY_DIRECT_PLATE_ROW.parentSHA256,sourceChangedPixels:1984,outsideChangedPixels:0})});
}
export const isIvyMap=map=>eq(map?.labIvyMotion,{atlasSHA256:IVY_ASSET.sha256,selectedPlateSHA256:IVY_DIRECT_PLATE_ROW.sha256,parentGearSHA256:IVY_DIRECT_PLATE_ROW.parentSHA256,sourceChangedPixels:1984,outsideChangedPixels:0});
export function reverseIvyMap(map){need(isIvyMap(map),"exact source marker");const c=structuredClone(map);delete c.labIvyMotion;need(eq(withIvyMap(c),map),"only exact ivy source marker");return c;}
export function ivyAngle(t,age){need(Number.isFinite(t)&&Number.isFinite(age)&&age>=0,"finite shared source clock");return .017*Math.sin(t*.8)+.09*Math.sin(age*5)*Math.exp(-age);}
export function ivyIndex(angle){need(Number.isFinite(angle),"finite source angle");return Math.max(0,Math.min(IVY_SOURCE.count-1,Math.round((angle-IVY_SOURCE.angleMin)/(IVY_SOURCE.angleMax-IVY_SOURCE.angleMin)*(IVY_SOURCE.count-1))));}
export function ownsIvyCel(c,rev,t,reduced){return admitted.has(c)&&c.revision===rev&&c.state.t===t&&c.state.reduced===reduced&&Number.isInteger(c.state.index)&&(reduced?c.state.index===IVY_SOURCE.reducedIndex:c.state.index>=0&&c.state.index<IVY_SOURCE.count);}
function hitBit(bytes,i,x,y){const j=y*27+x;return !!(bytes[i*IVY_SOURCE.hitFrameBytes+(j>>3)]&(1<<(j&7)));}
function blockedByPlanter(planter,p){const [x,y]=p,u=Math.floor(x-1074),v=Math.floor(y-606);if(x<1074||x>1123||y<606||y>662)return false;for(let yy=Math.max(0,v-3);yy<Math.min(56,v+4);yy++)for(let xx=Math.max(0,u-3);xx<Math.min(49,u+4);xx++)if(planter[yy*49+xx]>20)return true;return false;}
export function extendNativeIvyAssembly(base,map){
 need(base.fixture&&base.fixture.id.endsWith(GEAR_SUFFIX)&&isIvyMap(map)&&base.capabilities.includes(GEAR_CAP)&&!base.effects[IVY_ID]&&!base.routes[IVY_ID],"exact mounted later gear predecessor");
 const keys=createNativeScenePlan(map).filter(s=>base.fixture.slotKeys.includes(s.key)||s.key===IVY_KEY).map(s=>s.key),i=keys.indexOf(IVY_KEY);need(keys[i-1]==="effect:cabinet-drawers"&&keys[i+1]==="effect:study-books"&&keys.indexOf("effect:lab-gear")>i,"ivy local root before later gear");
 const routes=[...base.fixture.routes],k=routes.indexOf("lab-scope");need(k>=0&&routes[k-1]==="lab-gear","original later gear input precedence");routes.splice(k,0,IVY_ID);
 const owner=F({create({assets,slotKeys}){
  need(eq(slotKeys[IVY_ID],[IVY_KEY])&&assets.plan.inputKeys.includes("ivyCels")&&assets.plan.inputKeys.includes("ivyHit")&&assets.plan.inputKeys.includes("gearPlanterAlpha"),"exact resident source and hit inputs");
  const hits=assets.bytes("ivyHit"),planter=assets.bytes("gearPlanterAlpha");need(hits instanceof Uint8Array&&hits.length===IVY_HIT.bytes&&planter instanceof Uint8Array&&planter.length===2744,"exact native hit bytes");
  let clock=null,t=0,at=-100,serial=0,index=ivyIndex(0),reduced=false,parked=false,closed=false;
  function nextTime(c){return t+(!clock?c.reduced?0:c.t:!c.reduced&&!reduced?Math.max(0,c.t-clock.t):0);}
  function advance({clock:c}){need(!closed&&c.visible&&(!clock||c.revision>clock.revision&&c.t>=clock.t),"shared visible source clock");t=nextTime(c);clock=c;reduced=c.reduced;parked=false;if(reduced)at=-100;index=reduced?IVY_SOURCE.reducedIndex:ivyIndex(ivyAngle(t,Math.max(0,t-at)));}
  function hit(route,p,ctx){if(closed||parked||route!==IVY_ID||ctx.clock.reduced||!p?.point)return null;const point=p.point,[x,y,w,h]=IVY_SOURCE.box,u=point[0]-x,v=point[1]-y;if(u<0||u>w||v<0||v>h||blockedByPlanter(planter,point))return null;return hitBit(hits,index,Math.floor(u),Math.floor(v))?IVY_ID:null;}
  function activate(route,id,p,ctx){if(ctx.clock.reduced||hit(route,p,ctx)!==id||id!==IVY_ID)return false;at=nextTime(ctx.clock);serial++;return true;}
  function snapshot(ctx){need(clock?.revision===ctx.clock.revision,"same original frame");const age=Math.max(0,t-at),angle=reduced?0:ivyAngle(t,age);index=reduced?IVY_SOURCE.reducedIndex:ivyIndex(angle);const state=F({revision:clock.revision,t:clock.t,reduced,serial,age,angle,index});const c=F({kind:IVY_CAP,key:IVY_ID,revision:clock.revision,state});admitted.add(c);return F({state,slots:F({[IVY_KEY]:F({commands:F([c])})})});}
  return F({initialize:advance,advance,hit,activate,snapshot,wantsFrame:()=>!closed&&!parked&&!reduced,parkTransientEffects(){parked=true;},dispose(){closed=true;clock=null;}});
 }});
 const input=F(["worldMap","ivyCels","ivyHit","gearPlanterAlpha"]),fixture=F({...base.fixture,id:base.fixture.id+IVY_SUFFIX,effects:F([...base.fixture.effects,IVY_ID]),routes:F(routes),slotKeys:F(keys),excludedSlotKeys:F(base.fixture.excludedSlotKeys.filter(k=>k!==IVY_KEY)),inputKeys:F([...base.fixture.inputKeys,"ivyCels","ivyHit"])});
 return F({...base,fixture,effects:F({...base.effects,[IVY_ID]:F({owner:IVY_ID,requires:F([IVY_CAP]),maxCommands:1,assetKeys:input})}),routes:F({...base.routes,[IVY_ID]:F({owner:IVY_ID,assetKeys:input})}),owners:F({...base.owners,[IVY_ID]:owner}),capabilities:F([...base.capabilities,IVY_CAP]),maxCommands:base.maxCommands+1});
}
export function projectedIvyBox(p){need(p?.length===4&&p.every(Number.isFinite)&&p[0]>0&&p[1]>0,"positive projection");const [x,y,w,h]=IVY_SOURCE.crop;return F([x*p[0]+p[2],y*p[1]+p[3],w*p[0],h*p[1]]);}
const VERT=`#version 300 es
precision highp float;uniform vec4 uRect,uUv;uniform vec2 uSize;out vec2 uv;
void main(){int n=gl_VertexID;vec2 q=vec2(n==1||n==4||n==5?1.:0.,n==2||n==3||n==5?1.:0.);vec2 p=uRect.xy+q*uRect.zw;gl_Position=vec4(p/uSize*vec2(2.,-2.)+vec2(-1.,1.),0.,1.);uv=uUv.xy+q*uUv.zw;}`;
const FRAG=`#version 300 es
precision highp float;uniform sampler2D uTexture;in vec2 uv;out vec4 color;void main(){color=texture(uTexture,uv);}`;

export function createIvyGpu(gl,image,{hidden=()=>false}={}){
 let program=null,vao=null,tex=null,closed=false,samples=0,frames=0,lastIndex=null;
 function dispose(){if(closed)return;closed=true;if(tex)gl.deleteTexture(tex);if(vao)gl.deleteVertexArray(vao);if(program)gl.deleteProgram(program);}
 try{
  const [aw,ah]=IVY_ASSET.dimensions,[cw,ch]=IVY_SOURCE.cell,[sw,sh]=IVY_SOURCE.stride,p=IVY_SOURCE.padding;
  need(!hidden()&&image?.width===aw&&image?.height===ah,"exact verified original atlas");program=createSceneProgram(gl,VERT,FRAG);vao=gl.createVertexArray();tex=gl.createTexture();need(program&&vao&&tex,"one immutable original atlas");
  const loc=Object.fromEntries(["uRect","uUv","uSize","uTexture"].map(k=>[k,gl.getUniformLocation(program,k)]));need(Object.values(loc).every(Boolean),"source ABI");
  gl.activeTexture(gl.TEXTURE0);gl.bindTexture(gl.TEXTURE_2D,tex);for(const k of [gl.TEXTURE_MIN_FILTER,gl.TEXTURE_MAG_FILTER])gl.texParameteri(gl.TEXTURE_2D,k,gl.LINEAR);for(const k of [gl.TEXTURE_WRAP_S,gl.TEXTURE_WRAP_T])gl.texParameteri(gl.TEXTURE_2D,k,gl.CLAMP_TO_EDGE);
  const keys=[gl.UNPACK_FLIP_Y_WEBGL,gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL,gl.UNPACK_ROW_LENGTH,gl.UNPACK_SKIP_PIXELS,gl.UNPACK_SKIP_ROWS],old=keys.map(k=>gl.getParameter(k));
  try{gl.pixelStorei(keys[0],false);gl.pixelStorei(keys[1],true);for(const k of keys.slice(2))gl.pixelStorei(k,0);gl.texImage2D(gl.TEXTURE_2D,0,gl.RGBA8,gl.RGBA,gl.UNSIGNED_BYTE,image);}finally{keys.forEach((k,i)=>gl.pixelStorei(k,old[i]));}
  need(gl.getError()===gl.NO_ERROR&&!gl.isContextLost(),"one verified resident texture");
  function sample(c,box,w,h){need(!closed&&!hidden()&&ownsIvyCel(c,c.revision,c.state.t,c.state.reduced),"exact original ivy command");const i=c.state.index;gl.useProgram(program);gl.bindVertexArray(vao);gl.activeTexture(gl.TEXTURE0);gl.bindTexture(gl.TEXTURE_2D,tex);gl.uniform1i(loc.uTexture,0);gl.uniform2f(loc.uSize,w,h);gl.uniform4f(loc.uRect,...box);gl.uniform4f(loc.uUv,((i%12)*sw+p)/aw,(Math.floor(i/12)*sh+p)/ah,cw/aw,ch/ah);gl.drawArrays(gl.TRIANGLES,0,6);need(!gl.isContextLost(),"ordered ivy draw");samples++;lastIndex=i;}
  return F({sample,frame(){frames++;},dispose,snapshot:()=>F({uploads:1,allocatedPixels:closed?0:aw*ah,uploadedBytes:aw*ah*4,samples,frames,lastIndex,closed})});
 }catch(e){dispose();throw e;}
}
