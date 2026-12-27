import {loadWorldBodySlices} from './shared-world-body-pack.js';
import {notifyVisualPaint} from './visual-paint-signal.js';
import {canvas2D} from './canvas-context.js';
// The same immutable artwork is useful on an accelerated device. This
// opt-in proof preserves the existing GPU presentation, texture registry,
// original native source and interaction state; only body authoring changes.
const prepared=new WeakMap();
function valid(r,source){return r&&source.width===r.body.width&&source.height===r.body.height&&!r.stage.classList.contains('layout-editing');}
export function paintPreparedGpuFixed(source,restore){
 const r=prepared.get(source);if(!valid(r,source)||!r.fixed)return {handled:false,painted:false};
 if(r.copied)return {handled:true,painted:false};
 const g=canvas2D(source);if(!g)return {handled:false,painted:false};
 g.save();try{g.resetTransform();g.clearRect(0,0,source.width,source.height);g.drawImage(r.body,0,0);}finally{g.restore();}
 r.copied=true;r.restore=restore;r.stats.fixedCopies++;if(r.beforeFirst)r.stats.firstFixed++;
 return {handled:true,painted:true};
}
export function paintPreparedGpuBody(source,ctx,first,restore){
 const r=prepared.get(source);if(!valid(r,source)||r.fixed)return false;
 ctx.save();try{ctx.resetTransform();ctx.drawImage(r.body,0,0);}finally{ctx.restore();}
 r.restore=restore;r.stats.splitBodyCopies++;if(first)r.stats.firstSplit++;return true;
}
export function installGpuPreparedBodies(stage,descriptors){
 const probe=stage.sceneV2Stats?.().earlyProbe;
 if(!probe?.requested||probe.at==null||stage.sceneV2Stats?.().failure||document.documentElement.dataset.sceneRender!=='light')return;
 const stats={requests:0,regionsReady:0,loaded:0,failed:0,firstFixed:0,firstSplit:0,fixedCopies:0,splitBodyCopies:0},owners=new Map();
 for(const d of descriptors){
  const atlas=d.spec.atlas;if(!atlas)continue;
  const region={ready:false,failed:false,deferAt:null};stats.requests++;
  for(const item of atlas.bodies){
   const c=document.getElementById('layered-'+item.id);if(c)owners.set(c,region);
  }
  loadWorldBodySlices(atlas).then(slices=>{
   for(const [id,body] of slices){
    const c=document.getElementById('layered-'+id),row=d.spec.sourceGeometry.find(r=>r.id===id);
    if(!c||!row||c.width!==body.width||c.height!==body.height){body.close();continue;}
    // Validate the exact authored source size and original registration,
    // not just the name. Changes of size fall back to normal authoring.
    const coords=['left','top','width','height'].map((k,i)=>parseFloat(c.style[k])*(i%2?756:1344)/100);
    if(coords.some((v,i)=>!Number.isFinite(v)||Math.abs(v-row.box[i])>.001)){body.close();continue;}
    const record={body,fixed:d.fixedIds.has(id),stage,stats,copied:false,beforeFirst:!stage.realmVisualReady?.(id)};
    prepared.set(c,record);stats.loaded++;c.addEventListener('contextlost',()=>{record.copied=false;});
   }
   region.ready=true;stats.regionsReady++;
  }).catch(()=>{region.failed=true;stats.failed++;});
 }
 const old=stage.staticEffectsShouldDefer;
 stage.staticEffectsShouldDefer=(source,now)=>{
  if(old?.(source,now))return true;
  const r=owners.get(source);if(!r||r.ready||r.failed||stage.classList.contains('layout-editing')||stage.sceneV2Stats?.().failure)return false;
  r.deferAt??=now;return now-r.deferAt<220;
 };
 stage.preparedGpuArtStats=()=>({...stats});
 // Frozen-pose source oracle only, not part of ordinary rendering. Restore
 // the original authored draw (at the same source pose) and compare bytes.
 stage.inspectPreparedGpuSourcePixels=()=>{
  const rows=[];
  for(const source of owners.keys()){
   const r=prepared.get(source);if(!r)continue;
   prepared.delete(source);
   if(!r.restore)continue;
   const w=source.width,h=source.height,g=canvas2D(source),before=g.getImageData(0,0,w,h).data;
   r.restore();const after=g.getImageData(0,0,w,h).data;
   let sum=0,n=0,max=0;for(let i=0;i<before.length;i+=4){let peak=0;for(let j=0;j<4;j++){const d=Math.abs(before[i+j]-after[i+j]);sum+=d;peak=Math.max(peak,d);}if(peak>10)n++;max=Math.max(peak,max);}
   rows.push({id:source.id,mean:sum/before.length,fractionAbove10:n/(w*h),max});notifyVisualPaint(source);
  }
  return rows;
 };
}
