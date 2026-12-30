// Actual initializeMailbox controller, separate mock documents/tabs with one
// shared localStorage. Browser-level rendering is tested separately.
import assert from 'node:assert/strict';
import {initializeMailbox} from '../src/ui/mailbox.js';
import {createMailboxDraftStore,legacyDraftKey} from '../src/ui/mailbox-drafts.js';
class Element extends EventTarget {
 constructor(root){super();this.root=root;this.children=[];this.attributes=new Map();this.value='';this.open=false;this.hidden=false}
 append(child){this.children.push(child)}
 replaceChildren(){this.children=[]}
 setAttribute(k,v){this.attributes.set(k,v)}
 querySelector(s){return this.root?.get(s)||this.parts?.get(s)}
 set innerHTML(v){this.parts=new Map([['b',new Element()],['small',new Element()]])}
 focus(){this.focused=true}
 showModal(){this.open=true}
 close(){this.open=false;this.dispatchEvent(new Event('close'))}
 getBoundingClientRect(){return {left:0,top:0,right:100,bottom:100}}
}
function tab(){
 const fields=[new Element(),new Element(),new Element()];
 const elements=new Map(['dialog','#list','#status','#inbox','#drafts','#read','#compose','#save','#write','#close','#legacy-notice'].map(id=>[id,new Element()]));
 const shadow={querySelector:id=>elements.get(id),querySelectorAll:()=>fields,innerHTML:''};
 const host=new Element();host.attachShadow=()=>shadow;
 const stage=new EventTarget(),window=new EventTarget();
 const document={body:new Element(),createElement:tag=>tag==='div'?host:new Element()};
 globalThis.window=window;globalThis.document=document;
 const controller=initializeMailbox({stage,world:true});
 return {stage,window,controller,fields,document,el:id=>elements.get(id)};
}
class Storage {
 data=new Map();failWrites=false;failMeta=false;
 get length(){return this.data.size}
 key(i){return [...this.data.keys()][i]??null}
 getItem(key){return this.data.get(key)??null}
 setItem(key,value){if(this.failWrites||(this.failMeta&&key.endsWith('.meta')))throw Error('quota');this.data.set(key,String(value))}
 removeItem(key){if(this.failWrites)throw Error('unavailable');this.data.delete(key)}
}
const storage=new Storage();globalThis.localStorage=storage;
const a=tab(),b=tab(),store=createMailboxDraftStore(()=>storage);
function use(t,fn){globalThis.document=t.document;globalThis.window=t.window;return fn()}
function open(t){use(t,()=>t.stage.dispatchEvent(new Event('open-mailbox')))}
function click(t,id){use(t,()=>t.el(id).onclick())}
function type(t,i,value){use(t,()=>{t.fields[i].value=value;t.el('#compose').dispatchEvent(new Event('input'))})}
function storageEvent(t){use(t,()=>{const e=new Event('storage');Object.defineProperty(e,'key',{value:null});t.window.dispatchEvent(e)})}
// Already-deployed v1 tabs may stay open on a shared origin. The preview
// explicitly detects but never imports, alters, or removes their old array.
const older=JSON.stringify([{title:'Legacy private',body:'old text'}]);
storage.setItem(legacyDraftKey,older);
open(a);open(b);assert.equal(a.el('#legacy-notice').hidden,false);assert.equal(b.el('#legacy-notice').hidden,false);
assert.equal(storage.getItem(legacyDraftKey),older);assert.equal(store.list().length,0);
click(a,'#write');click(b,'#write');
type(a,2,'\n  ');assert.equal(a.fields[2].value,'\n  ');assert.equal(store.list().length,0);
type(a,2,'\n  start');assert.equal(store.list()[0].body,'\n  start');
type(a,1,'First');type(b,1,'Second');
assert.equal(store.list().length,2);assert(store.list().some(d=>d.title==='First'));assert(store.list().some(d=>d.title==='Second'));
storageEvent(a);storageEvent(b);
function selectTitle(t,title){
 use(t,()=>{const button=t.el('#list').children.find(b=>b.querySelector('b')?.textContent===title);assert(button);button.onclick()})
}
selectTitle(b,'First');
type(a,2,'updated body');type(b,0,'different recipient');
assert.equal(store.list().find(d=>d.title==='First').body,'updated body');
assert.equal(store.list().find(d=>d.title==='First').to,'different recipient');
storageEvent(a);storageEvent(b);
assert.equal(a.fields[0].value,'different recipient');assert.equal(b.fields[2].value,'updated body');
// Clear A while B is stale, then attempt stale save before delivering event.
type(a,0,'');type(a,2,'');type(a,1,'');
assert(!store.list().some(d=>d.title==='First'));
type(b,2,'stale resurrected text');
assert(!store.list().some(d=>d.body==='stale resurrected text'));
assert.match(b.el('#status').textContent,/removed in another tab/);
assert(b.fields.every(f=>f.disabled&&f.value===''));assert(b.el('#save').disabled);
// Continue typing in the deleting tab creates a new identity intentionally.
type(a,1,'Fresh');assert(store.list().some(d=>d.title==='Fresh'));
click(b,'#write');assert(b.fields.every(f=>!f.disabled));assert(!b.el('#save').disabled);type(b,1,'After conflict');assert(store.list().some(d=>d.title==='After conflict'));
assert.equal(store.list().length,3);
// Close/reopen syncs latest list; no hidden-tab frame loop is involved.
use(a,()=>a.controller.close());open(a);click(a,'#drafts');
assert.equal(a.el('#list').children.length,3);
// Failed local edit of a saved draft stays in memory when changing folders.
// But a remote tombstone must purge the inactive memory entry, not just the
// active one, before a stale list button can reopen it.
selectTitle(a,'Fresh');selectTitle(b,'Fresh');
storage.failWrites=true;type(a,2,'UNSAVED stale private content');storage.failWrites=false;
assert.match(a.el('#status').textContent,/Storage unavailable/);
click(a,'#write');type(b,1,'');storageEvent(a);
assert(!a.el('#list').children.some(row=>row.querySelector('b')?.textContent==='Fresh'));
assert(!store.list().some(d=>d.title==='Fresh'||d.body.includes('UNSAVED')));
// A different unsaved draft without a tombstone remains available.
type(a,1,'Survivor');storageEvent(b);selectTitle(b,'Survivor');
storage.failWrites=true;type(a,2,'unsaved survivor');storage.failWrites=false;
click(a,'#write');storageEvent(a);selectTitle(a,'Survivor');
assert.equal(a.fields[2].value,'unsaved survivor');
// An old tab may write more v1 drafts later. Do not migrate/resurrect them or
// silently hide the fact that the original mailbox still owns the data.
const later=JSON.stringify([{title:'Later legacy edit',body:'new old-tab text'}]);
storage.setItem(legacyDraftKey,later);storageEvent(a);
assert.equal(storage.getItem(legacyDraftKey),later);assert(!a.el('#legacy-notice').hidden);
assert(!store.list().some(d=>d.title==='Later legacy edit'));
// A deletion that occurs while the composer is closed clears even the hidden
// form and memory immediately, rather than retaining stale private text.
use(a,()=>a.controller.close());
type(b,1,'');storageEvent(a);
assert(a.fields.every(f=>f.disabled&&f.value===''));
open(a);click(a,'#drafts');
assert(!a.el('#list').children.some(row=>row.querySelector('b')?.textContent==='Survivor'));
// First new draft failed metadata write leaves partial private text. Clearing
// the composer after storage recovers must scrub that raw orphan, while a
// different published draft remains unaffected.
click(a,'#write');storage.failMeta=true;type(a,2,'orphan private body');storage.failMeta=false;
assert.match(a.el('#status').textContent,/Storage unavailable/);
assert([...storage.data.values()].includes('orphan private body'));
type(a,2,'');
assert(![...storage.data.values()].includes('orphan private body'));
assert(!store.list().some(d=>d.body==='orphan private body'));assert(store.list().length>0);
// Retry after editing while storage was unavailable: a new subject may save,
// but erased partial body text must not reappear.
click(a,'#write');storage.failMeta=true;type(a,2,'erased body');storage.failMeta=false;storage.failWrites=true;type(a,2,'');type(a,1,'revised subject');assert([...storage.data.values()].includes('erased body'));storage.failWrites=false;
click(a,'#save');
const revised=store.list().find(d=>d.title==='revised subject');assert(revised);assert.equal(revised.body,'');
assert(![...storage.data.values()].includes('erased body'));
console.log('Actual mailbox controller: two-tab autosave, remote field refresh, deletion and stale edit rejection, new letter recovery. PASS');
