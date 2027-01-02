// Source-local cabinet sequence: both actual original independent drawer
// owners, overlapping source support, exact idle selected table unchanged.
// One immutable atlas: 58+58 source phases, then actual under/post cels.
import {createSceneProgram} from "../../src/engine/render/scene-v2/gpu-backend.js";
import {createNativeScenePlan} from "./native-scene-order.js";
import {assertVaultDishMap,VAULT_DISH_SUFFIX} from "./native-vault-dish-map.js";
import {assertComposedTableSeal} from "./native-study-workshop-table.js";
const F=Object.freeze,need=(v,m)=>{if(!v)throw Error("Original cabinet: "+m);},eq=(a,b)=>JSON.stringify(a)===JSON.stringify(b);
export const CABINET_ID="cabinet-drawers",CABINET_KEY="effect:"+CABINET_ID,CABINET_CAP="native-original-cabinet-drawers",CABINET_SUFFIX="-cabinet-drawers";
export const CABINET_ASSET=F({destination:"test/cabinet-cels/cabinet-cels.webp",bytes:160618,sha256:"0669360a7a01b55e6874d69f9b835951b40c14b7cb5b717e00a3d95a1ce250c7",dimensions:F([660,704])});
export const CABINET_HIT=F({destination:"test/cabinet-cels/cabinet-hit.bin",bytes:64782,sha256:"5a9690d2646c56aadfb88f6d65111ca7d8272af7af69e16d7b0113184c090eb2"});
export const CABINET_SOURCE=F({box:F([1152,417,61,72]),crop:F([1155.3333333333333,437,37.333333333333336,40]),plateCrop:F([1616,516,1672,576]),deviceCrop:F([1775,735,1831,795]),duration:1.9,fps:30,frames:58,cell:F([56,60]),stride:F([60,64]),padding:2,cols:11,count:118,under:116,post:117,hitBytes:549});
const admitted=new WeakSet();
export function withCabinetDrawerMap(map){
 assertComposedTableSeal(map);assertVaultDishMap(map);need(map.starProjectorMotion?.cleanPlateSha256==="ca844363f5dfe1be20cffaa954d8cc2b76eec086cd3857675b16f020048c6873","exact original projector predecessor");need(map.starBeamMotion?.cleanPlateSha256==="e1afd64cb00001709b7a9ff307a1b4fb0b26aa63bc3197a7d6896dfc9fad4aed"&&!map.cabinetDrawerMotion&&map.layers.some(r=>eq(r,["table-consolidated-2",159,219,1952,1176])),"exact selected table/beam predecessor");
 need([0,1].every(i=>eq(map.captureMembers.find(x=>x.id==="layered-cabinet-drawer-"+i),{id:"layered-cabinet-drawer-"+i,z:740+10*i,order:114+i,originalBand:"table",capture:"table-1"})),"exact original overlapping drawer registration");
 return F({...map,cabinetDrawerMotion:CABINET_ASSET.sha256});
}
export const isCabinetDrawerMap=map=>map?.cabinetDrawerMotion===CABINET_ASSET.sha256;
export function ownsCabinetCel(c,rev,t,reduced){return admitted.has(c)&&c.revision===rev&&c.state.t===t&&c.state.reduced===reduced&&c.state.indices.some(i=>i>0)&&!reduced;}
function hitBit(bytes,mask,x,y){const i=y*61+x;return !!(bytes[mask*CABINET_SOURCE.hitBytes+(i>>3)]&(1<<(i&7)));}
export function extendNativeCabinetAssembly(base,map){
 need(base.fixture&&base.fixture.id.endsWith("-star-beam"+VAULT_DISH_SUFFIX+"-star-projector")&&isCabinetDrawerMap(map)&&base.capabilities.includes("native-original-table-constellation")&&!base.effects[CABINET_ID]&&!base.routes[CABINET_ID],"exact mounted enhanced69 predecessor");
 const keys=createNativeScenePlan(map).filter(s=>base.fixture.slotKeys.includes(s.key)||s.key===CABINET_KEY).map(s=>s.key),i=keys.indexOf(CABINET_KEY);need(keys[i-1]==="plate:table-consolidated-2"&&keys[i+1]==="effect:study-books","original table root placement");
 const routes=[...base.fixture.routes],k=routes.indexOf("desk");need(k>=0,"original drawer input precedence");routes.splice(k,0,CABINET_ID);
 const owner=F({create({assets,slotKeys}){
  need(eq(slotKeys[CABINET_ID],[CABINET_KEY])&&assets.plan.inputKeys.includes("cabinetCels")&&assets.plan.inputKeys.includes("cabinetHit"),"exact source inputs");
  const hits=assets.bytes("cabinetHit");need(hits instanceof Uint8Array&&hits.length===CABINET_HIT.bytes,"exact verified hit source");
  let clock=null,t=0,at=[-100,-100],serial=[0,0],indices=[0,0],reduced=false;
  function nextTime(c){return t+(clock&&!c.reduced&&!reduced?c.t-clock.t:clock?0:c.reduced?0:c.t);}
  function advance({clock:c}){need(c.visible&&(!clock||c.revision>clock.revision),"shared original clock");t=nextTime(c);clock=c;reduced=c.reduced;if(reduced)at=[-100,-100];}
  function index(a){return a>=0&&a<CABINET_SOURCE.duration?Math.min(56,Math.floor(a*CABINET_SOURCE.fps+1e-7)):0;}
  function hit(route,p,ctx){
   if(route!==CABINET_ID||ctx.clock.reduced||!p?.point)return null;
   const [x,y,w,h]=CABINET_SOURCE.box,u=p.point[0]-x,v=p.point[1]-y;if(u<0||u>w||v<0||v>h)return null;
   const sx=Math.floor(u),sy=Math.floor(v),bx=Math.min(60,sx),by=Math.min(71,sy);
   // Source native 3-art-pixel alpha tolerance, top drawer precedence by
   // original z-order; higher original static hit sources remain blockers.
   for(const j of [1,0]){
    if(hitBit(hits,116+j,bx,by))continue;
    const f=j*58+indices[j];
    for(let yy=Math.max(0,sy-3);yy<Math.min(72,sy+4);yy++)for(let xx=Math.max(0,sx-3);xx<Math.min(61,sx+4);xx++)if(hitBit(hits,f,xx,yy))return "cabinet-drawer-"+j;
   }return null;
  }
  function activate(route,id,p,ctx){if(ctx.clock.reduced||hit(route,p,ctx)!==id)return false;const j=id==="cabinet-drawer-1"?1:id==="cabinet-drawer-0"?0:-1;if(j<0)return false;at[j]=nextTime(ctx.clock);serial[j]++;return true;}
  function snapshot(ctx){
   need(clock?.revision===ctx.clock.revision,"same original frame");const ages=at.map(a=>t-a);indices=ages.map(a=>reduced?0:index(a));
   const state=F({revision:clock.revision,t:clock.t,reduced,serial:F([...serial]),ages:F(ages),indices:F([...indices]),active:F(ages.map(a=>!reduced&&a>=0&&a<CABINET_SOURCE.duration))});
   if(!indices.some(Boolean))return F({state,slots:F({[CABINET_KEY]:F({commands:F([]),inactive:"exact original baked idle cabinet"})})});
   const c=F({kind:CABINET_CAP,key:CABINET_ID,revision:clock.revision,state});admitted.add(c);return F({state,slots:F({[CABINET_KEY]:F({commands:F([c])})})});
  }
  return F({initialize:advance,advance,hit,activate,snapshot,wantsFrame:()=>!reduced&&at.some(a=>t-a<CABINET_SOURCE.duration),dispose(){}});
 }});
 const input=F(["worldMap","cabinetCels","cabinetHit"]),fixture=F({...base.fixture,id:base.fixture.id+CABINET_SUFFIX,effects:F([...base.fixture.effects,CABINET_ID]),routes:F(routes),slotKeys:F(keys),excludedSlotKeys:F(base.fixture.excludedSlotKeys.filter(k=>k!==CABINET_KEY)),inputKeys:F([...base.fixture.inputKeys,"cabinetCels","cabinetHit"])});
 return F({...base,fixture,effects:F({...base.effects,[CABINET_ID]:F({owner:CABINET_ID,requires:F([CABINET_CAP]),maxCommands:1,assetKeys:input})}),routes:F({...base.routes,[CABINET_ID]:F({owner:CABINET_ID,assetKeys:input})}),owners:F({...base.owners,[CABINET_ID]:owner}),capabilities:F([...base.capabilities,CABINET_CAP]),maxCommands:base.maxCommands+1});
}
export function projectedCabinetBox(p){need(p?.length===4&&p.every(Number.isFinite)&&p[0]>0&&p[1]>0,"positive projection");const [x,y,w,h]=CABINET_SOURCE.crop;return F([x*p[0]+p[2],y*p[1]+p[3],w*p[0],h*p[1]]);}
export function splitCabinetScissors(rect,box){const [l,t,r,b]=rect,[x,y,w,h]=box,inside=[Math.max(l,Math.ceil(x-.5)),Math.max(t,Math.ceil(y-.5)),Math.min(r,Math.ceil(x+w-.5)),Math.min(b,Math.ceil(y+h-.5))],[a,c,d,e]=inside;if(a>=d||c>=e)return F({outside:F([rect]),inside:null});return F({outside:F([[l,t,r,c],[l,e,r,b],[l,c,a,e],[d,c,r,e]].filter(q=>q[0]<q[2]&&q[1]<q[3])),inside:F(inside)});}
const VERT=`#version 300 es
precision highp float;uniform vec4 uRect,uUv;uniform vec2 uSize;out vec2 uv;
void main(){int n=gl_VertexID;vec2 q=vec2(n==1||n==4||n==5?1.:0.,n==2||n==3||n==5?1.:0.);vec2 p=uRect.xy+q*uRect.zw;gl_Position=vec4(p/uSize*vec2(2.,-2.)+vec2(-1.,1.),0.,1.);uv=uUv.xy+q*uUv.zw;}`;
const FRAG=`#version 300 es
precision highp float;uniform sampler2D uTexture;in vec2 uv;out vec4 color;void main(){color=texture(uTexture,uv);}`;
export function createCabinetGpu(gl,image,{hidden=()=>false}={}){
 let program=null,vao=null,tex=null,closed=false,samples=0,frames=0,quads=0,lastIndices=null;
 function dispose(){if(closed)return;closed=true;if(tex)gl.deleteTexture(tex);if(vao)gl.deleteVertexArray(vao);if(program)gl.deleteProgram(program);}
 try{
  const [aw,ah]=CABINET_ASSET.dimensions,[cw,ch]=CABINET_SOURCE.cell,[sw,sh]=CABINET_SOURCE.stride,p=CABINET_SOURCE.padding;
  need(!hidden()&&image?.width===aw&&image?.height===ah,"exact verified original atlas");program=createSceneProgram(gl,VERT,FRAG);vao=gl.createVertexArray();tex=gl.createTexture();need(program&&vao&&tex,"one immutable original atlas");
  const loc=Object.fromEntries(["uRect","uUv","uSize","uTexture"].map(k=>[k,gl.getUniformLocation(program,k)]));need(Object.values(loc).every(Boolean),"source ABI");
  gl.activeTexture(gl.TEXTURE0);gl.bindTexture(gl.TEXTURE_2D,tex);for(const k of [gl.TEXTURE_MIN_FILTER,gl.TEXTURE_MAG_FILTER])gl.texParameteri(gl.TEXTURE_2D,k,gl.LINEAR);for(const k of [gl.TEXTURE_WRAP_S,gl.TEXTURE_WRAP_T])gl.texParameteri(gl.TEXTURE_2D,k,gl.CLAMP_TO_EDGE);
  const a=gl.getParameter(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL),b=gl.getParameter(gl.UNPACK_FLIP_Y_WEBGL);
  try{gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL,true);gl.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL,false);gl.texImage2D(gl.TEXTURE_2D,0,gl.RGBA8,gl.RGBA,gl.UNSIGNED_BYTE,image);}finally{gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL,a);gl.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL,b);}
  need(gl.getError()===gl.NO_ERROR&&!gl.isContextLost(),"one verified resident texture");
  function sample(c,box,w,h){need(!closed&&!hidden()&&ownsCabinetCel(c,c.revision,c.state.t,c.state.reduced),"exact active original cabinet command");
   gl.useProgram(program);gl.bindVertexArray(vao);gl.activeTexture(gl.TEXTURE0);gl.bindTexture(gl.TEXTURE_2D,tex);gl.uniform1i(loc.uTexture,0);gl.uniform2f(loc.uSize,w,h);gl.uniform4f(loc.uRect,...box);
   const indices=[CABINET_SOURCE.under,c.state.indices[0],58+c.state.indices[1],CABINET_SOURCE.post];
   for(const i of indices){need(Number.isInteger(i)&&i>=0&&i<118,"exact source tile");gl.uniform4f(loc.uUv,((i%11)*sw+p)/aw,(Math.floor(i/11)*sh+p)/ah,cw/aw,ch/ah);gl.drawArrays(gl.TRIANGLES,0,6);quads++;}
   samples++;lastIndices=F([...c.state.indices]);
  }
  return F({sample,frame(){frames++;},dispose,snapshot:()=>F({uploads:1,allocatedPixels:closed?0:aw*ah,uploadedBytes:aw*ah*4,samples,quads,frames,lastIndices,closed})});
 }catch(e){dispose();throw e;}
}
