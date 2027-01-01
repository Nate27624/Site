// Actual original mounted mailbox and Daily Dive controllers with local mock
// DOM/event clock. No real browser, native top-layer/IME/AT/CSS or GL evidence.
import assert from "node:assert/strict";
import {mountNativeWorldUi} from "../labs/world/native-ui-bridge.js";
import {MAIL_MASKS} from "../labs/world/native-mailbox-provider.js";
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
 constructor(name,parent=null){this.name=name;this.parentElement=parent;this.children=[];this.handlers=new Map();this.parts=new Map();this.attributes=new Map();this.classList=new Classes();this.dataset={};this.geometryWrites=0;const el=this;this.style=new Proxy({sets:0,setProperty(){this.sets++}},{set(target,key,value){if(["left","top","width","height"].includes(key))el.geometryWrites++;target[key]=value;return true;}});this.hidden=false;this.inert=false;this.open=false;this.isConnected=true;this.offsetWidth=100;this.offsetHeight=100;this.offsetLeft=0;this.offsetTop=0;this.hover=false;this.animations=[];this.focusCalls=0;this.value="";this.disabled=false;this.scrollLeft=0;this.scrollTop=0;this.selectionStart=0;this.selectionEnd=0;this.selectionDirection="none";this.closeEvents=[];}
 setSelectionRange(a,b,d){this.selectionStart=a;this.selectionEnd=b;this.selectionDirection=d;}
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
 closest(k){if((["button","input","textarea","a"].includes(this.name)&&k.includes(this.name))||(this.name==="game"&&k.includes("a"))||(this.name==="game"&&k===".game")||(this.name==="trigger"&&k.includes("button"))||(this.name==="tail"&&k.includes(".tail")))return this;return this.parentElement?.closest(k)??null;}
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
 const e={type,target:n,isTrusted:true,pointerType:"mouse",pointerId:1,button:0,buttons:0,detail:1,movementX:1,movementY:0,clientX:55,clientY:55,timeStamp:performance.now(),defaultPrevented:false,stopped:false,immediate:false,composedPath:()=>path,
 preventDefault(){this.defaultPrevented=true;},stopPropagation(){this.stopped=true;},stopImmediatePropagation(){this.immediate=this.stopped=true;},...props};
 function call(el,c){for(const {f,c:cap} of [...(el.handlers.get(type)??[])]){if(c===cap)f(e);if(e.immediate)break;}if(!c&&!e.immediate&&typeof el["on"+type]==="function")el["on"+type](e);}
 for(const p of [...path].reverse()){call(p,true);if(e.stopped)break;}
 if(!e.stopped)for(const p of path){call(p,false);if(e.stopped)break;}
 // Browser default simulation only; actual new-tab activation remains HOLD.
 if((type==="click"||type==="auxclick")&&n.name==="game"&&!e.defaultPrevented)n.links=(n.links??0)+1;
 if(type==="cancel"&&!e.defaultPrevented&&n.open)n.close();
 return e;
}

class Storage {
 constructor(){this.data=new Map();this.calls=[];this.reads=0;this.fail=false;this.failReadAt=Infinity;}
 get length(){if(++this.reads>=this.failReadAt)throw Error("read unavailable");return this.data.size;}
 key(i){if(++this.reads>=this.failReadAt)throw Error("read unavailable");return [...this.data.keys()][i]??null;}
 getItem(k){if(++this.reads>=this.failReadAt)throw Error("read unavailable");return this.data.get(k)??null;}
 setItem(k,v){this.calls.push(["set",k,String(v)]);if(this.fail)throw Error("storage failure");this.data.set(k,String(v));}
 removeItem(k){this.calls.push(["remove",k]);if(this.fail)throw Error("storage failure");this.data.delete(k);}
}

