// Experimental, renderer-independent dirty-band planner.
// All bounds are device-pixel, half-open and already account for transform,
// sampling/filter bleed and the band's origin. A snapshot is a complete
// ordered list of isolated source-over draws; unsupported blend operations
// remain native and must not be passed to this planner.
const same=(a,b)=>a===b||a&&b&&a.length===b.length&&a.every((v,i)=>v===b[i]);
export const area=r=>(r[2]-r[0])*(r[3]-r[1]);
export function intersect(a,b){
 const r=[Math.max(a[0],b[0]),Math.max(a[1],b[1]),Math.min(a[2],b[2]),Math.min(a[3],b[3])];
 return r[0]<r[2]&&r[1]<r[3]?r:null;
}
// Round outward after projection, not before, so a subpixel edge and its
// previous location are both covered. A filter-specific margin is mandatory
// at the adapter when the source paints beyond its transformed quad.
export function pixelBounds(bounds,width,height,margin=0){
 if(!Array.isArray(bounds)||bounds.length!==4||!bounds.every(Number.isFinite)||
    !Number.isFinite(margin)||margin<0||bounds[2]<bounds[0]||bounds[3]<bounds[1])
  throw new TypeError('Invalid projected bounds');
 const [x0,y0,x1,y1]=bounds;
 return intersect([Math.floor(x0-margin),Math.floor(y0-margin),Math.ceil(x1+margin),Math.ceil(y1+margin)],[0,0,width,height]);
}
function subtract(a,b){
 const c=intersect(a,b);if(!c)return [a];
 const [x0,y0,x1,y1]=a,[u0,v0,u1,v1]=c;
 return [[x0,y0,x1,v0],[x0,v1,x1,y1],[x0,v0,u0,v1],[u1,v0,x1,v1]].filter(r=>area(r)>0);
}
function addDisjoint(regions,rect){
 let rest=[rect];
 for(const r of regions){rest=rest.flatMap(p=>subtract(p,r));if(!rest.length)break;}
 regions.push(...rest);
}
// Only combine exactly adjacent equal strips, never bridge untouched pixels.
// This prevents an arbitrary large bounding rectangle on diagonal movement.
function coalesce(regions){
 let changed=true;
 while(changed){
  changed=false;
  outer:for(let i=0;i<regions.length;i++)for(let j=i+1;j<regions.length;j++){
   const a=regions[i],b=regions[j];
   const horizontal=a[1]===b[1]&&a[3]===b[3]&&(a[2]===b[0]||b[2]===a[0]);
   const vertical=a[0]===b[0]&&a[2]===b[2]&&(a[3]===b[1]||b[3]===a[1]);
   if(horizontal||vertical){
    regions[i]=[Math.min(a[0],b[0]),Math.min(a[1],b[1]),Math.max(a[2],b[2]),Math.max(a[3],b[3])];
    regions.splice(j,1);changed=true;break outer;
   }
  }
 }
 return regions;
}
function snapshot(records,width,height){
 const map=new Map(),visible=[];
 for(const item of records){
  if(typeof item.id!=='string'||map.has(item.id))throw new Error('Duplicate or invalid source ID');
  if(!Object.hasOwn(item,'revision'))throw new Error('Missing source revision: '+item.id);
  const clipped=item.visible===false?null:pixelBounds(item.bounds,width,height,item.margin??0);
  // Pixel bounds alone cannot express a subpixel movement, filter/opacity,
  // scale, or transform edit; transformKey must change with those values.
  if(!Object.hasOwn(item,'transformKey'))throw new Error('Missing transform key: '+item.id);
  const r={id:item.id,revision:item.revision,transformKey:item.transformKey,
   bounds:clipped,raw:item.bounds?.slice()??null,margin:item.margin??0};
  map.set(r.id,r);if(clipped)visible.push(r);
 }
 return {map,visible};
}
function dimension(n){return Number.isSafeInteger(n)&&n>0;}
export function createDamagePlanner({maxRegions=32,fullAreaRatio=.68}={}){
 if(!dimension(maxRegions)||!Number.isFinite(fullAreaRatio)||fullAreaRatio<=0||fullAreaRatio>1)
  throw new TypeError('Invalid damage limits');
 let previous=null,epoch=0;
 return {
  // A plan is transactional: publish it to the retained target first, then
  // commit. Failure or context loss must invalidate, not advance the snapshot.
  plan(records,width,height){
   if(!dimension(width)||!dimension(height))throw new TypeError('Invalid band size');
   const next=snapshot(records,width,height),old=previous?.snapshot;
   const full=[0,0,width,height];let regions=[],reason='changes';
   function dirty(r){if(r)addDisjoint(regions,r);}
   if(!old||previous.width!==width||previous.height!==height){regions=[full];reason='new-target';}
   else{
    for(const [id,a] of old.map){
     const b=next.map.get(id);
     if(!b||a.revision!==b.revision||a.transformKey!==b.transformKey||
       !same(a.bounds,b.bounds)||!same(a.raw,b.raw)||a.margin!==b.margin){
      dirty(a.bounds);dirty(b?.bounds);
     }
    }
    for(const [id,b] of next.map)if(!old.map.has(id))dirty(b.bounds);
    // Check relative order only for sources that overlap. An insertion or
    // removal doesn't dirty every remaining unchanged source. Reordering
    // two surviving draws invalidates the old and new overlapping portions.
    const oldRank=new Map(old.visible.map((r,i)=>[r.id,i]));
    for(let i=0;i<next.visible.length;i++){
     const a=next.visible[i],ai=oldRank.get(a.id);if(ai===undefined)continue;
     for(let j=i+1;j<next.visible.length;j++){
      const b=next.visible[j],bi=oldRank.get(b.id);if(bi===undefined||ai<bi)continue;
      dirty(intersect(a.bounds,b.bounds));
      dirty(intersect(old.map.get(a.id).bounds,old.map.get(b.id).bounds));
     }
    }
    // A bounded number of clips is cheaper than hundreds of tiny draw calls.
    // Full redraw is the correctness fallback, not a different renderer.
    if(regions.length>maxRegions||regions.reduce((n,r)=>n+area(r),0)>=width*height*fullAreaRatio){
     regions=[full];reason='budget-fallback';
    }else coalesce(regions);
   }
   const base=epoch,commands=regions.map(rect=>({
    rect:rect.slice(),sources:next.visible.filter(s=>intersect(s.bounds,rect)).map(s=>s.id)
   }));
   return {commands,reason,dirtyPixels:regions.reduce((n,r)=>n+area(r),0),commit(){
    if(epoch!==base)throw new Error('Cannot commit a stale damage plan');
    previous={snapshot:next,width,height};epoch++;
   }};
  },
  invalidate(){previous=null;epoch++;}
 };
}

