// Test the real shared storage implementation using one deterministic storage
// area, independent tab clients, and deliberately interleaved operations.
import assert from 'node:assert/strict';
import {createMailboxDraftStore,draftPrefix,legacyDraftKey} from '../src/ui/mailbox-drafts.js';
class MemoryStorage {
 data=new Map(); hook=null;
 get length(){return this.data.size}
 key(i){return [...this.data.keys()][i]??null}
 getItem(key){return this.data.get(key)??null}
 setItem(key,value){this.data.set(String(key),String(value));this.hook?.(key,value)}
 removeItem(key){this.data.delete(key)}
}
const storage=new MemoryStorage(),a=createMailboxDraftStore(()=>storage),b=createMailboxDraftStore(()=>storage);
storage.setItem(legacyDraftKey,JSON.stringify([{title:'legacy one',to:'T',body:'old'},{title:'legacy two',to:null,body:9}]));
a.migrateLegacy();b.migrateLegacy();
assert.equal(storage.getItem(legacyDraftKey),null);
assert.deepEqual(a.list().map(d=>[d.id,d.title,d.body]),[['legacy-0','legacy one','old'],['legacy-1','legacy two','']]);
assert.deepEqual(a.list(),b.list());
// A and B can initialize before either draft is composed.
a.update('letter-a',{title:'A',body:'original'},{create:true,created:1});
b.update('letter-b',{title:'B'},{create:true,created:2});
assert.equal(a.read('letter-b').title,'B');
assert.equal(b.read('letter-a').body,'original');
const staleA=a.read('letter-a'),staleB=b.read('letter-a');
a.update(staleA.id,{title:'A changed'});
b.update(staleB.id,{body:'B changed'});
assert.deepEqual(a.read('letter-a'),{id:'letter-a',created:1,title:'A changed',body:'B changed',to:''});
// An interleaving between writes to distinct fields cannot drop either edit.
storage.hook=(key)=>{
 if(key===draftPrefix+'letter-a.title'){
  storage.hook=null;b.update('letter-a',{body:'interleaved'});
 }
};
a.update('letter-a',{title:'interleaving title'});
assert.equal(a.read('letter-a').body,'interleaved');
assert.equal(a.read('letter-a').title,'interleaving title');
// Emptying a letter deletes it. The stale editor may still have the old text,
// but neither update nor even create:true can recreate its deleted identity.
const stale=b.read('letter-a');
assert.equal(a.update('letter-a',{title:'',body:'',to:''}).kind,'empty');
assert.equal(b.update(stale.id,{body:stale.body+' stale'}).kind,'deleted');
assert.equal(b.update(stale.id,{body:'stale create'},{create:true}).kind,'deleted');
assert.equal(a.read('letter-a'),null);
assert.equal(storage.getItem(draftPrefix+'letter-a.deleted'),'1');
for(const k of storage.data.keys())assert(!k.startsWith(draftPrefix+'letter-a.')||k.endsWith('.deleted'));
assert(a.read('letter-b'));
assert.equal(a.update('fresh-blank',{}, {create:true}).kind,'empty');
assert(!a.read('fresh-blank'));
// Simulate a failed metadata write after private body text has been stored.
// The blank retry must clear orphan data even though the previous read was
// null. Reusing the identity for a nonblank retry must reconcile all fields.
for(const id of ['orphan-clear','orphan-revise']){
 const partial=new MemoryStorage(),p=createMailboxDraftStore(()=>partial);
 const set=partial.setItem.bind(partial);
 partial.setItem=(key,value)=>{if(key.endsWith('.meta'))throw Error('quota');set(key,value)};
 assert.throws(()=>p.update(id,{body:'old private body'},{create:true}),/quota/);
 assert.equal(partial.getItem(draftPrefix+id+'.body'),'old private body');assert.equal(p.read(id),null);
 partial.setItem=set;
 const changes=id==='orphan-clear'?{}:{title:'replacement subject'};
 const r=p.update(id,changes,{create:true});
 assert.equal(r.kind,id==='orphan-clear'?'empty':'saved');
 assert.equal(partial.getItem(draftPrefix+id+'.body'),null);
 if(id==='orphan-revise')assert.equal(p.read(id).body,'');
}
// An actual published draft (including one with invalid metadata) must not
// be deleted by an attempted blank create.
assert.equal(a.update('letter-b',{}, {create:true}).kind,'saved');assert(a.read('letter-b'));
storage.setItem(draftPrefix+'corrupt-preserve.meta','bad JSON');
storage.setItem(draftPrefix+'corrupt-preserve.body','recoverable');
assert.throws(()=>a.update('corrupt-preserve',{}, {create:true}),/metadata/);
assert.equal(storage.getItem(draftPrefix+'corrupt-preserve.body'),'recoverable');
// Deletion in a nested write operation still wins and scrubs stale text.
a.update('race-delete',{body:'before'},{create:true});
storage.hook=(key)=>{
 if(key===draftPrefix+'race-delete.body'){
  storage.hook=null;b.update('race-delete',{body:''});
 }
};
assert.equal(a.update('race-delete',{body:'after'}).kind,'deleted');
assert(!a.read('race-delete'));
assert.equal(storage.getItem(draftPrefix+'race-delete.body'),null);
// A malformed record must not crash the roster or coerce an object to text.
storage.setItem(draftPrefix+'broken.meta','not-json');
storage.setItem(draftPrefix+'broke2.meta','{"created":"yesterday"}');
assert(!a.list().some(d=>d.id.startsWith('broke')));
const malformed=new MemoryStorage(),m=createMailboxDraftStore(()=>malformed);
malformed.setItem(legacyDraftKey,'[{"title":"recoverable"},null,{"to":"lost title"}]');
m.migrateLegacy();
assert.equal(m.list()[0].title,'recoverable');
assert.deepEqual(JSON.parse(malformed.getItem(legacyDraftKey)),[null,{to:'lost title'}]); // only malformed records retained
// Interrupted migration keeps the legacy source and retries an incomplete copy.
const interrupted=new MemoryStorage(),i=createMailboxDraftStore(()=>interrupted);
interrupted.setItem(legacyDraftKey,JSON.stringify([{title:'retry',body:'private original'}]));
interrupted.hook=(key)=>{if(key===draftPrefix+'legacy-0.title')throw Error('quota')};
assert.throws(()=>i.migrateLegacy(),/quota/);assert(interrupted.getItem(legacyDraftKey));assert(!i.read('legacy-0'));
interrupted.hook=null;i.migrateLegacy();assert.equal(i.read('legacy-0').body,'private original');assert.equal(interrupted.getItem(legacyDraftKey),null);
const malformedJson=new MemoryStorage(),j=createMailboxDraftStore(()=>malformedJson);
malformedJson.setItem(legacyDraftKey,'[not json');j.migrateLegacy();assert.deepEqual(j.list(),[]);
assert.equal(malformedJson.getItem(legacyDraftKey),'[not json');
assert.throws(()=>createMailboxDraftStore(()=>{throw Error('unavailable')}).list(),/unavailable/);
console.log('Mailbox draft storage: migrated records, interleaved field edits, independent drafts, tombstones, malformed records and unavailable storage. PASS');
