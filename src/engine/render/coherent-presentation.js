import {canvas2D} from './canvas-context.js';

// Start with coherent authored stacks that use the SAME registration and
// backing grid, not arbitrary overlapping room objects. Animated source
// paints remain independent state updates within the shared scene frame;
// each changed stack publishes once at the end of the room paint pass.
// Their source canvases stay the hit-test/editor/depth authority.
const groups=[
 ['lounge-media-bay','lounge-wii-console','lounge-snes-console'],
 ['lectern','open-journal'],
 ['garden-table','tea-light'],
 ['crystal-cabinet','cabinet-drawer-0','cabinet-drawer-1'],
 ['mail-post','mail-garden','mailbox','mail-door','mail-flag','mail-letter']
];
const geometry=['left','top','width','height','transform','transformOrigin'];
const signature=c=>[c.width,c.height,...geometry.map(k=>c.style[k]),c.style.zIndex].join('|');
const overlaps=(a,b)=>a.left<b.right&&a.right>b.left&&a.top<b.bottom&&a.bottom>b.top;
export function createCoherentPresentation({stage,objects}){
 const records=new Map(objects.map(o=>[o.id,o]));
 const candidates=groups.map(ids=>({ids,members:ids.map(id=>records.get(id)),active:null,dirty:false,needsPlan:true,failed:false}));
 const byId=new Map(candidates.flatMap(group=>group.ids.map(id=>[id,group])));
 let draws=0,restores=0,plans=0;
 function restore(group){
  const active=group.active;
  if(active){
   group.active=null;
   for(const [o,opacity] of active.saved)if(o.c.style.opacity==='0')o.c.style.opacity=opacity;
   active.canvas.remove();restores++;
  }
  group.needsPlan=true;
 }
 function prepare(group){
  if(group.failed||stage.dataset.scenePainted!=='true'||stage.classList.contains('layout-editing'))return;
  group.needsPlan=false;plans++;
  if(group.members.some(o=>!o||o.c.hidden||!Number.isFinite(o.painted)))return;
  const sorted=[...group.members].sort((a,b)=>Number(getComputedStyle(a.c).zIndex)-Number(getComputedStyle(b.c).zIndex));
  const first=sorted[0].c,last=sorted.at(-1).c,min=Number(getComputedStyle(first).zIndex),max=Number(getComputedStyle(last).zIndex);
  if(!Number.isFinite(min)||!Number.isFinite(max)||min>=max||
    sorted.some(o=>o.c.parentElement!==stage||o.c.width!==first.width||o.c.height!==first.height||
      geometry.some(k=>o.c.style[k]!==first.style[k])))return;
  for(const o of sorted){
   const style=getComputedStyle(o.c);
   if(style.opacity!=='1'||style.filter!=='none'||style.mixBlendMode!=='normal'||style.animationName!=='none'||
      style.clipPath!=='none'||style.maskImage!=='none')return;
  }
  // Do not move a source through an intervening native draw. Unknown z or
  // nested stacking contexts within the interval conservatively stay native.
  const memberSet=new Set(sorted.map(o=>o.c)),bounds=first.getBoundingClientRect();
  for(const el of stage.children){
   if(memberSet.has(el)||el.hidden)continue;
   const style=getComputedStyle(el),z=Number(style.zIndex);
   if(!Number.isFinite(z)||z<min||z>max||style.display==='none'||style.visibility==='hidden'||style.opacity==='0')continue;
   if(overlaps(bounds,el.getBoundingClientRect()))return;
  }
  const canvas=document.createElement('canvas');canvas.width=first.width;canvas.height=first.height;
  canvas.className='realm-coherent-surface';canvas.setAttribute('aria-hidden','true');
  canvas.dataset.coherentBand=group.ids.join(' ');
  Object.assign(canvas.style,{position:'absolute',pointerEvents:'none',zIndex:last.style.zIndex});
  for(const k of geometry)canvas.style[k]=last.style[k];
  const ctx=canvas2D(canvas);
  if(!ctx){group.failed=true;return;}
  group.active={canvas,ctx,sorted,saved:sorted.map(o=>[o,o.c.style.opacity]),signatures:sorted.map(o=>signature(o.c))};
  canvas.addEventListener('contextlost',()=>{group.failed=true;restore(group);});
  last.after(canvas);group.dirty=true;
 }
 function paint(group){
  const a=group.active;if(!a||!group.dirty)return;
  try{
   a.ctx.resetTransform();a.ctx.clearRect(0,0,a.canvas.width,a.canvas.height);
   for(const o of a.sorted)a.ctx.drawImage(o.c,0,0);
   for(const o of a.sorted)o.c.style.opacity='0';
   group.dirty=false;draws++;
  }catch{group.failed=true;restore(group);}
 }
 for(const group of candidates){
  for(const o of group.members.filter(Boolean)){
   new MutationObserver(()=>{
    const a=group.active;
    if(a&&a.sorted.some((item,i)=>item.c.hidden||signature(item.c)!==a.signatures[i]||item.c.style.opacity!=='0'))restore(group);
    else if(!a)group.needsPlan=true;
   }).observe(o.c,{attributes:true,attributeFilter:['style','hidden','width','height']});
   o.c.addEventListener('contextlost',()=>restore(group));
   o.c.addEventListener('contextrestored',()=>{group.needsPlan=true;group.dirty=true;});
  }
 }
 function invalidate(){for(const group of candidates)restore(group);}
 stage.addEventListener('layered-layout-change',invalidate);
 new MutationObserver(()=>{if(stage.classList.contains('layout-editing'))invalidate();else for(const group of candidates)group.needsPlan=true;})
  .observe(stage,{attributes:true,attributeFilter:['class']});
 const stats=()=>({groups:candidates.filter(g=>g.active).length,members:candidates.reduce((n,g)=>n+(g.active?.sorted.length||0),0),
  draws,restores,plans,pixels:candidates.reduce((n,g)=>n+(g.active?g.active.canvas.width*g.active.canvas.height:0),0)});
 stage.coherentPresentationStats=stats;
 return {
  beforeHide(o){const group=byId.get(o.id);if(group)restore(group);},
  beforePaint(o){const group=byId.get(o.id);if(group){group.dirty=true;if(!group.active)group.needsPlan=true;}},
  update(){
   for(const group of candidates){
    if(!group.active&&group.needsPlan)prepare(group);
    if(group.active)paint(group);
   }
   const count=String(candidates.filter(g=>g.active).length);
   if(stage.dataset.coherentBands!==count)stage.dataset.coherentBands=count;
  }
 };
}