// The controller owns a fixed, verified source order and projection for the
// lifetime of a world band. Geometry changes restore and replan that band.
// Cache the small set of encountered dirty-source combinations rather than
// rebuilding source maps and rechecking invariant overlap order every frame.
export function createFixedDamagePlanner(records,width,height,{maxRegions=32,fullAreaRatio=.68,maxSources=16,maxCachedPlans=128}={}){
 if(!dimension(width)||!dimension(height)||!dimension(maxRegions)||
    !Number.isFinite(fullAreaRatio)||fullAreaRatio<=0||fullAreaRatio>1||
    !dimension(maxSources)||maxSources>20||records.length>maxSources||!dimension(maxCachedPlans))
  throw new TypeError('Invalid fixed band configuration');
 const {visible}=snapshot(records,width,height),ids=records.map(r=>r.id),byId=new Map(visible.map(r=>[r.id,r]));
 const masks=new Map(),full=[0,0,width,height],all=(1<<ids.length)-1;
 let previous=null,epoch=0;
 function makePlan(mask,initial){
  const key=initial?-1:mask;
  if(masks.has(key))return masks.get(key);
  let regions=[],reason=initial?'new-target':'changes';
  if(initial)regions=[full];
  else{
   for(let i=0;i<ids.length;i++)if(mask&(1<<i)){
    const r=byId.get(ids[i]);if(r)addDisjoint(regions,r.bounds);
   }
   if(regions.length>maxRegions||regions.reduce((n,r)=>n+area(r),0)>=width*height*fullAreaRatio){
    regions=[full];reason='budget-fallback';
   }else coalesce(regions);
  }
  const commands=regions.map(rect=>Object.freeze({
   rect:Object.freeze(rect.slice()),sources:Object.freeze(visible.filter(s=>intersect(s.bounds,rect)).map(s=>s.id))
  }));
  const result=Object.freeze({commands:Object.freeze(commands),reason,
   dirtyPixels:regions.reduce((n,r)=>n+area(r),0),
   neededSources:Object.freeze([...new Set(commands.flatMap(c=>c.sources))])});
  if(masks.size>=maxCachedPlans)masks.delete(masks.keys().next().value);
  masks.set(key,result);return result;
 }
 return {
  plan(revisions){
   const next=ids.map(id=>{
    if(!revisions.has(id))throw Error('Missing fixed source revision: '+id);
    return revisions.get(id);
   });
   let mask=previous?0:all;
   if(previous)for(let i=0;i<ids.length;i++)if(previous[i]!==next[i])mask|=1<<i;
   const base=epoch,result=makePlan(mask,previous===null);
   return {...result,commit(){
    if(epoch!==base)throw Error('Cannot commit a stale damage plan');
    previous=next;epoch++;
   }};
  },
  invalidate(){previous=null;epoch++;},
  stats(){return {cachedPlans:masks.size};}
 };
}
