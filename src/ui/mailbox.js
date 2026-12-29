import {renderMailbox} from "./mailbox-view.js";
export function initializeMailbox({stage=document.getElementById('layered-stage'),world=false,onOpen=()=>{},onClose=()=>{}}={}){
 if(!stage||(!world&&!document.documentElement.classList.contains('layered-home')))return;
 const host=document.createElement('div');document.body.append(host);
 const root=host.attachShadow({mode:'open'});
 renderMailbox(root);
 const $=s=>root.querySelector(s),dialog=$('dialog'),list=$('#list'),status=$('#status');
 const key='personalrealm.mail.drafts.v1',fields=Array.from(root.querySelectorAll('input,textarea'));
 let drafts=[],active=null,folder='inbox';
 try{const data=JSON.parse(localStorage.getItem(key)||'[]');if(Array.isArray(data))drafts=data.filter(d=>d&&typeof d.title==='string')}catch{}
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
   b.setAttribute('aria-current',String(folder==='inbox'||active===d));
   b.onclick=()=>show(folder==='inbox'?null:d);list.append(b);
  }
  if(!letters.length){const p=document.createElement('p');p.textContent='No saved drafts yet.';list.append(p)}
 }
 function show(d){
  active=d;folder=d?'drafts':'inbox';
  $('#read').hidden=!!d;$('#compose').hidden=$('#save').hidden=!d;
  if(d)fields.forEach((f,i)=>f.value=[d.to,d.title,d.body][i]||'');
  status.textContent=d?'Drafts stay in this browser. Sending is not available yet.':'✦   Observatory Post';
  renderList();
 }
 function save(){
  if(!active)return;
  [active.to,active.title,active.body]=fields.map(f=>f.value);
  const empty=!fields.some(f=>f.value.trim());
  if(empty)drafts=drafts.filter(d=>d!==active);
  else if(!drafts.includes(active))drafts.unshift(active);
  try{localStorage.setItem(key,JSON.stringify(drafts));status.textContent=empty?'Empty draft · Unsent':'Saved in this browser · Unsent'}
  catch{status.textContent='Storage unavailable. This draft is only in memory.'}
  renderList();
 }
 function write(){show({to:'',title:'',body:''});fields[0].focus()}
 $('#compose').addEventListener('input',save);$('#save').onclick=save;
 $('#write').onclick=write;$('#inbox').onclick=()=>show(null);
 $('#drafts').onclick=()=>drafts.length?show(drafts[0]):write();
 $('#close').onclick=()=>dialog.close();
 dialog.addEventListener('click',e=>{if(e.target===dialog){
  const r=dialog.getBoundingClientRect();if(e.clientX<r.left||e.clientX>r.right||e.clientY<r.top||e.clientY>r.bottom)dialog.close();
 }});
 stage.addEventListener('open-mailbox',()=>{if(dialog.open)return;show(null);dialog.showModal();onOpen()});
 dialog.addEventListener('close',onClose);
 return {isOpen:()=>dialog.open,close:()=>{if(dialog.open)dialog.close()}};
}
