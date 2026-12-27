// Conservative world-space damage estimator shared by the diagnostic and
// experimental retained framebuffer. The original ordered scene graph
// remains authoritative; share its dirty events with the vertex updater.
const same=(a,b)=>a&&b&&a.length===b.length&&a.every((n,i)=>n===b[i]);
const full=[0,0,1,1];
function projectedRect(r,region=full){
 if(!r?.visible||!r.geometry)return null;
 const c=r.coverage??full,clip=r.effects?.clip??full;
 const l=Math.max(region[0],c[0],clip[0]),t=Math.max(region[1],c[1],clip[1]),rr=Math.min(region[2],c[2],clip[2]),b=Math.min(region[3],c[3],clip[3]);
 if(rr<=l||b<=t)return null;
 const [x,y,x1,y1,x2,y2]=r.geometry,points=[[l,t],[l,b],[rr,t],[rr,b]].map(([u,v])=>[x+(x1-x)*u+(x2-x)*v,y+(y1-y)*u+(y2-y)*v]);
 return [Math.min(...points.map(p=>p[0]))-2,Math.min(...points.map(p=>p[1]))-2,Math.max(...points.map(p=>p[0]))+2,Math.max(...points.map(p=>p[1]))+2];
}
const snap=r=>({visible:r.visible,geometry:r.geometry?.slice(),coverage:r.coverage?.slice(),effects:r.effects?{clip:r.effects.clip?.slice()}:null,order:[r.z,r.localZ,r.nestedZ,r.order,r.partOrder],revision:r.geometryRevision,alpha:r.alpha,grade:r.grade});
function tileCoverage(rects,width,height,tile){
 const cols=Math.ceil(width/tile),rows=Math.ceil(height/tile),slots=new Uint8Array(cols*rows);
 for(const rect of rects){
  if(!rect)continue;
  const l=Math.max(0,Math.floor(rect[0]/tile)),t=Math.max(0,Math.floor(rect[1]/tile)),r=Math.min(cols,Math.ceil(rect[2]/tile)),b=Math.min(rows,Math.ceil(rect[3]/tile));
  for(let y=t;y<b;y++)for(let x=l;x<r;x++)slots[y*cols+x]=1;
 }
 let pixels=0,prior=new Map(),rectangles=[];
 for(let y=0;y<rows;y++){
  const current=new Map();let start=-1;
  for(let x=0;x<=cols;x++){
   if(x<cols&&slots[y*cols+x]){
    pixels+=Math.min(tile,width-x*tile)*Math.min(tile,height-y*tile);if(start<0)start=x;
   }else if(start>=0){const key=start+':'+x,old=prior.get(key);current.set(key,[start*tile,old?.[1]??y*tile,Math.min(width,x*tile),Math.min(height,(y+1)*tile)]);start=-1;}
  }
  for(const [key,rect] of prior)if(!current.has(key))rectangles.push(rect);
  prior=current;
 }
 rectangles.push(...prior.values());
 return {pixels,coverage:pixels/(width*height),scissorRects:rectangles.length,rectangles};
}
// Additional scissor calls are not free. Choose a bounded coalesced plan
// using a conservative draw-overhead proxy; otherwise refresh the world.
export function selectDamagePlan(plans,width,height){
 const full={coverage:1,pixels:width*height,scissorRects:1,rectangles:[[0,0,width,height]],tile:0};
 const scored=p=>p.coverage+.015*p.scissorRects;
 const eligible=plans.filter(p=>p.scissorRects<=16&&scored(p)<.9).sort((a,b)=>scored(a)-scored(b));
 return eligible[0]??full;
}
export function createDamageProbe(width,height){
 let prior=new Map(),priorShadows=new Map(),priorRecords=null,byTexture=new Map(),byElement=new Map(),members=new Set(),samples=0;
 const histogram={64:[],128:[],256:[]};
 function update(records,textureItems,shadows,changedGeometry=null){
  const rects=[],first=priorRecords===null,dirty=new Set(changedGeometry??records);
  // The retained graph returns the same ordered array until topology/order
  // changes. Keep its lookup tables rather than rediscovering all nodes on
  // every draw, and reuse the very same geometry publications as the VBO.
  if(records!==priorRecords){
   byTexture=new Map();byElement=new Map();members=new Set(records);
   for(const r of records){
    const key=r.textureId??r.id;
    if(!byTexture.has(key))byTexture.set(key,[]);byTexture.get(key).push(r);
    if(!byElement.has(r.element))byElement.set(r.element,[]);byElement.get(r.element).push(r);
    if(!prior.has(r))dirty.add(r);
   }
   for(const [r,old] of prior)if(!members.has(r)){rects.push(projectedRect(old));prior.delete(r);}
   priorRecords=records;
  }
  for(const r of dirty){
   if(!members.has(r))continue;
   const next=snap(r),old=prior.get(r);
   if(changedGeometry!==null||!old||old.visible!==next.visible||old.revision!==next.revision||old.alpha!==next.alpha||old.grade!==next.grade||!same(old.geometry,next.geometry)||!same(old.order,next.order))rects.push(projectedRect(old),projectedRect(next));
   prior.set(r,next);
  }
  for(const key of new Set([...priorShadows.keys(),...(shadows?.keys()??[])])){
   const previous=priorShadows.get(key),shadow=shadows?.get(key);
   if(!previous||!shadow||['u','v','rx','ry','alpha'].some(k=>previous[k]!==shadow[k]))for(const r of byElement.get(key)??[])rects.push(projectedRect(r));
  }
  priorShadows=new Map([...shadows??[]].map(([el,shade])=>[el,{...shade}]));
  for(const {record,rect} of textureItems){
   const key=record.textureId??record.id;
   for(const r of byTexture.get(key)??[]){
    const regions=!rect?[full]:(Array.isArray(rect[0])?rect:[rect]).map(([x,y,w,h])=>[Math.max(0,(x-1)/r.w),Math.max(0,(y-1)/r.h),Math.min(1,(x+w+1)/r.w),Math.min(1,(y+h+1)/r.h)]);
    for(const area of regions)rects.push(projectedRect(r,area));
   }
  }
  const plans=[];
  for(const n of [64,128,256]){
   const datum=first?{coverage:1,pixels:width*height,scissorRects:1,rectangles:[[0,0,width,height]]}:tileCoverage(rects,width,height,n);
   plans.push({...datum,tile:n});const {rectangles,...summary}=datum;
   histogram[n].push(summary);if(histogram[n].length>500)histogram[n].shift();
  }samples++;
  return selectDamagePlan(plans,width,height);
 }
 function stats(){return {samples,tiles:Object.fromEntries([64,128,256].map(n=>{const rows=histogram[n],values=key=>rows.map(r=>r[key]).sort((a,b)=>a-b),median=key=>{const a=values(key);return a.length?a[Math.floor(a.length/2)]:null;},p95=key=>{const a=values(key);return a.length?a[Math.ceil(a.length*.95)-1]:null;};return [n,{medianCoverage:median('coverage'),p95Coverage:p95('coverage'),medianScissors:median('scissorRects'),p95Scissors:p95('scissorRects'),last:rows.at(-1)??null}]}))};}
 return {update,stats,reset(){samples=0;for(const n of [64,128,256])histogram[n].length=0;}};
}
