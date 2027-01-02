// Original native dish click, authored 2.65-second turn. Cels are captured
// from the pinned original Canvas/DOM painter and fully composited base crop.
// Idle never samples a replacement; active only replaces its clipped root.
import {createSceneProgram} from "../../src/engine/render/scene-v2/gpu-backend.js";
import {createNativeScenePlan} from "./native-scene-order.js";
const F=Object.freeze,need=(v,m)=>{if(!v)throw Error("Original dish: "+m);};
export const DISH_CAP="native-original-dish-cels",DISH_ID="satellite-dish",DISH_KEY="effect:"+DISH_ID,DISH_PATH="test/dish-cels/dish-cels.webp";
export const DISH_ASSET=F({destination:DISH_PATH,bytes:681528,sha256:"a11302d17f6972a63551a483ddc51224ded5f6444732692915dc099a336a3e37",dimensions:F([1035,981])});
export const DISH_SOURCE=F({deviceCrop:F([684,76,795,181]),box:F([428,-2.3333333333333357,74,70]),duration:2.65,fps:30,count:81,cell:F([111,105]),stride:F([115,109]),padding:2,cols:9});
const hits=F([[446.546875,13.34375,53.453125,48.203125],[463.40625,8.703125,31.375,36.578125],[455.265625,58.078125,26.71875,33.09375]].map(F));
const eq=(a,b)=>Array.isArray(a)&&a.length===b.length&&a.every((v,i)=>v===b[i]);
const admitted=new WeakSet(),inputs=F(["worldMap","dishCels"]);
export function withOriginalDishMap(map){
 need(map&&map.serverRackMotion&&!map.dishMotion&&map.layers.some(r=>eq(r,["base-consolidated-0",61,22,2058,1262])),"verified original base and rack predecessor");
 return F({...map,dishMotion:DISH_ASSET.sha256});
}
export const isOriginalDishMap=map=>map?.dishMotion===DISH_ASSET.sha256;
export function ownsDishCel(c,rev,t,reduced){
 return admitted.has(c)&&c.revision===rev&&c.state.t===t&&c.state.reduced===reduced&&c.state.index>0&&c.state.index<DISH_SOURCE.count-1;
}
export function extendNativeDishAssembly(base,map){
 need(base.fixture&&isOriginalDishMap(map)&&base.capabilities.includes("native-original-server-rack")&&base.fixture.excludedSlotKeys.includes(DISH_KEY)&&!base.effects[DISH_ID]&&!base.routes[DISH_ID],"exact mounted predecessor");
 const keys=createNativeScenePlan(map).filter(s=>base.fixture.slotKeys.includes(s.key)||s.key===DISH_KEY).map(s=>s.key),i=keys.indexOf(DISH_KEY);
 need(keys[i-1]==="plate:base-consolidated-0"&&keys[i+1]==="effect:desk-monitors","original painter position");
 const routes=[...base.fixture.routes],k=routes.indexOf("kitchen");need(k>=0,"original kitchen input");
 routes.splice(k+1,0,DISH_ID);
 const owner=F({create({assets,slotKeys}){
  need(eq(slotKeys[DISH_ID],[DISH_KEY])&&assets.plan.inputKeys.includes("dishCels"),"exact source inputs");
  let clock=null,start=null,serial=0;
  function advance(ctx){
   const c=ctx.clock;need(c.visible&&Number.isFinite(c.portalWall)&&(!clock||c.revision>clock.revision&&c.portalWall>=clock.portalWall),"visible monotonic source clock");
   clock=c;if(c.reduced||start!==null&&c.portalWall-start>=DISH_SOURCE.duration)start=null;
  }
  function hit(route,p,ctx){
   return route===DISH_ID&&!ctx.clock.reduced&&hits.some(([x,y,w,h])=>p.point[0]>=x&&p.point[0]<=x+w&&p.point[1]>=y&&p.point[1]<=y+h)?DISH_ID:null;
  }
  function activate(route,target,p,ctx){
   const c=ctx.clock;if(c.reduced||target!==DISH_ID||!hit(route,p,ctx)||start!==null&&c.portalWall-start<DISH_SOURCE.duration)return false;
   start=c.portalWall;serial++;return true;
  }
  function snapshot(ctx){
   need(clock?.revision===ctx.clock.revision,"same room snapshot clock");
   const age=start===null?0:Math.max(0,clock.portalWall-start);
   // The original authoring scheduler runs 24–30Hz while acting. Sample
   // its exact 30Hz captures by elapsed shared visible fixed-step time.
   const index=start===null||clock.reduced?0:Math.min(DISH_SOURCE.count-2,Math.floor(age*DISH_SOURCE.fps+1e-7));
   const state=F({revision:clock.revision,t:clock.t,reduced:clock.reduced,serial,age,index,active:start!==null});
   if(!index)return F({state,slots:F({[DISH_KEY]:F({commands:F([]),inactive:"exact original baked idle dish"})})});
   const c=F({kind:DISH_CAP,key:DISH_ID,revision:clock.revision,state});admitted.add(c);
   return F({state,slots:F({[DISH_KEY]:F({commands:F([c])})})});
  }
  return F({initialize:advance,advance,snapshot,hit,activate,wantsFrame:f=>start!==null&&!f?.reduced,parkTransientEffects(){/* original monotonic interaction age survives a short hide */},dispose(){start=null;clock=null;}});
 }});
 return F({...base,fixture:F({...base.fixture,id:base.fixture.id+"-dish-cels",inputKeys:F([...base.fixture.inputKeys,"dishCels"]),effects:F([...base.fixture.effects,DISH_ID]),routes:F(routes),slotKeys:F(keys),excludedSlotKeys:F(base.fixture.excludedSlotKeys.filter(k=>k!==DISH_KEY))}),effects:F({...base.effects,[DISH_ID]:F({owner:DISH_ID,requires:F([DISH_CAP]),maxCommands:1,assetKeys:inputs})}),routes:F({...base.routes,[DISH_ID]:F({owner:DISH_ID,assetKeys:inputs})}),owners:F({...base.owners,[DISH_ID]:owner}),capabilities:F([...base.capabilities,DISH_CAP]),maxCommands:base.maxCommands+1});
}
// Compute the exact half-open covered backing-pixel support. Base drawing
// uses unchanged source geometry and sampling, restricted by disjoint
// scissors, not subdivided texture UVs. Thus no base resampling at edges.
export function projectedDishBox(projection){
 need(projection?.length===4&&projection.every(Number.isFinite)&&projection[0]>0&&projection[1]>0,"positive projection");
 const [sx,sy,ox,oy]=projection,[x,y,w,h]=DISH_SOURCE.box;
 return F([x*sx+ox,y*sy+oy,w*sx,h*sy]);
}
export function splitDishScissors(rect,box){
 const [l,t,r,b]=rect,[x,y,w,h]=box;const inside=[Math.max(l,Math.ceil(x-.5)),Math.max(t,Math.ceil(y-.5)),Math.min(r,Math.ceil(x+w-.5)),Math.min(b,Math.ceil(y+h-.5))];
 const [a,c,d,e]=inside;if(a>=d||c>=e)return F({outside:F([rect]),inside:null});
 return F({outside:F([[l,t,r,c],[l,e,r,b],[l,c,a,e],[d,c,r,e]].filter(q=>q[0]<q[2]&&q[1]<q[3])),inside:F(inside)});
}
const VERT=`#version 300 es
precision highp float;uniform vec4 uRect;uniform vec4 uUvRect;uniform vec2 uSize;out vec2 uv;
void main(){int n=gl_VertexID;vec2 c=vec2(n==1||n==4||n==5?1.:0.,n==2||n==3||n==5?1.:0.);vec2 p=uRect.xy+c*uRect.zw;gl_Position=vec4(p/uSize*vec2(2.,-2.)+vec2(-1.,1.),0.,1.);uv=uUvRect.xy+c*uUvRect.zw;}`;
const FRAG=`#version 300 es
precision highp float;uniform sampler2D uTexture;in vec2 uv;out vec4 color;
void main(){color=texture(uTexture,uv);}`;
export function createOriginalDishGpu(gl,image,{hidden=()=>false}={}){
 let program=null,vao=null,tex=null,closed=false,samples=0,frames=0,lastIndex=0;
 function dispose(){if(closed)return;closed=true;if(tex)gl.deleteTexture(tex);if(vao)gl.deleteVertexArray(vao);if(program)gl.deleteProgram(program);}
 try{
  need(!hidden()&&image?.width===DISH_ASSET.dimensions[0]&&image?.height===DISH_ASSET.dimensions[1],"verified original atlas dimensions");
  program=createSceneProgram(gl,VERT,FRAG);vao=gl.createVertexArray();tex=gl.createTexture();
  need(program&&vao&&tex,"immutable atlas allocation");
  const loc=Object.fromEntries(["uRect","uUvRect","uSize","uTexture"].map(k=>[k,gl.getUniformLocation(program,k)]));need(Object.values(loc).every(Boolean),"cel GPU ABI");
  gl.activeTexture(gl.TEXTURE0);gl.bindTexture(gl.TEXTURE_2D,tex);for(const k of [gl.TEXTURE_MIN_FILTER,gl.TEXTURE_MAG_FILTER])gl.texParameteri(gl.TEXTURE_2D,k,gl.LINEAR);for(const k of [gl.TEXTURE_WRAP_S,gl.TEXTURE_WRAP_T])gl.texParameteri(gl.TEXTURE_2D,k,gl.CLAMP_TO_EDGE);
  gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL,true);gl.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL,false);
  gl.texImage2D(gl.TEXTURE_2D,0,gl.RGBA8,gl.RGBA,gl.UNSIGNED_BYTE,image);
  need(!gl.isContextLost()&&gl.getError()===gl.NO_ERROR,"one verified immutable atlas transfer");
  function sample(c,box,w,h){
   need(!closed&&!hidden()&&admitted.has(c),"current original cel receipt");
   const i=c.state.index,[aw,ah]=DISH_ASSET.dimensions,[cw,ch]=DISH_SOURCE.cell,[sw,sh]=DISH_SOURCE.stride,p=DISH_SOURCE.padding;
   need(Number.isInteger(i)&&i>0&&i<DISH_SOURCE.count-1,"active cel index");
   gl.useProgram(program);gl.bindVertexArray(vao);gl.activeTexture(gl.TEXTURE0);gl.bindTexture(gl.TEXTURE_2D,tex);gl.uniform1i(loc.uTexture,0);gl.uniform2f(loc.uSize,w,h);gl.uniform4f(loc.uRect,...box);
   gl.uniform4f(loc.uUvRect,((i%DISH_SOURCE.cols)*sw+p)/aw,(Math.floor(i/DISH_SOURCE.cols)*sh+p)/ah,cw/aw,ch/ah);
   gl.drawArrays(gl.TRIANGLES,0,6);samples++;lastIndex=i;
  }
  return F({sample,frame(){frames++;},dispose,snapshot:()=>F({uploads:1,uploadedBytes:DISH_ASSET.dimensions[0]*DISH_ASSET.dimensions[1]*4,allocatedPixels:closed?0:DISH_ASSET.dimensions[0]*DISH_ASSET.dimensions[1],samples,frames,lastIndex,closed})});
 }catch(e){dispose();throw e;}
}
