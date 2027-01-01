// Deterministic source-only test: original controller+guide+spray and real
// optional owner ports with mock DOM/clock (NOT real CSS/top-layer/IME).
import assert from "node:assert/strict";
import {initializeDailyDive} from "../src/ui/daily-deep-dive.js";
class Classes{
 constructor(){this.values=new Set();}
 add(...ks){for(const k of ks)this.values.add(k);}
 remove(...ks){for(const k of ks)this.values.delete(k);}
 contains(k){return this.values.has(k);}
 toggle(k,v=!this.contains(k)){v?this.add(k):this.remove(k);return v;}
}
class MockMutationObserver{
 constructor(fn){this.fn=fn;this.rows=[];this.node=null;}
 observe(node){this.node=node;(node.openWatchers??=new Set()).add(this);}
 takeRecords(){return this.rows.splice(0);}
 disconnect(){this.node?.openWatchers.delete(this);this.node=null;this.rows=[];}
}
class Node{
 constructor(name,parent=null){this.name=name;this.parentElement=parent;this.children=[];this.handlers=new Map();this.parts=new Map();this.attributes=new Map();this.classList=new Classes();this.dataset={};this.style={sets:0,setProperty(){this.sets++}};this.hidden=false;this.inert=false;this.open=false;this.isConnected=true;this.offsetWidth=100;this.offsetHeight=100;this.offsetLeft=0;this.offsetTop=0;this.hover=false;this.animations=[];this.focusCalls=0;}
 get open(){return !!this._open;}
 set open(value){value=!!value;if(value===!!this._open)return;this._open=value;for(const w of this.openWatchers??[])w.rows.push({type:"attributes",attributeName:"open"});}
 append(...children){for(const child of children){if(child.parentElement){const ar=child.parentElement.children;const i=ar.indexOf(child);if(i!==-1)ar.splice(i,1);}child.parentElement=this;this.children.push(child)}}
 insertBefore(child,before){this.append(child);}
 insertAdjacentHTML(){}
 replaceChildren(){this.children=[];}
 get firstChild(){return this.children[0]??null;}
 get firstElementChild(){return this.firstChild;}
 remove(){if(this.parentElement){const a=this.parentElement.children;a.splice(a.indexOf(this),1);}this.isConnected=false;}
 addEventListener(t,f,o){let a=this.handlers.get(t);if(!a)this.handlers.set(t,a=[]);a.push({f,c:o===true||o?.capture===true});}
 removeEventListener(t,f,o){const a=this.handlers.get(t)??[];this.handlers.set(t,a.filter(x=>x.f!==f||x.c!==(o===true||o?.capture===true)));}
 setAttribute(k,v){this.attributes.set(k,String(v));}
 removeAttribute(k){this.attributes.delete(k);if(k.startsWith("data-"))delete this.dataset[k.slice(5).replace(/-([a-z])/g,(_,x)=>x.toUpperCase())];}
 hasAttribute(k){return this.attributes.has(k);}
 getAttribute(k){return this.attributes.get(k)??null;}
 toggleAttribute(k,v){v?this.setAttribute(k,""):this.removeAttribute(k);}
 matches(k){return k===":hover"?this.hover:k===":focus-visible"?this.focusVisible===true:false;}
 closest(k){if((this.name==="game"&&k.includes("a"))||(this.name==="game"&&k===".game")||(this.name==="trigger"&&k.includes("button"))||(this.name==="tail"&&k.includes(".tail")))return this;return this.parentElement?.closest(k)??null;}
 contains(n){for(let p=n;p;p=p.parentElement)if(p===this)return true;return false;}
 getBoundingClientRect(){return this.box??{left:0,top:0,right:100,bottom:100,width:100,height:100};}
 getAnimations(){return this.animations;}
 querySelector(k){if(!this.parts.has(k)){const p=new Node(k,this);if(k===".pointer-gaze"){const face=new Node("face",this);p.parentElement=face;}this.parts.set(k,p);}return this.parts.get(k);}
 querySelectorAll(k){return k===".game"?this.games??[]:[this.querySelector(k)];}
 cloneNode(){return new Node("avatar");}
 focus(){this.focusCalls++;for(let p=this;p;p=p.parentElement)if(p.name==="shadow"){p.activeElement=this;break;}emit(this,"focus");}
 showModal(){assert(!this.open);this.open=true;this.opens=(this.opens??0)+1;}
 close(){assert(this.open);this.open=false;this.closes=(this.closes??0)+1;this.closeEvents.push(()=>emit(this,"close"));}
}
function emit(n,type,props={}){
 globalThis.advanceMockEvent?.();
 const path=[];for(let p=n;p;p=p.parentElement)path.push(p);
 const e={type,target:n,isTrusted:true,pointerType:"mouse",pointerId:1,button:0,detail:1,movementX:1,movementY:0,clientX:55,clientY:55,timeStamp:performance.now(),defaultPrevented:false,stopped:false,immediate:false,composedPath:()=>path,
 preventDefault(){this.defaultPrevented=true;},stopPropagation(){this.stopped=true;},stopImmediatePropagation(){this.immediate=this.stopped=true;},...props};
 function call(el,c){for(const {f,c:cap} of [...(el.handlers.get(type)??[])]){if(c===cap)f(e);if(e.immediate)break;}}
 for(const p of [...path].reverse()){call(p,true);if(e.stopped)break;}
 if(!e.stopped)for(const p of path){call(p,false);if(e.stopped)break;}
 // Browser default simulation only; actual new-tab activation remains HOLD.
 if((type==="click"||type==="auxclick")&&n.name==="game"&&!e.defaultPrevented)n.links=(n.links??0)+1;
 if(type==="cancel"&&!e.defaultPrevented&&n.open)n.close();
 return e;
}
function harness(optional,reduce=true,authorizeCommittedMotion=null,signals={}){
 let now=0,next=0;const pending=new Map(),stale=[],closes=[],opens=[],resumes=[],requests=[],step=[];
 const schedule=(fn,delay,kind)=>{const id=++next;pending.set(id,{id,fn,at:now+delay,kind});return id;};
 const cancel=id=>{if(pending.has(id))stale.push(pending.get(id));pending.delete(id);};
 function tick(ms){const until=now+ms;for(;;){const job=[...pending.values()].filter(j=>j.at<=until).sort((a,b)=>a.at-b.at||a.id-b.id)[0];if(!job)break;now=job.at;pending.delete(job.id);job.fn(now);}now=until;}
 globalThis.advanceMockEvent=()=>{now+=.001;};globalThis.performance={now:()=>now};globalThis.setTimeout=(fn,ms)=>schedule(fn,ms,"timer");globalThis.clearTimeout=cancel;
 globalThis.requestIdleCallback=fn=>schedule(fn,40,"idle");globalThis.cancelIdleCallback=cancel;
 globalThis.innerWidth=960;globalThis.innerHeight=640;globalThis.devicePixelRatio=1;globalThis.matchMedia=()=>({matches:reduce});
 const doc=new Node("document"),body=new Node("body",doc),html=new Node("html",doc),win=new Node("window"),stage=new Node("stage",body),host=new Node("host",stage),shadow=new Node("shadow",host),trigger=new Node("trigger",shadow),tail=new Node("tail",shadow),menu=new Node("dialog",shadow),pane=new Node("pane",menu),tray=new Node("tray",menu),spray=new Node("spray",menu),game=new Node("game",tray);
 menu.games=[game,new Node("game",tray)];menu.closeEvents=[];
 shadow.parts.set(".trigger",trigger);shadow.parts.set(".tail",tail);shadow.parts.set("dialog",menu);
 menu.parts.set(".dive-panel",pane);menu.parts.set("nav",tray);menu.parts.set(".scene-spray",spray);
 host.attachShadow=()=>shadow;
 Object.assign(doc,{body,documentElement:html,hidden:false,getElementById:()=>null,createElement:tag=>tag==="div"?host:new Node(tag),createElementNS:(_,tag)=>new Node(tag),createDocumentFragment:()=>new Node("fragment")});
 globalThis.document=doc;globalThis.window=win;globalThis.ResizeObserver=undefined;globalThis.MutationObserver=MockMutationObserver;
 stage.playerMenuFacing={location:()=>({x:1,y:2}),resumeMouse:(x,y)=>resumes.push([x,y]),step:t=>{step.push(t);return{heading:-Math.PI/2,turning:false};},steer(){},rest(){}};
 const ui=initializeDailyDive({sceneStage:stage,resolveAsset:x=>x,createAvatar:()=>new Node("avatar"),queueFrame:fn=>schedule(fn,16,"frame"),cancelFrame:cancel,onOpen:()=>opens.push(now),onClose:()=>closes.push(now),onOpenRequest:(...a)=>requests.push(a),onViewResume:()=>step.push("reset"),viewSuspension:optional,authorizeCommittedMotion,...signals});
 const click=n=>{emit(n,"pointerdown");emit(n,"pointerup");return emit(n,"click");};
 return {ui,p:ui.viewSuspension,trigger,tail,menu,pane,stage,host,shadow,game,spray,win,doc,opens,closes,resumes,requests,step,pending,stale,tick,click,flushClose:()=>{for(const f of menu.closeEvents.splice(0))f()},flushStale:()=>{for(const j of stale.splice(0))j.fn(now);}};
}
// Default owner retains synthetic opening, original dwell and zero-delay close.
{
 const a=harness(false);assert.equal(a.p,undefined);a.trigger.hover=true;emit(a.trigger,"pointerenter",{isTrusted:false});a.tick(125);assert(a.menu.open);assert.equal(a.opens.length,1);
 emit(a.game,"click",{isTrusted:false});assert.equal(a.game.links,1);a.tick(0);a.flushClose();assert.equal(a.closes.length,1);a.ui.dispose();
}
// Closed stable owner: old hover and prewarm callbacks cannot create a new
// modal or guide, lock cannot reposition or act, guard resumes fresh only.
{
 const a=harness(true);const p=a.p;a.trigger.hover=true;emit(a.trigger,"pointerenter");assert.equal(p.snapshot().pending,2);
 assert(p.quiesceCommitted(1));assert(p.suspendView(1));assert(a.menu.inert&&a.host.inert&&a.trigger.inert&&a.tail.inert);
 a.flushStale();a.tick(1000);assert.equal(p.snapshot().pending,0);assert.equal(a.opens.length,0);
 assert(emit(a.trigger,"click").defaultPrevented);assert(emit(a.tail,"click").defaultPrevented);assert(emit(a.game,"auxclick",{button:1}).defaultPrevented);
 const sets=a.menu.style.sets;emit(a.win,"resize");assert.equal(a.menu.style.sets,sets);
 assert(!p.resumeAfterGuard(1));assert(!p.layoutLocked(2));assert(p.layoutLocked(1));assert(!p.layoutLocked(1));assert(p.resumeAfterGuard(1));assert(!a.menu.inert&&!a.host.inert);
 assert(emit(a.trigger,"pointerenter").defaultPrevented);assert(emit(a.trigger,"click").defaultPrevented);a.tick(500);assert.equal(a.opens.length,0);
 emit(a.trigger,"pointermove",{isTrusted:false});a.tick(200);assert.equal(a.opens.length,0);
 emit(a.trigger,"pointermove");a.tick(125);assert(a.menu.open);assert.equal(a.opens.length,1);assert.equal(a.requests.length,1);
 a.ui.dispose();
}
// Stable open reduced menu preserves one actual owner and guide, no idle
// or stale input while locked, geometry once, accepted fresh link closes once.
{
 const a=harness(true);const p=a.p;a.click(a.trigger);assert(a.menu.open);a.shadow.activeElement=a.game;
 emit(a.game,"pointermove");assert(p.snapshot().pending>0);assert(p.quiesceCommitted(2));assert(p.suspendView(2));
 const oldStep=a.step.length,oldGuide=a.menu.children.length,oldFocus=a.game.focusCalls,sets=a.menu.style.sets;
 a.flushStale();a.tick(3000);assert.equal(a.step.length,oldStep);assert.equal(a.menu.children.length,oldGuide);
 for(const type of ["click","auxclick","keydown","keyup","pointermove","cancel","animationend","transitionend"])assert(emit(type==="cancel"?a.menu:a.game,type,{key:"Enter",button:type==="auxclick"?1:0}).defaultPrevented);
 emit(a.win,"resize");assert.equal(a.menu.style.sets,sets);assert.equal(a.opens.length,1);assert.equal(a.closes.length,0);assert(a.menu.open);
 assert(p.layoutLocked(2));assert.equal(a.menu.style.sets,sets+4);assert(p.resumeAfterGuard(2));assert.equal(a.game.focusCalls,oldFocus+1);
 assert.equal(a.step.at(-1),"reset");assert.equal(p.snapshot().pending,1);a.tick(16);assert.equal(a.step.length,oldStep+2);
 assert(emit(a.game,"click").defaultPrevented);assert(emit(a.game,"auxclick",{button:1}).defaultPrevented);assert(emit(a.menu,"cancel").defaultPrevented);
 a.click(a.game);assert.equal(a.game.links,1);assert(p.quiesceCommitted(3));assert.equal(a.closes.length,1);assert(!a.menu.open);
 assert(p.suspendView(3));a.flushClose();a.flushStale();assert(!p.snapshot().failed);assert(p.layoutLocked(3));assert(p.resumeAfterGuard(3));a.tick(0);assert.equal(a.game.links,1);assert.equal(a.closes.length,1);a.ui.dispose();
}
// Opening/receding/spray/active CSS are explicitly held, not approximated.
{
 const a=harness(true,false);const p=a.p;a.click(a.trigger);assert(!p.quiesceCommitted(1));
 emit(a.pane,"animationend",{animationName:"resurface"});assert(!p.quiesceCommitted(1));a.tick(1870);assert(p.quiesceCommitted(1));
 a.menu.animations=[{playState:"running",pending:false}];assert(!p.suspendView(1));a.menu.animations=[];assert(p.quiesceCommitted(1));emit(a.menu,"pointermove",{clientX:999,clientY:999});assert(!p.suspendView(1));assert(!p.quiesceCommitted(1));
 a.tick(240);assert(a.menu.classList.contains("receding"));assert(!p.quiesceCommitted(1));a.tick(254);a.flushClose();assert.equal(a.closes.length,1);assert(p.quiesceCommitted(1));a.ui.dispose();
}
// Fatal renderer locks mounted modal and blocks actual default/callbacks.
{
 const a=harness(true);const p=a.p;a.click(a.trigger);assert(p.quiesceCommitted(1));assert(p.suspendView(1));assert(p.failLocked(1));assert(!p.layoutLocked(1));assert(!p.resumeAfterGuard(1));
 assert(a.menu.open&&a.menu.inert);assert(emit(a.game,"click").defaultPrevented);a.tick(4000);assert.equal(a.closes.length,0);assert.equal(p.snapshot().pending,0);
 a.menu.close();a.flushClose();assert(p.snapshot().failed);assert.equal(a.closes.length,0);a.ui.dispose();
}
console.log("PASS Daily Dive source owner: default, stable open/closed epochs, canceled stale prewarm/hover/guide work, guarded layout/resume, real source close once, explicit CSS/exit/splash HOLD, failed mounted owner; mock only");

