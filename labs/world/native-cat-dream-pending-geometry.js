// Literal cat dream geometry and source scratch paint. No GL writer or sampling.
// Source-only diagnostic uses verified original shared frame; legacy CSS pixel parity held.
import {drawCatSleepMarks,catSleepMarkSupports} from "../../src/rooms/lounge/cat-sleep.js";
import {paintInBox} from "./painter-slots.js";
import {planProjectedTarget} from "./native-projected-actor-owner.js";

import {monitorRegions} from "./monitor-motion.js";
const F=Object.freeze,need=(v,m)=>{if(!v)throw Error("HOLD cat dreams: "+m);};
const eq=(a,b)=>a?.length===b?.length&&a.every((x,i)=>Object.is(x,b[i]));
const BOX=F([461,338,48,55]),WORLD=F([461,338,509,393]);
export const CAT_DREAM_RESERVED=F([300,0,70,80]);
export const CAT_DREAM_LIMITS=F({maxProjection:Math.sqrt(2100000/(1344*862)),maxParts:15,maxSparsePixels:1140,maxSparseBytes:4560,atlasWidth:514,atlasHeight:191,maxScratchPixels:514*191,maxWorldWidth:48,maxWorldHeight:55,apron:2});
const cap=CAT_DREAM_LIMITS;
const overlaps=([x,y,w,h],[a,b,c,d])=>x<a+c&&a<x+w&&y<b+d&&b<y+h;
const inside=([x,y,w,h],[a,b,c,d])=>x>=a&&y>=b&&x+w<=a+c&&y+h<=b+d;
const pad=([x,y,w,h],n)=>[x-n,y-n,w+2*n,h+2*n];
export function checkCatDreamReserve(crtReserved,maxProjection){
 need(eq(crtReserved,[133,111,80,73])&&maxProjection===cap.maxProjection,"exact persistent screen reserve");
 need(inside(CAT_DREAM_RESERVED,[0,0,cap.atlasWidth,cap.atlasHeight]),"reserved bounds");
 for(const r of [...monitorRegions,crtReserved])need(!overlaps(CAT_DREAM_RESERVED,pad(r,2)),"reserved overlap with screen apron");
}

// Exact disjoint union. Split by input rectangle X edges, merge overlapping
// Y intervals, then join adjacent slabs with identical Y extent. n<=3
// support rectangles, at most (2n-1)n=15 disjoint output parts.
export function partitionCatDreamSupport(rects){
 need(Array.isArray(rects)&&rects.length<=3&&rects.every(r=>r.length===4&&r.every(Number.isSafeInteger)&&r[2]>0&&r[3]>0),"invalid original support rectangles");
 const xs=[...new Set(rects.flatMap(r=>[r[0],r[0]+r[2]]))].sort((a,b)=>a-b),out=[];
 let previous=new Map();
 for(let i=0;i+1<xs.length;i++){
  const x=xs[i],r=xs[i+1],intervals=rects.filter(a=>a[0]<=x&&a[0]+a[2]>=r).map(a=>[a[1],a[1]+a[3]]).sort((a,b)=>a[0]-b[0]),merged=[];
  for(const y of intervals){const last=merged.at(-1);if(last&&y[0]<=last[1])last[1]=Math.max(last[1],y[1]);else merged.push(y.slice());}
  const next=new Map();for(const [y,b] of merged){const k=y+":"+b,prior=previous.get(k);if(prior&&prior[0]+prior[2]===x){prior[2]+=r-x;next.set(k,prior);}else{const row=[x,y,r-x,b-y];out.push(row);next.set(k,row);}}previous=next;
 }
 need(out.length<=cap.maxParts&&out.every((r,i)=>out.slice(0,i).every(q=>!overlaps(r,q))),"overlap/cap");
 return F(out.map(F));
}
export function planCatDreamGeometry(state,projection){
 need(Object.isFrozen(state)&&Object.keys(state).length===3&&Number.isFinite(state.t)&&state.t>=0&&typeof state.still==='boolean'&&typeof state.petting==='boolean',"exact cat state");
 need(projection?.length===4&&projection.every(Number.isFinite)&&projection[0]>0&&projection[1]>0&&projection[0]<=cap.maxProjection+1e-12&&projection[1]<=cap.maxProjection+1e-12,"exact capped backing projection");
 const base=planProjectedTarget(WORLD,projection,{maxWorldWidth:48,maxWorldHeight:55,apron:2,maxDim:128,maxTargetPixels:12288});
 const [gx,gy,w,h]=base.rect,[ax,ay,aw,ah]=CAT_DREAM_RESERVED,[sx,sy,ox,oy]=projection;
 need(w<=aw&&h<=ah,"full reserved support");
 const source=catSleepMarkSupports(state.t,state),raw=source.map(([l,t,r,b])=>{
  const x=Math.floor((BOX[0]+l)*sx+ox)-2,y=Math.floor((BOX[1]+t)*sy+oy)-2,X=Math.ceil((BOX[0]+r)*sx+ox)+2,Y=Math.ceil((BOX[1]+b)*sy+oy)+2;
  const row=[x,y,X-x,Y-y];need(inside(row,base.rect),"literal stroke escaped parent support");return F(row);
 });
 const parts=partitionCatDreamSupport(raw),pixels=parts.reduce((n,r)=>n+r[2]*r[3],0);
 need(pixels<=cap.maxSparsePixels&&pixels*4<=cap.maxSparseBytes,"sparse original pixel cap");
 const rows=F(parts.map(rect=>{
  const [x,y,pw,ph]=rect,scratch=F([x-gx,y-gy,pw,ph]),atlas=F([ax+scratch[0],ay+scratch[1],pw,ph]);
  need(inside(atlas,CAT_DREAM_RESERVED),"reserved write bounds");
  // No actual GL writes here: both candidate source skip orientations are
  // explicit until the browser fixture qualifies exact flipped DOM behavior.
  return F({rect,scratch,atlas,upload:F([atlas[0],cap.atlasHeight-atlas[1]-ph]),sourceTopSkip:F([atlas[0],atlas[1]]),sourceFlippedSkip:F([atlas[0],cap.atlasHeight-atlas[1]-ph]),reducedTopSkip:F([scratch[0],scratch[1]]),reducedFlippedSkip:F([scratch[0],ah-scratch[1]-ph])});
 }));
 const signature=F([state.still,state.petting,...(state.still?[]:[state.t]),...projection,...base.rect]);
 return F({projection:F([...projection]),base,raw:F(raw),rows,pixels,bytes:pixels*4,signature,uploadQualified:false});
}

