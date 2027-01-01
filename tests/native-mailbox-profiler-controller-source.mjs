// Source-only original controller test, using synchronous mock DOM/storage.
// No browser/top-layer/focus/IME claim. Storage notifications traverse the
// actual initializeMailbox callback (not a duplicate merge implementation).
import assert from "node:assert/strict";
import {initializeMailbox} from "../src/ui/mailbox.js";
import {createMailboxDraftStore,draftPrefix} from "../src/ui/mailbox-drafts.js";
import {createNativeEventProfiler} from "../labs/world/native-event-profiler.js";
class Node {
 constructor(){this.listeners=new Map();this.attrs=new Map();this.children=[];this.value="";this.disabled=false;this.hidden=false;this.open=false;this.textContent="";this.onclick=null;}
 addEventListener(k,fn){const list=this.listeners.get(k)??[];list.push(fn);this.listeners.set(k,list);}
 removeEventListener(k,fn){this.listeners.set(k,(this.listeners.get(k)??[]).filter(x=>x!==fn));}
 dispatchEvent(e){for(const cb of [...(this.listeners.get(e.type)??[])])cb(e);return true;}
 append(el){this.children.push(el);}
 replaceChildren(){this.children=[];}
 setAttribute(k,v){this.attrs.set(k,v);}
 querySelector(k){if(!this.nodes)this.nodes=new Map();if(!this.nodes.has(k))this.nodes.set(k,new Node());return this.nodes.get(k);}
 focus(){}
 remove(){}
 showModal(){assert(!this.open);this.open=true;}
 close(){this.open=false;this.dispatchEvent({type:"close",isTrusted:true});}
}
class Storage {
 constructor(){this.map=new Map();this.writes=0;this.readFail=false;}
 get length(){if(this.readFail)throw Error("read denied");return this.map.size;}
 key(i){if(this.readFail)throw Error("read denied");return [...this.map.keys()][i]??null;}
 getItem(k){if(this.readFail)throw Error("read denied");return this.map.has(k)?this.map.get(k):null;}
 setItem(k,v){this.writes++;this.map.set(k,String(v));}
 removeItem(k){this.writes++;this.map.delete(k);}
}
function run(enabled){
 const old={document:globalThis.document,window:globalThis.window,localStorage:globalThis.localStorage};
 const root=new Node(),fields=[new Node(),new Node(),new Node()];root.querySelectorAll=()=>fields;
 const body=new Node(),win=new Node(),stage=new Node(),storage=new Storage();
 globalThis.document={body,createElement(){const n=new Node();n.attachShadow=()=>root;return n;}};
 globalThis.window=win;Object.defineProperty(globalThis,"localStorage",{configurable:true,writable:true,value:storage});
 let clock=100,token=null;const profile=enabled?createNativeEventProfiler({now:()=>++clock,revision:()=>1,limit:8}):null;
 const seed=createMailboxDraftStore(()=>storage);seed.update("remote",{to:"first",title:"original",body:"body"},{create:true,created:1});
 const initialWrites=storage.writes;
 const ctrl=initializeMailbox({stage,world:true,eventProfile:profile,openProfileToken:()=>token,onOpen(t){if(enabled)assert(profile.accept(t));}});
 try{
  if(enabled)token=profile.begin("mailbox","open",90,"scene",95,"runtime-handler");
  stage.dispatchEvent({type:"open-mailbox"});
  assert(ctrl.isOpen());assert.equal(root.querySelector("#list").children.length,1);
  if(enabled){assert.equal(profile.snapshot().pending.length,1);assert(profile.active(token));}
  root.querySelector("#drafts").onclick();
  assert.deepEqual(fields.map(f=>f.value),["first","original","body"]);
  // A local edit not yet persisted must survive an independent remote field update.
  fields[0].value="local unsaved";
  seed.update("remote",{title:"remote title"},{created:1});const afterRemote=storage.writes;
  win.dispatchEvent({type:"storage",key:draftPrefix+"remote.title"});
  assert.deepEqual(fields.map(f=>f.value),["local unsaved","remote title","body"]);assert.equal(storage.writes,afterRemote);
  // A failed read does not throw, erase text, write or manufacture an action.
  storage.readFail=true;
  win.dispatchEvent({type:"storage",key:draftPrefix+"remote.title"});storage.readFail=false;
  assert.deepEqual(fields.map(f=>f.value),["local unsaved","remote title","body"]);assert.equal(storage.writes,afterRemote);
  storage.setItem(draftPrefix+"remote.deleted","1");const afterDelete=storage.writes;
  win.dispatchEvent({type:"storage",key:draftPrefix+"remote.deleted"});
  assert.deepEqual(fields.map(f=>f.value),["","",""]);assert(fields.every(f=>f.disabled));assert.equal(storage.writes,afterDelete);
  // Repeated deletion does not recreate a draft or duplicate any profile phase.
  win.dispatchEvent({type:"storage",key:draftPrefix+"remote.deleted"});assert.equal(storage.writes,afterDelete);
  if(enabled){profile.submit(profile.capture(),1);const row=profile.snapshot().samples.at(-1);assert.equal(row.kind,"mailbox");assert.equal(row.phases["draft-render"].count,1);assert(!row.phases["draft-refresh"]);assert(!row.phases["draft-sync"]);assert(!JSON.stringify(row).includes("local unsaved"));
   const stale=token;token=profile.begin("mailbox","open",null,"unknown");profile.phase(stale,"draft-render",100);win.dispatchEvent({type:"storage",key:null});assert(profile.accept(token));profile.submit(profile.capture(),2);assert.deepEqual(profile.snapshot().samples.at(-1).phases,{});}
  return {initialWrites,afterRemote,afterDelete,fields:fields.map(f=>f.value),disabled:fields.map(f=>f.disabled),status:root.querySelector("#status").textContent,list:root.querySelector("#list").children.length};
 }finally{ctrl.dispose();for(const [k,v] of Object.entries(old)){if(v===undefined)delete globalThis[k];else Object.defineProperty(globalThis,k,{configurable:true,writable:true,value:v});}}
}
assert.deepEqual(run(false),run(true));
console.log(JSON.stringify({sourceOnly:true,actualControllerStorageCallback:true,profileEnabledDisabledParity:true,remoteMerge:true,tombstone:true,failedRead:true,noWrites:true,noDuplicatePhases:true,actualDOM:false}));
