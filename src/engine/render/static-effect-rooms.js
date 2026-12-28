import {physicalPlateBounds} from './plate-grid.js';
import {sceneV2Profile,permanentNativeStage} from './scene-v2/profile.js';
import {registerEarlyStaticSource} from './early-static-source.js';
import {assetUrl} from '../../app/asset-url.js';
import {runtimeOptions} from '../../app/runtime-options.js';
import {onVisualPaint} from './visual-paint-signal.js';
import {onSceneFrameComplete} from '../animation/frame-dispatcher.js';
import {planStaticPlanePass,projectPlaneDirty} from './static-plane-dirty-plan.js';

const decodedAtlasImages=new Map();
function atlasImage(atlas){
 const key=atlas.url+':'+atlas.size.join('x');
 if(!decodedAtlasImages.has(key))decodedAtlasImages.set(key,(async()=>{
  const im=new Image();im.src=assetUrl(atlas.url);await im.decode();
  if(im.naturalWidth!==atlas.size[0]||im.naturalHeight!==atlas.size[1])throw Error('Static atlas dimensions');
  return im;
 })());
 return decodedAtlasImages.get(key);
}
const union=boxes=>{
 const l=Math.floor(Math.min(...boxes.map(b=>b[0]))),t=Math.floor(Math.min(...boxes.map(b=>b[1])));
 return [l,t,Math.ceil(Math.max(...boxes.map(b=>b[0]+b[2])))-l,Math.ceil(Math.max(...boxes.map(b=>b[1]+b[3])))-t];
};
// The fixed room image is never a paint command. A single transparent
// moving layer owns only corrected moving pixels; fixed foreground is
// decoded offline, registered into a local scratch once, and applied to
// a changed effect via source-atop. It never repaints the room background.
// Native sources stay authoritative for layout/hit/editor and the split
// controller restores their full appearance synchronously on suspension.
function createStaticEffectRegion(stage,descriptor){
 const {id,spec,fixedIds,controllerFor,regionsFor}=descriptor;
 const atlas=spec.atlas;
 // Retain the existing fixed artwork and use a single moving plane for
 // four compact, certified painter intervals. The broader terrace keeps
 // its source-local native presentation until a separate budget proof.
 const bandPolicy=sceneV2Profile(runtimeOptions.batch)?.nativeScratchBands;
 const scratchBand=!!atlas&&(bandPolicy===true?['library','greenhouse','study','workshop']:bandPolicy==='sparse'?['study','workshop']:[]).includes(id);
 const early=!scratchBand&&!!atlas&&["static-atlas-early","static-atlas-early-world"].includes(runtimeOptions.measure);
 const direct=!scratchBand&&!!atlas&&["static-atlas-direct","static-atlas-direct-pair","static-atlas-early","static-atlas-early-world"].includes(runtimeOptions.measure);
 const bodyById=new Map(spec.bodies.map(b=>[b.id,b])),frontById=new Map(spec.fronts.map(b=>[b.id,b]));
 const rows=spec.sourceGeometry.map(r=>({...r,el:document.getElementById('layered-'+r.id)}));
 if(rows.some(r=>!r.el))return;
 const members=new Set(rows.map(r=>r.el)),controls=new Set(rows.filter(r=>r.el.tabIndex>=0).map(r=>r.el));
 const byElement=new Map(rows.map(r=>[r.el,r]));
 const assetsFor=source=>byElement.has(source)&&(fixedIds.has(byElement.get(source).id)||bodyById.has(byElement.get(source).id));
 let deferAt=null,assets=null,loading=false,failed=null,presentation=null,readyAt=null,requestedAt=null,decodedAt=null,earlyInstalledAt=null,firstFixedSkipped=0,firstSplitSkipped=0;
 let installs=0,frames=0,draws=0,corrections=0,dirtyPixels=0,fullFrames=0,sourcePaints=0,correctedPixels=0,staticImageInstalls=0;
 const allowed=eligible=>eligible&&!controls.has(document.activeElement);
 const key=el=>['left','top','width','height','transform','transformOrigin','zIndex','opacity','display','filter','mixBlendMode','rotate','scale','translate','clipPath','maskImage'].map(k=>el.style[k]).join('|');
 function restore(){
  const p=presentation;presentation=null;readyAt=null;stage.dataset[id+'StaticEffectsMembers']='0';
  if(!p)return;
  // Restore all source artwork before any native source becomes visible.
  for(const release of p.earlyReleases??[])try{release();}catch(error){failed??=String(error);}
  for(const c of p.controllers)try{c.restore();}catch(error){failed??=String(error);}
  for(const restoreSource of p.restoreSources??[])try{restoreSource();}catch(error){failed??=String(error);}
  for(const [el,visibility,opacity] of p.previous){
   if(visibility)el.style.visibility=visibility;else el.style.removeProperty('visibility');
   if(opacity)el.style.opacity=opacity;else el.style.removeProperty('opacity');
  }
  p.base.remove();p.dynamic?.remove();
  if(atlas)p.base.width=p.base.height=0;
  for(const c of p.scratch){c.width=c.height=0;}
 }
 function fail(error){failed=String(error);restore();}
 function load(){
  if(loading||assets||failed)return;
  loading=true;requestedAt=performance.now();
  if(atlas){
   (async()=>{const im=await atlasImage(atlas);
    const slices=new Map();
    // Crop independent sprites concurrently rather than placing dozens of
    // serial bitmap promises on the first-paint critical path. Await all
    // outcomes so successful allocations can be released on any failure.
    const results=await Promise.allSettled(atlas.bodies.map(async entry=>{
     const bitmap=await window.createImageBitmap(im,...entry.rect);slices.set(entry.id,bitmap);
    }));
    const rejected=results.find(result=>result.status==='rejected');
    if(rejected){for(const bitmap of slices.values())bitmap.close();throw rejected.reason;}
    return slices;
   })().then(result=>{assets=result;loading=false;decodedAt=performance.now();},fail);return;
  }
  Promise.all([spec.base,...spec.fronts,...spec.bodies].map(async r=>{
   const im=new Image();im.src=assetUrl(r.url);await im.decode();
   if(im.naturalWidth!==r.size[0]||im.naturalHeight!==r.size[1])throw Error('Offline art dimensions: '+r.url);
   return [r.url,im];
  })).then(result=>{assets=new Map(result);loading=false;},fail);
 }
 function cssBox(row,s){
  const e=row.el,r=e.getBoundingClientRect(),c=getComputedStyle(e);
  const canonical=['left','top','width','height'].map((k,i)=>e.style[k].endsWith('%')?parseFloat(e.style[k])*(i%2?756:1344)/100:NaN);
  if(e.hidden||e.parentElement!==stage||c.visibility!=='visible'||c.opacity!=='1'||c.display==='none'||c.filter!=='none'||c.mixBlendMode!=='normal'||Number(c.zIndex)!==row.z||![c.rotate,c.scale,c.translate,c.maskImage,c.clipPath].every(v=>!v||v==='none')||!(c.transform==='none'||c.transform==='matrix(1, 0, 0, 1, 0, 0)')||e.width!==row.width||e.height!==row.height||canonical.some((v,i)=>!Number.isFinite(v)||Math.abs(v-row.box[i])>.001))return null;
  const actual=[(r.left-s.left)*1344/s.width,(r.top-s.top)*756/s.height,r.width*1344/s.width,r.height*756/s.height];
  return actual.some((v,i)=>Math.abs(v-row.box[i])>.15)?null:r;
 }
 function correct(command){
  if(!command.scratch)return;
  const {scratch,ctx,front,full,box,el}=command;
  ctx.save();ctx.resetTransform();ctx.globalAlpha=1;ctx.globalCompositeOperation='source-over';
  ctx.clearRect(0,0,scratch.width,scratch.height);
  ctx.drawImage(el,full[0]-box[0],full[1]-box[1],full[2],full[3]);
  ctx.globalCompositeOperation='source-atop';ctx.drawImage(front,0,0);
  ctx.restore();corrections++;correctedPixels+=scratch.width*scratch.height;
 }
 function draw(p,dirty){
  const plan=planStaticPlanePass({width:p.dynamic.width,height:p.dynamic.height,commands:p.commands,dirty});
  if(!plan.rects.length)return;
  if(p.replay){
   // Clip-free scratch replay avoids clip-dependent transformed sampling
   // differences on software Canvas2D. Keep all writes outside dirty
   // regions private, then copy only disjoint integer device-pixel boxes.
   const {ctx:pen,canvas}=p.replay;
   for(const rect of plan.rects)pen.clearRect(...rect);
   for(const i of plan.indices){
    const c=p.commands[i];
    if(c.scratch)pen.drawImage(c.scratch,c.box[0],c.box[1]);
    else pen.drawImage(c.el,...c.full);
    draws++;
   }
   for(const rect of plan.rects){
    p.ctx.clearRect(...rect);p.ctx.drawImage(canvas,...rect,...rect);
   }
   dirtyPixels+=plan.pixels;if(plan.full)fullFrames++;frames++;return;
  }
  p.ctx.save();
  try{
   p.ctx.beginPath();for(const rect of plan.rects)p.ctx.rect(...rect);p.ctx.clip();
   p.ctx.clearRect(0,0,p.dynamic.width,p.dynamic.height);
   for(const i of plan.indices){
    const c=p.commands[i];
    if(c.scratch)p.ctx.drawImage(c.scratch,c.box[0],c.box[1]);
    else p.ctx.drawImage(c.el,...c.full);
    draws++;
   }
  }finally{p.ctx.restore();}
  dirtyPixels+=plan.pixels;if(plan.full)fullFrames++;frames++;
 }
 // Direct native effects: the frozen viewport-registered body plate is
 // presented once below its painter interval. A source-local foreground
 // mask is sampled once, then applied in place at authored pixel density,
 // avoiding all device-pixel moving-plane copies.
 function correctDirect(command){
  if(!command.front)return;
  const c=command.el,g=c.getContext('2d');if(!g)throw Error('Direct effect context unavailable');
  g.save();
  try{g.resetTransform();g.globalAlpha=1;g.globalCompositeOperation='source-atop';g.drawImage(command.front,0,0);}
  finally{g.restore();}
  corrections++;correctedPixels+=c.width*c.height;draws++;
 }
 function installDirect(s,rs,l,t,r,b,min,earlyInstall){
  if(sceneV2Profile(runtimeOptions.batch)?.staticPixelAligned)[l,t,r,b]=physicalPlateBounds([l,t,r,b],devicePixelRatio);
  const base=document.createElement('canvas');base.width=Math.round((r-l)*devicePixelRatio);base.height=Math.round((b-t)*devicePixelRatio);
  if(!base.width||!base.height||base.width*base.height>2000000)return false;
  const g=base.getContext('2d');if(!g)return false;
  const sx=base.width/(r-l),sy=base.height/(b-t);
  const snap=q=>{const a=Math.round(q.left),d=Math.round(q.top);return [a,d,Math.round(q.right)-a,Math.round(q.bottom)-d];};
  const rects=rs.map(snap);
  for(let i=0;i<rows.length;i++){
   const img=assets.get(rows[i].id),q=rects[i];
   if(img)g.drawImage(img,(q[0]-l)*sx,(q[1]-t)*sy,q[2]*sx,q[3]*sy);
  }
  base.id='offline-'+id+'-static-base';base.setAttribute('aria-hidden','true');
  Object.assign(base.style,{position:'absolute',left:l-s.left+'px',top:t-s.top+'px',width:r-l+'px',height:b-t+'px',zIndex:String(min),pointerEvents:'none'});
  const p={base,dynamic:null,commands:[],byElement:new Map(),controllers:[],restoreSources:[],earlyReleases:[],scratch:[],previous:rows.map(row=>[row.el,row.el.style.visibility,row.el.style.opacity]),keys:null,dpr:devicePixelRatio,bounds:[l,t,r,b],activating:true,directPainted:false};
  presentation=p;
  base.addEventListener('contextlost',()=>{if(presentation===p)fail('static atlas context lost');},{once:true});
  for(let i=0;i<rows.length;i++){
   const row=rows[i];if(fixedIds.has(row.id))continue;
   const q=rects[i],above=rows.flatMap((u,j)=>j>i&&assets.has(u.id)&&rs[j].left<rs[i].right&&rs[j].right>rs[i].left&&rs[j].top<rs[i].bottom&&rs[j].bottom>rs[i].top?[j]:[]);
   const command={el:row.el,front:null};
   if(above.length){
    if(q[2]<=0||q[3]<=0)throw Error('Direct foreground extent '+row.id);
    const front=document.createElement('canvas');front.width=row.width;front.height=row.height;
    const fc=front.getContext('2d');if(!fc)throw Error('Direct foreground context unavailable');
    const ax=row.width/q[2],ay=row.height/q[3];
    for(const j of above){const u=rects[j];fc.drawImage(assets.get(rows[j].id),(u[0]-q[0])*ax,(u[1]-q[1])*ay,u[2]*ax,u[3]*ay);}
    command.front=front;p.scratch.push(front);
    front.addEventListener('contextlost',()=>{if(presentation===p)fail('direct foreground context lost');},{once:true});
    if(!bodyById.has(row.id)){
     if(!earlyInstall&&typeof row.el.restoreStaticEffectSource!=='function')throw Error('No native restore for '+row.id);
     p.restoreSources.push(()=>row.el.restoreStaticEffectSource?.());
    }
   }
   p.commands.push(command);p.byElement.set(row.el,command);
  }
  for(const row of rows){
   const body=assets.get(row.id);if(!body)continue;
   const c=controllerFor(row.el);
   const first=earlyInstall&&!stage.realmVisualReady?.(row.id);
   if(first){
    p.earlyReleases.push(registerEarlyStaticSource(row.el,{body,fixed:fixedIds.has(row.id),onFailure:fail,onClaim(type,controller){
     if(type==='fixed')firstFixedSkipped++;
     else{firstSplitSkipped++;p.controllers.push(controller);}
    }}));
   }else if(bodyById.has(row.id)){p.controllers.push(c);c.activate(body);}
  }
  for(const command of p.commands)correctDirect(command);
  rows[0].el.before(base);
  for(const row of rows)if(fixedIds.has(row.id))row.el.style.visibility='hidden';
  p.keys=rows.map(row=>key(row.el));p.activating=false;installs++;staticImageInstalls++;if(earlyInstall)earlyInstalledAt=performance.now();stage.dataset[id+'StaticEffectsMembers']=String(rows.length);return true;
 }
 function install(earlyInstall=false){
  if(scratchBand&&stage.dataset.scenePainted!=='true')return false;
  const s=stage.getBoundingClientRect(),rs=rows.map(row=>cssBox(row,s));
  if(rs.some(r=>!r)||rows.some(r=>bodyById.has(r.id)&&!controllerFor(r.el)&&!(earlyInstall&&!stage.realmVisualReady?.(r.id))))return false;
  let l=Math.floor(Math.min(...rs.map(r=>r.left))),t=Math.floor(Math.min(...rs.map(r=>r.top))),r=Math.ceil(Math.max(...rs.map(r=>r.right))),b=Math.ceil(Math.max(...rs.map(r=>r.bottom)));
  const min=rows[0].z,max=rows.at(-1).z;
  // No external scene object may cross the collapsed painter interval.
  for(const el of stage.children){
   if(members.has(el))continue;
   const c=getComputedStyle(el),z=Number(c.zIndex);
   if(!Number.isFinite(z)||z<min||z>max||el.hidden||c.visibility!=='visible'||c.display==='none'||Number(c.opacity)<=0||!(el.matches('canvas,img,svg')||el.querySelector('canvas,img,svg')||c.backgroundImage!=='none'))continue;
   const q=el.getBoundingClientRect();if(q.width>0&&q.height>0&&q.left<r&&q.right>l&&q.top<b&&q.bottom>t)return false;
  }
  if(direct)return installDirect(s,rs,l,t,r,b,min,earlyInstall);
  if(scratchBand)[l,t,r,b]=physicalPlateBounds([l,t,r,b],devicePixelRatio);
  const dynamic=document.createElement('canvas'),dpr=devicePixelRatio;
  dynamic.width=Math.round((r-l)*dpr);dynamic.height=Math.round((b-t)*dpr);
  if(!dynamic.width||!dynamic.height||dynamic.width*dynamic.height>2000000)return false;
  const ctx=dynamic.getContext('2d');if(!ctx)return false;
  const sx=dynamic.width/(r-l),sy=dynamic.height/(b-t);
  const project=box=>{const [x,y,w,h]=box,a=Math.round(s.left+x*s.width/1344),d=Math.round(s.top+y*s.height/756);return [a,d,Math.round(s.left+(x+w)*s.width/1344)-a,Math.round(s.top+(y+h)*s.height/756)-d];};
  const snap=q=>{const a=Math.round(q.left),d=Math.round(q.top);return [(a-l)*sx,(d-t)*sy,(Math.round(q.right)-a)*sx,(Math.round(q.bottom)-d)*sy];};
  const base=atlas?document.createElement("canvas"):assets.get(spec.base.url),rb=atlas?[l,t,r-l,b-t]:project(spec.base.box);
  if(atlas){base.width=dynamic.width;base.height=dynamic.height;const bc=base.getContext("2d");if(!bc)return false;
   for(let i=0;i<rows.length;i++){const bitmap=assets.get(rows[i].id);if(bitmap)bc.drawImage(bitmap,...snap(rs[i]));}
  }
  base.id='offline-'+id+'-static-base';base.setAttribute('aria-hidden','true');dynamic.id='offline-'+id+'-moving-effects';dynamic.setAttribute('aria-hidden','true');
  Object.assign(base.style,{position:'absolute',left:rb[0]-s.left+'px',top:rb[1]-s.top+'px',width:rb[2]+'px',height:rb[3]+'px',zIndex:String(max),pointerEvents:'none'});
  Object.assign(dynamic.style,{position:'absolute',left:l-s.left+'px',top:t-s.top+'px',width:r-l+'px',height:b-t+'px',zIndex:String(max),pointerEvents:'none'});
  const p={base,dynamic,ctx,commands:[],byElement:new Map(),controllers:[],scratch:[],previous:rows.map(row=>[row.el,row.el.style.visibility,row.el.style.opacity]),keys:null,dirty:[],changed:new Set(),dpr,bounds:[l,t,r,b],activating:true};
  const makeScratch=(w,h)=>{const cv=document.createElement('canvas');cv.width=w;cv.height=h;const context=cv.getContext('2d');if(!context)throw Error('Effect scratch unavailable');p.scratch.push(cv);
   cv.addEventListener('contextlost',()=>{if(presentation===p)fail('effect scratch context lost');},{once:true});return [cv,context];};
  presentation=p; // Any exception from this point restores the native sources.
  if(scratchBand){
   const [canvas,ctx]=makeScratch(dynamic.width,dynamic.height);
   p.replay={canvas,ctx};p.ctx.imageSmoothingEnabled=false;
  }
  dynamic.addEventListener('contextlost',()=>{if(presentation===p)fail('moving layer context lost');},{once:true});
  if(atlas)base.addEventListener('contextlost',()=>{if(presentation===p)fail('static atlas context lost');},{once:true});
  for(let i=0;i<rows.length;i++){
   const row=rows[i];if(fixedIds.has(row.id))continue;
   const full=snap(rs[i]),regions=regionsFor(row.id,1,row.width,row.height);
   if(full[2]<=0||full[3]<=0||!regions.length)throw Error('Invalid effect extent '+row.id);
   const support=projectPlaneDirty(full,[row.width,row.height],regions);
   const box=union(support),command={el:row.el,full,box,support,scratch:null};
   const f=frontById.get(row.id);
   const above=atlas?rows.flatMap((q,j)=>j>i&&assets.has(q.id)&&rs[j].left<rs[i].right&&rs[j].right>rs[i].left&&rs[j].top<rs[i].bottom&&rs[j].bottom>rs[i].top?[j]:[]):[];
   if(atlas&&above.length){
    const [scratch,c]=makeScratch(box[2],box[3]),[front,fc]=makeScratch(box[2],box[3]);
    for(const j of above){const q=snap(rs[j]);fc.drawImage(assets.get(rows[j].id),q[0]-box[0],q[1]-box[1],q[2],q[3]);}
    Object.assign(command,{scratch,ctx:c,front});
   }else if(f){
    const [scratch,c]=makeScratch(box[2],box[3]),[front,fc]=makeScratch(box[2],box[3]),q=project(f.box);
    // Sample the immutable foreground correction exactly once, into the
    // corresponding small local backing-pixel crop.
    fc.drawImage(assets.get(f.url),(q[0]-l)*sx-box[0],(q[1]-t)*sy-box[1],q[2]*sx,q[3]*sy);
    Object.assign(command,{scratch,ctx:c,front});
   }
   p.commands.push(command);p.byElement.set(row.el,command);
  }
  // Activate the source's effect-only painter, preserving lazily rebuilt
  // full alpha for trusted clicks and object depth. No static art draws
  // are performed in the frame callback after installation.
  for(const row of rows){const body=bodyById.get(row.id);if(!body)continue;
   const controller=controllerFor(row.el);
   p.controllers.push(controller);controller.activate(assets.get(atlas?row.id:body.url));
  }
  for(const command of p.commands)correct(command);
  draw(p,null);
  rows.at(-1).el.after(base,dynamic);
  for(const row of rows){if(controls.has(row.el))row.el.style.opacity='0';else row.el.style.visibility='hidden';}
  p.keys=rows.map(row=>key(row.el));p.activating=false;installs++;staticImageInstalls++;stage.dataset[id+'StaticEffectsMembers']=String(rows.length);return true;
 }
 const hidden=el=>direct?(fixedIds.has(byElement.get(el).id)?el.style.visibility==='hidden':el.style.visibility!=='hidden'&&el.style.opacity!=='0'):controls.has(el)?el.style.opacity==='0'&&el.style.visibility!=='hidden':el.style.visibility==='hidden';
 const memberObserver=new MutationObserver(()=>{const p=presentation;if(p&&!p.activating&&rows.some((row,i)=>row.el.hidden||!hidden(row.el)||key(row.el)!==p.keys[i]))restore();});
 for(const row of rows){
  memberObserver.observe(row.el,{attributes:true,attributeFilter:['style','hidden','width','height']});
  for(const type of ['workshop-effect-failure','authored-effect-failure'])row.el.addEventListener(type,event=>fail(event.detail));
  if(direct)row.el.addEventListener('contextlost',()=>{if(presentation)fail('direct source context lost');});
 }
 function sourcePaint(el){
  const p=presentation;if(!p||p.activating||!byElement.has(el))return;
  const c=p.byElement.get(el);if(!c)return;
  if(direct){try{correctDirect(c);p.directPainted=true;sourcePaints++;}catch(error){fail(error);}return;}
  // All moving pixels, including the prior position, lie inside the
  // authored support. The static base is absent from the dirty plan.
  p.changed.add(c);p.dirty.push(...c.support);sourcePaints++;
 }
 function frame(now,lastInput,eligible,mayInstall,earlyReady=false){
  if(failed)return;
  if(!allowed(eligible)){if(presentation)restore();readyAt=null;return;}
  const p=presentation;
  if(p){
   if(p.dpr!==devicePixelRatio||rows.some(row=>row.el.hidden||row.el.parentElement!==stage||!hidden(row.el))){restore();return;}
   if(direct){if(p.directPainted){frames++;p.directPainted=false;}return;}
   if(p.changed.size)try{
    for(const c of p.changed)correct(c);
    const dirty=p.dirty;p.dirty=[];p.changed.clear();draw(p,dirty);
   }catch(error){fail(error);}
   return;
  }
  if(early&&earlyReady&&assets&&mayInstall){try{if(install(true))return true;}catch(error){fail(error);}return false;}
  readyAt??=now;if(!mayInstall||now-readyAt<600||now-lastInput<350)return;
  if(!assets){load();return;}
  try{if(install())return true;readyAt=now;}catch(error){fail(error);}
  return false;
 }

 function invalidate(){if(presentation)restore();else readyAt=null;}
 const stats=()=>({members:presentation?rows.length:0,controllers:presentation?.controllers.length??0,commands:presentation?.commands.length??0,assets:assets?.size??0,frames,draws,corrections,dirtyPixels,correctedPixels,sourcePaints,fullFrames,installs,staticImageInstalls,atlas:!!atlas,direct,scratchBand,earlyInstalledAt,requestedAt,decodedAt,firstFixedSkipped,firstSplitSkipped,deferAt,presentedSurfaces:presentation?(direct?1+presentation.commands.length:2):0,failed,bounds:presentation?.bounds??null});
 stage[id+'StaticEffectsStats']=stats;
 stage[id+'StaticEffectsInspectNative']=()=>fail('diagnostic native inspection');
 if(runtimeOptions.measure==='workshop-bodies'||runtimeOptions.measure==='study-bodies'||runtimeOptions.measure==='static-atlas')stage[id+'StaticEffectsFullPaintProof']=()=>{if(!presentation)throw Error('Immutable effects inactive');draw(presentation,null);};
 return {id,members,controls,sourcePaint,frame,invalidate,stats,allowed,load,shouldDefer(source,now){if(!early||failed||presentation||requestedAt===null||!assetsFor(source))return false;
  // An early fetch may spend its entire old deadline while unrelated
  // foundations are loading. Allow the same bounded 220ms grace from
  // the first eligible authored-body paint for this region, never from
  // each deferred source. Other regions and the pointer keep painting.
  deferAt??=now;return now-deferAt<220;}};
}

