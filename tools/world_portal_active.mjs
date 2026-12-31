// Native active diagnostic used after the unchanged standard 10-tab workload.
import {setTimeout as sleep} from 'node:timers/promises';
import {runMotion} from './world_motion_schedule.mjs';
const percentile=(a,p)=>a.length?[...a].sort((x,y)=>x-y)[Math.max(0,Math.ceil(a.length*p)-1)]:null;
const summary=a=>Object.fromEntries([[.5,'p50'],[.95,'p95'],[.99,'p99'],[1,'worst']].map(([p,k])=>[k,percentile(a,p)]));
const SNAP="(()=>{const w=world,s=document.querySelector('#daily-deep-dive')?.shadowRoot;return {clock:w.time,frames:w.frames,moves:w.moves,drive:w.drive??null,depth:w.depth,locator:w.playerLocator??null,mask:w.depthOcclusion?.()??null,wii:w.wiiState?.()??null,mug:w.mugState?.()??null,journal:w.journal??null,shelves:w.shelves??null,monitor:w.monitorState?.()??null,rocket:w.rocketState?.()??null,dog:w.puppyState?.()??null,portal:w.portalState?.()??null,mailbox:w.mailboxState?.()??null,dive:!!s?.querySelector('dialog')?.open,worldDive:!!w.menuOpen,guide:!!s?.querySelector('.dive-guide')?.getClientRects().length,links:s?.querySelectorAll('a.game').length??0,hidden:document.hidden,reduced:matchMedia('(prefers-reduced-motion: reduce)').matches}})()";
const INSTALL="(()=>{const old=window.requestAnimationFrame,raw={times:[],work:[],frames:[],events:[]};let recording=true;function listener(e){if(recording)raw.events.push({type:e.type,x:e.clientX,y:e.clientY,key:e.key??null,trusted:e.isTrusted,t:performance.now()})}for(const k of ['pointerdown','click','keydown'])document.addEventListener(k,listener,true);window.requestAnimationFrame=function(f){return old.call(window,t=>{if(!recording)return f(t);const a=performance.now(),n=world.frames;try{f(t)}finally{raw.times.push(t);raw.work.push(performance.now()-a);raw.frames.push(world.frames-n)}})};window.stopFidelityActive=()=>{recording=false;window.requestAnimationFrame=old;for(const k of ['pointerdown','click','keydown'])document.removeEventListener(k,listener,true);delete window.stopFidelityActive;return raw}})()";
export async function activeFidelity({send,evalPage,target,dims,points,candidate,portalCandidate}){
 const [width,height]=dims,u=Math.min((width-2*Math.min(26,Math.max(8,width*.012)))/1344,height/862);
 const xy=(x,y)=>[width/2+(x-672)*u,height/2+(y-378)*u];
 const dispatch=p=>send('Input.dispatchMouseEvent',p,target.sessionId);
 const move=([x,y])=>dispatch({type:'mouseMoved',x,y});
 const click=async([x,y])=>{await move([x,y]);await dispatch({type:'mousePressed',x,y,button:'left',buttons:1,clickCount:1});await dispatch({type:'mouseReleased',x,y,button:'left',buttons:0,clickCount:1})};
 const escape=async()=>{for(const type of ['keyDown','keyUp'])await send('Input.dispatchKeyEvent',{type,key:'Escape',code:'Escape',windowsVirtualKeyCode:27,nativeVirtualKeyCode:27},target.sessionId)};
 const trigger=await evalPage(target,"(()=>{const r=document.querySelector('#daily-deep-dive')?.shadowRoot?.querySelector('.trigger')?.getBoundingClientRect();return r?[r.x+r.width/2,r.y+r.height/2]:null})()");
 if(!trigger)throw Error('Missing Daily Dive trigger');
 const state=()=>evalPage(target,SNAP),before=await state();
 const rows=[],failures=[],actions=[];let work=null,motion=null;
 await evalPage(target,INSTALL);
 const t0=performance.now();
 async function at(sec,label,fn){await sleep(Math.max(0,t0+sec*1000-performance.now()));const elapsed=performance.now()-t0;await fn();actions.push({label,targetMs:sec*1000,dispatchMs:elapsed,lateMs:elapsed-sec*1000});}
 function check(label,s,ok){rows.push({label,state:s,pass:!!ok});if(!ok)failures.push(label);}
 const sample=async(sec,label,pred)=>at(sec,label,async()=>{const s=await state();check(label,s,!s.hidden&&!s.reduced&&pred(s));});
 try{
  await at(0,'floor move',()=>move(xy(650,350)));
  await sample(.45,'rolling avatar',s=>s.drive?.contact==='upper'&&s.drive.extension>0.95);
  await at(1,'Wii console click',()=>click(xy(...points.console)));
  await at(1.2,'17 CSS jitter',()=>{const [x,y]=xy(...points.console);return move([x-17,y])});
  await sample(1.4,'Wii retains jitter',s=>candidate?!!s.wii?.state: true);
  await sample(3.6,'Wii bowling',s=>candidate?s.wii?.state?.phase==='bowling':true);
  await at(4,'Wii depart',()=>move(xy(650,350)));
  await sample(4.7,'Wii departed',s=>!s.wii?.state);
  await at(5,'journal turn',()=>click(xy(590,285)));
  await sample(5.45,'journal active',s=>s.journal?.active&&s.journal.age<1.65);
  await at(6.8,'shelves down',()=>click(xy(560,232)));
  await sample(7.3,'shelves down active',s=>s.shelves?.down?.every(Boolean));
  await at(9.2,'shelves restore',()=>click(xy(605,227)));
  await sample(9.7,'shelves restore active',s=>s.shelves?.down?.every(x=>!x));
  await at(11,'monitor click',()=>click(xy(997,328)));
  await sample(11.3,'monitor responds',s=>candidate?!!s.monitor&&s.monitor.activation>before.monitor.activation:true);
  await at(12,'dog click',()=>click(xy(899,634)));
  await sample(12.35,'dog hop and rocket motion',s=>candidate?(s.dog?.serial>before.dog.serial&&s.dog.pose?.hop>0&&s.rocket?.paints>before.rocket.paints):true);
  await at(13.2,'move behind furniture',()=>move(xy(500,380)));
  await sample(13.7,'sofa depth',s=>s.depth==='sofa'&&s.drive?.blocked);
  await at(14.2,'left mug',()=>click(xy(464,448)));
  await at(14.4,'mug jitter',()=>{const [x,y]=xy(464,448);return move([x+2,y+1])});
  await sample(15.15,'mug held',s=>s.mug?.holding&&s.mug.contact>.9);
  await at(17.7,'mailbox click',()=>click(xy(...points.mailbox)));
  await sample(18.65,'mailbox open',s=>s.mailbox?.open);
  await at(19,'mailbox Escape',escape);
  await sample(19.5,'mailbox closed',s=>!s.mailbox?.open);
  await at(20,'mailbox reopen',()=>click(xy(...points.mailbox)));
  await sample(20.75,'mailbox reopened',s=>s.mailbox?.open);
  await at(21.2,'mailbox Escape again',escape);
  await at(22,'Daily Dive hover',()=>move(trigger));
  await sample(23.4,'Daily Dive open and player guide',s=>s.dive&&s.worldDive&&s.guide&&s.links===4);
  await at(24,'Daily Dive mouse away',()=>move([width-5,5]));
  await sample(26,'Daily Dive closed',s=>!s.dive&&!s.worldDive);
  await at(27,'continuous movement',async()=>{motion=await runMotion(a=>move(xy(672+520*Math.sin(a),378+240*Math.cos(a))),{durationMs:8000,hz:60})});
  await at(35.3,'native stone pin click',()=>click(xy(...points.stone)));
  await sample(36.1,'threshold and opening pulse',s=>portalCandidate?s.portal?.opened===before.portal.opened+1&&s.portal.pulse>.1&&s.portal.pull>.1&&s.portal.scratchPixels===96900&&!s.portal.passageProbe:!s.portal);
  await at(36.6,'original door click',()=>click(xy(...points.door)));
  await sample(37.35,'trusted re-click resets threshold',s=>portalCandidate?s.portal?.opened===before.portal.opened+2&&s.portal.pulse>.1&&s.portal.pull>.1:!s.portal);
  await sample(39.5,'threshold and pull expire, no passage enabled',s=>portalCandidate?s.portal?.opened===before.portal.opened+2&&s.portal.pulse===0&&s.portal.pull===0&&!s.portal.passageQualified:!s.portal);
  await at(39.7,'depart portal',()=>move(xy(650,350)));
 } finally {work=await evalPage(target,'stopFidelityActive()');}
 const after=await state(),gaps=work.times.slice(1).map((x,i)=>x-work.times[i]);
 const elapsed=performance.now()-t0;
 const callbackHz=gaps.length?1000*gaps.length/gaps.reduce((a,b)=>a+b,0):0;
 const report={candidate,portalCandidate,before,after,rows,actions,motion,elapsedMs:elapsed,raw:work,callbackHz,gaps:summary(gaps),frameWork:summary(work.work),successfulFrames:work.frames.reduce((a,b)=>a+b,0),failures};
 if(work.events.some(e=>!e.trusted))failures.push('untrusted event');
 if(work.events.filter(e=>e.type==='pointerdown').length<10)failures.push('missing actual trusted clicks');
 if(actions.some(e=>e.lateMs>250))failures.push('active schedule dispatch >250ms late');
 if(!motion||motion.sent<432)failures.push('movement coverage <90%');
 if(callbackHz<58||report.gaps.p95>20||report.gaps.p99>33.4||report.gaps.worst>100)failures.push('active callback pacing target failed');
 if(work.times.length<1500||report.successfulFrames<1500)failures.push('insufficient active native frame samples');
 report.pass=failures.length===0;
 return report;
}
