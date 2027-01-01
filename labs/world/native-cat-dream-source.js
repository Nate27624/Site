// Private source-only cat dream contract. No GL, no renderer/entry selection.
// Original continuous source painter, bounded disjoint device support and
// borrowed existing screen scratch. Actual DOM subrect upload is HOLD.
import {drawCatSleepMarks,catSleepMarkSupports} from "../../src/rooms/lounge/cat-sleep.js";
import {paintInBox} from "./painter-slots.js";
import {planProjectedTarget,PROJECTED_TARGET_LIMITS} from "./native-projected-actor-owner.js";
import {CRT_RESERVED,CRT_MAX_PROJECTION,planPersistentCRT} from "./native-persistent-screen-batch.js";
import {monitorRegions} from "./monitor-motion.js";
const F=Object.freeze,need=(v,m)=>{if(!v)throw Error("HOLD cat dreams: "+m);};
const eq=(a,b)=>a?.length===b?.length&&a.every((x,i)=>Object.is(x,b[i]));
const BOX=F([461,338,48,55]),WORLD=F([461,338,509,393]),KEY="effect:cat-dreams",KIND="native-cat-dream-source";
export const CAT_DREAM_RESERVED=F([300,0,70,80]);
export const CAT_DREAM_LIMITS=F({maxProjection:CRT_MAX_PROJECTION,maxParts:15,maxSparsePixels:1140,maxSparseBytes:4560,atlasWidth:514,atlasHeight:191,maxScratchPixels:514*191,maxWorldWidth:48,maxWorldHeight:55,apron:2});
const cap=CAT_DREAM_LIMITS;
const overlaps=([x,y,w,h],[a,b,c,d])=>x<a+c&&a<x+w&&y<b+d&&b<y+h;
const inside=([x,y,w,h],[a,b,c,d])=>x>=a&&y>=b&&x+w<=a+c&&y+h<=b+d;
const rectEq=(a,b)=>eq(a,b);
const pad=([x,y,w,h],n)=>[x-n,y-n,w+2*n,h+2*n];
function checkReserve(){
 need(inside(CAT_DREAM_RESERVED,[0,0,cap.atlasWidth,cap.atlasHeight]),"reserved bounds");
 for(const r of [...monitorRegions,CRT_RESERVED])need(!overlaps(CAT_DREAM_RESERVED,pad(r,2)),"reserved overlap with screen apron");
}
checkReserve();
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
function stateFor(f){need(Number.isFinite(f.t)&&f.t>=0&&typeof f.reduced==="boolean"&&Number.isSafeInteger(f.revision)&&f.revision>=0,"original shared clock");return F({t:f.t,still:f.reduced,petting:f.petPose?.kind==="petting"});}
function buildPlan(state,projection){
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
// Explicit one scratch slot adapter. Visible normal path borrows existing
// screen-owned monitor canvas; reduced-only path uses the otherwise empty
// monitor scratch slot. Never hold a borrowed canvas or retain its context.
// The actual monitor owner must release its canvas before reduced acquire.
export function createCatDreamScratchSlot({borrowMonitor,monitorAbsent,makeReduced,hidden=()=>false}){
 need(typeof borrowMonitor==="function"&&typeof monitorAbsent==="function"&&typeof makeReduced==="function","explicit scratch ports");
 let reduced=null,closed=false,active=false,releases=0,borrows=0;
 function releaseReduced(){if(reduced){reduced.width=reduced.height=1;reduced=null;releases++;}}
 function use(mode,fn){
  need(!closed&&!hidden()&&!active&&typeof fn==="function","invalid scratch borrow");active=true;
  try{
   if(mode==="monitor"){
    need(!reduced,"release reduced scratch before full monitor allocation");let calls=0,value;const result=borrowMonitor(c=>{need(active&&!hidden()&&++calls===1&&c&&c.width===514&&c.height===191,"exact synchronous existing monitor scratch");borrows++;value=fn(c,CAT_DREAM_RESERVED);return value;});need(calls===1&&result===value,"monitor borrow did not complete synchronously");return value;
   }
   need(mode==="reduced"&&monitorAbsent()===true,"monitor slot still occupied");
   if(!reduced)reduced=makeReduced(70,80);
   if(reduced?.width!==70||reduced?.height!==80){releaseReduced();throw Error('HOLD cat dreams: exact reduced scratch');}borrows++;return fn(reduced,F([0,0,70,80]));
  }finally{active=false;}
 }
 function beforeMonitorAllocation(){need(!closed&&!hidden()&&!active&&monitorAbsent()===true,"monitor slot must be empty before allocation");releaseReduced();return true;}
 function park(){need(!active,"scratch borrow active");releaseReduced();}
 function dispose(){if(!closed){park();closed=true;}}
 return F({use,beforeMonitorAllocation,park,dispose,snapshot:()=>F({reducedPixels:reduced?70*80:0,reducedSurfaces:reduced?1:0,borrows,releases,closed})});
}
export function createCatDreamSourceOwner({map,hidden=()=>false,scratch}){
 need(Object.isFrozen(map)&&eq(map.boxes?.["cat-dreams"],BOX)&&eq(map.painterBands?.sofa?.map(x=>x.effect??x.plate),["sofa-0","cat","cat-dreams"])&&typeof scratch?.use==="function","exact original sofa source");
 let admitted=null,revision=-1,closed=false;const plans=new WeakMap();
 function emit(f){need(!closed&&!hidden()&&Object.isFrozen(f),"visible shared frame");return F({kind:KIND,key:"cat-dreams",painterBand:"sofa",revision:f.revision,state:stateFor(f)});}
 function seal(f){
  need(!closed&&!hidden()&&Object.isFrozen(f)&&f.revision>=revision,"stale final shared frame");
  const c=f.slots?.[KEY]?.commands;need(c?.length===1&&f.slots?.['effect:cat']?.commands?.filter(x=>x.key==='cat').length===1,"exact original cat then dream slot");
  for(const [key,row] of Object.entries(f.slots))if(key!==KEY)need(!row.commands.some(x=>x.kind===KIND),"dream descriptor escaped original sofa slot");
  const next=c[0],s=stateFor(f);need(Object.isFrozen(next)&&Object.isFrozen(next.state)&&next.kind===KIND&&next.key==="cat-dreams"&&next.painterBand==="sofa"&&next.revision===f.revision&&next.state.t===s.t&&next.state.still===s.still&&next.state.petting===s.petting&&Object.keys(next.state).length===3&&eq(Object.keys(next).sort(),['key','kind','painterBand','revision','state']),"foreign final dream state");
  admitted=next;revision=f.revision;return f;
 }
 const owns=c=>!closed&&!hidden()&&admitted===c&&c?.revision===revision;
 function plan(c,projection){need(owns(c),"stale final dream identity");const p=buildPlan(c.state,projection);plans.set(p,c);return p;}
 function assertPlan(c,p){need(owns(c)&&plans.get(p)===c,"foreign projected plan");}
 function paint(c,p,{monitorActive}){
  assertPlan(c,p);need(typeof monitorActive==="boolean"&&monitorActive===!c.state.still,"exact original monitor/reduced ownership");
  if(!p.rows.length)return false;
  return scratch.use(monitorActive?"monitor":"reduced",(canvas,reserve)=>{
   const g=canvas.getContext("2d",{alpha:true,colorSpace:"srgb"});need(g&&typeof g.setTransform==="function","source canvas capability");
   const [x,y,w,h]=reserve,[sx,sy,ox,oy]=p.projection,[gx,gy]=p.base.rect;
   g.save();try{
    // Do not reset the borrowed monitor context or touch any crop. Clear
    // reserved gap under identity, then exact main projected source.
    g.setTransform(1,0,0,1,0,0);g.beginPath();g.rect(x,y,w,h);g.clip();g.clearRect(x,y,w,h);
    g.globalAlpha=1;g.globalCompositeOperation="source-over";g.shadowBlur=0;g.shadowColor="transparent";g.shadowOffsetX=g.shadowOffsetY=0;g.filter="none";
    g.setTransform(sx,0,0,sy,ox-gx+x,oy-gy+y);
    paintInBox(g,BOX,48,55,()=>drawCatSleepMarks(g,c.state.t,c.state));
   }finally{g.restore();}return true;
  });
 }
 // Pure mock transaction plan. Existing owner must later include these
 // rows in its one dirty guard and commit only after accepted full frame.
 function frame(c,p,{gesturePlan,monitorDirty=false,committedSignature=null}){
  assertPlan(c,p);const crt=planPersistentCRT(p.projection);need(Object.isFrozen(gesturePlan)&&Object.isFrozen(gesturePlan.entries)&&gesturePlan.entries.length<=2&&typeof monitorDirty==="boolean"&&(!c.state.still||!monitorDirty),"explicit typed+CRT plan");
  const pixels=gesturePlan.entries.reduce((n,e)=>{need(Object.isFrozen(e)&&e.descriptor?.kind==='projected-authored-gesture'&&Number.isSafeInteger(e.plan?.pixels)&&e.plan.pixels>0&&e.plan.pixels<=PROJECTED_TARGET_LIMITS.maxTargetPixels,"foreign typed plan row");return n+e.plan.pixels;},0);
  need(new Set(gesturePlan.entries.map(e=>e.descriptor.lane)).size===gesturePlan.entries.length&&pixels===gesturePlan.pixels&&pixels+crt.pixels===gesturePlan.combinedPixels&&gesturePlan.combinedBytes===gesturePlan.combinedPixels*4,"exact typed+CRT sum");
  const total=gesturePlan.combinedPixels+p.pixels;need(total<=PROJECTED_TARGET_LIMITS.maxResidentPixels&&total*4<=PROJECTED_TARGET_LIMITS.maxUploadBytesPerFrame,"aggregate existing projected cap");
  const changed=!rectEq(committedSignature,p.signature),dirty=monitorDirty||changed;
  return F({descriptor:c,plan:p,dirty,paint:dirty&&p.rows.length>0,monitorUploadIncludesDream:monitorDirty&&p.rows.length>0,partialRows:monitorDirty||!changed?F([]):p.rows,partialPixels:monitorDirty||!changed?0:p.pixels,partialBytes:monitorDirty||!changed?0:p.bytes,combinedPixels:total,combinedBytes:total*4,requiresSharedGuard:dirty&&p.rows.length>0,uploadQualified:false});
 }
 function park(){admitted=null;scratch.park();}
 function dispose(){if(!closed){park();scratch.dispose();closed=true;}}
 return F({emit,seal,owns,plan,paint,frame,park,dispose,snapshot:()=>F({revision,admitted:!!admitted,closed,scratch:scratch.snapshot(),uploadQualified:false})});
}
