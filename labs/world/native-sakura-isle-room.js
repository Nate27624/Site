// Original retained sakura island: one static body transfer, one tiny active
// flow tile at the original compact distant-isle cadence, same scene buffer.
import {SAKURA_BOX,SAKURA_BODY_GRID,SAKURA_FLOW_GRID,SAKURA_PERIOD,sakuraDrift,sakuraWorldTile,paintSakuraFlow,paintSakuraHit} from "../../src/rooms/exterior/sakura-isle-motion.js";
import {createNativeScenePlan} from "./native-scene-order.js";
import {createSceneProgram} from "../../src/engine/render/scene-v2/gpu-backend.js";
import {nextPaintTime} from "../../src/engine/animation/paint-scheduler.js";
const F=Object.freeze,need=(ok,m)=>{if(!ok)throw Error("Original sakura isle: "+m);},eq=(a,b)=>JSON.stringify(a)===JSON.stringify(b);
export const SAKURA_ID="sakura-isle",SAKURA_CAP="native-original-sakura-isle",SAKURA_SUFFIX="-sakura-isle";
export const SAKURA_PARENT="9e59ed9db971ce8520e76303c9c9ef44200d59c557fcadc9f201efb9645af1b3",SAKURA_CLEAN="aef1f7d3c17f9ee72d7b25748dde2f808e661f6b25db85d38a9d4c7109dcef05",SAKURA_BYTES=2178010,SAKURA_DEST="test/sakura-variant/base-consolidated-0.webp";
export const SAKURA_SOURCES=F([{destination:"test/sakura-variant/sakura-body-source.png",bytes:47853,sha256:"950304c527eced65f3451c6596139ee2bb1227ab52c4a812b35040bb7da492c7",dimensions:F([242,228])},{destination:"test/sakura-variant/sakura-water-source.png",bytes:9199,sha256:"04f54bd055a8a88ed0eefd44f2cad44e794b4180a3755f1c22a02afaf19cfbb8",dimensions:F([32,184])}].map(F));
export const SAKURA_KEYS=F(["sakura-body","sakura-flow"]);
const admitted=new WeakMap();
export function ownsSakura(c,rev,t,reduced){return admitted.has(c)&&SAKURA_KEYS.includes(c.key)&&c.revision===rev&&c.state.time===t&&c.state.reduced===reduced&&Object.isFrozen(c.state);}
export function makeSakuraMap(base){
 need(base.starProjectorMotion&&base.studyVaultMotion?.parentPlateSha256===SAKURA_PARENT&&!base.sakuraMotion&&!base.boxes[SAKURA_ID]&&eq(base.captureMembers.find(x=>x.id==="layered-sakura-isle"),{id:"layered-sakura-isle",z:40,order:129,originalBand:"base",capture:"base-1"}),"exact authored predecessor");
 const map=structuredClone(base),slots=map.painterBands.base,i=slots.findIndex(x=>x.plate==="base-consolidated-0");
 need(i>0&&slots[i-1]?.effect==="sky-city","original city→island→consolidated base order");
 map.sakuraMotion={native:"465a3e0416a4e32a55339a77a1b290f27d6ffcc1",captureRun:53251728751,parentPlateSha256:SAKURA_PARENT,cleanPlateSha256:SAKURA_CLEAN,cleanPlateRect:[1821,919,1982,1141],vaultOverlap:0,dishOverlap:0,bodySHA256:SAKURA_SOURCES[0].sha256,waterSHA256:SAKURA_SOURCES[1].sha256};
 map.boxes[SAKURA_ID]=[...SAKURA_BOX];slots.splice(i,0,{effect:SAKURA_ID});map.effectSources.push({id:"layered-sakura-isle",band:"base",z:40,order:129,box:[...SAKURA_BOX],visible:true,originallyHidden:false,axisAligned:true,nativeSmallMotion:SAKURA_ID});
 const old=structuredClone(map);delete old.sakuraMotion;delete old.boxes[SAKURA_ID];old.painterBands.base.splice(i,1);old.effectSources.pop();need(eq(old,base),"exact disjoint source reversal");return map;
}
export function reverseSakuraMap(map){
 need(map.sakuraMotion?.cleanPlateSha256===SAKURA_CLEAN,"exact selected island map");const old=structuredClone(map),slots=old.painterBands.base,i=slots.findIndex(x=>x.effect===SAKURA_ID);need(i>0&&slots[i-1]?.effect==="sky-city"&&slots[i+1]?.plate==="base-consolidated-0"&&old.effectSources.at(-1)?.id==="layered-sakura-isle","exact owner order");delete old.sakuraMotion;delete old.boxes[SAKURA_ID];slots.splice(i,1);old.effectSources.pop();need(eq(makeSakuraMap(old),map),"exact source map reverse");return old;
}
export function extendNativeSakuraAssembly(base,map,sources){
 need((base.fixture?.id.endsWith("-star-projector")&&!map.starDialMotion||base.fixture?.id.endsWith("-star-projector-cabinet-drawers-lab-gear-cels-star-dial")&&map.starDialMotion&&map.labGearMotion&&map.cabinetDrawerMotion||base.fixture?.id.endsWith("-star-projector-cabinet-drawers-lab-gear-cels-workshop-ivy-star-dial")&&map.starDialMotion&&map.labGearMotion&&map.cabinetDrawerMotion&&map.labIvyMotion)&&map.sakuraMotion?.cleanPlateSha256===SAKURA_CLEAN&&!base.effects[SAKURA_ID]&&sources?.length===2&&sources.every((s,i)=>eq([s.width,s.height],SAKURA_SOURCES[i].dimensions)),"exact source extension");
 reverseSakuraMap(map);
 const slot="effect:"+SAKURA_ID,selected=new Set([...base.fixture.slotKeys,slot]),keys=createNativeScenePlan(map).filter(s=>selected.has(s.key)).map(s=>s.key),i=keys.indexOf(slot);need(eq(keys.slice(i-1,i+2),["effect:sky-city",slot,"plate:base-consolidated-0"]),"source order");
 const [body,water]=sources;
 const owner=F({create({slotKeys}){
  need(eq(slotKeys[SAKURA_ID],[slot]),"one original island surface");
  const flow=new OffscreenCanvas(SAKURA_FLOW_GRID[2],SAKURA_FLOW_GRID[3]),g=flow.getContext("2d",{alpha:true,colorSpace:"srgb",willReadFrequently:true}),hitCanvas=document.createElement("canvas"),opaqueCanvas=new OffscreenCanvas(140,182);hitCanvas.width=119;hitCanvas.height=154;const hitCtx=hitCanvas.getContext("2d"),opaqueCtx=opaqueCanvas.getContext("2d");need(g&&hitCtx&&opaqueCtx,"bounded original source contexts");opaqueCtx.fillStyle="#fff";opaqueCtx.fillRect(0,0,140,182);const opaque=opaqueCanvas.transferToImageBitmap();opaqueCanvas.width=opaqueCanvas.height=1;
  let clock=null,t=0,at=-100,reduced=false,serial=0,pose=null,next=null,paints=0,signature=null,hitSig=null,hitPixels=null,closed=false;
  function nextTime(c){return t+(clock&&!c.reduced&&!reduced?c.t-clock.t:clock?0:c.reduced?0:c.t);}
  function advance({clock:c}){need(!closed&&c.visible&&(!clock||c.revision>clock.revision),"shared clock");t=nextTime(c);clock=c;reduced=c.reduced;}
  function hit(route,p){
   if(closed||route!==SAKURA_ID||!p?.point||!pose)return null;
   const [x,y,w,h]=SAKURA_BOX,u=(p.point[0]-x-w/2)/w+.5,v=(p.point[1]-y-h/2)/h+.5;
   if(u<0||u>1||v<0||v>1)return null;
   if(hitSig!==signature){paintSakuraHit(hitCtx,water,pose.t,pose.age,opaque);hitPixels=hitCtx.getImageData(0,0,119,154).data;hitSig=signature;}
   const px=Math.floor(u*w),py=Math.floor(v*h);
   for(let yy=Math.max(0,py-3);yy<Math.min(h,py+4);yy++)for(let xx=Math.max(0,px-3);xx<Math.min(w,px+4);xx++)if(hitPixels[(yy*w+xx)*4+3]>20)return SAKURA_ID;
   return null;
  }
  function activate(route,id,p,ctx){if(ctx.clock.reduced||id!==SAKURA_ID||hit(route,p)!==id)return false;at=nextTime(ctx.clock);serial++;next=null;return true;}
  function snapshot(ctx){
   need(clock?.revision===ctx.clock.revision,"shared source frame");const age=t-at,stamp=ctx.paintMs;
   if(!pose||!reduced&&(age<2.6||next===null||Number.isFinite(stamp)&&stamp+.4>=next)){
    pose=F({t,age,drift:sakuraDrift(t,age)});next=Number.isFinite(stamp)?nextPaintTime(0,SAKURA_PERIOD,stamp):null;const sig=JSON.stringify([pose.t,pose.age]);
    if(sig!==signature){paintSakuraFlow(g,water,pose.t);signature=sig;paints++;}
   }
   const state=F({time:clock.t,reduced:clock.reduced,age,serial,pose,paintCount:paints,signature});
   const commands=F(SAKURA_KEYS.map(key=>{const c=F({kind:SAKURA_CAP,key,revision:clock.revision,state});admitted.set(c,F({source:key==="sakura-body"?body:flow,signature:key==="sakura-body"?"resident-original-body":signature,box:F(sakuraWorldTile(key,pose.drift))}));return c;}));
   return F({slots:F({[slot]:F({commands})}),state});
  }
  return F({initialize:advance,advance,hit,activate,snapshot,wantsFrame:()=>!reduced,parkTransientEffects(){next=null;},dispose(){closed=true;flow.width=flow.height=hitCanvas.width=hitCanvas.height=1;opaque.close();hitPixels=null;}});
 }});
 const routes=[...base.fixture.routes];routes.splice(routes.indexOf("city"),0,SAKURA_ID);
 return F({...base,fixture:F({...base.fixture,id:base.fixture.id+SAKURA_SUFFIX,effects:F([...base.fixture.effects,SAKURA_ID]),routes:F(routes),slotKeys:F(keys),excludedSlotKeys:F(base.fixture.excludedSlotKeys.filter(k=>k!==slot))}),effects:F({...base.effects,[SAKURA_ID]:F({owner:SAKURA_ID,requires:F([SAKURA_CAP]),maxCommands:2,assetKeys:F(["worldMap"])})}),routes:F({...base.routes,[SAKURA_ID]:F({owner:SAKURA_ID,assetKeys:F(["worldMap"])})}),owners:F({...base.owners,[SAKURA_ID]:owner}),capabilities:F([...base.capabilities,SAKURA_CAP]),maxCommands:base.maxCommands+2});
}
const VERT=`#version 300 es
precision highp float;uniform vec4 uRect,uUV;uniform vec2 uSize;out vec2 uv;
void main(){int n=gl_VertexID;vec2 c=vec2(n==1||n==4||n==5?1.:0.,n==2||n==3||n==5?1.:0.);vec2 p=uRect.xy+c*uRect.zw;gl_Position=vec4(p/uSize*vec2(2.,-2.)+vec2(-1.,1.),0.,1.);uv=uUV.xy+c*uUV.zw;}`;
const FRAG=`#version 300 es
precision highp float;uniform sampler2D uTexture;in vec2 uv;out vec4 color;
void main(){color=texture(uTexture,uv);}`;
export function createSakuraGpu(gl,{hidden=()=>false}={}){
 let program=null,vao=null,closed=false;const sizes=F({"sakura-body":[242,228],"sakura-flow":[20,87]}),rows=new Map(SAKURA_KEYS.map(k=>[k,{tex:null,signature:null,prepared:null,rect:null,uv:null,uploads:0,samples:0}]));
 function park(){for(const [key,r] of rows){r.prepared=r.rect=r.uv=null;if(key==="sakura-body")continue;if(r.tex)gl.deleteTexture(r.tex);r.tex=r.signature=null;}}
 function dispose(){if(closed)return;closed=true;park();const body=rows.get("sakura-body");if(body.tex)gl.deleteTexture(body.tex);body.tex=body.signature=null;if(vao)gl.deleteVertexArray(vao);if(program)gl.deleteProgram(program);}
 try{
 program=createSceneProgram(gl,VERT,FRAG);vao=gl.createVertexArray();need(program&&vao,"bounded original GPU source");const loc=Object.fromEntries(["uRect","uUV","uSize","uTexture"].map(k=>[k,gl.getUniformLocation(program,k)]));need(Object.values(loc).every(Boolean),"source shader ABI");
 function prepare(commands,p){
  need(!closed&&!hidden()&&p?.length===4&&p.every(Number.isFinite)&&p[0]>0&&p[1]>0&&commands.length===2&&commands.every((c,i)=>c.key===SAKURA_KEYS[i]),"exact ordered original island parts");
  for(const c of commands){
   const a=admitted.get(c),r=rows.get(c.key),size=sizes[c.key];need(a&&r&&eq([a.source.width,a.source.height],size),"current bounded source");
   if(a.signature!==r.signature){
    const first=!r.tex;if(first){r.tex=gl.createTexture();need(r.tex,"original tile texture");}
    gl.activeTexture(gl.TEXTURE0);gl.bindTexture(gl.TEXTURE_2D,r.tex);
    if(first){gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_MIN_FILTER,c.key==="sakura-body"?gl.LINEAR_MIPMAP_LINEAR:gl.LINEAR);gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_MAG_FILTER,gl.LINEAR);for(const k of [gl.TEXTURE_WRAP_S,gl.TEXTURE_WRAP_T])gl.texParameteri(gl.TEXTURE_2D,k,gl.CLAMP_TO_EDGE);}
    const keys=[gl.UNPACK_FLIP_Y_WEBGL,gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL,gl.UNPACK_ROW_LENGTH,gl.UNPACK_SKIP_PIXELS,gl.UNPACK_SKIP_ROWS],saved=keys.map(k=>gl.getParameter(k));
    try{gl.pixelStorei(keys[0],false);gl.pixelStorei(keys[1],true);for(const k of keys.slice(2))gl.pixelStorei(k,0);if(first)gl.texImage2D(gl.TEXTURE_2D,0,gl.RGBA8,gl.RGBA,gl.UNSIGNED_BYTE,a.source);else gl.texSubImage2D(gl.TEXTURE_2D,0,0,0,gl.RGBA,gl.UNSIGNED_BYTE,a.source);}
    finally{keys.forEach((k,i)=>gl.pixelStorei(k,saved[i]));}
    if(first&&c.key==="sakura-body")gl.generateMipmap(gl.TEXTURE_2D);
    need(!gl.isContextLost()&&gl.getError()===gl.NO_ERROR,"exact bounded source transfer");r.signature=a.signature;r.uploads++;
   }
   // Parent crop matches original native visual source; preserve UV across
   // clipping rather than resample whole raster. No extra canvas or scissor.
   const [x,y,w,h]=a.box,[bx,by,bw,bh]=SAKURA_BOX,l=Math.max(x,bx),t=Math.max(y,by),rr=Math.min(x+w,bx+bw),b=Math.min(y+h,by+bh);
   need(rr>l&&b>t,"original retained part within host");r.rect=[p[2]+l*p[0],p[3]+t*p[1],(rr-l)*p[0],(b-t)*p[1]];r.uv=[(l-x)/w,(t-y)/h,(rr-l)/w,(b-t)/h];r.prepared=c;
  }return true;
 }
 function sample(c,w,h){const r=rows.get(c.key);need(!closed&&!hidden()&&r?.prepared===c&&r.tex&&r.rect,"current ordered source sample");gl.useProgram(program);gl.bindVertexArray(vao);gl.activeTexture(gl.TEXTURE0);gl.bindTexture(gl.TEXTURE_2D,r.tex);gl.uniform1i(loc.uTexture,0);gl.uniform2f(loc.uSize,w,h);gl.uniform4f(loc.uRect,...r.rect);gl.uniform4f(loc.uUV,...r.uv);gl.drawArrays(gl.TRIANGLES,0,6);need(!gl.isContextLost(),"original source sample");r.samples++;}
 return F({prepare,sample,park,dispose,snapshot:()=>F(Object.fromEntries([...rows].map(([k,r])=>{const n=sizes[k][0]*sizes[k][1];return [k,F({uploads:r.uploads,samples:r.samples,bytes:r.uploads*n*4,allocatedPixels:r.tex?n+(k==="sakura-body"?18323:0):0,mipPixels:r.tex&&k==="sakura-body"?18323:0,preparedRevision:r.prepared?.revision??null})]})))});
 }catch(e){dispose();throw e;}
}
