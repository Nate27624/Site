// Local, explicit experiment. Never changes context backing during a visit,
// never sends telemetry, and never samples or accesses storage on normal URLs.
export const ADAPTIVE_KEY='realm.canvas2d.adaptive.v1';
const DAY=86400000,VERSION=1;
const finite=n=>Number.isFinite(n)&&n>0;
export function profileKey({render,revision,width,height,dpr}){
 const bucket=n=>Math.round(n/256);
 return [render||'unknown',revision||'development',bucket(width||0),bucket(height||0),Math.round((dpr||1)*4)].join(':');
}
export function freshState(key,now=Date.now()){
 return {version:VERSION,key,phase:'native',updated:now,bad:[],trial:[],baseline:null};
}
export function readAdaptiveState(storage,key,now=Date.now()){
 try{
  const r=JSON.parse(storage?.getItem(ADAPTIVE_KEY)||'null');
  if(r?.version===VERSION&&r.key===key&&['native','trial','accepted','cooldown'].includes(r.phase)&&
   Number.isFinite(r.updated)&&now>=r.updated&&now-r.updated<14*DAY&&
   Array.isArray(r.bad)&&r.bad.length<=2&&r.bad.every(valid)&&Array.isArray(r.trial)&&r.trial.length<=2&&r.trial.every(valid)&&(!['trial','accepted'].includes(r.phase)||valid(r.baseline))){
   if(r.phase==='cooldown'&&now-r.updated>=7*DAY)return freshState(key,now);
   return r;
  }
 }catch{}
 return freshState(key,now);
}
export const adaptiveMode=state=>state.phase==='trial'||state.phase==='accepted'?'cpu':'native';
export function summarizeMovement(gaps,elapsed,events){
 if(!finite(elapsed)||elapsed<3900||events<8)return null;
 const xs=gaps.filter(finite).sort((a,b)=>a-b);
 if(xs.length<8)return null;
 return {fps:xs.length*1000/elapsed,p95:xs[Math.ceil(xs.length*.95)-1],frames:xs.length,events};
}
function valid(s){return !!s&&finite(s.fps)&&finite(s.p95);}
function severe(s){return valid(s)&&s.fps<=22&&s.p95>=85;}
function average(samples){return {fps:samples.reduce((n,x)=>n+x.fps,0)/samples.length,p95:samples.reduce((n,x)=>n+x.p95,0)/samples.length};}
export function advanceAdaptiveState(state,sample,now=Date.now()){
 if(!valid(sample)||state.phase==='cooldown')return state;
 const r={...state,updated:now};
 if(state.phase==='native'){
  r.bad=severe(sample)?[...state.bad,sample].slice(-2):[];
  if(r.bad.length===2){r.phase='trial';r.baseline=average(r.bad);r.trial=[];}
 }else if(state.phase==='trial'){
  r.trial=[...state.trial,sample].slice(-2);
  if(r.trial.length===2){
   const s=average(r.trial),b=r.baseline;
   const improved=s.fps>=b.fps*1.2&&s.p95<=b.p95*.8&&r.trial.every(x=>x.fps>b.fps&&x.p95<b.p95);
   r.phase=improved?'accepted':'cooldown';r.bad=[];r.trial=[];
  }
 }else if(state.phase==='accepted'){
  // Retain a significant improvement even if the original device was so
  // slow that the improved experience still crosses the severe threshold.
  const regressed=severe(sample)&&(sample.fps<state.baseline.fps*1.1||sample.p95>state.baseline.p95*.95);
  r.bad=regressed?[...state.bad,sample].slice(-2):[];
  if(r.bad.length===2){r.phase='cooldown';r.bad=[];}
 }
 return r;
}
function currentKey(){
 return profileKey({render:document.documentElement.dataset.sceneRender,revision:document.documentElement.dataset.realmBuild,
  width:innerWidth,height:innerHeight,dpr:devicePixelRatio});
}
export function selectAdaptiveContext(){
 let storage;try{storage=localStorage}catch{}
 const key=currentKey(),state=readAdaptiveState(storage,key);
 return {key,state,storage,mode:adaptiveMode(state)};
}
export function installAdaptiveObserver(stage,selection){
 if(!selection)return;
 stage.dataset.adaptiveContextMode=selection.mode;stage.dataset.adaptiveContextPhase=selection.state.phase;
 if(selection.state.phase==='cooldown')return;
 let state=selection.state,raf=null,windowStart=null,lastFrame=null,lastMove=-Infinity,gaps=[],events=0,windows=0,stopped=false;
 const initialMode=selection.mode,reduce=matchMedia('(prefers-reduced-motion: reduce)');
 function eligible(){
  return !stopped&&!document.hidden&&stage.dataset.scenePainted==='true'&&
   ['settled','canvas','direct','partial','fallback'].includes(stage.dataset.kitchenPresentation)&&
   !stage.classList.contains('layout-editing')&&!stage.hasAttribute('data-daily-dive-open')&&
   !reduce.matches&&document.getElementById('layered-motion-toggle')?.checked;
 }
 function reset(){
  if(raf!==null)cancelAnimationFrame(raf);raf=null;windowStart=lastFrame=null;gaps=[];events=0;
 }
 function stop(){stopped=true;reset();stage.removeEventListener('pointermove',onMove);window.removeEventListener('resize',stop);window.removeEventListener('blur',reset);document.removeEventListener('visibilitychange',reset);}
 function tick(t){
  raf=null;if(!eligible()||t-lastMove>1000){reset();return;}
  if(lastFrame!==null&&t>lastFrame)gaps.push(t-lastFrame);
  lastFrame=t;
  if(t-windowStart>=4000){
   windows++;
   const previousPhase=state.phase,s=summarizeMovement(gaps,t-windowStart,events),next=advanceAdaptiveState(state,s);
   if(next!==state){
    state=next;
    // Save only local calibration. Context selection changes on the next
    // navigation, never by reallocating a live scene.
    try{selection.storage?.setItem(ADAPTIVE_KEY,JSON.stringify(state));}catch{}
    stage.dataset.adaptiveContextNext=adaptiveMode(state);
    stage.dataset.adaptiveContextPhase=state.phase;
    if(adaptiveMode(state)!==initialMode||state.phase!==previousPhase||windows>=3){stop();return;}
   }
   if(windows>=3){stop();return;}
   windowStart=t;gaps=[];events=0;
  }
  raf=requestAnimationFrame(tick);
 }
 function onMove(event){
  if(event.pointerType!=='mouse'||!eligible()||!event.isTrusted)return;
  lastMove=performance.now();events++;
  if(raf===null){windowStart=lastMove;lastFrame=null;gaps=[];raf=requestAnimationFrame(tick);}
 }
 stage.addEventListener('pointermove',onMove,{passive:true});
 window.addEventListener('resize',stop,{once:true});window.addEventListener('blur',reset);document.addEventListener('visibilitychange',reset);
}
