// Only adjacent drawable records may become a retained GPU plate. The exact
// original painter position is never moved across a hidden, unknown, moving
// or shadow-receiving record. Bounds use the actual transformed texture quad.
export function gpuRecordBounds(r,width,height){
 if(!r?.visible||!r.geometry||r.geometry.length<6||!r.geometry.every(Number.isFinite))return null;
 const clip=r.effects?.clip??[0,0,1,1],c=r.coverage??[0,0,1,1];
 const u0=Math.max(clip[0],c[0]),v0=Math.max(clip[1],c[1]),u1=Math.min(clip[2],c[2]),v1=Math.min(clip[3],c[3]);
 if(u1<=u0||v1<=v0)return null;
 const [x,y,x1,y1,x2,y2]=r.geometry;
 const points=[[u0,v0],[u1,v0],[u0,v1],[u1,v1]].map(([u,v])=>[x+(x1-x)*u+(x2-x)*v,y+(y1-y)*u+(y2-y)*v]);
 const l=Math.max(0,Math.floor(Math.min(...points.map(p=>p[0])))),t=Math.max(0,Math.floor(Math.min(...points.map(p=>p[1])))),right=Math.min(width,Math.ceil(Math.max(...points.map(p=>p[0])))),bottom=Math.min(height,Math.ceil(Math.max(...points.map(p=>p[1]))));
 return right>l&&bottom>t?[l,t,right,bottom]:null;
}
const area=([l,t,r,b])=>(r-l)*(b-t);
const union=(a,b)=>[Math.min(a[0],b[0]),Math.min(a[1],b[1]),Math.max(a[2],b[2]),Math.max(a[3],b[3])];
export function planGpuStaticRuns(records,{width,height,isFixed,shadows=new Map(),minSaved=4096,maxArea=750000,minFraction=.15}){
 const runs=[],groups=[],known=[];
 let current=[];
 function flush(){if(current.length)runs.push(current);current=[];}
 let visiblePixels=0,visible=0;
 for(let i=0;i<records.length;i++){
  const r=records[i],b=gpuRecordBounds(r,width,height),isStatic=!!(b&&isFixed(r)&&!r.part&&!r.parentLocal&&!r.effects?.error&&!shadows.has(r.element));
  if(b){visible++;visiblePixels+=area(b);}
  if(!isStatic){flush();continue;}
  const node={index:i,id:r.id,label:r.definition?.id??r.element?.dataset?.kitchenPart??r.id,bounds:b,pixels:area(b),revision:r.revision};current.push(node);known.push(node);
 }
 flush();
 // Dynamic programming within each contiguous run: maximize estimated
 // pixel savings rather than merging distant layers into a large empty plate.
 for(const run of runs){
  const n=run.length,dp=new Array(n+1).fill(0),selected=new Array(n);
  for(let i=n-1;i>=0;i--){
   dp[i]=dp[i+1];let b=run[i].bounds,sum=run[i].pixels;
   for(let j=i+1;j<n;j++){
    b=union(b,run[j].bounds);sum+=run[j].pixels;const plate=area(b),saved=sum-plate;
    if(plate>maxArea||saved<minSaved||saved<sum*minFraction)continue;
    const score=saved+dp[j+1];
    if(score>dp[i]){dp[i]=score;selected[i]={last:j,bounds:b,sourcePixels:sum,platePixels:plate,saved};}
   }
  }
  for(let i=0;i<n;){const g=selected[i];if(!g){i++;continue;}
   const members=run.slice(i,g.last+1);
   groups.push({...g,firstIndex:members[0].index,lastIndex:members.at(-1).index,members});i=g.last+1;}
 }
 return {visible,knownStatic:known.length,visiblePixels,staticPixels:known.reduce((s,n)=>s+n.pixels,0),groupCount:groups.length,groupedMembers:groups.reduce((s,g)=>s+g.members.length,0),estimatedSavedPixels:groups.reduce((s,g)=>s+g.saved,0),platePixels:groups.reduce((s,g)=>s+g.platePixels,0),groups,runs:runs.map(r=>r.map(n=>n.label))};
}
