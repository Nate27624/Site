import {requestSceneFrame} from '../animation/frame-dispatcher.js';
import {onVisualPaint} from './visual-paint-signal.js';
import {planNativeStaticBands,overlapsNative} from './native-static-band-plan.js';
// Reviewed fixed artwork and idle-reaction sources. A repaint immediately
// restores all originals, and that source is no longer a static candidate.
const candidates=new Set(['layered-rug','layered-sofa','layered-coffee-table','layered-workstation','layered-desk-monitors','layered-desk-keyboard-left','layered-potted-plant','layered-stair-rail-left','layered-stair-rail-right','layered-dome-harness','layered-library-recess','layered-observatory-library','layered-library-east','layered-lectern','layered-garden-glass','layered-desk-keys','layered-study-books','layered-wall-vault','layered-crystal-cabinet','layered-cabinet-drawer-0','layered-cabinet-drawer-1','layered-pond-balustrade','layered-study-balustrade','layered-pond-frog','layered-gallery-print','layered-portrait','layered-console-shadow','layered-media-console','layered-lounge-media-bay','layered-lounge-wii-console','layered-lounge-snes-console','layered-lounge-beanbag','layered-lab-lining','layered-lab-mat','layered-lab-shelf','layered-lab-vials','layered-lab-bin','layered-lab-shadow','layered-lab-drawers','layered-lab-bench','layered-lab-gear','layered-lab-planter','layered-study-rug','layered-garden-carpet','layered-garden-table','layered-reading-chair','layered-lounge-books','layered-mail-post','layered-mail-garden','layered-mailbox','layered-mail-door','layered-mail-flag','layered-mail-letter','layered-pond-bank-weathering','layered-cherry-soil','layered-cherry-soil-apron','layered-tree-roots','layered-pond-turtle']);
const rect=e=>{const r=e.getBoundingClientRect();return [r.left,r.top,r.right,r.bottom];};
const area=r=>Math.max(0,r[2]-r[0])*Math.max(0,r[3]-r[1]);
const order=e=>Number(getComputedStyle(e).zIndex)||0;
const geometry=e=>['left','top','width','height','zIndex','transform','transformOrigin','display','rotate','scale','translate','clipPath','maskImage'].map(k=>e.style[k]).join('|')+'|'+e.hidden;
const sourceKey=e=>geometry(e)+'|'+e.style.opacity+'|'+e.style.filter+'|'+(e.currentSrc??'')+'|'+e.width+'|'+e.height;
const axis=s=>['rotate','translate','scale'].every(k=>!s[k]||s[k]==='none')&&(!s.transform||s.transform==='none'||new globalThis.DOMMatrixReadOnly(s.transform).isIdentity);
export function installNativeStaticBands(stage){
 let plan=null,active=[],queued=false,suspended=false,lastInput=-Infinity,readyAt=null,builds=0,sourceDraws=0,pixels=0,restores=0,lastReason=null;
 const blocked=new Set(),broad=new Set(),owned=new Map(),changed=new Map();
 const eligible=()=>stage.dataset.sceneV2==='native-fallback'&&!!stage.sceneV2Stats?.().failure&&stage.dataset.scenePainted==='true'&&stage.dataset.kitchenPresentation==='settled'&&!stage.classList.contains('layout-editing')&&!document.hidden;
 function collect(){
  const whole=[0,0,innerWidth,innerHeight],rows=[];
  for(const el of stage.children){
   if(el.dataset.nativeStaticBand!==undefined)continue;
   const s=getComputedStyle(el),z=Number(s.zIndex);if(!(z>=10&&z<=1210))continue;
   const receiver=el.dataset.receiver?document.getElementById('layered-'+el.dataset.receiver):null;
   let box=rect(receiver??el);
   const animated=s.animationName!=='none'&&s.animationName!=='realm-dome-twinkle'||s.transitionDuration.split(',').some(v=>parseFloat(v)>0)&&s.transitionProperty!=='opacity';
   if(!area(box)||el.id==='layered-player-fx'||animated||broad.has(el))box=whole.slice();
   const bitmap=el.matches('canvas,img'),valid=bitmap&&!el.hidden&&s.visibility==='visible'&&s.display!=='none'&&s.opacity==='1'&&s.animationName==='none'&&axis(s)&&s.filter==='none'&&s.clipPath==='none'&&s.maskImage==='none'&&s.mixBlendMode==='normal'&&(!s.objectFit||s.objectFit==='fill')&&area(box)>0;
   const fixed=valid&&candidates.has(el.id)&&!blocked.has(el);
   rows.push({el,z,rect:box,fixed,key:geometry(el),sourceKey:sourceKey(el)});
  }
  return rows.sort((a,b)=>a.z-b.z);
 }
 function queue(){if(!queued&&!suspended){queued=true;requestSceneFrame(frame);}}
 function restore(reason,retire=null){
  if(retire)blocked.add(retire);
  if(active.length){restores++;lastReason=reason;}
  const old=active;active=[];plan=null;owned.clear();
  for(const p of old){for(const m of p.members){if(m.visibility)m.el.style.visibility=m.visibility;else m.el.style.removeProperty('visibility');}p.plate.remove();p.plate.width=p.plate.height=0;}
  readyAt=performance.now();queue();
 }
 function install(band){
  const sr=stage.getBoundingClientRect(),dpr=devicePixelRatio;
  // Any geometry edit while the one-per-frame installation is pending
  // invalidates the proposal. Sources stay native until a fresh proof.
  if(band.members.some(r=>r.el.parentElement!==stage||sourceKey(r.el)!==r.sourceKey||getComputedStyle(r.el).visibility!=='visible'))return false;
  if(band.anchor&&geometry(band.anchor.el)!==band.anchor.key)return false;
  for(const r of band.crossed)if(geometry(r.el)!==r.key)return false;
  const members=band.members.map(r=>({...r,visibility:r.el.style.visibility,rect:rect(r.el).map(Math.round)}));
  const x=Math.min(...members.map(r=>r.rect[0])),y=Math.min(...members.map(r=>r.rect[1])),right=Math.max(...members.map(r=>r.rect[2])),bottom=Math.max(...members.map(r=>r.rect[3]));
  const plate=document.createElement('canvas');plate.width=Math.round((right-x)*dpr);plate.height=Math.round((bottom-y)*dpr);
  if(!plate.width||!plate.height||plate.width*plate.height>2000000)return false;
  const g=plate.getContext('2d');if(!g)return false;
  const sx=plate.width/(right-x),sy=plate.height/(bottom-y);
  for(const r of members){const [l,t,rr,b]=r.rect;g.imageSmoothingEnabled=getComputedStyle(r.el).imageRendering!=='pixelated';g.drawImage(r.el,(l-x)*sx,(t-y)*sy,(rr-l)*sx,(b-t)*sy);sourceDraws++;}
  const z=band.anchor?.z??Math.max(...members.map(r=>r.z));
  plate.dataset.nativeStaticBand=String(builds);plate.setAttribute('aria-hidden','true');
  Object.assign(plate.style,{position:'absolute',left:x-sr.left+'px',top:y-sr.top+'px',width:right-x+'px',height:bottom-y+'px',zIndex:String(z),pointerEvents:'none'});
  const p={...band,members,plate};active.push(p);builds++;pixels+=plate.width*plate.height;
  plate.addEventListener('contextlost',()=>restore('plate context lost'),{once:true});
  if(band.anchor)band.anchor.el.before(plate);else stage.append(plate);
  for(const m of members){owned.set(m.el,p);m.el.style.visibility='hidden';}
  return true;
 }
 function frame(now){
  queued=false;if(suspended||!eligible())return;
  readyAt??=now;
  if(now-readyAt<700||now-(performance.getEntriesByName('realm-scene-painted')[0]?.startTime??now)<2400||now-lastInput<350){queue();return;}
  if(!plan){const rows=collect();plan=planNativeStaticBands(rows);changed.clear();for(const r of rows)changed.set(r.el,r.key);}
  const band=plan.shift();if(!band)return;
  try{if(!install(band)){for(const r of band.members)blocked.add(r.el);restore('proposal geometry changed');return;}}catch(e){restore(String(e));return;}
  queue();
 }
 const observer=new MutationObserver(records=>{
  if(suspended)return;
  for(const m of records){
   if(m.type==='childList'&&m.target===stage){
    if([...m.addedNodes,...m.removedNodes].some(el=>el.nodeType===1&&el.dataset?.nativeStaticBand===undefined&&el.id!=='layered-player')){if(active.length||plan)restore('native membership changed');return;}continue;
   }
   const el=m.target;if(el.parentElement!==stage||el.dataset.nativeStaticBand!==undefined)continue;
   const source=owned.get(el);
   if(source){const row=source.members.find(r=>r.el===el);if(sourceKey(el)!==row.sourceKey||el.style.visibility!=='hidden'){restore('fixed source changed',el);return;}continue;}
   const old=changed.get(el),now=geometry(el);if(old===undefined||old===now)continue;changed.set(el,now);
   const crossed=active.filter(p=>[...p.crossed].some(r=>r.el===el));
   if(crossed.length){
    const box=rect(el);
    if(crossed.some(p=>p.members.some(r=>overlapsNative(r.rect,box)))){broad.add(el);restore('moving source entered a static band');return;}
   }
  }
 });
 observer.observe(stage,{subtree:true,childList:true,attributes:true,attributeFilter:['style','hidden','src','width','height']});
 onVisualPaint(el=>{if(owned.has(el))restore('fixed source repainted',el);});
 new MutationObserver(()=>{if(!eligible()){if(active.length)restore('native route suspended');}else queue();}).observe(stage,{attributes:true,attributeFilter:['class','data-scene-v2','data-scene-painted','data-kitchen-presentation']});
 for(const type of ['pointermove','pointerdown','keydown'])window.addEventListener(type,()=>{lastInput=performance.now();},{passive:true});
 const resize=()=>restore('viewport changed');window.addEventListener('resize',resize);window.visualViewport?.addEventListener('resize',resize);stage.addEventListener('layered-layout-change',resize);
 document.addEventListener('visibilitychange',()=>{if(document.hidden)restore('page hidden');else queue();});
 stage.nativeStaticBandStats=()=>({members:active.reduce((n,p)=>n+p.members.length,0),plates:active.length,builds,sourceDraws,pixels,restores,lastReason,blocked:blocked.size,done:plan?.length===0,groups:active.map(p=>p.members.map(r=>r.el.id))});
 stage.inspectNativeStaticBands=()=>{suspended=true;restore('diagnostic native inspection');};
 queue();
}
