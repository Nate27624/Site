// Drafts never leave local storage. Each draft and each independently edited
// field owns a key, rather than rewriting a shared array from a stale tab.
export const legacyDraftKey='personalrealm.mail.drafts.v1';
export const draftPrefix='personalrealm.mail.drafts.v2.';
const migrationKey=draftPrefix+'migrated-v1';
export const draftFields=['to','title','body'];
const validId=id=>typeof id==='string'&&/^[a-zA-Z0-9-]+$/.test(id);
const fieldValue=v=>typeof v==='string'?v:'';
export const draftValues=d=>Object.fromEntries(draftFields.map(field=>[field,fieldValue(d?.[field])]));
export const newDraftId=()=>globalThis.crypto?.randomUUID?.()||Date.now().toString(36)+'-'+Math.random().toString(36).slice(2)+'-'+Math.random().toString(36).slice(2);
const draftKey=(id,part)=>draftPrefix+id+'.'+part;
export function createMailboxDraftStore(getStorage=()=>globalThis.localStorage){
 function tombstone(storage,id){return storage.getItem(draftKey(id,'deleted'))!==null}
 function clean(storage,id){
  // The marker must survive even though all private text is removed. A stale
  // editor cannot overwrite the marker or recreate the same identity.
  for(const field of [...draftFields,'meta'])storage.removeItem(draftKey(id,field));
 }
 function read(storage,id){
  if(!validId(id)||tombstone(storage,id))return null;
  const rawMeta=storage.getItem(draftKey(id,'meta'));
  let meta;
  try{meta=JSON.parse(rawMeta||'null')}catch{return null}
  if(!meta||typeof meta.created!=='number'||!Number.isFinite(meta.created))return null;
  const values=Object.fromEntries(draftFields.map(field=>[field,fieldValue(storage.getItem(draftKey(id,field)))]));
  if(tombstone(storage,id))return null;
  return {id,created:meta.created,...values};
 }
 function list(){
  const storage=getStorage(),ids=new Set(),result=[];
  for(let i=0;i<storage.length;i++){
   const key=storage.key(i);
   if(key?.startsWith(draftPrefix)&&key.endsWith('.meta')){
    const id=key.slice(draftPrefix.length,-5);if(validId(id))ids.add(id);
   }
  }
  for(const id of ids){const d=read(storage,id);if(d)result.push(d)}
  return result.sort((a,b)=>b.created-a.created||a.id.localeCompare(b.id));
 }
 function remove(storage,id){
  storage.setItem(draftKey(id,'deleted'),'1');
  clean(storage,id);
 }
 function update(id,changes,{create=false,created=Date.now(),createOnly=false}={}){
  if(!validId(id))throw new TypeError('Invalid draft identity');
  const storage=getStorage();
  if(tombstone(storage,id)){clean(storage,id);return {kind:'deleted'}}
  const previous=read(storage,id);
  if(previous&&createOnly)return {kind:'saved',draft:previous};
  if(!previous&&!create)return {kind:'deleted'};
  if(!previous){
   // A metadata write may have failed after persisting private fields. A
   // fresh identity belongs to one composer, and is never published until
   // all fields are written. Reconcile its entire current text, including
   // fields the editor erased after a failed partial create.
   if(storage.getItem(draftKey(id,'meta'))!==null)throw new Error('Invalid draft metadata');
   changes=draftValues(changes);
   if(!Object.values(changes).some(value=>value.trim())){
    // Blank unpublished drafts should leave no orphan text. Never remove an
    // existing metadata record or any unrelated identity.
    for(const field of draftFields){
     if(storage.getItem(draftKey(id,'meta'))!==null)break;
     storage.removeItem(draftKey(id,field));
    }
    const published=read(storage,id);
    return published?{kind:'saved',draft:published}:{kind:'empty'};
   }
  }
  for(const field of draftFields){
   if(!Object.hasOwn(changes,field))continue;
   if(tombstone(storage,id)){clean(storage,id);return {kind:'deleted'}}
   if(createOnly&&read(storage,id))return {kind:'saved',draft:read(storage,id)};
   const text=fieldValue(changes[field]);
   if(text)storage.setItem(draftKey(id,field),text);
   else storage.removeItem(draftKey(id,field));
  }
  if(tombstone(storage,id)){clean(storage,id);return {kind:'deleted'}}
  // Publish metadata last; a failed partial create or migration can retry
  // without treating incomplete text as a successfully registered draft.
  if(!previous&&!read(storage,id))storage.setItem(draftKey(id,'meta'),JSON.stringify({created}));
  if(tombstone(storage,id)){clean(storage,id);return {kind:'deleted'}}
  const merged=read(storage,id);
  if(!merged)return {kind:'deleted'};
  if(!draftFields.some(field=>merged[field].trim())){
   remove(storage,id);return {kind:'empty'};
  }
  return {kind:'saved',draft:merged};
 }
 // Offline or explicitly coordinated one-time migration only. The mailbox
 // controller must never call this while old v1 tabs may coexist.
 function migrateLegacy(){
  const storage=getStorage();
  if(storage.getItem(migrationKey)!==null)return;
  const raw=storage.getItem(legacyDraftKey);
  if(raw===null){storage.setItem(migrationKey,'1');return}
  let legacy;
  try{legacy=JSON.parse(raw)}catch{return}
  if(!Array.isArray(legacy))return;
  const malformed=legacy.filter(d=>!d||typeof d.title!=='string');
  // The legacy order is newest first. Ordinal IDs are deterministic for a
  // migration raced by two upgraded tabs, and never contain draft text.
  for(let i=0;i<legacy.length;i++){
   const d=legacy[i],id='legacy-'+i;
   if(!d||typeof d.title!=='string'||read(storage,id)||tombstone(storage,id))continue;
   const values=draftValues(d);
   if(draftFields.some(field=>values[field].trim()))update(id,values,{create:true,created:-i,createOnly:true});
  }
  // Retain only malformed input for manual recovery, not a duplicate of
  // successfully migrated private text. Publish the completion marker last
  // so interruption or quota failures can retry without losing legacy data.
  if(malformed.length)storage.setItem(legacyDraftKey,JSON.stringify(malformed));
  else storage.removeItem(legacyDraftKey);
  storage.setItem(migrationKey,'1');
 }
 return {list,read:id=>read(getStorage(),id),update,migrateLegacy,
  isDeleted:id=>validId(id)&&tombstone(getStorage(),id),
  legacyPresent(){
   const raw=getStorage().getItem(legacyDraftKey);
   if(raw===null)return false;
   try{const data=JSON.parse(raw);return !Array.isArray(data)||data.length>0}catch{return true}
  }};
}
