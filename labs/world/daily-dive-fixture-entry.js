// Loopback-only test of the original Daily Dive DOM island on one native GPU canvas.
// Static authored plates and exact flight heading sprite only; no whole-world qualification.
import {mountNativeWorldUi} from './native-ui-bridge.js';
import {createPlayerHeading,headingFrame,playerBlink,FLIGHT_ATLAS} from './player-atlas.js';
import {createOrderedGpuBackend} from './gpu-packed-backend.js';
import {rectQuad} from './gpu-command-stream.js';
import {assertPhysicalGl} from './pixi-native-renderer-shapes.js';
const q=new URLSearchParams(location.search),correctnessOnly=q.get('correctnessOnly')==='1';
if(q.get('fixture')!=='1'||!['127.0.0.1','localhost','[::1]'].includes(location.hostname)||location.protocol!=='http:')throw Error('Loopback-only Daily Dive fixture');
const assert=(v,s)=>{if(!v)throw Error(s)},canvas=document.querySelector('canvas');
const ART={
 sky:['../assets/layered/sky.webp',1344,756,'89d1d7d6e8ba25e8a73052bad11d002be57f082e218da30ea29bf5a7821e2458'],
 'base-0':['base-0.webp',1990,276,'175653637141293cbd594b7236ef267de7fea0119053b67f222f82c6eb08aaf1'],
 'base-consolidated-0':['base-consolidated-0.webp',1997,1240,'9e59ed9db971ce8520e76303c9c9ef44200d59c557fcadc9f201efb9645af1b3'],
 'pond-0':['pond-0.webp',647,366,'a3ed2bce1a9f88876223cf6c95c4ebf17c9c366a21121aedd97607c1e764d364'],
 'pond-1':['pond-1.webp',255,391,'de6b19e1c61a4b9e6d6491a155677f6586d7222b3b67249213c11e9b1a38d74d'],
 'house-consolidated-1':['house-consolidated-1.webp',1156,817,'1d1e04c6f163a50a66638e02435770e0f17653b62ac00737431817693a101ca1'],
 'house-3':['house-3.webp',956,650,'86e9c2f7e845f7bc9c631dcdca47fa2d7f78b7e475ce9dedd2b28f8f681033b7'],
 'sofa-0':['sofa-0.webp',534,200,'b66004a172ef105c6df14874469a8a8e9a4404a628acdc73ff83fdb6cc7cba6a'],
 'table-consolidated-2':['table-consolidated-2.webp',1793,957,'7ce457cd2820383513842c34cdf34fd3faf6e18e0c05f60f4d81394563efd425'],
 'rails-0':['rails-0.webp',423,360,'b62d619fc3b5e0912131728b8fe89404e926d4fb8becb3ce6ed7f4e4b79bf061'],
 player:['player-compact.webp',1536,715,'d7d1c69c335ebcbf88492f5157c69a919bb04028404efef59608b16ce9994c4f']
};
async function sha(b){return [...new Uint8Array(await crypto.subtle.digest('SHA-256',b))].map(x=>x.toString(16).padStart(2,'0')).join('')}
async function bytes(p,h){const u=new URL(p,location.href);assert(u.origin===location.origin,'foreign fixture asset');const r=await fetch(u,{cache:'no-store'});assert(r.ok,'load '+p);const b=await r.arrayBuffer();assert(await sha(b)===h,'hash '+p);return b;}
async function im([p,w,h,d]){const u=URL.createObjectURL(new Blob([await bytes(p,d)],{type:'image/webp'})),i=new Image();try{i.src=u;await i.decode();assert(i.naturalWidth===w&&i.naturalHeight===h,'image dimensions '+p);return i;}finally{URL.revokeObjectURL(u)}}
async function start(){
 const map=JSON.parse(new TextDecoder().decode(await bytes('world.json','2e0d8ef969e028270e086a205462d98bf7541941ad2d9bb51c793958a4786aa0')));
 const masks=Object.fromEntries(await Promise.all(Object.entries(map.mailMasks).map(async([id,m])=>[id,new Uint8Array(await bytes(id+'-hit.bin',m.sha256))])));
 const images=Object.fromEntries(await Promise.all(Object.entries(ART).map(async([k,v])=>[k,await im(v)])));
 const sizes=Object.fromEntries(Object.entries(ART).map(([k,v])=>[k,v.slice(1,3)]));
 let unit,left,top;const geometry=()=>({unit,left,top});
 const reduced=matchMedia('(prefers-reduced-motion: reduce)');
 function layout(){
  const density=Math.min(devicePixelRatio,Math.sqrt(2100000/Math.max(1,innerWidth*innerHeight)));
  canvas.width=Math.max(1,Math.floor(innerWidth*density));canvas.height=Math.max(1,Math.floor(innerHeight*density));
  unit=Math.min((innerWidth-2*Math.min(26,Math.max(8,innerWidth*.012)))/1344,innerHeight/862);
  left=(innerWidth-1344*unit)/2;top=(innerHeight-756*unit)/2;
 }
 layout();
 const gl=canvas.getContext('webgl2',{alpha:false,antialias:false,depth:false,stencil:false,preserveDrawingBuffer:false,failIfMajorPerformanceCaveat:!correctnessOnly});
 let witness;try{witness={...assertPhysicalGl(gl),physicalCandidate:true};}catch(e){assert(correctnessOnly&&gl,'Hardware gate '+e);const ext=gl.getExtension('WEBGL_debug_renderer_info');witness={physicalCandidate:false,reason:String(e),renderer:gl.getParameter(ext?ext.UNMASKED_RENDERER_WEBGL:gl.RENDERER),vendor:gl.getParameter(ext?ext.UNMASKED_VENDOR_WEBGL:gl.VENDOR),version:gl.getParameter(gl.VERSION)};}
 let lost=false;const backend=createOrderedGpuBackend(canvas,images,sizes,{preflight:()=>({ok:true,gl,witness}),maxCommands:64,onLost:()=>{lost=true}});
 assert(backend.ok,'Native backend '+backend.reason);
 const initial=backend.snapshot(),heading=createPlayerHeading(),plateIds=['sky',...Object.values(map.painterBands).flatMap(s=>s.filter(x=>x.plate).map(x=>x.plate))];
 assert(plateIds.length===10&&plateIds.every(k=>sizes[k]),'Frozen plate order');
 function placed(id){if(id==='sky')return [0,0,1344,756];const [n,l,v,r,b]=map.layers.find(s=>s[0]===id);return [l/1.5-28,v/1.5-53,(r-l)/1.5,(b-v)/1.5]}
 const plates=plateIds.map(key=>({key,source:[0,0,...sizes[key]],quad:rectQuad(placed(key)),alpha:1,parentLocal:null}));
 let lastMouse=null,point=null,allowAvatar=false,clock=0,previous=null,paused=false,raf=0,serial=0,drawAvatar=false,events=[],samples=[],error=null;
 function locate(x,y){lastMouse={x,y};point=[(x-left)/unit,(y-top)/unit]}
 function move(e){if(e.pointerType!=='mouse')return;if(lastMouse)heading.steer(e.clientX-lastMouse.x,e.clientY-lastMouse.y);locate(e.clientX,e.clientY)}
 const ui=mountNativeWorldUi({map,masks,heading,clock:()=>clock,reduce:reduced,location:()=>lastMouse,move,resume:(x,y)=>{locate(x,y);events.push({type:'resume',x,y,now:performance.now(),serial});},geometry,
  resolveAsset:n=>new URL('../assets/'+n,location.href).href,
  releaseWorldInput:kind=>events.push({type:'release',kind,now:performance.now(),serial}),
  onOpenRequest:(kind,timestamp,mode)=>events.push({type:'request',kind,timestamp,mode,now:performance.now(),serial}),
  report:e=>events.push({...e,now:performance.now(),serial})});
 document.addEventListener('pointermove',e=>{if(!ui.blocked()&&!ui.contains(e.target))move(e)},{passive:true});
 canvas.addEventListener('click',e=>{if(!ui.blocked())ui.action([(e.clientX-left)/unit,(e.clientY-top)/unit],unit,e.timeStamp)});
 window.addEventListener('resize',()=>{layout();ui.resize();if(lastMouse)locate(lastMouse.x,lastMouse.y)});
 function frame(ms){
  raf=0;if(document.hidden||paused)return;
  try{
   const begin=performance.now(),gap=previous===null?null:ms-previous,dt=gap===null?0:gap/1000;previous=ms;clock+=Math.min(dt,.05);
   const state=ui.snapshot();if(!state.blocksScene)heading.step(dt,!reduced.matches);
   ui.flush(ms);
   const cmds=plates.slice();drawAvatar=!!point&&allowAvatar&&!ui.snapshot().blocksScene;
   if(drawAvatar){const a=FLIGHT_ATLAS,e=map.playerCompact.entries.headings[headingFrame(heading.angle,playerBlink(clock,!reduced.matches))],c=e.cell,[x,y]=e.offset;
    cmds.push({key:'player',source:c,quad:rectQuad([point[0]-a.anchorX+x*a.width/a.cellW,point[1]-a.anchorY+y*a.height/a.cellH,c[2]*a.width/a.cellW,c[3]*a.height/a.cellH]),alpha:1,parentLocal:null});}
   const dx=canvas.width/innerWidth,dy=canvas.height/innerHeight;
   assert(!lost&&backend.draw(cmds,[unit*dx,unit*dy,left*dx,top*dy],[[0,0,canvas.width,canvas.height]]),'native drawing failure');
   const stats=backend.snapshot();assert(stats.frames===++serial&&stats.lastCommands===cmds.length,'native submission count');
   for(const k of ['uploads','uploadedPixels','pages'])assert(stats[k]===initial[k],'immutable upload '+k);
   ui.setAvatarPresented(drawAvatar);
   const menu=ui.dailyMenu,guide=menu.querySelector('.dive-guide');
   samples.push({serial,ms,gap,work:performance.now()-begin,owner:ui.snapshot().owner,avatar:drawAvatar,guide:!!guide&&!guide.hidden,settled:menu.classList.contains('settled'),receding:menu.classList.contains('receding')});
   if(samples.length>6000)samples.shift();
  }catch(e){error=String(e);ui.setAvatarPresented(false);throw e;}
  raf=requestAnimationFrame(frame);
 }
 function wake(){if(!document.hidden&&!paused&&!raf){previous=null;raf=requestAnimationFrame(frame)}}
 document.addEventListener('visibilitychange',()=>{if(document.hidden){cancelAnimationFrame(raf);raf=0;previous=null;ui.setAvatarPresented(false)}else wake()});
 const menu=ui.dailyMenu,shadow=menu.getRootNode(),trigger=shadow.querySelector('.trigger');
 window.__diveFixture={ready:true,witness:{...witness,correctnessOnly,fixtureOnly:true,physicalPerformanceVerified:false},initial,plateIds,
  allowAvatar(v){allowAvatar=!!v;if(!v)ui.setAvatarPresented(false)},pause(v){paused=!!v;if(paused){cancelAnimationFrame(raf);raf=0;ui.setAvatarPresented(false)}else wake()},
  snapshot(){const guide=menu.querySelector('.dive-guide'),tip=guide&&!guide.hidden?new DOMPoint(15,-5).matrixTransform(guide.querySelector('.pointer-arrow path').getScreenCTM()):null;
   return {state:ui.snapshot(),serial,geometry:geometry(),point,lastMouse,drawAvatar,readyCursor:shadow.host.hasAttribute('data-native-avatar-presented'),realmMouse:document.documentElement.classList.contains('realm-mouse'),triggerCursor:getComputedStyle(trigger).cursor,menuCursor:getComputedStyle(menu).cursor,backdropCursor:getComputedStyle(menu,'::backdrop').cursor,guideVisible:!!tip,guideTip:tip?[tip.x,tip.y]:null,menuOpen:menu.open,settled:menu.classList.contains('settled'),receding:menu.classList.contains('receding'),titleReceding:trigger.hasAttribute('data-receding'),spray:menu.querySelector('.scene-spray').childElementCount,stats:backend.snapshot(),error};},
  samples:()=>samples.slice(),events:()=>events.slice(),closeMailbox:ui.closeMailbox,
  dispose(){paused=true;cancelAnimationFrame(raf);raf=0;ui.setAvatarPresented(false);backend.dispose();return backend.snapshot()}
 };
 canvas.dataset.ready='';wake();
}
start().catch(e=>{document.body.dataset.error=String(e);throw e});
