// Two exceptionally sparse immutable original plates only. Exact selected alpha
// support + three texel guard from full76 read-only audit 53261305502. Merge
// adjacent source tile boxes conservatively; no change to geometry, UV,
// sampler, shaders, vertex interpolation, blend state or painter order.
const F=Object.freeze,PLAN=[{"id":"base-0","box":[55,206,2045,482],"size":[1990,276],"sha256":"4a9e24d7e288032d15fedd862ce4dba73942bb1423e04a39fbedb8748f824129","rects":[[1888,96,1990,276]]},{"id":"house-consolidated-1","box":[184,33,1340,850],"size":[1156,817],"sha256":"5abdae5ac8570e5ee4f9219ef39e3796545012c30c02fb564a852f6f6e8ed8db","rects":[[800,0,1156,128],[0,768,160,817]]}];
const need=(v,m)=>{if(!v)throw Error("Native static scissors: "+m);};
const eq=(a,b)=>Array.isArray(a)&&Array.isArray(b)&&a.length===b.length&&a.every((n,i)=>Object.is(n,b[i]));
const meet=(a,b)=>[Math.max(a[0],b[0]),Math.max(a[1],b[1]),Math.min(a[2],b[2]),Math.min(a[3],b[3])];
const valid=a=>a[0]<a[2]&&a[1]<a[3];
export function createStaticScissorSupport({source,map}){
 need(source?.mode==="linear"&&source.rows?.length===9&&Object.isFrozen(map),"exact selected linear source");
 const pins={"base-0":map.westIsleMotion?.cleanPlateSha256,"house-consolidated-1":map.starDialMotion?.cleanPlateSha256};const rows=new Map();let full=0,covered=0;
 for(const p of PLAN){const r=source.rows.find(x=>x.id===p.id),layer=map.layers.find(x=>x[0]===p.id);
  need(r&&eq(layer,[p.id,...p.box])&&eq(r.sizes,p.size)&&pins[p.id]===p.sha256,"exact source/geometry "+p.id);
  const [w,h]=p.size,[x,y,rw,rh]=r.rect;
  need([x,y,rw,rh].every(Number.isFinite)&&rw>0&&rh>0,"valid original projection");
  for(const a of p.rects){need(a.every(Number.isSafeInteger)&&a[0]>=0&&a[1]>=0&&a[2]<=w&&a[3]<=h&&valid(a),"valid source guard");covered+=(a[2]-a[0])*(a[3]-a[1]);}
  full+=w*h;
  rows.set(p.id,F({size:F([w,h]),quad:F([x,y,x+rw,y,x,y+rh,x+rw,y+rh]),rects:p.rects.map(a=>F([a[0]/w,a[1]/h,a[2]/w,a[3]/h]))}));
 }
 let matchedPlates=0,submittedScissors=0,sourceRects=PLAN.reduce((n,p)=>n+p.rects.length,0),fullDestinationPixels=0,clippedDestinationPixels=0;
 function eligible(c){const r=rows.get(c.key);return r&&(c.kind===undefined||c.kind==="sprite")&&c.alpha===1&&c.parentLocal==null&&eq(c.source,[0,0,...r.size])&&eq(c.quad,r.quad)?r:null;}
 function cuts(c,projection,rects){const r=eligible(c);if(!r)return null;const [sx,sy,ox,oy]=projection;
  need([sx,sy,ox,oy].every(Number.isFinite)&&sx>0&&sy>0&&rects.every(a=>a.length===4&&a.every(Number.isInteger)&&valid(a)),"exact viewport scissors");
  const x0=r.quad[0]*sx+ox,y0=r.quad[1]*sy+oy,w=(r.quad[2]-r.quad[0])*sx,h=(r.quad[5]-r.quad[1])*sy;
  const support=r.rects.map(([l,t,bx,by])=>[Math.floor(x0+l*w)-1,Math.floor(y0+t*h)-1,Math.ceil(x0+bx*w)+1,Math.ceil(y0+by*h)+1]);
  // If very small projections make guarded support overlap, merge its
  // bounding rectangles; never blend any pixel twice.
  for(let changed=true;changed;){changed=false;outer:for(let i=0;i<support.length;i++)for(let j=i+1;j<support.length;j++)if(valid(meet(support[i],support[j]))){const a=support[i],b=support[j];support[i]=[Math.min(a[0],b[0]),Math.min(a[1],b[1]),Math.max(a[2],b[2]),Math.max(a[3],b[3])];support.splice(j,1);changed=true;break outer;}}
  const result=rects.flatMap(a=>support.map(b=>meet(a,b)).filter(valid));matchedPlates++;submittedScissors+=result.length;const fullRect=[Math.floor(x0),Math.floor(y0),Math.ceil(x0+w),Math.ceil(y0+h)];
  fullDestinationPixels+=rects.map(a=>meet(a,fullRect)).filter(valid).reduce((n,a)=>n+(a[2]-a[0])*(a[3]-a[1]),0);
  clippedDestinationPixels+=result.reduce((n,a)=>n+(a[2]-a[0])*(a[3]-a[1]),0);return result;
 }
 return F({eligible,cuts,snapshot:()=>F({fullSourcePixels:full,coveredSourcePixels:covered,sourceRects,matchedPlates,submittedScissors,fullDestinationPixels,clippedDestinationPixels})});
}