function fixture({reduced=true}={}){
 let now=10,seq=0,clockFault=false,clockCalls=0,geometry={left:0,top:0,unit:1},held=0,requests=[],reports=[],moves=[],receipts=new WeakSet(),accepted=null,guard=null,acceptedGuard=null,guardEpoch=null,guardKey=null,confirmFault=false;
 const pending=new Map(),stale=[],schedule=(fn,delay)=>{const id=++seq;pending.set(id,{id,fn,at:now+delay});return id;},cancel=id=>{if(pending.has(id))stale.push(pending.get(id));pending.delete(id);};
 const tick=ms=>{const until=now+ms;for(;;){const job=[...pending.values()].filter(j=>j.at<=until).sort((a,b)=>a.at-b.at||a.id-b.id)[0];if(!job)break;now=job.at;pending.delete(job.id);job.fn(now);}now=until;};
 const doc=new Node("document"),body=new Node("body",doc),html=new Node("html",doc),head=new Node("head",doc),win=new Node("window");
 const mh=new Node("mailHost"),mr=new Node("shadow",mh),md=new Node("dialog",mr),elements=new Map([["dialog",md]]);mh.attachShadow=()=>mr;
 for(const id of ["list","status","inbox","drafts","read","compose","save","write","close","legacy-notice"]){const n=new Node(["inbox","drafts","save","write","close"].includes(id)?"button":"div",md);elements.set("#"+id,n);}
 const fields=[new Node("input",elements.get("#compose")),new Node("input",elements.get("#compose")),new Node("textarea",elements.get("#compose"))];
 mr.querySelector=id=>elements.get(id);mr.querySelectorAll=()=>fields;mr.activeElement=null;
 const stage=new Node("stage"),dh=new Node("diveHost"),dr=new Node("shadow",dh),trigger=new Node("trigger",dr),tail=new Node("tail",dr),dd=new Node("dialog",dr),pane=new Node("pane",dd),tray=new Node("tray",dd),spray=new Node("spray",dd),game=new Node("game",tray);
 dd.games=[game,new Node("game",tray)];dr.parts.set(".trigger",trigger);dr.parts.set(".tail",tail);dr.parts.set("dialog",dd);dd.parts.set(".dive-panel",pane);dd.parts.set("nav",tray);dd.parts.set(".scene-spray",spray);dh.attachShadow=()=>dr;
 const divs=[mh,stage,dh];
 Object.assign(doc,{body,head,documentElement:html,hidden:false,getElementById:()=>null,createElement:tag=>tag==="div"&&divs.length?divs.shift():new Node(tag),createElementNS:(_,tag)=>new Node(tag),createDocumentFragment:()=>new Node("fragment")});
 const storage=new Storage();
 globalThis.document=doc;globalThis.window=win;globalThis.localStorage=storage;globalThis.performance={now:()=>now};globalThis.MutationObserver=MockMutationObserver;globalThis.ResizeObserver=undefined;globalThis.innerWidth=960;globalThis.innerHeight=640;globalThis.devicePixelRatio=1;globalThis.matchMedia=()=>({matches:reduced});
 globalThis.advanceMockEvent=()=>{now+=.001;};globalThis.setTimeout=schedule;globalThis.clearTimeout=cancel;globalThis.requestIdleCallback=fn=>schedule(fn,40);globalThis.cancelIdleCallback=cancel;
 const map={boxes:{mailbox:[10,20,30,40]},mailMasks:Object.fromEntries(Object.entries(MAIL_MASKS).map(([k,sha256])=>[k,{sha256,size:[99,99],box:[10,20,30,40]}]))},masks=Object.fromEntries(Object.keys(MAIL_MASKS).map(k=>[k,new Uint8Array(9801)]));
 // This is an explicit mock of the FUTURE runtime raw receipt, not proof of
 // actual runtime integration. Both entry paths share one raw Event set.
 let ui;
 function ingest(e,kind){if(receipts.has(e)||!e.isTrusted||e.timeStamp<=ui.privateViewHost.finalPublicationFloor()||e.timeStamp>now)return false;receipts.add(e);if(kind==="scene"){moves.push(e);accepted=e;}return true;}
 ui=mountNativeWorldUi({map,masks,heading:{angle:0,turning:false,steer(){},step(){},rest(){}},clock:()=>now,reduce:{matches:reduced},location:()=>({x:1,y:2}),move:()=>{throw Error("stage bypass");},resume:()=>{},geometry:()=>geometry,resolveAsset:x=>x,releaseWorldInput:()=>{},onOpenRequest:(...args)=>requests.push(args),report:e=>reports.push(e),privateViewHost:{eventClock:()=>{clockCalls++;return clockFault?NaN:now;},admission:{available:()=>true,ownerEvent:()=>true,stage:e=>ingest(e,"scene"),mailbox:e=>ingest(e,"mailbox"),acceptedMotion:e=>accepted===e},acceptGuard:(g,e,k)=>{const ok=g!==null&&g===guard&&e===guardEpoch&&k===guardKey;if(ok)acceptedGuard=g;guard=null;return ok;},confirmGuard:(g,e,k)=>{const ok=!confirmFault&&g!==null&&g===acceptedGuard&&e===guardEpoch&&k===guardKey;acceptedGuard=null;return ok;},onHold:()=>held++}});
 assert.equal(divs.length,0);
 const port=ui.privateViewHost;
 function begin(key="same"){assert.equal(port.canSuspend(),"ready");assert(port.quiesce());assert(port.suspend());assert(port.layout(key));return port.snapshot().epoch;}
 function finish(key="same"){guard={};guardEpoch=port.snapshot().epoch;guardKey=key;now++;return port.resume(guard);}
 function click(n){emit(n,"pointerdown");emit(n,"pointerup");return emit(n,"click");}
 function type(i,value,inputType="insertText"){const e=emit(fields[i],"beforeinput",{inputType});if(!e.defaultPrevented){fields[i].value=value;emit(fields[i],"input",{inputType,isComposing:false});}return e;}
 function settle(){for(const x of [md,dd])for(const f of x.closeEvents.splice(0))f();}
 return {ui,port,stage,trigger,tail,game,dd,pane,mh,mr,md,fields,elements,storage,win,requests,reports,moves,begin,finish,click,type,tick,settle,setGeometry:v=>geometry=v,now:()=>now,flush:()=>ui.flush(now),get held(){return held},get clockCalls(){return clockCalls},faultClock:()=>{clockFault=true;},faultConfirm:()=>{confirmFault=true;}};
}
// Boot + warm layout exactly once per owner epoch. Release floor is private
// and only becomes finite after both original owner seals/publication.
{
 const f=fixture(),p=f.port;assert.equal(f.stage.geometryWrites,0);assert.equal(f.ui.mailboxButton.geometryWrites,0);assert.equal(f.stage.style.visibility,"hidden");assert.equal(f.ui.mailboxButton.style.visibility,"hidden");assert(f.ui.blocked());assert.equal(p.finalPublicationFloor(),null);f.begin();assert.equal(p.snapshot().layoutCount,1);assert.equal(f.stage.geometryWrites,4);assert.equal(f.ui.mailboxButton.geometryWrites,4);assert.equal(f.stage.style.visibility,"");assert.equal(f.ui.mailboxButton.style.visibility,"");assert(p.layout("same"));assert.equal(p.snapshot().layoutCount,1);assert.equal(f.stage.geometryWrites,4);assert.equal(f.ui.mailboxButton.geometryWrites,4);assert.equal(p.finalPublicationFloor(),null);const calls=f.clockCalls;assert(f.finish());assert.equal(f.clockCalls-calls,2);assert.equal(p.snapshot().publications,1);assert.equal(p.finalPublicationFloor(),f.now());assert(!f.ui.blocked());
 // Actual shadow-stage capture goes through raw admission, not legacy move
 // nor the second committed-motion witness. Duplicate raw object fails.
 const ev=emit(f.stage,"pointermove");assert.equal(f.moves.length,1);for(const h of f.stage.handlers.get("pointermove"))h.f(ev);assert.equal(f.moves.length,1);assert.equal(p.noteCommittedMotion(ev),false);
 emit(f.win,"resize");assert.equal(f.stage.geometryWrites,4);assert.equal(f.ui.mailboxButton.geometryWrites,4);f.begin();assert.equal(p.snapshot().layoutCount,2);assert(p.layout("same"));assert.equal(p.snapshot().layoutCount,2);assert.equal(f.stage.geometryWrites,8);assert.equal(f.ui.mailboxButton.geometryWrites,8);assert(f.finish());assert.equal(p.snapshot().publications,2);assert(p.finalPublicationFloor()>ev.timeStamp);for(const h of f.stage.handlers.get("pointermove"))h.f(ev);assert.equal(f.moves.length,1);
 f.ui.dispose();
}
// Real mounted Daily Dive: close the authored game link exactly once,
 // then test the post-guard exceptional outside motion witness without replay.
 {
 const f=fixture();f.begin();assert(f.finish());f.trigger.hover=true;f.click(f.trigger);assert(f.dd.open);f.click(f.game);f.tick(0);f.settle();f.tick(16);await Promise.resolve();assert(!f.dd.open);assert.equal(f.game.links,1);
 f.begin();f.trigger.hover=false;assert(emit(f.trigger,"pointerleave",{clientX:300,clientY:300}).defaultPrevented);assert(f.finish());
 const unauth={type:"pointermove",isTrusted:true,pointerType:"mouse",buttons:0,movementX:3,movementY:1,timeStamp:f.now(),clientX:300,clientY:300};assert(!f.port.noteCommittedMotion(unauth));
 const e=emit(f.stage,"pointermove",{clientX:300,clientY:300,movementX:3,movementY:1});assert(f.port.noteCommittedMotion(e));assert(!f.port.noteCommittedMotion(e));assert.equal(f.game.links,1);f.ui.dispose();
 }
 // Real mounted mailbox: a memory-only draft, old focus/selection, deferred
