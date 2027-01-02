// Original western forest island: one resident body, one tiny moving cascade.
// The clean selected base-0 is separate from the immutable packed RAW sky.
import {OUTER_IDS as WEST_IDS,OUTER_SPECS,OUTER_PERIOD,outerDrift,paintOuterFlow,paintOuterHit,outerWorldTile} from "../../src/rooms/exterior/west-isle-motion.js";
import {EAST_ID,EAST_KEY,EAST_SPEC,EAST_SOURCES,EAST_BODY_DECODED,makeEastOwner,createEastGpu} from "./native-original-east-isle.js";
import {createNativeScenePlan} from "./native-scene-order.js";
import {createSceneProgram} from "../../src/engine/render/scene-v2/gpu-backend.js";
import {nextPaintTime} from "../../src/engine/animation/paint-scheduler.js";
const F=Object.freeze,need=(v,m)=>{if(!v)throw Error("Original outer isles: "+m);},eq=(a,b)=>JSON.stringify(a)===JSON.stringify(b);
export const OUTER_IDS=F([...WEST_IDS,EAST_ID]);
export const OUTER_CAP="native-original-west-isle",OUTER_SUFFIX="-west-east-isle",OUTER_PARENT="175653637141293cbd594b7236ef267de7fea0119053b67f222f82c6eb08aaf1",WEST_CLEAN="4a9e24d7e288032d15fedd862ce4dba73942bb1423e04a39fbedb8748f824129",OUTER_CLEAN="2a05a2a72aa77d6b481cc0a960e60dc524382334a359cc473cd5a6d4b4e305f5",OUTER_BYTES=848,OUTER_DEST="test/east-isle-variant/base-0.webp";
const WEST_SOURCES=F([{"name":"west-isle-body-source.png","bytes":58914,"sha256":"59cac7d0a474c4a2942eac4353c1f97ae2435b311e4893322cade605fbb4a87d","destination":"test/west-isle-variant/west-isle-body-source.png","dimensions":[290,240]},{"name":"west-isle-water-source.png","bytes":18586,"sha256":"198ea20210c497eca94ce2b65841a67e36ff229995b0ecdb2352822155260242","destination":"test/west-isle-variant/west-isle-water-source.png","dimensions":[38,394]}].map(x=>F({...x,dimensions:F(x.dimensions)})));
export const OUTER_SOURCES=F([...WEST_SOURCES,...EAST_SOURCES]);
const WEST_KEYS=F(WEST_IDS.flatMap(id=>[id+"-body",id+"-flow"]));export const OUTER_KEYS=F([...WEST_KEYS,EAST_KEY]);
const admitted=new WeakMap();
export function ownsOuter(c,rev,t,reduced){return admitted.has(c)&&OUTER_KEYS.includes(c.key)&&c.revision===rev&&c.state.time===t&&c.state.reduced===reduced&&Object.isFrozen(c.state);}
export function makeOuterMap(base){
 need(base.sakuraMotion&&base.starDialMotion&&base.labGearMotion&&base.cabinetDrawerMotion&&base.labIvyMotion&&!base.westIsleMotion&&!base.eastIsleMotion&&OUTER_IDS.every(id=>!base.boxes[id]),"exact composed predecessor");
 need(eq(base.captureMembers.filter(x=>OUTER_IDS.includes(x.id.replace(/^layered-/,""))),[{id:"layered-west-isle",z:10,order:126,originalBand:"base",capture:"base-0"},{id:"layered-east-isle",z:20,order:128,originalBand:"base",capture:"base-0"}]),"original capture authority");
 const m=structuredClone(base),slots=m.painterBands.base,n=slots.findIndex(c=>c.plate==="base-0");need(n===0&&slots[n+1]?.effect==="sky-city","original root ordering");
 m.westIsleMotion={native:"465a3e0416a4e32a55339a77a1b290f27d6ffcc1",captureRun:53256528687,parentPlateSha256:OUTER_PARENT,cleanPlateSha256:WEST_CLEAN,support:[0,0,132,239],bakedEastDecodedSHA256:"a6fcd6e14db88d61fe8495ccdea796574a848b1f3639414051b8680c2bbeddb3",sourceSHA256:WEST_SOURCES.map(s=>s.sha256),underOccupied:0,outsideSupport:0};
 m.eastIsleMotion={native:"465a3e0416a4e32a55339a77a1b290f27d6ffcc1",captureRun:53256528687,authorCaptureRun:53265722008,parentPlateSha256:WEST_CLEAN,cleanPlateSha256:OUTER_CLEAN,support:[1879,108,1990,276],sourceSHA256:EAST_SOURCES.map(s=>s.sha256),bodyDecodedSHA256:EAST_BODY_DECODED,underOccupied:0,outsideSupport:0};
 slots.splice(n+1,0,...OUTER_IDS.map(effect=>({effect})));
 OUTER_IDS.forEach((id,i)=>{const box=(id===EAST_ID?EAST_SPEC:OUTER_SPECS[id]).box;m.boxes[id]=[...box];m.effectSources.push({id:"layered-"+id,band:"base",z:(i+1)*10,order:126+i*2,box:[...box],visible:true,originallyHidden:false,axisAligned:true,nativeSmallMotion:id});});
 const old=structuredClone(m);delete old.westIsleMotion;delete old.eastIsleMotion;for(const id of OUTER_IDS)delete old.boxes[id];old.painterBands.base.splice(n+1,2);old.effectSources.splice(-2);need(eq(old,base),"exact original outer map reversal");return m;
}
export function reverseOuterMap(map){
 need(map.westIsleMotion?.cleanPlateSha256===WEST_CLEAN&&map.eastIsleMotion?.cleanPlateSha256===OUTER_CLEAN,"exact selected outer map");const old=structuredClone(map);need(eq(old.painterBands.base.slice(0,4),[{plate:"base-0"},{effect:"west-isle"},{effect:EAST_ID},{effect:"sky-city"}])&&eq(old.effectSources.slice(-2).map(x=>x.id),["layered-west-isle","layered-east-isle"]),"exact one original west painter slot");
 delete old.westIsleMotion;delete old.eastIsleMotion;for(const id of OUTER_IDS)delete old.boxes[id];old.painterBands.base.splice(1,2);old.effectSources.splice(-2);need(eq(makeOuterMap(old),map),"exact outer map reverse");return old;
}
function makeOwner(id,body,water){
 const spec=OUTER_SPECS[id],slot="effect:"+id,keys=[id+"-body",id+"-flow"],[,,w,h]=spec.box,[,,aw,ah]=spec.art;
 return F({create({slotKeys}){
  need(eq(slotKeys[id],[slot]),"one original island surface");
  const flow=new OffscreenCanvas(spec.flowGrid[2],spec.flowGrid[3]),g=flow.getContext("2d",{alpha:true,colorSpace:"srgb",willReadFrequently:true}),hitCanvas=document.createElement("canvas"),opaqueCanvas=new OffscreenCanvas(aw,ah);hitCanvas.width=w;hitCanvas.height=h;const hitCtx=hitCanvas.getContext("2d"),opaqueCtx=opaqueCanvas.getContext("2d");need(g&&hitCtx&&opaqueCtx,"bounded original source contexts");opaqueCtx.fillStyle="#fff";opaqueCtx.fillRect(0,0,aw,ah);const opaque=opaqueCanvas.transferToImageBitmap();opaqueCanvas.width=opaqueCanvas.height=1;
  let clock=null,t=0,at=-100,reduced=false,serial=0,pose=null,next=null,paints=0,signature=null,hitSig=null,hitPixels=null,closed=false;
  function nextTime(c){return t+(clock&&!c.reduced&&!reduced?c.t-clock.t:clock?0:c.reduced?0:c.t);}
  function advance({clock:c}){need(!closed&&c.visible&&(!clock||c.revision>clock.revision),"shared clock");t=nextTime(c);clock=c;reduced=c.reduced;}
  function hit(route,p){
   if(closed||route!==id||!p?.point||!pose)return null;const [x,y]=spec.box,cssW=w;
   if(p.point[0]<x||p.point[0]>x+cssW||p.point[1]<y||p.point[1]>y+h)return null;
   const u=(p.point[0]-x-cssW/2)/w+.5,v=(p.point[1]-y-h/2)/h+.5;
   if(u<0||u>1||v<0||v>1)return null;
   if(hitSig!==signature){paintOuterHit(hitCtx,spec,water,pose.t,pose.age,opaque);hitPixels=hitCtx.getImageData(0,0,w,h).data;hitSig=signature;}
   const px=Math.floor(u*w),py=Math.floor(v*h);
   for(let yy=Math.max(0,py-3);yy<Math.min(h,py+4);yy++)for(let xx=Math.max(0,px-3);xx<Math.min(w,px+4);xx++)if(hitPixels[(yy*w+xx)*4+3]>20)return id;
   return null;
  }
  function activate(route,target,p,ctx){if(ctx.clock.reduced||target!==id||hit(route,p)!==id)return false;at=nextTime(ctx.clock);serial++;next=null;return true;}
  function snapshot(ctx){
   need(clock?.revision===ctx.clock.revision,"shared source frame");const age=t-at,stamp=ctx.paintMs;
   if(!pose||!reduced&&(age<2.6||next===null||Number.isFinite(stamp)&&stamp+.4>=next)){
    pose=F({t,age,drift:outerDrift(spec,t,age)});next=Number.isFinite(stamp)?nextPaintTime(0,OUTER_PERIOD,stamp):null;const sig=JSON.stringify([pose.t,pose.age]);if(sig!==signature){paintOuterFlow(g,spec,water,pose.t);signature=sig;paints++;}
   }
   const state=F({time:clock.t,reduced:clock.reduced,age,serial,pose,paintCount:paints,signature});
   const commands=F(keys.map((key,i)=>{const c=F({kind:OUTER_CAP,key,revision:clock.revision,state});admitted.set(c,F({source:i?flow:body,signature:i?signature:"resident-original-body",box:F(outerWorldTile(spec,i?"flow":"body",pose.drift)),clip:spec.box}));return c;}));
   return F({slots:F({[slot]:F({commands})}),state});
  }return F({initialize:advance,advance,hit,activate,snapshot,wantsFrame:()=>!reduced,parkTransientEffects(){next=null;},dispose(){closed=true;flow.width=flow.height=hitCanvas.width=hitCanvas.height=1;opaque.close();hitPixels=null;}});
 }});
}
export function extendNativeOuterAssembly(base,map,sources){
 need(base.fixture?.id.endsWith("-sakura-isle")&&map.westIsleMotion?.cleanPlateSha256===WEST_CLEAN&&map.eastIsleMotion?.cleanPlateSha256===OUTER_CLEAN&&OUTER_IDS.every(id=>!base.effects[id])&&sources?.length===4&&sources.every((s,i)=>eq([s.width,s.height],OUTER_SOURCES[i].dimensions)),"exact source extension");reverseOuterMap(map);
 const slots=OUTER_IDS.map(id=>"effect:"+id),selected=new Set([...base.fixture.slotKeys,...slots]),keys=createNativeScenePlan(map).filter(s=>selected.has(s.key)).map(s=>s.key),i=keys.indexOf(slots[0]);need(eq(keys.slice(i-1,i+3),["plate:base-0",...slots,"effect:sky-city"]),"original west→city painter order");
 const effects={...base.effects},routes={...base.routes},owners={...base.owners};OUTER_IDS.forEach((id,i)=>{effects[id]=F({owner:id,requires:F([OUTER_CAP]),maxCommands:id===EAST_ID?1:2,assetKeys:F(["worldMap"])});routes[id]=F({owner:id,assetKeys:F(["worldMap"])});owners[id]=id===EAST_ID?makeEastOwner(sources[i*2],sources[i*2+1],OUTER_CAP,admitted):makeOwner(id,sources[i*2],sources[i*2+1]);});
 const routeOrder=[...base.fixture.routes];routeOrder.splice(routeOrder.indexOf("city")+1,0,...OUTER_IDS);
 return F({...base,fixture:F({...base.fixture,id:base.fixture.id+OUTER_SUFFIX,effects:F([...base.fixture.effects,...OUTER_IDS]),routes:F(routeOrder),slotKeys:F(keys),excludedSlotKeys:F(base.fixture.excludedSlotKeys.filter(k=>!slots.includes(k)))}),effects:F(effects),routes:F(routes),owners:F(owners),capabilities:F([...base.capabilities,OUTER_CAP]),maxCommands:base.maxCommands+3});
}
const VERT=`#version 300 es
precision highp float;uniform vec4 uRect,uUV;uniform vec2 uSize;out vec2 uv;
void main(){int n=gl_VertexID;vec2 c=vec2(n==1||n==4||n==5?1.:0.,n==2||n==3||n==5?1.:0.);vec2 p=uRect.xy+c*uRect.zw;gl_Position=vec4(p/uSize*vec2(2.,-2.)+vec2(-1.,1.),0.,1.);uv=uUV.xy+c*uUV.zw;}`;
const FRAG=`#version 300 es
precision highp float;uniform sampler2D uTexture;uniform float uBias;in vec2 uv;out vec4 color;
void main(){color=texture(uTexture,uv,uBias);}`;
function mipPixels(w,h){let n=0;while(w>1||h>1){w=Math.max(1,w>>1);h=Math.max(1,h>>1);n+=w*h;}return n;}
export function createOuterIslesGpu(gl,{hidden=()=>false}={}){
 let program=null,vao=null,east=null,closed=false;const sizes=F(Object.fromEntries(WEST_IDS.flatMap(id=>[[id+"-body",OUTER_SPECS[id].bodyGrid.slice(2)],[id+"-flow",OUTER_SPECS[id].flowGrid.slice(2)]]))),rows=new Map(WEST_KEYS.map(k=>[k,{tex:null,signature:null,prepared:null,rect:null,uv:null,uploads:0,samples:0}]));
 function park(){east?.park();for(const r of rows.values()){if(r.tex)gl.deleteTexture(r.tex);r.tex=r.signature=r.prepared=r.rect=r.uv=null;}}
 function dispose(){if(closed)return;closed=true;park();east?.dispose();east=null;if(vao)gl.deleteVertexArray(vao);if(program)gl.deleteProgram(program);}
 try{
 east=createEastGpu(gl,{hidden});program=createSceneProgram(gl,VERT,FRAG);vao=gl.createVertexArray();need(program&&vao,"bounded original GPU source");const loc=Object.fromEntries(["uRect","uUV","uSize","uTexture","uBias"].map(k=>[k,gl.getUniformLocation(program,k)]));need(Object.values(loc).every(Boolean),"source shader ABI");
 function prepare(commands,p){
  need(!closed&&!hidden()&&p?.length===4&&p.every(Number.isFinite)&&p[0]>0&&p[1]>0&&commands.length===3&&commands.every((c,i)=>c.key===OUTER_KEYS[i]),"exact ordered original island parts");
  for(const c of commands){
   const a=admitted.get(c);if(c.key===EAST_KEY){need(east.prepare(c,a,p),"authored east FBO");continue;}const r=rows.get(c.key),size=sizes[c.key];need(a&&r&&eq([a.source.width,a.source.height],size),"current bounded source");
   if(a.signature!==r.signature){
    const first=!r.tex;if(first){r.tex=gl.createTexture();need(r.tex,"original tile texture");}
    gl.activeTexture(gl.TEXTURE0);gl.bindTexture(gl.TEXTURE_2D,r.tex);
    if(first){gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_MIN_FILTER,c.key.endsWith("-body")?gl.LINEAR_MIPMAP_LINEAR:gl.LINEAR);gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_MAG_FILTER,gl.LINEAR);for(const k of [gl.TEXTURE_WRAP_S,gl.TEXTURE_WRAP_T])gl.texParameteri(gl.TEXTURE_2D,k,gl.CLAMP_TO_EDGE);}
    const keys=[gl.UNPACK_FLIP_Y_WEBGL,gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL,gl.UNPACK_ROW_LENGTH,gl.UNPACK_SKIP_PIXELS,gl.UNPACK_SKIP_ROWS],saved=keys.map(k=>gl.getParameter(k));
    try{gl.pixelStorei(keys[0],false);gl.pixelStorei(keys[1],true);for(const k of keys.slice(2))gl.pixelStorei(k,0);if(first)gl.texImage2D(gl.TEXTURE_2D,0,gl.RGBA8,gl.RGBA,gl.UNSIGNED_BYTE,a.source);else gl.texSubImage2D(gl.TEXTURE_2D,0,0,0,gl.RGBA,gl.UNSIGNED_BYTE,a.source);}
    finally{keys.forEach((k,i)=>gl.pixelStorei(k,saved[i]));}
    if(first&&c.key.endsWith("-body"))gl.generateMipmap(gl.TEXTURE_2D);
    need(!gl.isContextLost()&&gl.getError()===gl.NO_ERROR,"exact bounded source transfer");r.signature=a.signature;r.uploads++;
   }
   // Parent crop matches original native visual source; preserve UV across
   // clipping rather than resample whole raster. No extra canvas or scissor.
   const [x,y,w,h]=a.box,[bx,by,bw,bh]=a.clip,l=Math.max(x,bx),t=Math.max(y,by),rr=Math.min(x+w,bx+bw),b=Math.min(y+h,by+bh);
   need(rr>l&&b>t,"original retained part within host");r.rect=[p[2]+l*p[0],p[3]+t*p[1],(rr-l)*p[0],(b-t)*p[1]];r.uv=[(l-x)/w,(t-y)/h,(rr-l)/w,(b-t)/h];r.prepared=c;
  }return true;
 }
 function sample(c,w,h){if(c.key===EAST_KEY)return east.sample(c,w,h);const r=rows.get(c.key);need(!closed&&!hidden()&&r?.prepared===c&&r.tex&&r.rect,"current ordered source sample");gl.useProgram(program);gl.bindVertexArray(vao);gl.activeTexture(gl.TEXTURE0);gl.bindTexture(gl.TEXTURE_2D,r.tex);gl.uniform1i(loc.uTexture,0);gl.uniform1f(loc.uBias,c.key.endsWith("-body")?-.75:0);gl.uniform2f(loc.uSize,w,h);gl.uniform4f(loc.uRect,...r.rect);gl.uniform4f(loc.uUV,...r.uv);gl.drawArrays(gl.TRIANGLES,0,6);need(!gl.isContextLost(),"original source sample");r.samples++;}
 return F({prepare,sample,park,dispose,passCount:()=>east.passCount(),eastSnapshot:()=>east.snapshot(),snapshot:()=>F(Object.fromEntries([...rows].map(([k,r])=>{const n=sizes[k][0]*sizes[k][1];return [k,F({uploads:r.uploads,samples:r.samples,bytes:r.uploads*n*4,allocatedPixels:r.tex?n+(k.endsWith("-body")?mipPixels(...sizes[k]):0):0,mipPixels:r.tex&&k.endsWith("-body")?mipPixels(...sizes[k]):0,preparedRevision:r.prepared?.revision??null})]})))});
 }catch(e){dispose();throw e;}
}
