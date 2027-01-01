import {renderMailbox} from "./mailbox-view.js";
import {createMailboxDraftStore,draftFields,draftValues,newDraftId,draftPrefix,legacyDraftKey} from "./mailbox-drafts.js";
export function initializeMailbox({stage=document.getElementById('layered-stage'),world=false,onOpen=()=>{},onClose=()=>{},eventProfile=null,openProfileToken=()=>null}={}){
 if(!stage||(!world&&!document.documentElement.classList.contains('layered-home')))return;
 const host=document.createElement('div');document.body.append(host);
 const root=host.attachShadow({mode:'open'});
 renderMailbox(root,{world});
 const $=s=>root.querySelector(s),dialog=$('dialog'),list=$('#list'),status=$('#status');
 const fields=Array.from(root.querySelectorAll('input,textarea')),store=createMailboxDraftStore();
 const memory=new Map(); // Only drafts with unsaved changes after storage failure.
 let drafts=[],active=null,folder='inbox',profileToken=null;const closeProfiles=eventProfile?.closeTracker('mailbox');
 function refresh(token=null){
  const at=token?eventProfile.stamp(token):null;try{
   // Old deployed tabs cannot honor these identities or tombstones. Do not
   // automatically import, rewrite, or erase their array on a shared origin.
   $('#legacy-notice').hidden=!store.legacyPresent();
   const stored=store.list();
   for(const [id,d] of memory){
    if(store.isDeleted(id)||(d.persisted&&!store.read(id)))memory.delete(id);
   }
   drafts=stored.filter(d=>!memory.has(d.id));
  }catch{return false}finally{eventProfile?.phase(token,'draft-refresh',at)}
  drafts=[...memory.values(),...drafts].sort((a,b)=>b.created-a.created||a.id.localeCompare(b.id));
  return true;
 }
 function renderList(token=null){
  const at=token?eventProfile.stamp(token):null;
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
  eventProfile?.phase(token,'draft-render',at);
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
 function show(d,token=null){
  active=d?{...d,...draftValues(d),base:d.base||draftValues(d),persisted:d.persisted??true}:null;
  folder=d?'drafts':'inbox';
  $('#read').hidden=!!d;$('#compose').hidden=$('#save').hidden=!d;
  if(active){
   try{
    if(store.isDeleted(active.id)||(active.persisted&&!store.read(active.id))){
     forgetDeleted();renderList(token);return;
    }
   }catch{}
  }
  display(active?.deleted?draftValues():(active||draftValues()));
  setEditing(!!active&&!active.deleted);
  status.textContent=active?.deleted?'This draft was removed in another tab. Write a new letter to continue.':d?'Drafts stay in this browser. Sending is not available yet.':'✦   Observatory Post';
  renderList(token);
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
 function sync(token=null){
  // Storage notifications are independent of a pending modal action. Only
  // an explicitly authorized originating action can supply its own token.
  if(!eventProfile?.active(token))token=null;
  const at=token?eventProfile.stamp(token):null;try{if(!refresh(token))return;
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
  renderList(token);
 }finally{eventProfile?.phase(token,'draft-sync',at)}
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
 function noteClose(mode,inputTime,receipt){if(!eventProfile||!dialog.open)return null;const token=eventProfile.begin('mailbox','close',inputTime,mode,receipt,'source-handler');profileToken=token;closeProfiles.record(token);return token;}
 function closeMailbox(mode,inputTime=null){const token=noteClose(mode,inputTime,eventProfile?.stamp()),at=token?eventProfile.stamp(token):null;dialog.close();eventProfile?.phase(token,'close-modal',at);}
 $('#close').onclick=e=>closeMailbox(e?.detail?'mouse':'keyboard',e?.isTrusted===true?e.timeStamp:null);
 dialog.addEventListener('click',e=>{if(e.target===dialog){
  const r=dialog.getBoundingClientRect();if(e.clientX<r.left||e.clientX>r.right||e.clientY<r.top||e.clientY>r.bottom)closeMailbox('backdrop',e.isTrusted===true?e.timeStamp:null);
 }});
 function openMailbox(){
  if(dialog.open)return;
  const candidate=eventProfile?openProfileToken():null,token=eventProfile?.active(candidate)?candidate:null;profileToken=token;
  // Inbox only renders a single built-in letter. Do not enumerate every
  // localStorage key on the opening input task. Drafts/Write/Sync refresh
  // from persistent storage immediately before they consume it.
  const legacyAt=token?eventProfile.stamp(token):null;try{$('#legacy-notice').hidden=!store.legacyPresent()}catch{}eventProfile?.phase(token,'legacy-notice',legacyAt);
  const showAt=token?eventProfile.stamp(token):null;show(null,token);eventProfile?.phase(token,'mailbox-show',showAt);
  const modalAt=token?eventProfile.stamp(token):null;dialog.showModal();eventProfile?.phase(token,'show-modal',modalAt);if(eventProfile)onOpen(token);else onOpen();
 }
 stage.addEventListener('open-mailbox',openMailbox);
 const cancelProfile=e=>{if(e.isTrusted===true&&!e.defaultPrevented)noteClose('escape',e.timeStamp,eventProfile.stamp());};
 const closeListener=eventProfile?e=>{const receipt=closeProfiles.take(dialog.open);let token=receipt.token;if(dialog.open){onClose(e,null);return;}if(!token&&!receipt.known&&e.isTrusted===true)token=eventProfile.begin('mailbox','close',null,'native');onClose(e,token);}:onClose;
 if(eventProfile)dialog.addEventListener('cancel',cancelProfile);
 dialog.addEventListener('close',closeListener);
 return {isOpen:()=>dialog.open,close:()=>{if(dialog.open)closeMailbox('api')},dispose(){window.removeEventListener('storage',storage);stage.removeEventListener('open-mailbox',openMailbox);dialog.removeEventListener('close',closeListener);if(eventProfile)dialog.removeEventListener('cancel',cancelProfile);eventProfile?.abort(profileToken,'canceled');closeProfiles?.clear();if(dialog.open)dialog.close();host.remove();}};
}