// Same open boolean is insufficient; focus callbacks and inert restore can
// throw or mutate actual modal incarnation. Both must leave owner inert.
{
 const a=harness(true),p=a.p;a.click(a.trigger);a.shadow.activeElement=a.game;assert(p.quiesceCommitted(1));assert(p.suspendView(1));assert(p.layoutLocked(1));
 a.game.focus=()=>{a.menu.close();a.menu.showModal();};assert(!p.resumeAfterGuard(1));assert(p.snapshot().failed&&p.snapshot().locked);assert(a.menu.open&&a.menu.inert&&a.host.inert);a.flushClose();assert.equal(a.closes.length,0);a.ui.dispose();
}
{
 const a=harness(true),p=a.p;a.click(a.trigger);a.shadow.activeElement=a.game;assert(p.quiesceCommitted(1));assert(p.suspendView(1));assert(p.layoutLocked(1));
 a.game.focus=()=>{throw Error("focus unavailable");};assert(!p.resumeAfterGuard(1));assert(a.menu.inert&&a.host.inert&&p.snapshot().failed);a.ui.dispose();
}
// Old event timestamp, synthetic or stationary layout movement cannot start
// hover or reopen. Matching direct touch/pen click after implicit leave
// retains original browser default once; different id/type is blocked.
{
 const a=harness(true),p=a.p;assert(p.quiesceCommitted(1));assert(p.suspendView(1));assert(p.layoutLocked(1));const old=performance.now()-1;assert(p.resumeAfterGuard(1));a.trigger.hover=true;
 assert(emit(a.trigger,"pointerdown",{timeStamp:old}).defaultPrevented);assert(emit(a.trigger,"keydown",{timeStamp:old,key:"Enter"}).defaultPrevented);
 assert(emit(a.trigger,"pointermove",{movementX:0,movementY:0}).defaultPrevented);a.tick(500);assert.equal(a.opens.length,0);
 const direct={pointerType:"pen",pointerId:7};emit(a.trigger,"pointerdown",direct);emit(a.trigger,"pointerup",direct);emit(a.trigger,"pointerleave",direct);
 assert(emit(a.trigger,"click",{...direct,pointerType:"touch"}).defaultPrevented);assert.equal(a.opens.length,0);
 emit(a.trigger,"pointerdown",direct);emit(a.trigger,"pointerup",direct);emit(a.trigger,"pointerleave",direct);assert(!emit(a.trigger,"click",direct).defaultPrevented);assert(a.menu.open);
 emit(a.game,"pointerdown",direct);emit(a.game,"pointerup",direct);emit(a.game,"pointerleave",direct);assert(!emit(a.game,"click",direct).defaultPrevented);assert.equal(a.game.links,1);a.tick(0);a.flushClose();assert.equal(a.closes.length,1);a.ui.dispose();
}
console.log("PASS Daily Dive follow-up: focus exception and modal incarnation, monotonic stale/zero movement rejection, direct pen leave->click and link once");

