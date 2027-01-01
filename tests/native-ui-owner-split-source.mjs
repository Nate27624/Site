// Exact optional owner helpers + real optional arbiter. Fake DOM/controller
// ports only: no actual top-layer, inert CSS, focus, IME/AT or runtime wiring.
import assert from "node:assert/strict";
import {createMailboxViewSuspension} from "../src/ui/mailbox-view-suspension.js";
import {createDailyDiveViewSuspension} from "../src/ui/daily-dive-view-suspension.js";
import {createNativeUiArbiter} from "../labs/world/native-ui-bridge.js";
class Observer{
 constructor(fn){this.fn=fn;this.rows=[];}
 observe(n){this.n=n;(n.watchers??=new Set()).add(this);}
 takeRecords(){return this.rows.splice(0);}
 disconnect(){this.n?.watchers.delete(this);this.n=null;this.rows=[];}
}
class El{
 constructor(name,parent=null){this.name=name;this.parent=parent;this.handlers=new Map();this.inert=false;this.hidden=false;this.disabled=false;this.isConnected=true;this.style={};this.value="";this.scrollLeft=this.scrollTop=0;this.selectionStart=this.selectionEnd=0;this.selectionDirection="none";}
 get open(){return !!this._open;}
 set open(v){v=!!v;if(v===!!this._open)return;this._open=v;for(const w of this.watchers??[])w.rows.push({type:"attributes",attributeName:"open"});}
 addEventListener(t,f,o){let a=this.handlers.get(t);if(!a)this.handlers.set(t,a=[]);a.push({f,c:o===true||o?.capture===true});}
 removeEventListener(t,f){this.handlers.set(t,(this.handlers.get(t)??[]).filter(x=>x.f!==f));}
 contains(n){for(let p=n;p;p=p.parent)if(p===this)return true;return false;}
 closest(){return ["field","button","link"].includes(this.name)?this:this.parent?.closest()??null;}
 getAnimations(){return [];}
 focus(){for(let p=this;p;p=p.parent)if(p.name==="root"){p.activeElement=this;break;}this.onFocus?.();}
 setSelectionRange(a,b,d){this.selectionStart=a;this.selectionEnd=b;this.selectionDirection=d;}
}
function event(n,type,props={}){
 const path=[];for(let p=n;p;p=p.parent)path.push(p);
 const e={type,target:n,isTrusted:true,timeStamp:performance.now(),pointerType:"mouse",pointerId:1,button:0,detail:1,defaultPrevented:false,stopped:false,composedPath:()=>path,
 preventDefault(){this.defaultPrevented=true;},stopImmediatePropagation(){this.stopped=true;},stopPropagation(){this.stopped=true;},...props};
 for(const p of [...path].reverse()){for(const h of p.handlers.get(type)??[])if(h.c){h.f(e);if(e.stopped)break;}if(e.stopped)break;}
 return e;
}
function fixture(open="dailyDive"){
 let now=1,seq=0,publicationToken=null,publicationWitness=null,mailSealed=false,dailySealed=false,guideSucceeded=false;globalThis.performance={now:()=>now};globalThis.MutationObserver=Observer;
 const trace=[],frames=new Map(),stale=[],micro=[];
 const mh=new El("host"),mr=new El("root",mh),md=new El("dialog",mr),field=new El("field",md),button=new El("button"),save=new El("button",md);
 field.value="memory draft";const draft={id:"draft",created:1,body:field.value};field.selectionStart=2;field.selectionEnd=5;field.scrollTop=12;
 const dh=new El("host"),dr=new El("root",dh),dd=new El("dialog",dr),tr=new El("button",dr),tail=new El("tail",dr),link=new El("link",dd);
 let writes=0,closes=0,links=0,reads=0,reset=0,guideFrames=0,syncFail=false,guideThrow=false,layoutMail=0,layoutDive=0;
 const arb=createNativeUiArbiter({clock:()=>now,reduce:{matches:false},releaseWorldInput:()=>{},resumeWorldPointer:()=>trace.push("world-resume"),queueMicro:fn=>micro.push(fn),viewSuspension:true,requireHostRelease:true,eventClock:()=>now,authorizeHostPublication:(token,witness,epoch)=>token===publicationToken&&witness===publicationWitness&&!!witness&&witness.epoch===epoch&&mailSealed&&dailySealed&&guideSucceeded});
 arb.attach(()=>dd.open,()=>md.open);const ap=arb.viewSuspension;
 const auth=(token,epoch)=>ap.ownsCommittedAuthority(token,epoch);
 const mailbox=createMailboxViewSuspension({host:mh,root:mr,dialog:md,fields:[field],scrollElements:[md,field],requireSceneButton:true,active:()=>draft,onClose:()=>closes++,sync:strict=>{assert(strict);reads++;return !syncFail;},authorizeRelease:auth,hostInputAllowed:ap.hostInputAllowed,hostInputFloor:ap.hostInputFloor});
 const mp=mailbox.port;assert(mp.attachSceneButton(button));
 const daily=createDailyDiveViewSuspension({host:dh,shadow:dr,menu:dd,trigger:tr,tail,queueFrame:fn=>{const id=++seq;frames.set(id,fn);return id;},cancelFrame:id=>{if(frames.has(id))stale.push(frames.get(id));frames.delete(id);},authorizeRelease:auth,hostInputAllowed:ap.hostInputAllowed,hostInputFloor:ap.hostInputFloor,
  ports:{settleAccepted:()=>true,stable:()=>true,suspend:()=>{},layout:()=>{layoutDive++;},resume:()=>{reset++;if(guideThrow)throw Error("guide resume");if(dd.open)daily.frame(()=>guideFrames++);}}});
 const initial=ap.inputAuthority();
 if(open){assert(arb.request(open,initial));if(open==="mailbox"){md.open=true;mailbox.opened();field.focus();}else{dd.open=true;link.focus();}arb.opened(open,initial);}
 else tr.focus();
 function direct(el,type,props){const e=event(el,type,props);if(!e.defaultPrevented){if(el===save)writes++;if(el===link&&type==="click")links++;}return e;}
 function hold(epoch){publicationToken=publicationWitness=null;mailSealed=dailySealed=guideSucceeded=false;ap.holdFailed(epoch);mp.holdFailed(epoch);daily.holdFailed(epoch);return false;}
 function begin(epoch){
  publicationToken=publicationWitness=null;mailSealed=dailySealed=guideSucceeded=false;
  assert(mp.quiesceCommitted(epoch));assert(daily.quiesceCommitted(epoch));assert(ap.quiesceCommitted(epoch));assert(mp.canSuspend(epoch));assert(daily.canSuspend(epoch));assert(ap.suspendView(epoch));assert(mp.suspendView(epoch));assert(daily.suspendView(epoch));assert(mp.layoutLocked(epoch,{left:1,top:2,width:3,height:4}));layoutMail++;assert(daily.layoutLocked(epoch));return epoch;
 }
 function blockers(){assert(arb.blocked());assert(!mailbox.allowsActions());assert(!daily.allowsInput());assert(direct(save,"click").defaultPrevented);assert(direct(link,"click").defaultPrevented);assert(direct(field,"beforeinput").defaultPrevented);assert.equal(writes,0);assert.equal(links,0);assert.equal(reset,0);assert.equal(guideFrames,0);}
 function ready(mt,dt){return mp.readyToCommit(mt)&&daily.readyToCommit(dt);}
 function finishSeals(mt,dt,authority){
  publicationToken=authority;guideSucceeded=daily.startCommittedGuide(dt);if(!guideSucceeded)return false;
  mailSealed=mp.sealPrepared(mt);if(!mailSealed)return false;dailySealed=daily.sealPrepared(dt);if(!dailySealed)return false;
  publicationWitness=Object.freeze({epoch:authority.epoch});return true;
 }
 function publish(authority){const ok=ap.publishHostRelease(authority,publicationWitness);if(ok){publicationToken=publicationWitness=null;}return ok;}
 function release(mt,dt,epoch){
  try{
  if(!mp.readyToRelease(mt)||!daily.readyToRelease(dt))return hold(epoch);
  now++;if(!ap.resumeAfterGuard(epoch))return hold(epoch);const authority=ap.inputAuthority();
  if(!mp.releasePrepared(mt,authority)||!daily.releasePrepared(dt,authority))return hold(epoch);
  assert(arb.blocked()&&ap.snapshot().hostHeld);assert(direct(save,"click").defaultPrevented&&direct(link,"click").defaultPrevented);
  if(!finishSeals(mt,dt,authority))return hold(epoch);
  assert(arb.blocked()&&ap.snapshot().hostHeld);assert(direct(save,"click").defaultPrevented&&direct(link,"click").defaultPrevented);
  assert(!ap.publishHostRelease(authority));assert(!ap.publishHostRelease(Object.freeze({...authority}),publicationWitness));if(!publish(authority))return hold(epoch);return true;
  }catch{return hold(epoch);}
 }
 return {arb,ap,mp,daily,draft,field,md,dd,mh,dh,tr,link,button,save,direct,hold,begin,ready,release,finishSeals,publish,advanceTime:ms=>{now+=ms;},blockers,initial,frames,stale,trace,deferMailboxStorage:mailbox.deferStorage,setReadFailure:v=>syncFail=v,failGuide:()=>guideThrow=true,
  get writes(){return writes},get links(){return links},get closes(){return closes},get reset(){return reset},get reads(){return reads},get guideFrames(){return guideFrames},get layouts(){return [layoutMail,layoutDive]},
  flush(){for(const fn of frames.values())fn(now);frames.clear();},dispose(){mailbox.dispose();daily.dispose();}};
}
function held(f){
 assert(f.ap.snapshot().failed&&f.ap.snapshot().locked&&f.arb.blocked());assert(f.mp.snapshot().locked&&f.mp.snapshot().failed);assert(f.daily.snapshot().locked&&f.daily.snapshot().failed);
 assert(f.mh.inert&&f.md.inert&&f.button.inert&&f.dh.inert&&f.dd.inert);assert.equal(f.writes,0);assert.equal(f.links,0);assert.equal(f.closes,0);assert.equal(f.draft.body,"memory draft");assert.equal(f.guideFrames,0);assert.equal(f.frames.size,0);
}
// First actual Daily prepare succeeds; second Mailbox read/merge fails.
// Still no guide reset/queue, original failure retains dirty and draft.
{
 const f=fixture();f.begin(1);assert.deepEqual(f.layouts,[1,1]);assert(!f.daily.resumeAfterGuard(1));assert(!f.mp.resumeAfterGuard(1));const t=f.daily.prepareResumeAfterGuard(1);assert(t);f.blockers();assert(f.deferMailboxStorage());f.setReadFailure(true);
 assert(!f.mp.prepareResumeAfterGuard(1));assert(f.mp.snapshot().storageDirty);assert.equal(f.reads,1);f.hold(1);held(f);assert.equal(f.reset,0);assert.equal(f.field.value,"memory draft");f.dispose();
}
// Reentrant focus during actual first or second owner preparation cannot
// write, unlock, or change original active draft identity.
{
 const f=fixture("mailbox");f.begin(1);const mt=f.mp.prepareResumeAfterGuard(1);assert(mt);f.blockers();
 f.tr.onFocus=()=>{throw Error("focus refused");};
 // closed Daily trigger focus may be absent when mailbox owns focus; force
 // actual closed owner failure through invalid incarnation after first prepare.
 f.dd.open=true;f.dd.open=false;assert(!f.daily.prepareResumeAfterGuard(1));f.hold(1);held(f);f.dispose();
}
{
 const f=fixture("mailbox");f.begin(1);f.field.onFocus=()=>{f.field.value="unsaved focus mutation";assert(f.direct(f.field,"input").defaultPrevented);};
 assert(!f.mp.prepareResumeAfterGuard(1));f.hold(1);held(f);assert.equal(f.field.value,"unsaved focus mutation");f.dispose();
}
// Reentrant input or incarnation change after readiness cannot sneak into
// pure publication. Terminal hold also covers an owner not yet suspended.
{
 const f=fixture("mailbox");f.begin(1);const mt=f.mp.prepareResumeAfterGuard(1),dt=f.daily.prepareResumeAfterGuard(1);assert(f.ready(mt,dt));f.field.value="late text";assert(f.direct(f.field,"input").defaultPrevented);assert(!f.mp.commitPrepared(mt));f.hold(1);held(f);assert.equal(f.field.value,"late text");f.dispose();
}
{
 const f=fixture();f.begin(1);const mt=f.mp.prepareResumeAfterGuard(1),dt=f.daily.prepareResumeAfterGuard(1);assert(f.ready(mt,dt));assert(f.mp.commitPrepared(mt));assert(f.daily.commitPrepared(dt));f.dd.open=false;f.dd.open=true;assert(!f.daily.readyToRelease(dt));f.hold(1);held(f);f.dispose();
}
{
 const f=fixture();assert(f.mp.quiesceCommitted(1));assert(f.daily.quiesceCommitted(1));assert(f.ap.quiesceCommitted(1));assert(f.mp.canSuspend(1));assert(f.daily.canSuspend(1));assert(f.ap.suspendView(1));assert(f.daily.suspendView(1));assert(!f.mp.snapshot().locked);f.hold(1);held(f);f.dispose();
}
// Prepare both real owners, first pure commit succeeds, second rejects a
// foreign/stale token. No callbacks or direct input before global success.
{
 const f=fixture();f.begin(1);const dt=f.daily.prepareResumeAfterGuard(1),mt=f.mp.prepareResumeAfterGuard(1);assert(dt&&mt);assert(f.ready(mt,dt));
 assert(f.daily.commitPrepared(dt));f.blockers();assert(!f.mp.commitPrepared(Object.freeze({epoch:1})));f.hold(1);held(f);assert.equal(f.reset,0);f.dispose();
}
{
 const f=fixture();f.begin(1);const dt=f.daily.prepareResumeAfterGuard(1),mt=f.mp.prepareResumeAfterGuard(1);assert(f.ready(mt,dt));
 try{assert(f.daily.commitPrepared(dt));throw Error("second commit transport exception");}catch{f.hold(1);}held(f);assert.equal(f.reset,0);f.dispose();
}
// Both commit, but release requires exact arbiter authority, not equal
// object or old token. No late input/guide before both valid releases.
{
 const f=fixture();f.begin(1);const dt=f.daily.prepareResumeAfterGuard(1),mt=f.mp.prepareResumeAfterGuard(1);assert(f.ready(mt,dt));
 assert(f.mp.commitPrepared(mt));assert(f.daily.commitPrepared(dt));f.blockers();
 assert(!f.mp.releasePrepared(mt,f.initial));assert(!f.daily.releasePrepared(dt,{epoch:1,committedAt:performance.now()}));f.blockers();
 assert(f.release(mt,dt,1));assert(!f.mp.snapshot().locked&&!f.daily.snapshot().locked);assert.equal(f.reset,1);assert.equal(f.frames.size,1);assert.equal(f.guideFrames,0);assert(!f.daily.startCommittedGuide(dt));f.flush();assert.equal(f.guideFrames,1);
 f.begin(2);assert(!f.daily.commitPrepared(dt));assert(!f.mp.commitPrepared(mt));f.hold(2);f.dispose();
}
// If second release refuses or guide reset throws AFTER arbiter release,
// terminal same-generation hold re-inerts both and revokes world authority.
{
 const f=fixture();f.begin(1);const dt=f.daily.prepareResumeAfterGuard(1),mt=f.mp.prepareResumeAfterGuard(1);assert(f.ready(mt,dt));assert(f.mp.commitPrepared(mt));assert(f.daily.commitPrepared(dt));assert(f.mp.readyToRelease(mt)&&f.daily.readyToRelease(dt));
 assert(f.ap.resumeAfterGuard(1));const auth=f.ap.inputAuthority();assert(f.arb.blocked()&&f.ap.snapshot().hostHeld);assert(f.mp.releasePrepared(mt,auth));assert(f.direct(f.save,"click").defaultPrevented);assert(!f.daily.releasePrepared(Object.freeze({epoch:1}),auth));f.hold(1);held(f);assert.equal(f.reset,0);f.dispose();
}
{
 const f=fixture();f.begin(1);const dt=f.daily.prepareResumeAfterGuard(1),mt=f.mp.prepareResumeAfterGuard(1);assert(f.ready(mt,dt));assert(f.mp.commitPrepared(mt));assert(f.daily.commitPrepared(dt));f.failGuide();assert(!f.release(mt,dt,1));held(f);assert.equal(f.reset,1);f.dispose();
}
console.log("PASS actual optional owner helper split + real arbiter: private prepare/commit/release tokens, terminal re-hold, guide one only after both; fake controller/DOM only");

