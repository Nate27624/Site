import {requestSceneFrame,cancelSceneFrame} from '../../engine/animation/frame-dispatcher.js';
import { SCENE_WIDTH,SCENE_HEIGHT } from "../../engine/core/scene-space.js";

// Authored disc-loading, remote and bowling handoff. Seating owns the player
// position; this controller only animates the props and TV state.
export function createWiiInteraction({stage,cursor,stageRect,animate,getSeat,compressBeanbag}) {
 const W=SCENE_WIDTH,H=SCENE_HEIGHT;
const wiiRemote=document.createElementNS('http://www.w3.org/2000/svg','svg');
wiiRemote.classList.add('wii-remote');wiiRemote.setAttribute('viewBox','0 0 35 36');
wiiRemote.setAttribute('aria-hidden','true');wiiRemote.style.cssText='position:absolute;left:0;top:0;width:35px;height:36px;overflow:visible;pointer-events:none;z-index:5';
wiiRemote.hidden=true;wiiRemote.style.display='none';
wiiRemote.innerHTML=`<g class="wii-swing">
 <path d="M8 24Q2 25-2 19" fill="none" stroke="#1b1724" stroke-width="2.1" stroke-linecap="round"/>
 <g transform="translate(-4 16) rotate(-36)">
  <path d="M-2 9Q-8 12-5 15" fill="none" stroke="#b5b3c8" stroke-width=".75"/>
  <rect x="-3.3" y="-8.5" width="6.6" height="18" rx="2" fill="#fbfaff" stroke="#423c5a" stroke-width="1"/>
  <path d="M-.1-6v3m-1.5-1.5h3" stroke="#636080" stroke-width="1" stroke-linecap="round"/>
  <circle cy="-1.4" r=".76" fill="#8194ad"/><circle cy="4.8" r=".61" fill="#7e7298"/>
  <circle cx="-1.55" cy="7.1" r=".63" fill="#20a5ff"/>
  <path d="M-4.6 2Q-3.9 .9-2.9 1.3L-1.6 2.8Q-.4 3.7-1 4.8Q-1.6 6.1-3.6 6.2Q-5.8 6-5.6 3.9Z" fill="#fffbed" stroke="#38253d" stroke-width="1"/>
 </g>
 </g>`;
cursor.append(wiiRemote);
const wiiDisc=document.createElementNS('http://www.w3.org/2000/svg','svg');
wiiDisc.classList.add('wii-disc');wiiDisc.setAttribute('viewBox','0 0 35 36');
wiiDisc.setAttribute('aria-hidden','true');
wiiDisc.style.cssText='display:none;position:absolute;left:0;top:0;width:35px;height:36px;overflow:visible;pointer-events:none;z-index:5';
wiiDisc.innerHTML=`<path class="disc-arm" fill="none" stroke="#201728" stroke-width="2.1" stroke-linecap="round"/>
 <g class="disc-hand">
  <path fill="#fff9e9" stroke="#33263f" stroke-width=".85" d="M3-.7Q4-2 5-1L6.3.7Q6.8 1.9 5.6 2.2L3.2 2.1Q2.2 1.3 3-.7Z"/>
  <g class="disc-platter" transform="rotate(-16)">
   <ellipse rx="5.5" ry="2.65" fill="#d9dcf8" stroke="#625175" stroke-width=".75"/>
   <path d="M-3.8.9Q-1.7-1.5 1.8-1.9M1.4 1.7L4.1.8" fill="none" stroke="#f6fffa" stroke-width=".75"/>
   <ellipse rx="1.13" ry=".58" fill="#8f82ac"/>
  </g>
 </g>
 <g class="disc-ready" opacity="0" transform="translate(6 14)">
  <ellipse rx="6.3" ry="2.4" fill="#77cfff" opacity=".28"/>
  <path d="M-3.2 0L3.2-1.2" stroke="#a9ebff" stroke-width="1.45" stroke-linecap="round"/>
 </g>`;
cursor.append(wiiDisc);
const discArm=wiiDisc.querySelector('.disc-arm'),discHand=wiiDisc.querySelector('.disc-hand'),
 discPlatter=wiiDisc.querySelector('.disc-platter'),discReady=wiiDisc.querySelector('.disc-ready');
let wiiLoadFrame=0;
function clearWiiLoad(){
 cancelSceneFrame(wiiLoadFrame);wiiLoadFrame=0;
 if(stage.dataset.wiiLoading){
  delete stage.dataset.wiiLoading;
  wiiDisc.style.display='none';cursor.style.translate='';
 }
}
function bootWii(now){
 if(stage.wiiBootAt!=null)return;
 stage.wiiBootAt=now;stage.wiiStartedAt=now+1380;
 stage.dispatchEvent(new Event('lounge-wii-change'));
}
function setWii(playing){
 if((stage.dataset.loungeWii==='playing')===playing&&stage.wiiBootAt==null)return;
 stage.dataset.loungeWii=playing?'playing':'idle';
 wiiRemote.style.display=playing?'':'none';wiiRemote.hidden=!playing;
 if(playing){
  const now=performance.now();
  if(stage.wiiBootAt==null||!animate()){stage.wiiBootAt=null;stage.wiiStartedAt=now}
  cursor.style.setProperty('--wii-wait',Math.max(0,stage.wiiStartedAt-now)+'ms');
 }else{
  stage.wiiBootAt=null;
  cursor.style.removeProperty('--wii-wait');
 }
 stage.dispatchEvent(new Event('lounge-wii-change'));
}
function startWiiLoad(from,place){
 const settle=()=>{
  clearWiiLoad();
  cursor.dataset.seat='seated';cursor.dataset.wii='playing';setWii(true);compressBeanbag();
 };
 if(!animate()){settle();return}
 const base=cursor.getBoundingClientRect(),room=stageRect();
 const dx=from?from.left-base.left:0,dy=from?from.top-base.top:-6;
 // Match the blue slot on the recessed Wii shelf. The cursor stays the
 // same size as the UI scales, so solve the hand offset in screen pixels.
 const dockX=room.left+259*room.width/W-base.left-6;
 const dockY=room.top+462*room.height/H-base.top-14;
 const start=performance.now(),ease=p=>p*p*(3-2*p);
 const mix=(a,b,p)=>a+(b-a)*p;
 cursor.dataset.seat='loading';stage.dataset.wiiLoading='approach';
 wiiDisc.style.display='';
 function run(now){
  if(getSeat()!==place)return;
  if(!animate()){settle();return}
  const elapsed=now-start;
  if(elapsed>=880)bootWii(now);
  if(elapsed>=1640){settle();return}
  let x=dockX,y=dockY,slide=0,show=1,pulse=0;
  const phase=elapsed<600?'approach':elapsed<1060?'insert':'return';
  if(stage.dataset.wiiLoading!==phase)stage.dataset.wiiLoading=phase;
  if(phase==='approach'){
   const p=Math.max(0,elapsed/600),q=ease(p);
   x=mix(dx,dockX,q);y=mix(dy,dockY,q)-5*Math.sin(Math.PI*p);
  }else if(phase==='insert'){
   const p=(elapsed-600)/460;
   slide=ease(Math.min(1,p/.61));
   show=1-Math.max(0,(slide-.52)/.48);
   pulse=p>.56?Math.sin(Math.PI*(p-.56)/.44):0;
  }else{
   const p=(elapsed-1060)/580,q=ease(p);
   x=mix(dockX,0,q);y=mix(dockY,0,q)-10*Math.sin(Math.PI*p)+1.15*Math.sin(2*Math.PI*p);
   show=0;
  }
  cursor.style.translate=x+'px '+y+'px';
  const hx=slide*6,hy=17-slide*3;
  discHand.setAttribute('transform','translate('+hx+' '+hy+')');
  discHand.setAttribute('opacity',String(phase==='return'?0:1));
  discArm.setAttribute('d','M9 24Q3 25 '+(hx+4)+' '+(hy+1));
  discArm.setAttribute('opacity',String(phase==='return'?0:1));
  discPlatter.setAttribute('opacity',String(show));
  discReady.setAttribute('opacity',String(Math.max(0,pulse)));
  wiiLoadFrame=requestSceneFrame(run);
 }
 run(start);
}
 return {clearWiiLoad,setWii,startWiiLoad};
}
