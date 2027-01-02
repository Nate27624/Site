// Exact original linear atlas occupancy plan. No copies, upload, new owner,
// draw surface, animation skip or alternate OS route. Actual alpha-mask
// coverage is qualified offline against the exact selected source bytes.
import {plateSubrects} from "./plate-subrect.js";
const F=Object.freeze,need=(ok,m)=>{if(!ok)throw Error("Linear sparse plate: "+m);};
const eq=(a,b)=>Array.isArray(a)&&Array.isArray(b)&&a.length===b.length&&a.every((x,i)=>Object.is(x,b[i]));
const quad=([x,y,w,h])=>[x,y,x+w,y,x,y+h,x+w,y+h];
export function createLinearSparsePlatePlan(source){
 need(source?.mode==="linear"&&Array.isArray(source.rows)&&source.rows.length===9,"exact original linear source inventory");
 const rows=new Map();let fullSourcePixels=0,coveredSourcePixels=0,draws=0;
 for(const r of source.rows){
  const [w,h]=r.sizes,[x,y,rw,rh]=r.rect;need(Number.isSafeInteger(w)&&Number.isSafeInteger(h)&&w>0&&h>0&&[x,y,rw,rh].every(Number.isFinite)&&rw>0&&rh>0,"source dimensions");
  fullSourcePixels+=w*h;
  if(!r.support){coveredSourcePixels+=w*h;draws++;continue;}
  need(r.support.length>0&&r.support.length<=32&&r.support.every(s=>s.length===4&&s.every(Number.isFinite)&&s[0]>=0&&s[1]>=0&&s[2]>0&&s[3]>0&&s[0]+s[2]<=1.000000001&&s[1]+s[3]<=1.000000001),"original normalized alpha support");
  const support=r.support.map(([l,t,ww,hh])=>[x+l*rw,y+t*rh,ww*rw,hh*rh]);
  const crops=plateSubrects(r.rect,w,h,support,{guard:3,maxRegions:6,drawPenalty:7000});
  need(crops.length>0&&crops.length<=6,"bounded crop count");
  for(let i=0;i<crops.length;i++){
   const [l,t,ww,hh]=crops[i].source;need([l,t,ww,hh].every(Number.isSafeInteger)&&l>=0&&t>=0&&ww>0&&hh>0&&l+ww<=w&&t+hh<=h,"exact texel crop");
   for(const p of crops.slice(0,i)){const [pl,pt,pw,ph]=p.source;need(!(l<pl+pw&&pl<l+ww&&t<pt+ph&&pt<t+hh),"disjoint alpha-support quads");}
  }
  coveredSourcePixels+=crops.reduce((n,c)=>n+c.source[2]*c.source[3],0);draws+=crops.length;
  if(crops.length!==1||!crops[0].full){rows.set(r.id,F({id:r.id,sizes:F([...r.sizes]),rect:F([...r.rect]),crops:F(crops.map(c=>F({source:F([...c.source]),quad:F(quad(c.dest))})))}));}
 }
 const stats=F({fullSourcePixels,coveredSourcePixels,sourcePixelReduction:fullSourcePixels-coveredSourcePixels,fullPlateCount:source.rows.length,submittedQuads:draws,splitPlates:rows.size});
 function transform(commands,maxCommands){
  if(!rows.size)return commands;
  const out=[],seen=new Set();
  for(const c of commands){
   const r=rows.get(c.key);if(!r){out.push(c);continue;}
   need(!seen.has(c.key)&&(c.kind===undefined||c.kind==="sprite")&&eq(c.source,[0,0,...r.sizes])&&eq(c.quad,quad(r.rect))&&c.alpha===1&&c.parentLocal==null,"foreign original plate "+c.key);seen.add(c.key);
   for(const crop of r.crops)out.push(F({...c,source:crop.source,quad:crop.quad}));
  }
  need(seen.size===rows.size&&out.length<=maxCommands,"original sparse source inventory or command bound");
  return out;
 }
 return F({stats,rows:F([...rows.values()]),transform});
}