// Even after exact arbiter authority minted and both owners released,
// upstream host gate blocks scene/direct input until guide start and seals.
// A reentrant premature shared frame is terminal HOLD and cannot run guide.
{
 const f=fixture();f.begin(1);const dt=f.daily.prepareResumeAfterGuard(1),mt=f.mp.prepareResumeAfterGuard(1);assert(f.ready(mt,dt));assert(f.mp.commitPrepared(mt));assert(f.daily.commitPrepared(dt));assert(f.mp.readyToRelease(mt)&&f.daily.readyToRelease(dt));assert(f.ap.resumeAfterGuard(1));const auth=f.ap.inputAuthority();
 assert(f.mp.releasePrepared(mt,auth)&&f.daily.releasePrepared(dt,auth));assert(f.arb.blocked()&&f.ap.snapshot().hostHeld);assert(f.daily.startCommittedGuide(dt));assert.equal(f.frames.size,1);assert(f.direct(f.link,"click").defaultPrevented);f.flush();assert.equal(f.guideFrames,0);assert(f.daily.snapshot().failed);assert(!f.daily.sealPrepared(dt));f.hold(1);held(f);f.dispose();
}
console.log("PASS outer host interlock: exact arbiter token during both owner releases, guide+seals still input-blocked, premature frame terminal hold");