// Closed hoverBlocked: a genuine exit hidden by inert does not itself
// authorize replay. Only a post-guard nonzero trusted world move outside the
// exact committed rect, with the host's current generation capability, can
// reconcile the blocked trigger. Next fresh entry still waits 125ms.
{
 let authority=null;
 const a=harness(true,true,(_e,t)=>t===authority),p=a.p;
 a.trigger.hover=true;a.click(a.trigger);
 a.click(a.game);a.tick(0);a.flushClose();a.tick(16);
 assert(!a.menu.open);assert.equal(a.opens.length,1);assert.equal(a.closes.length,1);
 assert(p.quiesceCommitted(1));assert(p.suspendView(1));
 a.trigger.hover=false;assert(emit(a.trigger,"pointerleave",{clientX:300,clientY:300}).defaultPrevented);
 assert(p.layoutLocked(1));assert(p.resumeAfterGuard(1));authority=Object.freeze({epoch:1});a.tick(1);
 const event={type:"pointermove",pointerType:"mouse",buttons:0,isTrusted:true,timeStamp:performance.now(),movementX:3,movementY:1,clientX:300,clientY:300};
 assert(!p.noteCommittedWorldMotion(event,Object.freeze({epoch:1})));
 assert(!p.noteCommittedWorldMotion(event,{epoch:0}));
 assert(!p.noteCommittedWorldMotion({...event,movementX:0,movementY:0},authority));
 assert(!p.noteCommittedWorldMotion({...event,pointerType:"touch"},authority));assert(!p.noteCommittedWorldMotion({...event,buttons:1},authority));
 assert(!p.noteCommittedWorldMotion({...event,timeStamp:event.timeStamp-100},authority));
 assert(!p.noteCommittedWorldMotion({...event,clientX:55,clientY:55},authority));
 a.trigger.box={left:200,top:200,right:400,bottom:400,width:200,height:200};
 assert(!p.noteCommittedWorldMotion(event,authority)); // changed uncommitted DOM bounds
 a.trigger.box=null;
 a.trigger.hover=true;emit(a.trigger,"pointermove");a.tick(500);assert.equal(a.opens.length,1);
 a.trigger.hover=false;a.tick(1);
 assert(p.noteCommittedWorldMotion({...event,timeStamp:performance.now()},authority));
 assert(!p.noteCommittedWorldMotion({...event,timeStamp:performance.now()},authority));
 a.tick(500);assert.equal(a.opens.length,1);assert.equal(p.snapshot().pending,0);
 a.trigger.hover=true;emit(a.trigger,"pointerenter");emit(a.trigger,"pointermove");
 a.tick(124);assert.equal(a.opens.length,1);a.tick(1);assert.equal(a.opens.length,2);assert(a.menu.open);a.ui.dispose();
}
console.log("PASS closed hoverBlocked: committed token, genuine outside move and unchanged rect only; no stale hover/replay; fresh dwell retained");