// read sync and same-view warm keep identity and text with no extra write.
{
 const f=fixture();f.begin();assert(f.finish());f.click(f.ui.mailboxButton);assert(f.md.open);f.click(f.elements.get("#write"));f.storage.fail=true;f.type(1,"Memory draft");f.type(2,"Kept verbatim");
 const field=f.fields[1];field.focus();field.setSelectionRange(1,4,"backward");const writes=f.storage.calls.length;f.begin();assert(f.md.open&&f.md.inert);assert.equal(f.fields[1].value,"Memory draft");assert(f.click(f.elements.get("#close")).defaultPrevented);emit(f.win,"storage",{key:null});assert(f.finish());assert(f.md.open&&!f.md.inert);assert.equal(field.value,"Memory draft");assert.equal(f.fields[2].value,"Kept verbatim");assert.equal(f.storage.calls.length,writes);assert.equal(f.mr.activeElement,field);assert.deepEqual([field.selectionStart,field.selectionEnd,field.selectionDirection],[1,4,"backward"]);assert.equal(f.port.snapshot().mail.storageSyncs,1);f.ui.dispose();
}
// Real owner readiness signal after final IME input, no second layout request.
{
 const f=fixture();f.begin();assert(f.finish());f.click(f.ui.mailboxButton);assert(f.md.open);f.click(f.elements.get("#write"));emit(f.fields[1],"compositionstart");let ready=0;assert.equal(f.port.canSuspend({notifyReady(){ready++;}}),"defer");emit(f.fields[1],"compositionend");await Promise.resolve();assert.equal(ready,0);assert(f.type(2,"Fresh edit forbidden").defaultPrevented);assert(f.click(f.elements.get("#close")).defaultPrevented);assert(f.click(f.elements.get("#write")).defaultPrevented);assert(!f.type(1,"Final IME input","insertFromComposition").defaultPrevented);await Promise.resolve();await Promise.resolve();assert.equal(ready,1);assert.equal(f.port.canSuspend(),"ready");assert(f.port.quiesce()&&f.port.suspend()&&f.port.layout("same")&&f.finish());assert(f.md.open);f.ui.dispose();
}
// Non-reduced real Daily opening/guide/spray must finish via its old
// original CSS and already requested frame/timer authority. A fresh hover,
// link click, guide action, or mailbox open during defer cannot add work.
{
 const f=fixture({reduced:false});f.begin();assert(f.finish());f.trigger.hover=true;f.click(f.trigger);assert(f.dd.open);let ready=0;
 assert.equal(f.port.canSuspend({notifyReady(){ready++;}}),"defer");const pending=f.port.snapshot().daily.pending;
 assert(f.click(f.game).defaultPrevented);assert(emit(f.dd,"pointermove",{clientX:999,clientY:999}).defaultPrevented);assert(f.click(f.trigger).defaultPrevented);assert(f.click(f.ui.mailboxButton).defaultPrevented);
 assert.equal(f.port.snapshot().daily.pending,pending);assert.equal(f.game.links??0,0);assert(f.dd.open);assert(!f.md.open);
 emit(f.pane,"animationend",{animationName:"resurface"});for(let i=0;i<120;i++){f.tick(16);if(f.ui.needsFrame())f.flush();}
 await Promise.resolve();await Promise.resolve();assert.equal(ready,1);assert.equal(f.port.canSuspend(),"ready");assert(f.port.quiesce()&&f.port.suspend()&&f.port.layout("same")&&f.finish());assert(f.dd.open);
 // The already accepted link is allowed its one real close timer.
 f.click(f.game);assert.equal(f.game.links,1);ready=0;assert.equal(f.port.canSuspend({notifyReady(){ready++;}}),"defer");assert(f.click(f.game).defaultPrevented);f.tick(0);f.settle();if(f.ui.needsFrame())f.flush();await Promise.resolve();await Promise.resolve();assert.equal(f.game.links,1);assert(!f.dd.open);assert.equal(ready,1);assert.equal(f.port.canSuspend(),"ready");assert(f.port.quiesce()&&f.port.suspend()&&f.port.layout("same")&&f.finish());f.ui.dispose();
}
// A generic plain edit after compositionend cannot be authenticated as
// a previous IME operation. Terminal hold keeps current DOM draft/identity
// and does not invent a composition, save, or new action.
{
 const f=fixture();f.begin();assert(f.finish());f.click(f.ui.mailboxButton);f.click(f.elements.get("#write"));f.type(1,"Before defer");const writes=f.storage.calls.length;
 emit(f.fields[1],"compositionstart");assert.equal(f.port.canSuspend({notifyReady(){throw Error("unexpected ready");}}),"defer");emit(f.fields[1],"compositionend");
 assert(f.type(1,"Ambiguous new edit").defaultPrevented);assert.equal(f.port.snapshot().terminal,true);assert.equal(f.fields[1].value,"Before defer");assert.equal(f.storage.calls.length,writes);assert(f.md.open&&f.md.inert&&f.ui.blocked());f.ui.dispose();
}
// Missing guard and mismatched layout must leave both original controllers
// terminal/locked, with no reset, re-open, accepted publication or recovery.
for(const fault of ["guard","layout"]){const f=fixture();f.begin();assert(f.finish());f.click(f.ui.mailboxButton);assert(f.md.open);f.click(f.elements.get("#write"));f.storage.fail=true;f.type(1,"Hold me");const writes=f.storage.calls.length;f.begin();assert.equal(fault==="guard"?f.port.resume({}):f.port.layout("wrong"),false);assert.equal(f.held,1);assert(f.port.snapshot().terminal&&f.port.snapshot().mail.failed&&f.port.snapshot().daily.failed);assert(f.ui.blocked()&&f.md.inert&&f.md.open);assert.equal(f.fields[1].value,"Hold me");assert.equal(f.storage.calls.length,writes);assert.equal(f.port.finalPublicationFloor(),null);assert(!f.port.ownerRecoveryAllowed());f.ui.dispose();}
// Real original owner-local terminal callback propagates synchronously to
// the other mounted owner and host, preserving unexpected DOM text.
{
 const f=fixture();f.begin();assert(f.finish());f.click(f.ui.mailboxButton);f.click(f.elements.get("#write"));f.type(1,"Saved earlier");const writes=f.storage.calls.length;
 f.fields[1].value="Unexpected stale text";emit(f.fields[1],"input",{timeStamp:f.port.finalPublicationFloor()-1,cancelable:false});
 assert.equal(f.held,1);assert(f.port.snapshot().terminal&&f.port.snapshot().mail.failed&&f.port.snapshot().daily.failed);assert(f.md.open&&f.md.inert&&f.ui.blocked());assert.equal(f.fields[1].value,"Unexpected stale text");assert.equal(f.storage.calls.length,writes);assert.equal(f.port.finalPublicationFloor(),null);f.ui.dispose();
}
// Nonfinite guard clock never reaches publication or opens owner gates.
{
 const f=fixture();f.begin();f.faultClock();assert.equal(f.finish(),false);assert.equal(f.held,1);assert.equal(f.port.snapshot().publications,0);assert(f.port.snapshot().terminal&&f.ui.blocked());assert.equal(f.port.finalPublicationFloor(),null);f.ui.dispose();
}
// A later live-guard rejection after both original owners prepare/seal
// never publishes authority and terminally locks the same actual draft.
{
 const f=fixture();f.begin();assert(f.finish());f.click(f.ui.mailboxButton);f.click(f.elements.get("#write"));f.type(1,"Guarded draft");const writes=f.storage.calls.length,before=f.port.snapshot().publications;
 f.begin();f.faultConfirm();assert.equal(f.finish(),false);assert.equal(f.port.snapshot().publications,before);assert.equal(f.port.finalPublicationFloor(),null);assert(f.port.snapshot().terminal&&f.md.open&&f.md.inert&&f.ui.blocked());assert.equal(f.fields[1].value,"Guarded draft");assert.equal(f.storage.calls.length,writes);f.ui.dispose();
}
console.log("PASS original mounted host source: actual mailbox/Daily owner, shared guarded publication, same-view layout, stage routing, IME readiness, retained draft and terminal hold (mock DOM only).");
