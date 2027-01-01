// Source-only original literal paint/geometry, scratch lease and shared
// aggregate plan. No browser Canvas, GL, upload, pixel or physical FPS claim.
import assert from "node:assert/strict";
import fs from "node:fs";
import {drawCatSleepMarks,catSleepMarkSupports,sleepMarkPose} from "../src/rooms/lounge/cat-sleep.js";
import {paintInBox} from "../labs/world/painter-slots.js";
import {createCatDreamSourceOwner,createCatDreamScratchSlot,partitionCatDreamSupport,CAT_DREAM_RESERVED,CAT_DREAM_LIMITS} from "../labs/world/native-cat-dream-source.js";
import {planProjectedTarget} from "../labs/world/native-projected-actor-owner.js";
import {planPersistentCRT,CRT_MAX_PROJECTION} from "../labs/world/native-persistent-screen-batch.js";
import {createProjectedCatSpecs} from "../labs/world/native-projected-cat.js";
import {createProjectedMugSpecs} from "../labs/world/native-projected-mug.js";
// Exact a29d574 normal native-multi-region-entry.js sizing formula (no DOM entry import).
const entry=fs.readFileSync("labs/world/native-multi-region-entry.js","utf8");
assert(entry.includes("density=Math.min(devicePixelRatio,Math.sqrt(2100000/Math.max(1,w*h)))")&&entry.includes("unit=Math.min((w-2*Math.min(26,Math.max(8,w*.012)))/1344,h/862)"));
function measurePrivateBootView({w,h,dpr}){const density=Math.min(dpr,Math.sqrt(2100000/Math.max(1,w*h))),width=Math.max(1,Math.floor(w*density)),height=Math.max(1,Math.floor(h*density)),unit=Math.min((w-2*Math.min(26,Math.max(8,w*.012)))/1344,h/862),left=(w-1344*unit)/2,top=(h-756*unit)/2;return {view:{projection:[width/w*unit,height/h*unit,width/w*left,height/h*top]}};}
const F=Object.freeze,deep=o=>{if(o&&typeof o==="object"){for(const v of Object.values(o))deep(v);F(o);}return o;};
const map=deep(JSON.parse(fs.readFileSync("labs/world/art/frozen-c75/world.json","utf8")));
const near=(a,b)=>assert(Math.abs(a-b)<1e-8,JSON.stringify({a,b}));
const mul=(a,b)=>[a[0]*b[0]+a[2]*b[1],a[1]*b[0]+a[3]*b[1],a[0]*b[2]+a[2]*b[3],a[1]*b[2]+a[3]*b[3],a[0]*b[4]+a[2]*b[5]+a[4],a[1]*b[4]+a[3]*b[5]+a[5]];
class Recorder{
 constructor(){this.m=[1,0,0,1,0,0];this.globalAlpha=1;this.globalCompositeOperation="source-over";this.lineWidth=1;this.lineCap="butt";this.lineJoin="miter";this.stack=[];this.path=[];this.strokes=[];this.clips=[];this.clears=[];}
 save(){this.stack.push({m:this.m.slice(),globalAlpha:this.globalAlpha,globalCompositeOperation:this.globalCompositeOperation,lineWidth:this.lineWidth,lineCap:this.lineCap,lineJoin:this.lineJoin,strokeStyle:this.strokeStyle,shadowBlur:this.shadowBlur,shadowColor:this.shadowColor,shadowOffsetX:this.shadowOffsetX,shadowOffsetY:this.shadowOffsetY,filter:this.filter});}
 restore(){Object.assign(this,this.stack.pop());}
 setTransform(...m){this.m=m;}
 translate(x,y){this.m=mul(this.m,[1,0,0,1,x,y]);}
 scale(x,y){this.m=mul(this.m,[x,0,0,y,0,0]);}
 rotate(a){this.m=mul(this.m,[Math.cos(a),Math.sin(a),-Math.sin(a),Math.cos(a),0,0]);}
 point(x,y){return [this.m[0]*x+this.m[2]*y+this.m[4],this.m[1]*x+this.m[3]*y+this.m[5]];}
 beginPath(){this.path=[];}
 moveTo(x,y){this.path.push(["M",...this.point(x,y)]);}
 lineTo(x,y){this.path.push(["L",...this.point(x,y)]);}
 quadraticCurveTo(x,y,a,b){this.path.push(["Q",...this.point(x,y),...this.point(a,b)]);}
 rect(x,y,w,h){this.path.push(["R",...this.point(x,y),...this.point(x+w,y+h)]);}
 clip(){this.clips.push(structuredClone(this.path));}
 clearRect(x,y,w,h){this.clears.push([x,y,w,h,...this.m]);}
 stroke(){if(this.globalAlpha>0)this.strokes.push({path:structuredClone(this.path),alpha:this.globalAlpha,style:this.strokeStyle,width:this.lineWidth,cap:this.lineCap,join:this.lineJoin,m:this.m.slice()});}
 resetLog(){this.strokes=[];this.clips=[];this.clears=[];}
}
function canvas(w,h){const g=new Recorder();return {width:w,height:h,g,getContext(){return g}};}
let monitor=canvas(514,191),hidden=false,reducedAllocations=0,borrowCount=0,reducedCanvas=null;const scratch=createCatDreamScratchSlot({hidden:()=>hidden,monitorAbsent:()=>monitor===null,borrowMonitor(fn){assert(monitor);borrowCount++;return fn(monitor);},makeReduced(w,h){assert.equal(monitor,null);reducedAllocations++;reducedCanvas=canvas(w,h);return reducedCanvas;}});
const owner=createCatDreamSourceOwner({map,hidden:()=>hidden,scratch});
const max=CRT_MAX_PROJECTION,views=[{w:1920,h:1080,dpr:1},{w:390,h:844,dpr:2},{w:960,h:640,dpr:1.25},{w:1536,h:864,dpr:2},{w:2560,h:1080,dpr:1.5},{w:800,h:1200,dpr:1.75}].map(measurePrivateBootView).map(m=>m.view.projection);
views.push([max,max,.371,-.617],[max,max,.99,.01],[.3,.3,-.1,.44]);
const cat=Object.values(createProjectedCatSpecs()),mug=Object.values(createProjectedMugSpecs()),wii=[{maxWorldWidth:40,maxWorldHeight:40,apron:2}];
function gesturePlan(specs,projection){const entries=F(specs.map((s,lane)=>F({descriptor:F({kind:"projected-authored-gesture",lane}),plan:planProjectedTarget([0,0,s.maxWorldWidth,s.maxWorldHeight],projection,s)})));const pixels=entries.reduce((n,e)=>n+e.plan.pixels,0),combinedPixels=pixels+planPersistentCRT(projection).pixels;return F({entries,pixels,combinedPixels,combinedBytes:combinedPixels*4});}
assert.equal(gesturePlan(cat,[max,max,0,0]).combinedPixels,18529);
let revision=0,maxSparse=0,maxCombined=0,maxParts=0,painted=0,phaseChecks=0,prior=null,priorSig=null;
function frame(t,still,petting){const f=F({revision:revision++,t,reduced:still,petPose:petting?F({kind:"petting"}):null});const c=owner.emit(f);assert(!owner.owns(c));const actual=deep(structuredClone(c)),full=deep({...f,slots:{"effect:cat":{commands:[{key:"cat"}]},"effect:cat-dreams":{commands:[actual]}}});owner.seal(full);assert(owner.owns(actual));if(prior)assert(!owner.owns(prior));prior=actual;return actual;}
function verifyStrokeSupport(t,state){
 const g=new Recorder();drawCatSleepMarks(g,t,state);const supports=catSleepMarkSupports(t,state);
 assert(supports.length<=3);let i=0,outer=null;
 for(const stroke of g.strokes){
  if(stroke.width===1.85||stroke.width===.65)outer=supports[i++];
  assert(outer);const pts=stroke.path.flatMap(q=>{const p=[];for(let j=1;j<q.length;j+=2)p.push([q[j],q[j+1]]);return p;});
  const r=stroke.width/2,rx=r*Math.hypot(stroke.m[0],stroke.m[2]),ry=r*Math.hypot(stroke.m[1],stroke.m[3]);
  assert(Math.min(...pts.map(p=>p[0]))-rx>=outer[0]-1e-9);assert(Math.max(...pts.map(p=>p[0]))+rx<=outer[2]+1e-9);
  assert(Math.min(...pts.map(p=>p[1]))-ry>=outer[1]-1e-9);assert(Math.max(...pts.map(p=>p[1]))+ry<=outer[3]+1e-9);
 }assert.equal(i,supports.length);phaseChecks++;
}
function checkUnion(p){
 const raw=new Set(),actual=new Set();for(const [x,y,w,h] of p.raw)for(let yy=y;yy<y+h;yy++)for(let xx=x;xx<x+w;xx++)raw.add(xx+":"+yy);
 for(const row of p.rows){const [x,y,w,h]=row.rect;assert.deepEqual(row.upload,[row.atlas[0],191-row.atlas[1]-h]);assert.deepEqual(row.sourceTopSkip,row.atlas.slice(0,2));assert.deepEqual(row.sourceFlippedSkip,row.upload);for(let yy=y;yy<y+h;yy++)for(let xx=x;xx<x+w;xx++){const k=xx+":"+yy;assert(!actual.has(k));actual.add(k);}}
 assert.equal(actual.size,p.pixels);assert.deepEqual([...actual].sort(),[...raw].sort());maxSparse=Math.max(maxSparse,p.pixels);maxParts=Math.max(maxParts,p.rows.length);
}
function checkPaint(c,p,mode){
 const base=[...p.base.rect],atlas=mode==="monitor"?CAT_DREAM_RESERVED:[0,0,70,80],expect=new Recorder();expect.setTransform(p.projection[0],0,0,p.projection[1],p.projection[2],p.projection[3]);paintInBox(expect,map.boxes["cat-dreams"],48,55,()=>drawCatSleepMarks(expect,c.state.t,c.state));
 let actual;if(mode==="monitor"){monitor.g.resetLog();monitor.g.setTransform(.66,0,0,.67,0,0);monitor.g.globalAlpha=.77;assert(owner.paint(c,p,{monitorActive:true}));actual=monitor.g;assert.deepEqual(actual.m,[.66,0,0,.67,0,0]);assert.equal(actual.globalAlpha,.77);}else{if(reducedCanvas?.width===70)reducedCanvas.g.resetLog();assert(owner.paint(c,p,{monitorActive:false}));actual=reducedCanvas.g;}
 assert.equal(actual.clears.length,1);assert.deepEqual(actual.clears[0],[...atlas,1,0,0,1,0,0]);assert.equal(actual.clips.length,2);assert.equal(actual.strokes.length,expect.strokes.length);const dx=atlas[0]-base[0],dy=atlas[1]-base[1];
 for(let i=0;i<actual.strokes.length;i++){const a=actual.strokes[i],b=expect.strokes[i];assert.equal(a.alpha,b.alpha);assert.equal(a.width,b.width);assert.equal(a.style,b.style);assert.equal(a.cap,b.cap);assert.equal(a.join,b.join);assert.equal(a.path.length,b.path.length);for(let j=0;j<a.path.length;j++){assert.equal(a.path[j][0],b.path[j][0]);for(let k=1;k<a.path[j].length;k++)near(a.path[j][k]-(k%2?dx:dy),b.path[j][k]);}}
 painted++;
}
// Analytic support bound is universal: rotation <=.15 rad, max 9.3 size,
// round 1.85 line; breath transformed convex hull. At most two Zs during
// breath (index1>=.78, index2<.66); otherwise <=3. No finite atlas.
const dim=w=>Math.ceil(w*max)+5,gx=(.86+.73*Math.sin(.15))*9.3+1.85,gy=(.73+.86*Math.sin(.15))*9.3+1.85,bx=(6+.65)*1.6,by=(4.8+.65)*1.4;
assert.deepEqual([dim(gx),dim(gy),dim(bx),dim(by)],[20,19,20,16]);assert.equal(Math.max(3*20*19,2*20*19+20*16),1140);assert.equal(18529+1140,19669);assert.equal(CAT_DREAM_LIMITS.maxSparseBytes,4560);
// Cover full 3.6s original cycle including discontinuity/zero-alpha edges.
const times=[...Array.from({length:217},(_,i)=>i/60),0,.66,.66-1e-9,.66+1e-9,.78,.78-1e-9,.78+1e-9,.95,.95-1e-9,.95+1e-9,2.7,3.6-1e-9,3.6+1e-9];
for(const t of times)for(const petting of [false,true]){
 verifyStrokeSupport(t,{still:false,petting});const c=frame(t,false,petting);
 for(const projection of views){const p=owner.plan(c,projection);checkUnion(p);for(const specs of [[],cat,mug,wii]){const gp=gesturePlan(specs,projection),f=owner.frame(c,p,{gesturePlan:gp,monitorDirty:false,committedSignature:null});assert(f.combinedPixels<=19669);assert.equal(f.partialBytes,p.bytes);maxCombined=Math.max(maxCombined,f.combinedPixels);const dirty=owner.frame(c,p,{gesturePlan:gp,monitorDirty:true,committedSignature:p.signature});assert.equal(dirty.partialRows.length,0);assert.equal(dirty.monitorUploadIncludesDream,p.rows.length>0);const stable=owner.frame(c,p,{gesturePlan:gp,committedSignature:p.signature});assert(!stable.dirty);assert.equal(stable.partialBytes,0);}
  if(p.rows.length&&projection===views[6])checkPaint(c,p,"monitor");
 }
}
// Denser continuous-phase support proof witness (source arithmetic, no paint).
for(let i=0;i<3600;i++){const t=i/1000;verifyStrokeSupport(t,{still:false,petting:false});const poses=[0,1,2].filter(k=>sleepMarkPose(t,k)?.alpha>0);if(t<.95)assert(poses.length<=2);}
const old=prior,oldPlan=owner.plan(old,views[0]);monitor=null;for(const petting of [false,true]){const c=frame(1,true,petting);verifyStrokeSupport(1,c.state);const p=owner.plan(c,views[0]);assert.throws(()=>owner.paint(old,oldPlan,{monitorActive:false}),/stale|foreign/);checkPaint(c,p,'reduced');assert.equal(scratch.snapshot().reducedSurfaces,1);assert.equal(scratch.snapshot().reducedPixels,5600);const stable=owner.frame(c,p,{gesturePlan:gesturePlan([],views[0]),committedSignature:p.signature});assert(!stable.dirty);}
assert.equal(reducedAllocations,1);assert(scratch.beforeMonitorAllocation());assert.equal(scratch.snapshot().reducedSurfaces,0);monitor=canvas(514,191);const c=frame(2,false,false),p=owner.plan(c,views[0]);assert(owner.paint(c,p,{monitorActive:true}));assert.throws(()=>owner.plan(c,[max+.01,max,0,0]),/projection/);assert.throws(()=>owner.paint(c,{...p},{monitorActive:true}),/foreign/);assert.throws(()=>owner.frame(c,p,{gesturePlan:{entries:[],pixels:0,combinedPixels:0,combinedBytes:0}}),/explicit/);
owner.park();assert(!owner.owns(c));hidden=true;assert.throws(()=>owner.emit(F({revision:revision++,t:3,reduced:false})),/visible/);hidden=false;owner.dispose();
console.log(JSON.stringify({sourceOnly:true,actualGL:false,actualBrowser:false,uploadQualified:false,phaseChecks,painted,maxSparse,maxCombined,maxParts,reducedAllocations,borrowCount,analyticBoundPixels:1140,analyticCombinedPixels:19669,noNewGPUTexture:true}));