// The actual screen owner holds the Canvas lifetime and chooses the reserve.
// No context, image, or callback survives this synchronous source operation.
export function paintCatDreamGap(canvas,reserve,state,p){
 need(p.rows.length>0&&((eq(reserve,CAT_DREAM_RESERVED)&&canvas.width===514&&canvas.height===191)||(eq(reserve,[0,0,70,80])&&canvas.width===70&&canvas.height===80)),"exact existing monitor scratch or reduced replacement");
 const g=canvas.getContext("2d",{alpha:true,colorSpace:"srgb"});need(g&&typeof g.setTransform==="function","source canvas capability");
 const [x,y,w,h]=reserve,[sx,sy,ox,oy]=p.projection,[gx,gy]=p.base.rect;
 g.save();try{
  g.setTransform(1,0,0,1,0,0);g.beginPath();g.rect(x,y,w,h);g.clip();g.clearRect(x,y,w,h);
  g.globalAlpha=1;g.globalCompositeOperation="source-over";g.shadowBlur=0;g.shadowColor="transparent";g.shadowOffsetX=g.shadowOffsetY=0;g.filter="none";
  g.setTransform(sx,0,0,sy,ox-gx+x,oy-gy+y);
  paintInBox(g,BOX,48,55,()=>drawCatSleepMarks(g,state.t,state));
 }finally{g.restore();}return true;
}

// Source-spec orientation witness only. WebGL2 TexImageSource subrect
// selection; Chromium GetSourceRect counts skip rows from bottom when flip
// is true. Actual browser conversion remains separately unqualified.
// https://registry.khronos.org/webgl/specs/latest/2.0/#PIXEL_STORE_PARAMS
// Chromium a843ed4c, webgl_rendering_context_base.cc GetSourceRect.
export function catDreamSparseTransferRows(plan,monitorActive){
 const sw=monitorActive?514:70,sh=monitorActive?191:80;
 return F(plan.rows.map(row=>{
  const [x,y,w,h]=monitorActive?row.atlas:row.scratch,[ax,ay]=row.atlas;
  const skip=F([x,sh-y-h]),upload=F([ax,191-ay-h]);
  need(x>=0&&y>=0&&x+w<=sw&&y+h<=sh&&upload[0]>=0&&upload[1]>=0&&upload[0]+w<=514&&upload[1]+h<=191,"exact source/destination row bounds");
  need(eq(skip,monitorActive?row.sourceFlippedSkip:row.reducedFlippedSkip)&&eq(upload,row.upload),"integer flip/subrect plan drift");
  return F({rect:row.rect,source:F([x,y,w,h]),atlas:row.atlas,skip,upload,w,h});
 }));
}
export function catDreamRowTexel(row,physicalX,physicalTopY){
 const [x,y,w,h]=row.rect,[ax,ay]=row.atlas;
 need(Number.isInteger(physicalX)&&Number.isInteger(physicalTopY)&&physicalX>=x&&physicalX<x+w&&physicalTopY>=y&&physicalTopY<y+h,"Dream sample outside current exact support");
 return F([ax+physicalX-x,191-1-ay-(physicalTopY-y)]);
}