// A saved eligible Daily Dive choice must actually regain focus. Inert or
// focus restoration inducing new CSS work must HOLD, not synthesize phase.
for(const fault of ["focus","css"]){
 const a=harness(true),p=a.p;a.click(a.trigger);a.shadow.activeElement=a.game;assert(p.quiesceCommitted(1));assert(p.suspendView(1));assert(p.layoutLocked(1));a.shadow.activeElement=null;
 if(fault==="focus")a.game.focus=()=>{};
 else{const focus=a.game.focus.bind(a.game);a.game.focus=()=>{focus();a.menu.animations=[{playState:"running",pending:false}];};}
 assert(!p.resumeAfterGuard(1),fault);assert(p.snapshot().failed&&p.snapshot().locked&&a.menu.inert&&a.host.inert);assert.equal(a.opens.length,1);assert.equal(a.closes.length,0);a.ui.dispose();
}
console.log("PASS Daily Dive late focus/CSS witness: silent no-op or newly active transition holds mounted owner");

// Pure readiness neither settles an accepted link nor creates a timer/frame.
// Original timer/CSS completion emits the optional owner signal; terminal
// lock notifies synchronously once and leaves the mounted modal untouched.
{
 let signals=0,holds=0;const a=harness(true,false,null,{onViewReadinessChange:()=>signals++,onViewTerminalHold:()=>holds++}),p=a.p;
 assert.equal(p.readyForQuiesce(),"ready");a.click(a.trigger);assert.equal(p.readyForQuiesce(),"defer");const pending=a.pending.size,opens=a.opens.length;
 assert.equal(p.readyForQuiesce(),"defer");assert.equal(a.pending.size,pending);assert.equal(a.opens.length,opens);
 emit(a.pane,"animationend",{animationName:"resurface"});a.tick(1870);await Promise.resolve();assert(signals>0);assert.equal(p.readyForQuiesce(),"ready");
 const before=signals;a.click(a.game);assert.equal(a.game.links,1);assert(a.menu.open);assert.equal(p.readyForQuiesce(),"defer");assert(a.menu.open);assert.equal(a.closes.length,0);
 a.tick(0);a.flushClose();await Promise.resolve();assert(signals>before);assert.equal(a.closes.length,1);assert.equal(p.readyForQuiesce(),"ready");
 assert(p.quiesceCommitted(1));assert(p.suspendView(1));assert(p.holdFailed(1));assert.equal(holds,1);assert(p.holdFailed(1));assert.equal(holds,1);assert.equal(p.readyForQuiesce(),"hold");assert.equal(a.closes.length,1);a.ui.dispose();
}
console.log("PASS Daily pure readiness, original completion signal, synchronous terminal hold without synthetic timer/close");