// Both owners already sealed but a foreign actual close makes final host
// publication fail; same-generation terminal hold re-inerts sealed owners
// and cancels pending guide without synthesizing a reopen.
{
 const f=fixture();f.begin(1);const dt=f.daily.prepareResumeAfterGuard(1),mt=f.mp.prepareResumeAfterGuard(1);assert(f.ready(mt,dt));assert(f.mp.commitPrepared(mt)&&f.daily.commitPrepared(dt));assert(f.mp.readyToRelease(mt)&&f.daily.readyToRelease(dt));assert(f.ap.resumeAfterGuard(1));const auth=f.ap.inputAuthority();
 assert(f.mp.releasePrepared(mt,auth)&&f.daily.releasePrepared(dt,auth));assert(f.finishSeals(mt,dt,auth));assert(f.ap.snapshot().hostHeld);
 f.dd.open=false;assert(!f.publish(auth));f.hold(1);held(f);assert(!f.dd.open);f.dispose();
}

// Publication uses a coordinator-only proof and a NEW receipt authority.
// A trusted event created after release authority minted but before final
// host publication cannot become a new action merely because delivery is late.
{
 const f=fixture(null);f.begin(1);const dt=f.daily.prepareResumeAfterGuard(1),mt=f.mp.prepareResumeAfterGuard(1);assert(f.ready(mt,dt));assert(f.mp.commitPrepared(mt)&&f.daily.commitPrepared(dt));assert(f.mp.readyToRelease(mt)&&f.daily.readyToRelease(dt));assert(f.ap.resumeAfterGuard(1));const release=f.ap.inputAuthority(),minted=release.committedAt;
 f.advanceTime(1);const queued=performance.now();assert(queued>minted);
 assert(f.mp.releasePrepared(mt,release)&&f.daily.releasePrepared(dt,release));assert(!f.ap.publishHostRelease(release));assert(!f.ap.publishHostRelease(release,Object.freeze({epoch:1})));
 assert(f.finishSeals(mt,dt,release));f.advanceTime(1);assert(!f.ap.publishHostRelease(release));assert(f.publish(release));const receipt=f.ap.inputAuthority();assert(receipt!==release);assert(receipt.committedAt>queued);assert.equal(f.ap.hostInputFloor(1),receipt.committedAt);assert(!f.ap.ownsCommittedAuthority(receipt,1));
 f.advanceTime(1);const move={type:"pointermove",isTrusted:true,timeStamp:performance.now(),movementX:1,movementY:0};
 assert(!f.ap.admitInput(release,move));assert(!f.ap.admitInput(receipt,{...move,timeStamp:queued}));assert(!f.ap.admitInput(receipt,{...move,timeStamp:receipt.committedAt}));assert(!f.ap.admitInput(receipt,{...move,timeStamp:performance.now()+100}));assert(!f.ap.admitInput(receipt,{...move,timeStamp:performance.now()+.5}));assert(f.ap.admitInput(receipt,move));
 assert(f.direct(f.save,"pointerdown",{timeStamp:queued}).defaultPrevented);assert(f.direct(f.save,"keydown",{key:"Enter",timeStamp:queued}).defaultPrevented);assert(f.direct(f.field,"beforeinput",{timeStamp:queued}).defaultPrevented);
 assert(f.direct(f.link,"pointermove",{movementX:1,movementY:0,timeStamp:queued}).defaultPrevented);assert(f.direct(f.link,"click",{timeStamp:queued}).defaultPrevented);assert(f.direct(f.link,"focus",{timeStamp:queued}).defaultPrevented);
 for(const type of ["paste","cut","drop","wheel","change","compositionstart","compositionupdate","compositionend","focusin","touchmove"])assert(f.direct(f.field,type,{timeStamp:queued,cancelable:true}).defaultPrevented,type);
 assert(f.direct(f.field,"wheel",{timeStamp:performance.now()+.5,cancelable:true}).defaultPrevented);assert(f.direct(f.link,"pointermove",{movementX:1,movementY:0,timeStamp:performance.now()+.5}).defaultPrevented);
 // Direct owner fresh actual movement uses the final floor as well.
 assert(!f.direct(f.link,"pointermove",{movementX:1,movementY:0,timeStamp:performance.now()}).defaultPrevented);
 assert.equal(f.writes,0);assert.equal(f.links,0);f.dispose();
}
// Terminal hold BEFORE any arbiter suspend, including an original modal
// already mounted and a retained draft. No new authority or old resume.
{
 const f=fixture("mailbox");const old=f.initial;f.hold(1);held(f);assert(f.md.open);assert(!f.ap.resumeAfterGuard(1));assert(!f.arb.request("dailyDive",old));assert(!f.arb.resume(4,5,old));assert.equal(f.ap.inputAuthority(),null);assert.equal(f.field.value,"memory draft");assert(f.direct(f.save,"click").defaultPrevented);f.dispose();
}
{
 const f=fixture();assert(f.mp.quiesceCommitted(2));assert(f.daily.quiesceCommitted(2));assert(f.ap.quiesceCommitted(2));f.hold(2);held(f);assert(f.dd.open);assert(!f.ap.suspendView(2));assert(!f.ap.resumeAfterGuard(2));assert.equal(f.reset,0);f.dispose();
}
console.log("PASS final host publication floor and private proof: interlock-born trusted event rejected by both owners/scene, new receipt token, pre-suspend fatal hold");
