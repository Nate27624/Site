import {assetUrl} from '../../app/asset-url.js';
import {runtimeOptions} from '../../app/runtime-options.js';
import {onVisualPaint} from '../../engine/render/visual-paint-signal.js';
import {onSceneFrameComplete} from '../../engine/animation/frame-dispatcher.js';
import {planStaticPlaneFrame,projectPlaneDirty} from '../../engine/render/static-plane-dirty-plan.js';
import {workshopPlaneAssets as spec} from './workshop-plane-assets.js';

// Experimental offline static artwork path. It is intentionally opt-in and
// activates only after terminal native fallback, never alongside the GPU
// renderer. Authoring/hit/depth sources remain exactly where they were.
export function installWorkshopPlanePresentation(stage){
 if(runtimeOptions.surface!=='offline-workshop'||document.documentElement.dataset.sceneRender!=='light')return;
 const rows=spec.sourceGeometry.map(r=>({...r,el:document.getElementById('layered-'+r.id)}));
 if(rows.some(r=>!r.el))return;
 const byElement=new Map(rows.map(r=>[r.el,r])),members=new Set(rows.map(r=>r.el));
 // A focusable source must remain in the accessibility tree. Its native
 // appearance is restored immediately on focus so the focus ring remains visible.
 const controls=new Set(rows.filter(r=>r.el.tabIndex>=0).map(r=>r.el));
 const platesByStart=new Map(spec.plates.map(p=>[p.ids[0],p])),fixed=new Set(spec.plates.flatMap(p=>p.ids));
 let images=null,loading=false,failed=null,surface=null,ctx=null,commands=[],dirty=[],readyAt=null,previousPresentation=[],bounds=null,dpr=0,lastInput=-Infinity;
 let frames=0,draws=0,dirtyPixels=0,fullFrames=0,installs=0;
 const reduced=matchMedia('(prefers-reduced-motion: reduce)');
 const allowed=()=>stage.dataset.sceneV2==='native-fallback'&&!!stage.sceneV2Stats?.().failure&&stage.dataset.scenePainted==='true'&&stage.dataset.kitchenPresentation==='settled'&&!stage.classList.contains('layout-editing')&&!reduced.matches&&innerWidth>=900&&!document.hidden&&!controls.has(document.activeElement);
 const boxKey=e=>['left','top','width','height','transform','transformOrigin','zIndex','opacity','display','filter','mixBlendMode','rotate','scale','translate','clipPath','maskImage'].map(k=>e.style[k]).join('|');
 let mountedKeys=null;
 function restore(){
  if(surface){surface.remove();for(const [el,visibility,opacity] of previousPresentation){if(visibility)el.style.visibility=visibility;else el.style.removeProperty('visibility');if(opacity)el.style.opacity=opacity;else el.style.removeProperty('opacity');}}
  surface=null;ctx=null;commands=[];dirty=[];bounds=null;mountedKeys=null;previousPresentation=[];stage.dataset.workshopPlaneMembers='0';readyAt=null;
 }
 function fail(reason){failed=String(reason);restore();}
 function load(){
  if(loading||images||failed)return;
  loading=true;
  Promise.all(spec.plates.map(async p=>{const im=new Image();im.src=assetUrl(p.url);await im.decode();if(im.naturalWidth!==p.box[2]*3||im.naturalHeight!==p.box[3]*3)throw Error('Offline plate dimensions');return [p.ids[0],im];})).then(items=>{images=new Map(items);loading=false;},e=>fail(e));
 }
 const cssBox=(row,stageRect)=>{
  const e=row.el,r=e.getBoundingClientRect(),c=getComputedStyle(e),logical=['left','top','width','height'].map((k,i)=>e.style[k].endsWith('%')?parseFloat(e.style[k])*(i%2?756:1344)/100:NaN);
  if(e.hidden||e.parentElement!==stage||c.visibility!=='visible'||c.opacity!=='1'||c.display==='none'||c.filter!=='none'||c.mixBlendMode!=='normal'||Number(c.zIndex)!==row.z||![c.rotate,c.scale,c.translate,c.maskImage,c.clipPath].every(v=>!v||v==='none')||!(c.transform==='none'||c.transform==='matrix(1, 0, 0, 1, 0, 0)')||e.width!==row.width||e.height!==row.height||logical.some((v,i)=>!Number.isFinite(v)||Math.abs(v-row.box[i])>.001))return null;
  const actual=[(r.left-stageRect.left)*1344/stageRect.width,(r.top-stageRect.top)*756/stageRect.height,r.width*1344/stageRect.width,r.height*756/stageRect.height];
  return actual.some((v,i)=>Math.abs(v-row.box[i])>.15)?null:r;
 };
 function install(){
  const s=stage.getBoundingClientRect(),rs=rows.map(row=>cssBox(row,s));
  if(rs.some(r=>!r))return false;
  const l=Math.floor(Math.min(...rs.map(r=>r.left))),t=Math.floor(Math.min(...rs.map(r=>r.top))),r=Math.ceil(Math.max(...rs.map(r=>r.right))),b=Math.ceil(Math.max(...rs.map(r=>r.bottom))),min=rows[0].z,max=rows.at(-1).z;
  for(const el of stage.children){
   if(members.has(el))continue;
   const c=getComputedStyle(el),z=Number(c.zIndex);
   if(!Number.isFinite(z)||z<min||z>max||el.hidden||c.visibility!=='visible'||c.display==='none'||Number(c.opacity)<=0||!(el.matches('canvas,img,svg')||el.querySelector('canvas,img,svg')||c.backgroundImage!=='none'))continue;
   const q=el.getBoundingClientRect();if(q.width>0&&q.height>0&&q.left<r&&q.right>l&&q.top<b&&q.bottom>t)return false;
  }
  const cv=document.createElement('canvas');dpr=devicePixelRatio;
  cv.width=Math.round((r-l)*dpr);cv.height=Math.round((b-t)*dpr);
  if(!cv.width||!cv.height||cv.width*cv.height>2000000)return false;
  const g=cv.getContext('2d');if(!g)return false;
  const sx=cv.width/(r-l),sy=cv.height/(b-t);
  const snap=(x,y,w,h)=>{const a=Math.round(x),b=Math.round(y);return [(a-l)*sx,(b-t)*sy,(Math.round(x+w)-a)*sx,(Math.round(y+h)-b)*sy];};
  commands=rows.flatMap((row,i)=>{
   const p=platesByStart.get(row.id);
   if(p){const [x,y,w,h]=p.box;return [{image:images.get(row.id),box:snap(s.left+x*s.width/1344,s.top+y*s.height/756,w*s.width/1344,h*s.height/756)}];}
   if(fixed.has(row.id))return [];
   const q=rs[i];return [{image:row.el,box:snap(q.left,q.top,q.width,q.height)}];
  });
  if(commands.some(c=>c.box[2]<=0||c.box[3]<=0))return false;
  cv.id='offline-workshop-plane';cv.setAttribute('aria-hidden','true');
  Object.assign(cv.style,{position:'absolute',left:l-s.left+'px',top:t-s.top+'px',width:r-l+'px',height:b-t+'px',zIndex:String(max),pointerEvents:'none'});
  cv.addEventListener('contextlost',()=>{if(surface===cv)fail('contextlost');},{once:true});
  surface=cv;ctx=g;bounds=[l,t,r,b];previousPresentation=rows.map(row=>[row.el,row.el.style.visibility,row.el.style.opacity]);
  draw(null);rows.at(-1).el.after(cv);for(const row of rows){if(controls.has(row.el))row.el.style.opacity='0';else row.el.style.visibility='hidden';}
  mountedKeys=rows.map(row=>boxKey(row.el));
  installs++;stage.dataset.workshopPlaneMembers=String(rows.length);return true;
 }
 function draw(regions){
  const plan=planStaticPlaneFrame({width:surface.width,height:surface.height,commands,dirty:regions});
  if(!plan.length)return;
  for(const {rect,indices} of plan){
   ctx.save();ctx.beginPath();ctx.rect(...rect);ctx.clip();ctx.clearRect(...rect);
   for(const i of indices){const c=commands[i];ctx.drawImage(c.image,...c.box);draws++;}
   ctx.restore();dirtyPixels+=rect[2]*rect[3];
   if(rect[2]===surface.width&&rect[3]===surface.height)fullFrames++;
  }
  frames++;
 }
 const presentationHidden=el=>controls.has(el)?el.style.opacity==='0'&&el.style.visibility!=='hidden':el.style.visibility==='hidden';
 const memberObserver=new MutationObserver(()=>{if(surface&&rows.some((r,i)=>r.el.hidden||!presentationHidden(r.el)||boxKey(r.el)!==mountedKeys[i]))restore();});
 for(const r of rows)memberObserver.observe(r.el,{attributes:true,attributeFilter:['style','hidden','width','height']});
 onVisualPaint((el,region)=>{
  if(!surface||!byElement.has(el))return;
  // These fixed seven sources are proven invariant even when clicked;
  // keep source pixels for hits but never copy them into the presentation.
  if(fixed.has(byElement.get(el).id))return;
  const c=commands.find(x=>x.image===el);
  if(!c){fail('Missing dynamic source');return;}
  const parts=region?.length===4&&typeof region[0]==='number'?[region]:region;
  const next=projectPlaneDirty(c.box,[el.width,el.height],parts);
  if(!next){fail('Invalid dynamic projection');return;}
  dirty.push(...next);
 });
 onSceneFrameComplete(now=>{
  if(failed)return;
  if(!allowed()){if(surface)restore();readyAt=null;return;}
  if(surface){
   if(dpr!==devicePixelRatio||rows.some(row=>row.el.hidden||row.el.parentElement!==stage||!presentationHidden(row.el))){restore();return;}
   if(dirty.length){const regions=dirty;dirty=[];try{draw(regions);}catch(error){fail(error);}}return;
  }
  readyAt??=now;
  if(now-readyAt<600||now-lastInput<350)return;
  if(!images){load();return;}
  try{if(!install())readyAt=now;}catch(error){fail(error);}
 });
 for(const type of ['pointermove','pointerdown','keydown'])window.addEventListener(type,()=>{lastInput=performance.now();},{passive:true});
 const invalidate=()=>{if(surface)restore();else readyAt=null;};
 window.addEventListener('resize',invalidate);window.visualViewport?.addEventListener('resize',invalidate);
 stage.addEventListener('focusin',e=>{if(controls.has(e.target))invalidate();});
 stage.addEventListener('layered-layout-change',invalidate);new ResizeObserver(invalidate).observe(stage);
 new MutationObserver(()=>{if(surface&&!allowed())restore();}).observe(stage,{attributes:true,attributeFilter:['class','data-scene-v2','data-kitchen-presentation']});
 stage.workshopPlaneStats=()=>({members:surface?rows.length:0,commands:commands.length,images:images?.size??0,frames,draws,dirtyPixels,fullFrames,installs,failed,bounds});
 stage.workshopPlaneInspectNative=()=>fail('diagnostic native inspection');
}
