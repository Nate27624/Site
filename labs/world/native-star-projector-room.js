// One original projector owner, two ordered native surfaces. The base is
// only a retained radial halo, while chart glass uses a bounded source raster
// to preserve its authored lighter blending and inherited half-density.
import {PROJECTOR_BASE_BOX,PROJECTOR_GLASS_BOX,PROJECTOR_BASE_SIZE,PROJECTOR_GLASS_SIZE,PROJECTOR_BASE_CROP,PROJECTOR_GLASS_CROP,projectorBaseAlpha,projectorCropBox,paintProjectorBase,paintProjectorGlass} from "../../src/rooms/observatory/projector-motion.js";
import {createNativeScenePlan} from "./native-scene-order.js";
import {createSceneProgram} from "../../src/engine/render/scene-v2/gpu-backend.js";
const F=Object.freeze,need=(v,m)=>{if(!v)throw Error("Original projector: "+m);},eq=(a,b)=>JSON.stringify(a)===JSON.stringify(b);
export const PROJECTOR_ID="star-projector",PROJECTOR_GLASS_ID="star-projector-glass",PROJECTOR_CAP="native-original-star-projector",PROJECTOR_SUFFIX="-star-projector";
export const PROJECTOR_IDS=F([PROJECTOR_ID,PROJECTOR_GLASS_ID]);
export const PROJECTOR_PARENT="e1afd64cb00001709b7a9ff307a1b4fb0b26aa63bc3197a7d6896dfc9fad4aed",PROJECTOR_CLEAN="ca844363f5dfe1be20cffaa954d8cc2b76eec086cd3857675b16f020048c6873",PROJECTOR_BYTES=154596,PROJECTOR_DEST="test/projector-variant/house-3.webp";
export const PROJECTOR_CHART=F({destination:"test/projector-variant/projector-chart-source.png",bytes:10210,sha256:"9c9cb64eba22754782876a6304658e666bd66bd963bf8e3c421957f41ca9851b"});
const boxes=F({[PROJECTOR_ID]:PROJECTOR_BASE_BOX,[PROJECTOR_GLASS_ID]:PROJECTOR_GLASS_BOX}),sizes=F({[PROJECTOR_ID]:PROJECTOR_BASE_SIZE,[PROJECTOR_GLASS_ID]:PROJECTOR_GLASS_SIZE}),crops=F({[PROJECTOR_ID]:PROJECTOR_BASE_CROP,[PROJECTOR_GLASS_ID]:PROJECTOR_GLASS_CROP});
const admitted=new WeakMap();
export function ownsStarProjector(c,id,rev,time,reduced){return admitted.has(c)&&c.key===id&&c.revision===rev&&c.state.time===time&&c.state.reduced===reduced&&Object.isFrozen(c.state);}
export function makeStarProjectorMap(beam){
 need(beam.starBeamMotion?.cleanPlateSha256===PROJECTOR_PARENT&&!beam.starProjectorMotion&&PROJECTOR_IDS.every(id=>!beam.boxes[id]),"exact beam predecessor");
 for(let i=0;i<2;i++)need(eq(beam.captureMembers.find(x=>x.id==="layered-"+PROJECTOR_IDS[i]),{id:"layered-"+PROJECTOR_IDS[i],z:400,order:84+i,originalBand:"house",capture:"house-3"}),"exact original two-plane capture order");
 const m=structuredClone(beam),s=m.painterBands.house,i=s.findIndex(x=>x.plate==="house-3");
 need(i>1&&s[i-1]?.effect==="star-beam"&&s[i-2]?.effect==="orrery","original beam→projector→later group");
 m.starProjectorMotion={native:"465a3e0416a4e32a55339a77a1b290f27d6ffcc1",captureRun:53249426899,parentPlateSha256:PROJECTOR_PARENT,cleanPlateSha256:PROJECTOR_CLEAN,cleanPlateRect:[796,226,939,345],beamOverlap:4674,thresholdOverlap:0,chartSha256:PROJECTOR_CHART.sha256};
 for(let j=0;j<2;j++){const id=PROJECTOR_IDS[j],box=boxes[id];m.boxes[id]=[...box];s.splice(i+j,0,{effect:id});m.effectSources.push({id:"layered-"+id,band:"house",z:400,order:84+j,box:[...box],visible:true,originallyHidden:false,axisAligned:true,nativeSmallMotion:id});}
 const old=structuredClone(m);delete old.starProjectorMotion;for(const id of PROJECTOR_IDS)delete old.boxes[id];old.painterBands.house.splice(i,2);old.effectSources.splice(-2);
 need(eq(old,beam),"exact source-specific reverse map");return m;
}
function sourceCanvas(crop){const c=new OffscreenCanvas(crop[2],crop[3]),g=c.getContext("2d",{alpha:true,colorSpace:"srgb",willReadFrequently:true});need(g,"original bounded source context");return {c,g};}
export function extendNativeStarProjectorAssembly(base,map,chart){
 need(base.fixture?.id.endsWith("-star-beam-study-vault-dish-cels")&&base.effects["star-beam"]&&map.starProjectorMotion?.cleanPlateSha256===PROJECTOR_CLEAN&&PROJECTOR_IDS.every(id=>!base.effects[id])&&chart.width===114&&chart.height===54,"exact original projector owner source");
 const slots=PROJECTOR_IDS.map(id=>"effect:"+id),selected=new Set([...base.fixture.slotKeys,...slots]),keys=createNativeScenePlan(map).filter(s=>selected.has(s.key)).map(s=>s.key),i=keys.indexOf(slots[0]);need(eq(keys.slice(i-1,i+3),["effect:star-beam",...slots,"plate:house-3"]),"exact original ordered slots");
 const owner=F({create({slotKeys}){
  need(eq(slotKeys[PROJECTOR_ID],slots),"one original owner two ordered source planes");
  const halo=sourceCanvas(PROJECTOR_BASE_CROP),hitRaster=sourceCanvas(PROJECTOR_BASE_CROP),glass=sourceCanvas(PROJECTOR_GLASS_CROP);paintProjectorBase(halo.g,1);
  let clock=null,t=0,at=-100,serial=0,reduced=false,closed=false,pose=null,next=null,signature=null,paints=0,hitSig=null,hitPixels=null;
  function nextTime(c){return t+(clock&&!c.reduced&&!reduced?c.t-clock.t:clock?0:c.reduced?0:c.t);}
  function advance({clock:c}){need(!closed&&c.visible&&(!clock||c.revision>clock.revision),"shared clock");t=nextTime(c);clock=c;reduced=c.reduced;}
  function hit(route,p){
   if(closed||route!==PROJECTOR_ID||!p?.point)return null;
   const [x,y,w,h]=PROJECTOR_BASE_BOX,u=(p.point[0]-x)/w,v=(p.point[1]-y)/h;
   if(u<0||u>1||v<0||v>1)return null;
   // Explicit original room-hit-testing projector shortcut, then exact
   // source alpha >20 in radius 3 art pixels; glass is pointer:none.
   if(u>.2&&u<.85&&v>.09&&v<.51)return PROJECTOR_ID;
   if(!pose)return null;
   const [l,top,cw,ch]=PROJECTOR_BASE_CROP,px=Math.floor(u*w),py=Math.floor(v*h);
   if(px+3<l||px-3>=l+cw||py+3<top||py-3>=top+ch)return null;
   const a=projectorBaseAlpha(pose.age);
   if(hitSig!==a){paintProjectorBase(hitRaster.g,a);hitPixels=hitRaster.g.getImageData(0,0,cw,ch).data;hitSig=a;}
   for(let yy=Math.max(top,py-3);yy<Math.min(top+ch,py+4);yy++)for(let xx=Math.max(l,px-3);xx<Math.min(l+cw,px+4);xx++)if(hitPixels[((yy-top)*cw+xx-l)*4+3]>20)return PROJECTOR_ID;
   return null;
  }
  function activate(route,id,p,ctx){if(ctx.clock.reduced||id!==PROJECTOR_ID||hit(route,p)!==id)return false;at=nextTime(ctx.clock);serial++;next=null;return true;}
  function snapshot(ctx){
   need(clock?.revision===ctx.clock.revision,"exact shared frame");const age=t-at,stamp=ctx.paintMs;
   if(!pose||!reduced&&(age<2.6||next===null||Number.isFinite(stamp)&&stamp+.4>=next)){
    pose=F({t,age});next=Number.isFinite(stamp)?stamp+4000/60:null;const sig=JSON.stringify([pose.t,pose.age]);
    if(sig!==signature){paintProjectorGlass(glass.g,chart,pose.t,pose.age);signature=sig;paints++;}
   }
   const state=F({time:clock.t,reduced:clock.reduced,age,serial,pose,paintCount:paints,signature,alpha:projectorBaseAlpha(pose.age)});
   const rows={};for(const id of PROJECTOR_IDS){const c=F({kind:PROJECTOR_CAP,key:id,revision:clock.revision,state});admitted.set(c,F({canvas:id===PROJECTOR_ID?halo.c:glass.c,signature:id===PROJECTOR_ID?"retained-original-halo":signature,alpha:id===PROJECTOR_ID?state.alpha:1}));rows["effect:"+id]=F({commands:F([c])});}
   return F({slots:F(rows),state});
  }
  return F({initialize:advance,advance,hit,activate,snapshot,wantsFrame:()=>!reduced,parkTransientEffects(){next=null;},dispose(){closed=true;for(const q of [halo,hitRaster,glass])q.c.width=q.c.height=1;hitPixels=null;}});
 }});
 const routes=[...base.fixture.routes];routes.splice(routes.indexOf("star-beam"),0,PROJECTOR_ID);
 const effects={...base.effects};for(const id of PROJECTOR_IDS)effects[id]=F({owner:PROJECTOR_ID,requires:F([PROJECTOR_CAP]),maxCommands:1,assetKeys:F(["worldMap"])});
 return F({...base,fixture:F({...base.fixture,id:base.fixture.id+PROJECTOR_SUFFIX,effects:F([...base.fixture.effects,...PROJECTOR_IDS]),routes:F(routes),slotKeys:F(keys),excludedSlotKeys:F(base.fixture.excludedSlotKeys.filter(k=>!slots.includes(k)))}),effects:F(effects),routes:F({...base.routes,[PROJECTOR_ID]:F({owner:PROJECTOR_ID,assetKeys:F(["worldMap"])})}),owners:F({...base.owners,[PROJECTOR_ID]:owner}),capabilities:F([...base.capabilities,PROJECTOR_CAP]),maxCommands:base.maxCommands+2});
}
const VERT=`#version 300 es
precision highp float;uniform vec4 uRect;uniform vec2 uSize;out vec2 uv;
void main(){int n=gl_VertexID;vec2 c=vec2(n==1||n==4||n==5?1.:0.,n==2||n==3||n==5?1.:0.);vec2 p=uRect.xy+c*uRect.zw;gl_Position=vec4(p/uSize*vec2(2.,-2.)+vec2(-1.,1.),0.,1.);uv=c;}`;
const FRAG=`#version 300 es
precision highp float;uniform sampler2D uTexture;uniform float uAlpha;in vec2 uv;out vec4 color;
void main(){color=texture(uTexture,uv)*uAlpha;}`;
export function createStarProjectorGpu(gl,{hidden=()=>false}={}){
 let program=null,vao=null,closed=false;const rows=new Map(PROJECTOR_IDS.map(id=>[id,{tex:null,signature:null,prepared:null,rect:null,alpha:1,uploads:0,samples:0}]));
 function park(){for(const r of rows.values()){if(r.tex)gl.deleteTexture(r.tex);r.tex=r.signature=r.prepared=r.rect=null;}}
 function dispose(){if(closed)return;closed=true;park();if(vao)gl.deleteVertexArray(vao);if(program)gl.deleteProgram(program);}
 try{
 program=createSceneProgram(gl,VERT,FRAG);vao=gl.createVertexArray();need(program&&vao,"original bounded GPU program");
 const loc=Object.fromEntries(["uRect","uSize","uTexture","uAlpha"].map(k=>[k,gl.getUniformLocation(program,k)]));need(Object.values(loc).every(Boolean),"source shader ABI");
 function prepare(commands,p){
  need(!closed&&!hidden()&&p?.length===4&&p.every(Number.isFinite)&&p[0]>0&&p[1]>0&&commands.length===2&&commands.every((c,i)=>c.key===PROJECTOR_IDS[i]),"exact ordered projector sources");
  for(const c of commands){
   const a=admitted.get(c),r=rows.get(c.key),crop=crops[c.key];need(a&&r&&a.canvas.width===crop[2]&&a.canvas.height===crop[3],"current bounded source");
   if(a.signature!==r.signature){
    const first=!r.tex;if(first){r.tex=gl.createTexture();need(r.tex,"source texture");}
    gl.activeTexture(gl.TEXTURE0);gl.bindTexture(gl.TEXTURE_2D,r.tex);
    if(first){for(const k of [gl.TEXTURE_MIN_FILTER,gl.TEXTURE_MAG_FILTER])gl.texParameteri(gl.TEXTURE_2D,k,gl.LINEAR);for(const k of [gl.TEXTURE_WRAP_S,gl.TEXTURE_WRAP_T])gl.texParameteri(gl.TEXTURE_2D,k,gl.CLAMP_TO_EDGE);}
    const keys=[gl.UNPACK_FLIP_Y_WEBGL,gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL,gl.UNPACK_ROW_LENGTH,gl.UNPACK_SKIP_PIXELS,gl.UNPACK_SKIP_ROWS],saved=keys.map(k=>gl.getParameter(k));
    try{gl.pixelStorei(keys[0],false);gl.pixelStorei(keys[1],true);for(const k of keys.slice(2))gl.pixelStorei(k,0);if(first)gl.texImage2D(gl.TEXTURE_2D,0,gl.RGBA8,gl.RGBA,gl.UNSIGNED_BYTE,a.canvas);else gl.texSubImage2D(gl.TEXTURE_2D,0,0,0,gl.RGBA,gl.UNSIGNED_BYTE,a.canvas);}
    finally{keys.forEach((k,i)=>gl.pixelStorei(k,saved[i]));}
    need(!gl.isContextLost()&&gl.getError()===gl.NO_ERROR,"exact bounded source transfer");r.signature=a.signature;r.uploads++;
   }
   const [x,y,w,h]=projectorCropBox(boxes[c.key],sizes[c.key],crop);r.rect=[p[2]+x*p[0],p[3]+y*p[1],w*p[0],h*p[1]];r.prepared=c;r.alpha=a.alpha;
  }return true;
 }
 function sample(c,w,h){const r=rows.get(c.key);need(!closed&&!hidden()&&r?.prepared===c&&r.tex&&r.rect,"current ordered source sample");gl.useProgram(program);gl.bindVertexArray(vao);gl.activeTexture(gl.TEXTURE0);gl.bindTexture(gl.TEXTURE_2D,r.tex);gl.uniform1i(loc.uTexture,0);gl.uniform1f(loc.uAlpha,r.alpha);gl.uniform2f(loc.uSize,w,h);gl.uniform4f(loc.uRect,...r.rect);gl.drawArrays(gl.TRIANGLES,0,6);need(!gl.isContextLost(),"original projector sample");r.samples++;}
 return F({prepare,sample,park,dispose,snapshot:()=>F(Object.fromEntries([...rows].map(([id,r])=>{const c=crops[id],n=c[2]*c[3];return [id,F({uploads:r.uploads,samples:r.samples,bytes:r.uploads*n*4,allocatedPixels:r.tex?n:0,preparedRevision:r.prepared?.revision??null})]})))});
 }catch(e){dispose();throw e;}
}
