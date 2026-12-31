import {renderMailbox} from "./mailbox-view.js";
import {createMailboxDraftStore,draftFields,draftValues,newDraftId,draftPrefix,legacyDraftKey} from "./mailbox-drafts.js";
export function initializeMailbox({stage=document.getElementById('layered-stage'),world=false,onOpen=()=>{},onClose=()=>{}}={}){
 if(!stage||(!world&&!document.documentElement.classList.contains('layered-home')))return;
 const host=document.createElement('div');document.body.append(host);
 const root=host.attachShadow({mode:'open'});
 renderMailbox(root,{world});
 const $=s=>root.querySelector(s),dialog=$('dialog'),list=$('#list'),status=$('#status');
 const fields=Array.from(root.querySelectorAll('input,textarea')),store=createMailboxDraftStore();
 const memory=new Map(); // Only drafts with unsaved changes after storage failure.
 let drafts=[],active=null,folder='inbox';
 function refresh(){
  try{
   // Old deployed tabs cannot honor these identities or tombstones. Do not
   // automatically import, rewrite, or erase their array on a shared origin.
   $('#legacy-notice').hidden=!store.legacyPresent();
   const stored=store.list();
   for(const [id,d] of memory){
    if(store.isDeleted(id)||(d.persisted&&!store.read(id)))memory.delete(id);
   }
   drafts=stored.filter(d=>!memory.has(d.id));
  }catch{return false}
  drafts=[...memory.values(),...drafts].sort((a,b)=>b.created-a.created||a.id.localeCompare(b.id));
  return true;
 }
 function renderList(){
  $('#inbox').setAttribute('aria-pressed',String(folder==='inbox'));
  $('#drafts').setAttribute('aria-pressed',String(folder==='drafts'));
  list.replaceChildren();
  const letters=folder==='inbox'?[{title:'Welcome aboard',to:'Observatory Keeper'}]:drafts;
  for(const d of letters){
   const b=document.createElement('button');
   b.innerHTML='<i aria-hidden="true">✉</i><span><b></b><small></small></span>';
   b.querySelector('b').textContent=d.title||'Untitled letter';
   b.querySelector('small').textContent=folder==='inbox'?d.to:'To '+(d.to||'…');
   b.setAttribute('aria-current',String(folder==='inbox'||active?.id===d.id));
   b.onclick=()=>show(folder==='inbox'?null:d);list.append(b);
  }
  if(!letters.length){const p=document.createElement('p');p.textContent='No saved drafts yet.';list.append(p)}
 }
 function currentFields(){return Object.fromEntries(draftFields.map((name,i)=>[name,fields[i].value]))}
 function display(values){
  fields.forEach((f,i)=>{const value=values[draftFields[i]];if(f.value!==value)f.value=value});
 }
 function setEditing(enabled){fields.forEach(f=>f.disabled=!enabled);$('#save').disabled=!enabled}
 function forgetDeleted(){
  const {id,created}=active,blank=draftValues();
  memory.delete(id);drafts=drafts.filter(d=>d.id!==id);
  active={id,created,...blank,base:blank,persisted:true,deleted:true};
  display(blank);setEditing(false);
  status.textContent='This draft was removed in another tab. Write a new letter to continue.';
 }
 function fresh(){return {id:newDraftId(),created:Date.now(),...draftValues(),base:draftValues(),persisted:false}}
 function show(d){
  active=d?{...d,...draftValues(d),base:d.base||draftValues(d),persisted:d.persisted??true}:null;
  folder=d?'drafts':'inbox';
  $('#read').hidden=!!d;$('#compose').hidden=$('#save').hidden=!d;
  if(active){
   try{
    if(store.isDeleted(active.id)||(active.persisted&&!store.read(active.id))){
     forgetDeleted();renderList();return;
    }
   }catch{}
  }
  display(active?.deleted?draftValues():(active||draftValues()));
  setEditing(!!active&&!active.deleted);
  status.textContent=active?.deleted?'This draft was removed in another tab. Write a new letter to continue.':d?'Drafts stay in this browser. Sending is not available yet.':'✦   Observatory Post';
  renderList();
 }
 function save(){
  if(!active)return;
  if(active.deleted){display(draftValues());return}
  const values=currentFields(),changes=Object.fromEntries(draftFields.filter(field=>values[field]!==active.base[field]).map(field=>[field,values[field]]));
  Object.assign(active,values);
  try{
   const result=store.update(active.id,changes,{create:!active.persisted,created:active.created});
   memory.delete(active.id);
   if(result.kind==='deleted'){
    forgetDeleted();
   }else if(result.kind==='empty'){
    // A whitespace-only unsaved composer is still user's text/selection.
    // If a saved letter was just deliberately emptied, give continued typing
    // a fresh identity without stripping the whitespace from the form.
    if(active.persisted||store.isDeleted(active.id))active={...fresh(),...values};
    status.textContent='Empty draft · Unsent';
   }else{
    active={...result.draft,base:draftValues(result.draft),persisted:true};
    display(active);status.textContent='Saved in this browser · Unsent';
   }
   refresh();
  }catch{
   memory.set(active.id,{...active});
   drafts=[...memory.values(),...drafts.filter(d=>!memory.has(d.id))];
   status.textContent='Storage unavailable. This draft is only in memory.';
  }
  renderList();
 }
 function sync(){
  if(!refresh())return;
  if(active&&!active.deleted){
   try{
    const remote=store.read(active.id);
    if(store.isDeleted(active.id)||(active.persisted&&!remote)){
     forgetDeleted();
    }else if(remote){
     active.persisted=true;
     // Preserve any unsaved local edit while reflecting remote changes in
     // other fields. Repeated storage notifications never overwrite typing.
     const local=currentFields();
     for(const field of draftFields){
      if(local[field]===active.base[field]){
       local[field]=remote[field];active.base[field]=remote[field];
      }
     }
     Object.assign(active,local);display(local);
     if(memory.has(active.id))memory.set(active.id,{...active});
    }
   }catch{}
  }
  renderList();
 }
 function write(){show(fresh());fields[0].focus()}
 function storage(e){
  const relevant=e.key===null||e.key===legacyDraftKey||e.key?.startsWith(draftPrefix);
  const cleared=e.key===null||e.key?.startsWith(draftPrefix)&&e.key.endsWith('.deleted');
  if(relevant&&(dialog.open||cleared&&(active||memory.size)))sync();
 }
 window.addEventListener('storage',storage);
 $('#compose').addEventListener('input',save);$('#save').onclick=save;
 $('#write').onclick=()=>{refresh();write()};$('#inbox').onclick=()=>show(null);
 $('#drafts').onclick=()=>{refresh();drafts.length?show(drafts[0]):write()};
 $('#close').onclick=()=>dialog.close();
 dialog.addEventListener('click',e=>{if(e.target===dialog){
  const r=dialog.getBoundingClientRect();if(e.clientX<r.left||e.clientX>r.right||e.clientY<r.top||e.clientY>r.bottom)dialog.close();
 }});
 function openMailbox(){
  if(dialog.open)return;
  // Inbox only renders a single built-in letter. Do not enumerate every
  // localStorage key on the opening input task. Drafts/Write/Sync refresh
  // from persistent storage immediately before they consume it.
  try{$('#legacy-notice').hidden=!store.legacyPresent()}catch{}
  show(null);dialog.showModal();onOpen();
 }
 stage.addEventListener('open-mailbox',openMailbox);
 dialog.addEventListener('close',onClose);
 return {isOpen:()=>dialog.open,close:()=>{if(dialog.open)dialog.close()},dispose(){window.removeEventListener('storage',storage);stage.removeEventListener('open-mailbox',openMailbox);dialog.removeEventListener('close',onClose);if(dialog.open)dialog.close();host.remove();}};
}
