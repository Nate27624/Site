(()=>{
 const stage=document.getElementById('layered-stage');
 if(!stage||!document.documentElement.classList.contains('layered-home'))return;
 const host=document.createElement('div');document.body.append(host);
 const root=host.attachShadow({mode:'open'});
 root.innerHTML=`<style>
 *{box-sizing:border-box}
 dialog{width:min(790px,95vw);max-width:95vw;max-height:94dvh;padding:0;border:2px solid #ffca82;border-radius:24px;background:#282440;color:#fff1d1;font:15px/1.4 system-ui,sans-serif;box-shadow:0 20px 90px #0e082fa6;overflow:auto;color-scheme:light}
 dialog::backdrop{background:#110e29a8;backdrop-filter:blur(5px)}
 header,footer,nav,.brand,.tools{display:flex;align-items:center;gap:10px}
 header{padding:16px 20px;border-bottom:1px solid #ffffff1a;justify-content:space-between}
 h1,h2,p{margin:0}h1{font: bold 25px Georgia,serif}
 button{border:none;font:inherit;font-weight:650;color:inherit;cursor:pointer;background:#ffffff10;border-radius:12px;padding:10px 14px}
 button:hover{filter:brightness(1.1);background-color:#ffffff23}
 button:focus-visible,input:focus-visible,textarea:focus-visible{outline:3px solid #54bbcb;outline-offset:1px}
 #write{background:#ffca85;color:#40263a}#close{font:24px/1 system-ui;padding:7px 12px}
 .layout{display:grid;grid-template-columns:230px minmax(0,1fr);padding:18px;gap:16px}
 aside{min-width:0}nav{gap:3px;margin-bottom:12px}nav button{flex:1;font-size:14px;padding:8px}
 nav [aria-pressed=true]{background:#514669;color:#ffe09e}
 #list{display:grid;gap:8px;max-height:354px;overflow:auto;padding:3px}
 #list button{display:flex;text-align:left;min-width:0;align-items:center;gap:11px;padding:13px 9px;border:1px solid transparent}
 #list [aria-current=true]{border-color:#d7a05f;background:#483650}
 #list span,#list b,#list small{min-width:0;display:block;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}
 small{color:#d9c7d8;font-size:12px;font-weight:500;margin-top:4px}
 #list i{font:25px Georgia;color:#ffcf91}#list p{font-size:14px;color:#d9c7d8;padding:8px}
 article{position:relative;min-height:370px;display:flex;flex-direction:column;background:linear-gradient(120deg,#fff8dc,#f9e6ba);color:#472d38;padding:26px 30px 18px;border-radius:13px;box-shadow:inset 0 0 0 5px #fff3d4,inset 0 0 0 6px #cf975876,0 6px 0 #17142e}
 article h2{font: bold 24px/1.2 Georgia;margin:8px 65px 18px 0}
 .stamp{position:absolute;top:24px;right:22px;transform:rotate(8deg);background:#473460;border:3px dotted #fff1cd;box-shadow:0 0 0 1px #bd9155;padding:4px}
 .eyebrow{font-size:11px;letter-spacing:1.7px;text-transform:uppercase;font-weight:800;color:#995333}
 .lines{font:18px/30px Georgia,serif;background:repeating-linear-gradient(transparent 0 29px,#86694133 29px 30px);white-space:pre-wrap;overflow-wrap:anywhere}
 footer{margin-top:auto;padding-top:20px;justify-content:space-between;font-size:12px;color:#815541}
 footer button{background:#e3c39066;color:#603843}footer button:hover{background:#e3c390}
 input,textarea{border:0;background:transparent;color:inherit;width:100%;padding:0;display:block}
 input{font:18px Georgia;border-bottom:1px solid #c8aa80;padding:6px 0;margin:0 0 12px}
 input[name=title]{font-weight:bold;font-size:22px}
 textarea{resize:vertical;min-height:180px}
 [hidden]{display:none!important}
 @media(max-width:650px){
 .layout{grid-template-columns:1fr;padding:12px;gap:10px}#list{display:flex;max-height:90px}#list button{flex:0 0 175px;padding:7px}nav{margin:0}header{padding:10px}h1{font-size:20px}.brand svg{display:none}article{padding:18px;min-height:310px}.lines{font-size:16px}.tools{gap:5px}#write{font-size:13px}
 }
 @media(prefers-reduced-motion:no-preference){dialog[open]{animation:appear .25s ease-out}@keyframes appear{from{opacity:0;transform:translateY(12px) scale(.97)}}}
 </style>
 <dialog aria-labelledby="title">
 <header><div class="brand"><svg width="34" height="30" viewBox="0 0 34 30" fill="#ffda91" stroke="#543045" stroke-width="1.5"><path d="M2 9L17 1 32 9V27H2Z"/><path fill="#fff4cd" d="M6 4H28V21H6Z"/><path d="M2 9L17 20 32 9V27H2Z"/><circle cx="17" cy="19" r="4" fill="#d85340"/></svg><h1 id="title">Mailbox</h1></div><div class="tools"><button id="write">✎ Write a letter</button><button id="close" aria-label="Close mailbox">×</button></div></header>
 <div class="layout"><aside><nav aria-label="Folders"><button id="inbox">Inbox</button><button id="drafts">Drafts</button></nav><div id="list"></div></aside>
 <article><div id="read"><div class="stamp"><svg width="42" height="46" viewBox="0 0 42 46"><circle cx="21" cy="22" r="11" fill="#f4ae7e"/><path fill="#e58778" d="M10 21Q21 23 31 17Q28 10 18 12Z"/><ellipse cx="21" cy="22" rx="20" ry="4" fill="none" stroke="#fff1ab" stroke-width="2" transform="rotate(-25 21 22)"/><path fill="#fffbc5" d="M7 3l1 4 4 1-4 1-1 4-1-4-4-1 4-1ZM35 33l1 4 4 1-4 1-1 4-1-4-4-1 4-1Z"/></svg></div><div class="eyebrow">From the observatory</div><h2>Welcome aboard</h2><p class="lines">Dear explorer,

The kettle’s on, the koi are awake, and the telescope is yours for the evening.

When you have a minute, try tipping the books on the shelf. A little magic puts them back in order.

Until next time,
The Observatory Keeper</p></div>
 <div id="compose" hidden><div class="eyebrow">Unsent letter</div><input name="to" aria-label="Recipient" placeholder="To…" maxlength="120"><input name="title" aria-label="Subject" placeholder="Subject" maxlength="100"><textarea class="lines" aria-label="Letter" placeholder="Dear…" maxlength="12000"></textarea></div>
 <footer><span id="status" role="status"></span><button id="save" hidden>Save draft</button></footer>
 </article></div></dialog>`;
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
 stage.addEventListener('open-mailbox',()=>{show(null);dialog.showModal()});
})();