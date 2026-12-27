export const overlapsNative=(a,b)=>a[0]<b[2]&&b[0]<a[2]&&a[1]<b[3]&&b[1]<a[3];
const area=r=>Math.max(0,r[2]-r[0])*Math.max(0,r[3]-r[1]);
const union=(a,b)=>[Math.min(a[0],b[0]),Math.min(a[1],b[1]),Math.max(a[2],b[2]),Math.max(a[3],b[3])];
// Rows are in original painter order. Cross only disjoint barriers, and
// preserve every overlapping static/static precedence in that same order.
export function planNativeStaticBands(rows,{maxAreaRatio=1.65}={}){
 const dynamic=rows.filter(r=>!r.fixed),fixed=rows.filter(r=>r.fixed),rank=new Map(rows.map((r,i)=>[r,i]));
 const bounds=fixed.map(r=>{
  let lo=0,hi=dynamic.length;
  for(let j=0;j<dynamic.length;j++)if(overlapsNative(r.rect,dynamic[j].rect)){
   if(rank.get(dynamic[j])<rank.get(r))lo=Math.max(lo,j+1);else hi=Math.min(hi,j);
  }
  return [lo,hi];
 });
 for(let j=0;j<fixed.length;j++)for(let i=0;i<j;i++)if(overlapsNative(fixed[i].rect,fixed[j].rect))bounds[j][0]=Math.max(bounds[j][0],bounds[i][0]);
 for(let i=fixed.length-1;i>=0;i--)for(let j=i+1;j<fixed.length;j++)if(overlapsNative(fixed[i].rect,fixed[j].rect))bounds[i][1]=Math.min(bounds[i][1],bounds[j][1]);
 const gaps=[];for(const [lo,hi] of bounds.slice().sort((a,b)=>a[1]-b[1]||a[0]-b[0])){if(lo>hi)throw Error('Unsafe painter interval');if(!gaps.length||gaps.at(-1)<lo)gaps.push(hi);}
 const assigned=new Map(gaps.map(g=>[g,[]]));
 for(let i=0;i<fixed.length;i++){const [lo,hi]=bounds[i],gap=gaps.find(g=>g>=lo&&g<=hi);assigned.get(gap).push(fixed[i]);}
 const out=[];
 for(let g=0;g<=dynamic.length;g++){
  out.push(...(assigned.get(g)??[]));if(g<dynamic.length)out.push(dynamic[g]);
 }
 const next=new Map(out.map((r,i)=>[r,i]));
 for(let i=0;i<rows.length;i++)for(let j=i+1;j<rows.length;j++)if(overlapsNative(rows[i].rect,rows[j].rect)&&next.get(rows[i])>=next.get(rows[j]))throw Error('Painter overlap reversed');
 const groups=[];
 for(const [gap,members] of assigned){
  let part=[],box=null,pixels=0;
  function flush(){
   if(part.length>1){
    const crossed=new Set();
    for(const r of part)for(let j=0;j<dynamic.length;j++)if((rank.get(r)<rank.get(dynamic[j]))!==(gap<=j))crossed.add(dynamic[j]);
    groups.push({gap,members:part,box,crossed,anchor:dynamic[gap]??null});
   }
   part=[];box=null;pixels=0;
  }
  for(const r of members){
   // Don't create enormous transparent viewport quads joining distant art.
   const combined=box?union(box,r.rect):r.rect;
   if(part.length&&area(combined)>(pixels+area(r.rect))*maxAreaRatio)flush();
   part.push(r);box=box?union(box,r.rect):r.rect;pixels+=area(r.rect);
  }
  flush();
 }
 // Dropped singleton placements cannot reverse overlap against a retained
 // group; verify against the actual final sequence including those singles
 // at their original painter positions before returning any candidates.
 let kept=groups.slice();
 for(;;){
  const moved=new Map();for(const group of kept)for(const r of group.members)moved.set(r,group);
  const position=r=>{const g=moved.get(r);return g?g.anchor?rank.get(g.anchor)-.5:rows.length+.5:rank.get(r);};
  const bad=new Set();
  for(let i=0;i<rows.length;i++)for(let j=i+1;j<rows.length;j++){
   const a=rows[i],b=rows[j];
   if(overlapsNative(a.rect,b.rect)&&position(a)>position(b)){if(moved.has(a))bad.add(moved.get(a));if(moved.has(b))bad.add(moved.get(b));}
  }
  if(!bad.size){
   // Rejected/singleton fixed candidates remain native. Track them as
   // geometry barriers too if a surviving group has moved across them.
   for(const g of kept)for(const r of g.members)for(const other of rows)if(!moved.has(other)&&(rank.get(r)<rank.get(other))!==(position(r)<position(other)))g.crossed.add(other);
   return kept;
  }
  kept=kept.filter(g=>!bad.has(g));
 }
}
