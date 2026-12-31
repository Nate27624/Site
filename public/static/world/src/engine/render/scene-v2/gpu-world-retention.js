import {gpuRecordBounds} from './gpu-static-runs.js';
const union=(a,b)=>!b?a:!a?b.slice():[Math.min(a[0],b[0]),Math.min(a[1],b[1]),Math.max(a[2],b[2]),Math.max(a[3],b[3])];
const contains=(a,b)=>!!a&&!!b&&a[0]<=b[0]&&a[1]<=b[1]&&a[2]>=b[2]&&a[3]>=b[3];
const expand=(b,p,w,h)=>b?[Math.max(0,b[0]-p),Math.max(0,b[1]-p),Math.min(w,b[2]+p),Math.min(h,b[3]+p)]:null;
// Compound children are clipped in the shader to the authored parent.
// Retain a conservative envelope even while a known child is hidden.
const parentBounds=(r,w,h)=>r.parentGeometry?gpuRecordBounds({visible:true,geometry:r.parentGeometry},w,h):null;
const intersect=(a,b)=>!a||!b?null:[Math.max(a[0],b[0]),Math.max(a[1],b[1]),Math.min(a[2],b[2]),Math.min(a[3],b[3])];
function actualBounds(r,w,h){
 const b=gpuRecordBounds(r,w,h),p=parentBounds(r,w,h);
 const result=p?intersect(b,p):b;
 return result&&result[2]>result[0]&&result[3]>result[1]?result:null;
}
const potentialBounds=(r,w,h)=>parentBounds(r,w,h)??actualBounds({...r,visible:true},w,h);
const signature=(r,textureVersion)=>({record:r,revision:r.revision,geometry:r.geometryRevision,visible:r.visible,texture:r.textureId??r.id,textureVersion});
const same=(a,b)=>!!a&&a.record===b.record&&a.revision===b.revision&&a.geometry===b.geometry&&a.visible===b.visible&&a.texture===b.texture&&a.textureVersion===b.textureVersion;
function versions(records){
 const out=new Map();
 for(const r of records){const key=r.textureId??r.id;out.set(key,Math.max(out.get(key)??-Infinity,r.revision??0));}
 return out;
}

// A stable observation is admission, never a promise of immutability.
// Actual content, geometry and ordering revisions guard the cached base
// ahead of every draw. Dynamic layers may change inside the conservatively
// observed envelope, with new/out-of-envelope layers triggering fallback.
export function createGpuWorldRetentionTracker({minFrames=24,minStableMs=1500,margin=24,retryMs=900,minStatic=80}={}){
 let width=0,height=0,first=null,frameCount=0,lastInvalidated=-Infinity,entries=new Map(),layoutVersion=null,activePlan=null;
 const permanentlyDynamic=new Set();
 function reset(w,h,version,now){
  width=w;height=h;first=now;frameCount=0;entries.clear();permanentlyDynamic.clear();layoutVersion=version;activePlan=null;lastInvalidated=now;
 }
 function invalidate(now,reason){
  if(activePlan){activePlan=null;lastInvalidated=now;}
  return {valid:false,reason};
 }
 function update(records,{width:w,height:h,orderVersion,now}){
  if(width!==w||height!==h||first===null||layoutVersion!==orderVersion){reset(w,h,orderVersion,now);}
  frameCount++;
  const textureVersions=versions(records),present=new Set();
  for(let i=0;i<records.length;i++){
   const r=records[i],id=r.id,key=r.textureId??id,sig=signature(r,textureVersions.get(key));
   present.add(id);
   let entry=entries.get(id);
   const geometryChanged=!entry||entry.sig.record!==r||entry.sig.geometry!==sig.geometry||entry.sig.visible!==sig.visible;
   const bounds=geometryChanged?actualBounds(r,w,h):entry.current,
    potential=geometryChanged?potentialBounds(r,w,h):entry.currentPotential;
   if(!entry){entry={sig,first:now,frames:1,bounds,potential,current:bounds,currentPotential:potential,order:i};entries.set(id,entry);}
   else{
    if(!same(entry.sig,sig)||entry.order!==i){permanentlyDynamic.add(id);entry.first=now;entry.frames=1;}
    else entry.frames++;
    entry.sig=sig;entry.current=bounds;entry.currentPotential=potential;if(geometryChanged){entry.bounds=union(entry.bounds,bounds);entry.potential=union(entry.potential,potential);}entry.order=i;
   }
  }
  for(const id of entries.keys())if(!present.has(id)){permanentlyDynamic.add(id);entries.delete(id);}
  if(!activePlan)return {valid:false,reason:'no active static world'};
  const status=validate(activePlan,records);
  return status.valid?status:invalidate(now,status.reason);
 }
 function validate(plan,records){
  // Apply the exact same guard to an in-flight GPU atlas build as to
  // an activated cache. Partial old textures must never become visible.
  const bad=reason=>({valid:false,reason});
  if(!plan||plan.orderVersion!==layoutVersion||plan.width!==width||plan.height!==height)return bad('layout generation');
  if(plan.ids.length!==records.length||records.some((r,i)=>r.id!==plan.ids[i]))return bad('painter membership');
  for(const r of records){
   const id=r.id,entry=entries.get(id);
   if(!entry)return bad('unobserved source: '+id);
   if(plan.fixed.has(id)){
    if(!same(plan.fixed.get(id),entry.sig))return bad('static source changed: '+id);
   }else if(r.visible){
    const bounds=entry.current;
    if(bounds&&!contains(plan.envelopes.get(id),bounds))return bad('dynamic source exceeded envelope: '+id);
   }
  }
  return {valid:true,reason:null};
 }
 function propose(records,now){
  if(first===null||frameCount<minFrames||now-first<minStableMs||now-lastInvalidated<retryMs||activePlan)return null;
  const fixed=new Map(),envelopes=new Map(),tightEnvelopes=new Map(),ids=records.map(r=>r.id);
  for(const r of records){
   const e=entries.get(r.id);
   if(!e)continue;
   if(r.visible&&e.bounds&&!permanentlyDynamic.has(r.id)&&e.frames>=minFrames&&now-e.first>=minStableMs)fixed.set(r.id,e.sig);
   else {
    envelopes.set(r.id,expand(union(e.bounds,e.potential),margin,width,height));
    // The full compound parent is a safe but potentially expensive forecast.
    // A second guarded forecast uses all actually observed positions, a larger
    // margin, and known single-source initial geometry for hidden records.
    // A subsequently appearing/moving source outside this forecast deopts.
    const seed=e.bounds??(r.parentGeometry?null:e.potential);
    tightEnvelopes.set(r.id,expand(seed,r.parentGeometry?margin*2:margin,width,height));
   }
  }
  if(fixed.size<minStatic)return null;
  return {ids,fixed,envelopes,tightEnvelopes,width,height,orderVersion:layoutVersion};
 }
 function activate(plan,now){
  if(!plan||plan.orderVersion!==layoutVersion||plan.width!==width||plan.height!==height)return false;
  for(const [id,sig] of plan.fixed)if(!same(sig,entries.get(id)?.sig))return false;
  activePlan=plan;return true;
 }
 function reject(now){activePlan=null;lastInvalidated=now;}
 return {update,validate,propose,activate,reject,stats:()=>({frames:frameCount,permanentlyDynamic:permanentlyDynamic.size,observed:entries.size,active:!!activePlan,fixed:activePlan?.fixed.size??0})};
}
