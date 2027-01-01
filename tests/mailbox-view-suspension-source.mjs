// Original mailbox source with a deterministic mock DOM/storage. This
// deliberately cannot qualify native modal inert, browser focus or IME.
import assert from "node:assert/strict";
import {initializeMailbox} from "../src/ui/mailbox.js";
import {createMailboxDraftStore,draftPrefix} from "../src/ui/mailbox-drafts.js";
class MockMutationObserver{
 constructor(fn){this.fn=fn;this.rows=[];this.node=null;}
 observe(node){this.node=node;(node.openWatchers??=new Set()).add(this);}
 takeRecords(){return this.rows.splice(0);}
 disconnect(){this.node?.openWatchers.delete(this);this.node=null;this.rows=[];}
}
class Node {
 constructor(name,parent=null){this.name=name;this.parent=parent;this.children=[];this.handlers=new Map();this.attributes=new Map();this.inert=false;this.style={};this.value="";this.hidden=false;this.disabled=false;this.isConnected=true;this.scrollLeft=0;this.scrollTop=0;this.selectionStart=0;this.selectionEnd=0;this.selectionDirection="none";this.focusCalls=0;this.open=false;}
 get open(){return !!this._open;}
 set open(value){value=!!value;if(value===!!this._open)return;this._open=value;for(const w of this.openWatchers??[])w.rows.push({type:"attributes",attributeName:"open"});}
 append(child){child.parent=this;this.children.push(child);}
 replaceChildren(){for(const n of this.children)n.isConnected=false;this.children=[];}
 remove(){this.isConnected=false;this.parent?.children.splice(this.parent.children.indexOf(this),1);}
 setAttribute(k,v){this.attributes.set(k,v);}
 getAttribute(k){return this.attributes.get(k)??null;}
 querySelector(k){return this.parts?.get(k);}
 set innerHTML(v){this.markup=v;this.parts=new Map([["b",new Node("b",this)],["small",new Node("small",this)]]);}
 addEventListener(t,f,o){let arr=this.handlers.get(t);if(!arr)this.handlers.set(t,arr=[]);arr.push({f,c:o===true||o?.capture===true});}
 removeEventListener(t,f,o){const arr=this.handlers.get(t)??[];const c=o===true||o?.capture===true;this.handlers.set(t,arr.filter(x=>x.f!==f||x.c!==c));}
 closest(){return ["button","input","textarea","a"].includes(this.name)?this:this.parent?.closest()??null;}
 contains(n){for(let x=n;x;x=x.parent)if(x===this)return true;return false;}
 focus(){this.focusCalls++;for(let n=this;n;n=n.parent)if(n.name==="shadow"){n.activeElement=this;return;}}
 setSelectionRange(a,b,d){this.selectionStart=a;this.selectionEnd=b;this.selectionDirection=d;}
 showModal(){assert(!this.open);this.open=true;this.opens=(this.opens??0)+1;}
 close(){if(this.open){this.open=false;this.closes=(this.closes??0)+1;this.pendingClose.push(()=>emit(this,"close"));}}
 getBoundingClientRect(){return {left:0,top:0,right:100,bottom:100};}
 dispatchEvent(event){return emit(this,event.type);}
}
function emit(target,type,props={}){
 const path=[];for(let n=target;n;n=n.parent)path.push(n);
 const e={type,target,isTrusted:true,button:0,pointerId:1,pointerType:"mouse",timeStamp:performance.now(),detail:1,defaultPrevented:false,stopped:false,immediate:false,composedPath:()=>path,
  preventDefault(){if(this.cancelable!==false)this.defaultPrevented=true;},stopImmediatePropagation(){this.stopped=true;this.immediate=true;},stopPropagation(){this.stopped=true;},...props};
 function call(n,c){for(const h of [...(n.handlers.get(type)??[])]){if(h.c===c)h.f(e);if(e.immediate)break;}}
 for(const n of [...path].reverse()){call(n,true);if(e.stopped)break;}
 if(!e.stopped){for(const n of path){call(n,false);if(!e.immediate&&typeof n["on"+type]==="function")n["on"+type](e);if(e.stopped)break;}}
 if(type==="cancel"&&!e.defaultPrevented&&target.open)target.close();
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
function harness(optional,signals={}){
 const body=new Node("body"),host=new Node("host"),root=new Node("shadow",host),dialog=new Node("dialog",root),elements=new Map([["dialog",dialog]]),pending=[];
 dialog.pendingClose=pending;
 for(const id of ["list","status","inbox","drafts","read","compose","save","write","close","legacy-notice"]){const n=new Node(["inbox","drafts","save","write","close"].includes(id)?"button":"div",dialog);elements.set("#"+id,n);}
 const fields=[new Node("input",elements.get("#compose")),new Node("input",elements.get("#compose")),new Node("textarea",elements.get("#compose"))];
 root.querySelector=id=>elements.get(id);root.querySelectorAll=()=>fields;root.activeElement=null;host.attachShadow=()=>root;
 const doc={body,documentElement:{classList:{contains:()=>true}},createElement:tag=>tag==="div"?host:new Node(tag)};
 const storage=new Storage(),win=new Node("window"),stage=new Node("stage"),sceneButton=new Node("button",body);
 let opens=0,closes=0;globalThis.document=doc;globalThis.window=win;globalThis.localStorage=storage;globalThis.MutationObserver=MockMutationObserver;
 const ui=initializeMailbox({stage,world:true,onOpen:()=>opens++,onClose:()=>closes++,...(optional?{viewSuspension:true}:{}) ,...signals});
 const port=ui.viewSuspension;
 if(port)assert(port.attachSceneButton(sceneButton));
 sceneButton.onclick=()=>stage.dispatchEvent(new Event("open-mailbox"));
 function click(el){emit(el,"pointerdown");emit(el,"pointerup");return emit(el,"click");}
 function type(i,value){const el=fields[i];const e=emit(el,"beforeinput",{inputType:"insertText"});if(!e.defaultPrevented){el.value=value;emit(el,"input",{isComposing:false});}return e;}
 function open(){stage.dispatchEvent(new Event("open-mailbox"));assert(dialog.open);}
 function storageEvent(key){emit(win,"storage",{key});}
 function settle(){for(const f of pending.splice(0))f();}
 function status(){return elements.get("#status").textContent;}
 function lock(epoch){assert(port.quiesceCommitted(epoch));assert(port.suspendView(epoch));assert(host.inert&&dialog.inert&&sceneButton.inert);assert(!port.resumeAfterGuard(epoch));assert(port.layoutLocked(epoch,{left:11,top:22,width:33,height:44}));assert(!port.layoutLocked(epoch,{left:0,top:0,width:1,height:1}));}
 return {ui,port,host,root,dialog,fields,elements,sceneButton,storage,stage,click,type,open,storageEvent,settle,status,lock,get opens(){return opens},get closes(){return closes}};
}
const f=harness(false);assert.equal(f.port,undefined);f.open();emit(f.elements.get("#write"),"click",{isTrusted:false});f.fields[1].value="default draft";emit(f.fields[1],"input",{isTrusted:false});assert.equal(createMailboxDraftStore(()=>f.storage).list()[0].title,"default draft");emit(f.elements.get("#close"),"click");f.settle();assert.equal(f.closes,1);assert(!f.host.inert&&!f.dialog.inert&&!f.sceneButton.inert);f.ui.dispose();
// Storage failure creates a memory-only draft. Preserve its identity, field
// text, status, focus, selection, scroll and modal; no new writes on lock.
const h=harness(true);h.open();h.click(h.elements.get("#write"));h.storage.fail=true;h.type(1,"My memory draft");h.type(2,"Kept verbatim");
assert.match(h.status(),/only in memory/);const key=h.storage.calls[0][1],id=key.slice(draftPrefix.length).split(".")[0];assert(id);
const title=h.fields[1];title.focus();title.setSelectionRange(2,6,"backward");title.scrollTop=13;h.dialog.scrollTop=7;
emit(h.elements.get("#close"),"pointerdown");emit(h.elements.get("#close"),"keydown",{key:"Escape"});
const writes=h.storage.calls.length;h.lock(1);assert.equal(h.opens,1);assert.equal(h.closes,0);assert(h.dialog.open);
h.root.activeElement=null;assert(emit(h.dialog,"cancel").defaultPrevented);assert(h.click(h.elements.get("#close")).defaultPrevented);assert(h.click(h.elements.get("#save")).defaultPrevented);
assert(h.click(h.sceneButton).defaultPrevented);h.ui.close();h.stage.dispatchEvent(new Event("open-mailbox"));assert(h.dialog.open);
assert(h.type(1,"not admitted").defaultPrevented);const reads=h.storage.reads;h.storageEvent(null);h.storageEvent(draftPrefix+"irrelevant.title");assert.equal(h.storage.reads,reads);assert.equal(h.storage.calls.length,writes);
assert.equal(title.value,"My memory draft");assert.equal(h.fields[2].value,"Kept verbatim");assert.equal(h.status(),"Storage unavailable. This draft is only in memory.");
assert(!h.port.resumeAfterGuard(0));assert(h.port.resumeAfterGuard(1));assert.equal(h.port.snapshot().storageSyncs,1);assert.equal(h.port.snapshot().storageDeferred,2);
assert(!h.dialog.inert&&!h.host.inert&&!h.sceneButton.inert);assert.equal(h.root.activeElement,title);assert.deepEqual([title.selectionStart,title.selectionEnd,title.selectionDirection,title.scrollTop,h.dialog.scrollTop],[2,6,"backward",13,7]);assert.equal(h.storage.calls.length,writes);assert(h.dialog.open);assert.equal(h.opens,1);assert.equal(h.closes,0);
// A pre-lock pointer/key completion cannot close; fresh trusted click can.
emit(h.elements.get("#close"),"pointerup");assert(emit(h.elements.get("#close"),"click").defaultPrevented);assert(emit(h.elements.get("#close"),"keyup",{key:"Escape"}).defaultPrevented);assert(emit(h.dialog,"cancel").defaultPrevented);
assert(h.dialog.open);h.storage.fail=false;h.type(2,"Kept verbatim!");const saved=createMailboxDraftStore(()=>h.storage).list();assert.equal(saved.length,1);assert.equal(saved[0].id,id);assert.equal(saved[0].title,"My memory draft");assert.equal(saved[0].body,"Kept verbatim!");
h.click(h.elements.get("#close"));assert(!h.dialog.open);assert.equal(h.closes,0);assert(h.port.quiesceCommitted(2));assert.equal(h.closes,1);h.settle();assert.equal(h.closes,1);assert(h.port.suspendView(2));assert(h.port.layoutLocked(2,{left:0,top:0,width:1,height:1}));assert(h.port.resumeAfterGuard(2));
assert(emit(h.sceneButton,"click").defaultPrevented);assert(!h.dialog.open);h.click(h.sceneButton);assert(h.dialog.open);assert.equal(h.opens,2);h.ui.dispose();
// Existing real storage merge/tombstone semantics remain intact, deferred
// only under the owner lock. Sync reads and merges once without saving.
const m=harness(true),remote=createMailboxDraftStore(()=>m.storage);remote.update("shared",{to:"Original",title:"Title",body:"Body"},{create:true,created:1});m.open();m.click(m.elements.get("#drafts"));assert.equal(m.fields[2].value,"Body");
m.storage.fail=true;m.type(2,"local unsaved");m.fields[2].focus();m.fields[2].setSelectionRange(1,4,"forward");m.lock(1);m.root.activeElement=null;
m.storage.fail=false;remote.update("shared",{title:"Remote title"});const remoteWrites=m.storage.calls.length,remoteReads=m.storage.reads;
m.storageEvent(draftPrefix+"shared.title");m.storageEvent(draftPrefix+"shared.title");assert.equal(m.storage.reads,remoteReads);assert.equal(m.fields[1].value,"Title");assert(m.port.resumeAfterGuard(1));
assert.equal(m.fields[1].value,"Remote title");assert.equal(m.fields[2].value,"local unsaved");assert.deepEqual([m.fields[2].selectionStart,m.fields[2].selectionEnd],[1,4]);assert.equal(m.storage.calls.length,remoteWrites);assert.equal(m.port.snapshot().storageSyncs,1);
m.lock(2);m.root.activeElement=null;remote.update("shared",{to:"",title:"",body:""});const deletedWrites=m.storage.calls.length;m.storageEvent(draftPrefix+"shared.deleted");assert(m.port.resumeAfterGuard(2));
assert(m.fields.every(x=>x.disabled&&x.value===""));assert.equal(m.root.activeElement,null);assert.match(m.status(),/removed in another tab/);assert.equal(m.storage.calls.length,deletedWrites);assert.equal(m.port.snapshot().storageSyncs,2);m.ui.dispose();
// In-progress/final-pending composition is explicit HOLD; renderer failure
// after successful lock keeps the mounted draft and rejects all resumes.
const ime=harness(true);ime.open();ime.click(ime.elements.get("#write"));const body=ime.fields[2];emit(body,"compositionstart");assert.equal(ime.port.quiesceCommitted(1),false);assert.equal(ime.port.suspendView(1),false);assert(!ime.dialog.inert);
emit(body,"compositionend");assert.equal(ime.port.quiesceCommitted(1),false);ime.type(2,"composition completed");assert(ime.port.quiesceCommitted(1));assert(ime.port.suspendView(1));assert(ime.port.layoutLocked(1,{left:0,top:0,width:1,height:1}));
const before=ime.storage.calls.length;assert(ime.port.failLocked(1));assert(!ime.port.resumeAfterGuard(1));assert(ime.dialog.open&&ime.dialog.inert&&ime.host.inert&&ime.sceneButton.inert);assert.equal(body.value,"composition completed");assert.equal(ime.storage.calls.length,before);assert.equal(ime.closes,0);ime.ui.dispose();
// A foreign actual close during lock is never reopened or reconciled;
// preserve mounted data and fail rather than synthesize a new owner.
const x=harness(true);x.open();x.click(x.elements.get("#write"));x.type(1,"retained");x.lock(1);const prior=x.storage.calls.length;x.dialog.close();x.settle();assert(x.port.snapshot().failed&&x.port.snapshot().unexpectedClose);assert(!x.port.resumeAfterGuard(1));assert.equal(x.closes,0);assert.equal(x.fields[1].value,"retained");assert.equal(x.storage.calls.length,prior);x.ui.dispose();
console.log(JSON.stringify({sourceOnly:true,browserQualified:false,defaultBehavior:true,memoryIdentity:true,storageCoalesced:true,focusSelection:true,tombstone:true,staleActivationBlocked:true,imeDeferred:true,rendererFailureLocked:true,foreignCloseHeld:true}));

// Read failures are distinct from write failures. Preserve the memory-only
// active text and dirty notification, then hold even if a later tombstone
// notification arrives; no hidden rewrite or recovery after failed guard.
const r=harness(true);r.open();r.click(r.elements.get("#write"));r.storage.fail=true;r.type(1,"memory before read failure");const rid=r.storage.calls[0][1].slice(draftPrefix.length).split(".")[0];r.fields[1].focus();r.lock(1);r.storageEvent(null);
r.storage.failReadAt=r.storage.reads+3;const rw=r.storage.calls.length;assert(!r.port.resumeAfterGuard(1));assert(r.port.snapshot().failed&&r.port.snapshot().locked&&r.port.snapshot().storageDirty);assert.equal(r.port.snapshot().storageSyncs,0);assert.equal(r.port.snapshot().storageAttempts,1);assert.equal(r.fields[1].value,"memory before read failure");assert.equal(r.storage.calls.length,rw);
r.storage.failReadAt=Infinity;r.storage.fail=false;r.storage.data.set(draftPrefix+rid+".deleted","1");r.storageEvent(draftPrefix+rid+".deleted");assert(r.port.snapshot().storageDirty);assert(!r.port.resumeAfterGuard(1));assert.equal(r.fields[1].value,"memory before read failure");assert.equal(r.storage.calls.length,rw);assert(r.dialog.open&&r.dialog.inert&&r.sceneButton.inert);r.ui.dispose();
// A focus restore listener can synchronously mutate a field and dispatch
// noncancelable input; retain both old persisted draft and current text.
const z=harness(true);z.open();z.click(z.elements.get("#write"));z.type(1,"saved title");z.fields[1].focus();z.lock(1);const zw=z.storage.calls.length,focus=z.fields[1].focus.bind(z.fields[1]);z.fields[1].focus=()=>{focus();z.fields[1].value="new unsaved text";emit(z.fields[1],"input");};
assert(!z.port.resumeAfterGuard(1));assert(z.port.snapshot().locked&&z.port.snapshot().failed);assert(z.dialog.inert&&z.host.inert&&z.sceneButton.inert);assert.equal(z.fields[1].value,"new unsaved text");assert.equal(z.storage.calls.length,zw);assert.equal(createMailboxDraftStore(()=>z.storage).list()[0].title,"saved title");z.ui.dispose();
// The actual open attribute incarnation changes even when same element and
// final boolean are identical. Observe queued records before guard return.
const q=harness(true);q.open();q.click(q.elements.get("#write"));q.type(1,"keep");q.lock(1);const qw=q.storage.calls.length;q.dialog.close();q.dialog.showModal();assert(q.dialog.open);q.settle();assert(!q.port.resumeAfterGuard(1));assert(q.port.snapshot().failed&&q.port.snapshot().unexpectedClose);assert.equal(q.closes,0);assert.equal(q.fields[1].value,"keep");assert.equal(q.storage.calls.length,qw);q.ui.dispose();
// Trusted timestamp still belongs to the previous view: do not mint new
// pointer/key/input authority. A matching touch up followed by implicit
// leave can click once. Different pointer id/type or delayed rehit cannot.
const t=harness(true);t.open();t.click(t.elements.get("#write"));t.lock(1);const old=performance.now()-1;assert(t.port.resumeAfterGuard(1));const close=t.elements.get("#close");
for(const type of ["pointerdown","keydown","beforeinput"])assert(emit(type==="beforeinput"?t.fields[1]:close,type,{timeStamp:old,key:"Enter"}).defaultPrevented);
assert(emit(close,"click").defaultPrevented);
const touch={pointerType:"touch",pointerId:41};emit(close,"pointerdown",touch);emit(close,"pointerup",touch);emit(close,"pointerleave",touch);
assert(emit(close,"click",{...touch,pointerId:42}).defaultPrevented);assert(t.dialog.open);
emit(close,"pointerdown",touch);emit(close,"pointerup",touch);emit(close,"pointerleave",touch);assert(!emit(close,"click",touch).defaultPrevented);assert(!t.dialog.open);t.settle();assert.equal(t.closes,1);t.ui.dispose();
console.log("PASS mailbox follow-up: read-failure dirty retention, synchronous focus mutating input held, close/reopen incarnation, stale timestamp and direct touch implicit leave");

// Eligible fixed action focus must actually return; dynamic list focus
// defers before lock rather than assigning an arbitrary rebuilt button.
{
 const a=harness(true);a.open();const fixed=a.elements.get("#write");fixed.focus();a.lock(1);a.root.activeElement=null;
 assert(a.port.resumeAfterGuard(1));assert.equal(a.root.activeElement,fixed);a.ui.dispose();
}
{
 const a=harness(true);a.open();const fixed=a.elements.get("#close");fixed.focus();a.lock(1);a.root.activeElement=null;fixed.focus=()=>{};
 assert(!a.port.resumeAfterGuard(1));assert(a.port.snapshot().failed&&a.dialog.inert&&a.host.inert);assert.equal(a.closes,0);a.ui.dispose();
}
{
 const a=harness(true);a.open();const item=a.elements.get("#list").children[0];item.focus();assert.equal(a.root.activeElement,item);
 assert(!a.port.quiesceCommitted(1));assert(!a.port.suspendView(1));assert(!a.dialog.inert&&a.dialog.open);a.ui.dispose();
}
// A mounted unchanged field which silently loses focus, selection or
// original scroll cannot be reported restored. Preserve source text/writes.
for(const fault of ["focus","selection","scroll"]){
 const a=harness(true);a.open();a.click(a.elements.get("#write"));a.type(1,"exact draft");const f=a.fields[1];f.focus();f.setSelectionRange(2,5,"backward");f.scrollTop=13;a.lock(1);a.root.activeElement=null;const writes=a.storage.calls.length;
 if(fault==="focus")f.focus=()=>{};
 if(fault==="selection"){f.selectionStart=0;f.selectionEnd=0;f.selectionDirection="none";f.setSelectionRange=()=>{};}
 if(fault==="scroll"){Object.defineProperty(f,"scrollTop",{get:()=>0,set:()=>{}});}
 assert(!a.port.resumeAfterGuard(1),fault);assert(a.port.snapshot().failed&&a.dialog.inert&&a.host.inert);assert.equal(f.value,"exact draft");assert.equal(a.storage.calls.length,writes);a.ui.dispose();
}
console.log("PASS mailbox focus witness: fixed action restore, dynamic list HOLD, no-op field/action focus, selection and scroll mismatch hold");

// Every stale optional mailbox owner event path is gated, including browser
// default clipboard/drag/scroll, touch, focus and composition. Fresh same
// event types remain on the original path; default owner was tested above.
{
 const a=harness(true);a.open();a.click(a.elements.get("#write"));a.type(1,"draft");a.fields[1].focus();a.lock(1);assert(a.port.resumeAfterGuard(1));const old=performance.now()-100,writes=a.storage.calls.length;
 const paths=["copy","paste","cut","drop","dragstart","dragenter","dragover","dragleave","dragend","contextmenu","wheel","touchstart","touchmove","touchend","touchcancel","focus","blur","focusin","focusout","change","compositionstart","compositionupdate","compositionend"];
 for(const type of paths){
  const e=emit(a.fields[1],type,{timeStamp:old,cancelable:true});assert(e.defaultPrevented&&e.stopped,type);
  const untrusted=emit(a.fields[1],type,{isTrusted:false,cancelable:true});assert(untrusted.defaultPrevented&&untrusted.stopped,type);
  const future=emit(a.fields[1],type,{timeStamp:performance.now()+100,cancelable:true});assert(future.defaultPrevented&&future.stopped,type);
 }
 assert(!a.port.snapshot().failed&&!a.port.snapshot().composing&&!a.port.snapshot().compositionEnding);assert.equal(a.storage.calls.length,writes);
 for(const type of paths.filter(x=>!x.startsWith("composition"))){const e=emit(a.fields[1],type,{cancelable:true});assert(!e.defaultPrevented,type);}
 assert(!emit(a.fields[1],"compositionstart",{cancelable:true}).defaultPrevented);assert(a.port.snapshot().composing);assert(!emit(a.fields[1],"compositionupdate",{cancelable:false}).defaultPrevented);assert(!emit(a.fields[1],"compositionend",{cancelable:false}).defaultPrevented);assert(a.port.snapshot().compositionEnding);
 assert.equal(a.storage.calls.length,writes);a.type(2,"fresh original input");assert(!a.port.snapshot().compositionEnding);assert.equal(createMailboxDraftStore(()=>a.storage).list()[0].body,"fresh original input");a.ui.dispose();
}
// Noncancelable stale composition, scroll/default clipboard and unexpected
// focus or actual field mutation cannot be undone by preventDefault. HOLD
// preserves mounted text and persisted draft, with no close/write/replay.
for(const kind of ["compositionend","wheel","cut","focusin","change","input"]){
 const a=harness(true);a.open();a.click(a.elements.get("#write"));a.type(1,"persisted old");a.fields[1].focus();a.lock(1);assert(a.port.resumeAfterGuard(1));const old=performance.now()-100,writes=a.storage.calls.length;
 if(kind==="focusin")a.root.activeElement=a.elements.get("#write");
 if(kind==="change"||kind==="input")a.fields[1].value="unexpected new text";
 const e=emit(kind==="focusin"?a.elements.get("#write"):a.fields[1],kind,{timeStamp:old,cancelable:false});
 assert(e.stopped&&!e.defaultPrevented,kind);assert(a.port.snapshot().locked&&a.port.snapshot().failed,kind);assert(a.dialog.open&&a.dialog.inert&&a.host.inert&&a.sceneButton.inert);assert.equal(a.closes,0);assert.equal(a.storage.calls.length,writes);
 assert.equal(createMailboxDraftStore(()=>a.storage).list()[0].title,"persisted old");assert.equal(a.fields[1].value,kind==="change"||kind==="input"?"unexpected new text":"persisted old");a.ui.dispose();
}
// Delayed noncancelable focus notification with no actual focus change
// is blocked, but does not invent a mutation or fail the mounted owner.
{
 const a=harness(true);a.open();a.click(a.elements.get("#write"));a.fields[1].focus();a.lock(1);assert(a.port.resumeAfterGuard(1));const e=emit(a.fields[1],"focusin",{timeStamp:performance.now()-100,cancelable:false});assert(e.stopped&&!a.port.snapshot().failed);a.ui.dispose();
}
console.log("PASS mailbox all stale event paths: default/scroll/clipboard/focus/IME suppression, noncancelable mutation hold, fresh original input retained");

// Pure readiness never closes or writes. Final original IME input and
// accepted native close notify after their own work; stale changed text
// terminally holds and synchronously informs a future host coordinator.
{
 let signals=0,holds=0;const a=harness(true,{onViewReadinessChange:()=>signals++,onViewTerminalHold:()=>holds++}),p=a.port;a.open();a.click(a.elements.get("#write"));
 const body=a.fields[2];emit(body,"compositionstart");const writes=a.storage.calls.length,reads=a.storage.reads;
 assert.equal(p.readyForQuiesce(),"defer");assert.equal(a.storage.calls.length,writes);assert.equal(a.storage.reads,reads);
 emit(body,"compositionend");await Promise.resolve();assert.equal(p.readyForQuiesce(),"defer");const before=signals;
 a.type(2,"final original composition");await Promise.resolve();assert(signals>before);assert.equal(p.readyForQuiesce(),"ready");assert.equal(body.value,"final original composition");
 a.click(a.elements.get("#close"));assert(!a.dialog.open);assert.equal(a.closes,0);assert.equal(p.readyForQuiesce(),"ready");assert.equal(a.closes,0);
 a.settle();await Promise.resolve();assert.equal(a.closes,1);assert(signals>before);
 a.open();a.click(a.elements.get("#write"));a.type(1,"mounted draft");a.lock(1);assert(p.resumeAfterGuard(1));const old=performance.now()-1,saveCount=a.storage.calls.length;
 a.fields[1].value="unexpected stale value";emit(a.fields[1],"input",{timeStamp:old,cancelable:false});assert.equal(holds,1);assert(p.snapshot().failed);assert.equal(a.fields[1].value,"unexpected stale value");assert.equal(a.storage.calls.length,saveCount);assert(a.dialog.open&&a.dialog.inert);assert.equal(p.readyForQuiesce(),"hold");a.ui.dispose();
}
console.log("PASS Mailbox pure readiness, final IME/accepted close signals, synchronous terminal stale mutation hold");