// Exactly one paint subscriber and one scene frame finalizer for all
// immutable regions. Source notifications are dispatched only to their owner;
// each region has its own safe painter interval, not its own animation clock.
export function installStaticEffectRooms(stage,descriptors){
 if(runtimeOptions.surface!=='offline-static-effects'||document.documentElement.dataset.sceneRender!=='light')return;
 const regions=descriptors.map(d=>createStaticEffectRegion(stage,d)).filter(Boolean);
 if(!regions.length)return;
 const owner=new Map();
 for(const region of regions)for(const source of region.members){if(owner.has(source))throw Error('Static region source has two owners');owner.set(source,region);}
 let lastInput=-Infinity;
 const reduced=matchMedia('(prefers-reduced-motion: reduce)');
 const early=['static-atlas-early','static-atlas-early-world'].includes(runtimeOptions.measure);
 const nativeEligible=()=>permanentNativeStage(stage)&&!stage.classList.contains('layout-editing')&&!reduced.matches&&innerWidth>=900&&!document.hidden;
 const earlyReady=()=>early&&nativeEligible()&&stage.dataset.foundation==='raw'&&!!stage.querySelector('#layered-house')?.naturalWidth&&stage.dataset.scenePainted!=='true';
 const eligible=()=>nativeEligible()&&(early&&stage.dataset.foundation==='raw'||stage.dataset.scenePainted==='true'&&stage.dataset.kitchenPresentation==='settled');
 if(early&&nativeEligible())for(const region of regions)region.load();
 if(early)stage.staticEffectsShouldDefer=(source,now)=>nativeEligible()&&!!owner.get(source)?.shouldDefer(source,now);
 onVisualPaint(source=>owner.get(source)?.sourcePaint(source));
 onSceneFrameComplete(now=>{
  if(early&&nativeEligible())for(const region of regions)region.load();
  const ready=eligible(),first=earlyReady();let installed=false;
  for(const region of regions)if(region.frame(now,lastInput,ready,!installed,first))installed=true;
 });
 const invalidate=()=>{for(const region of regions)region.invalidate();};
 for(const type of ['pointermove','pointerdown','keydown'])window.addEventListener(type,()=>{lastInput=performance.now();},{passive:true});
 window.addEventListener('resize',invalidate);window.visualViewport?.addEventListener('resize',invalidate);stage.addEventListener('layered-layout-change',invalidate);
 stage.addEventListener('focusin',event=>{const region=owner.get(event.target);if(region?.controls.has(event.target))region.invalidate();});
 new ResizeObserver(invalidate).observe(stage);
 new MutationObserver(()=>{const ready=eligible();for(const region of regions)if(!region.allowed(ready))region.invalidate();}).observe(stage,{attributes:true,attributeFilter:['class','data-scene-v2','data-kitchen-presentation']});
 stage.staticEffectCoordinatorStats=()=>({regions:regions.map(r=>({id:r.id,...r.stats()})),sourceOwners:owner.size,frameSubscribers:1,paintSubscribers:1});
}
