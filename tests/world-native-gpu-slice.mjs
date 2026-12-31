import {sliceCommands,sliceInstance,slicePreflight,createNativeSlice,sliceClipBoxes,ROI,SLICE_RENDER_APRON,SLICE_SUPPORT_ENVELOPE} from "../labs/world/native-gpu-slice.js";
import {createSliceLifecycle,sliceProjection,canvasOracle} from "../labs/world/native-gpu-slice-entry.js";

import assert from "node:assert/strict";
import {paintWindmillAtlas} from "../labs/world/exterior-atlas.js";
const head=Array(128).fill(null);head[32]={cell:[1397,296,60,68],offset:[14,7]};head[96]={cell:[187,366,60,68],offset:[14,7]};
const m={boxes:{windmill:[56,.984375,91,119]},layers:[["base-0",55,206,2045,482],["base-consolidated-0",61,22,2058,1262]],exterior:{tiles:{windMast:[497,73,30,150],windBlades:[529,73,172,162],windHub:[703,73,24,24]}},playerCompact:{entries:{headings:head}}};

// Apron correction must not change one verification pixel. Exact real
// geometry from prior strict-red run, and compare/projected render extents.
assert.deepEqual(ROI,[52,-3.015625,99,127]);assert.equal(SLICE_RENDER_APRON,4);
assert.deepEqual(SLICE_SUPPORT_ENVELOPE,[39,-16,164,135]);
const viewportCases=[
 [1536,791,2.5,[2019,1039],[261,60,382,214],[257,56,386,218]],
 [1439,811,2.5,[1930,1087],[182,63,308,224],[178,59,312,228]],
 [390,844,1.5,[585,1266],[33,473,76,527],[29,469,80,531]]
];
for(const [w,h,dpr,size,verify,render] of viewportCases){
 const x=sliceProjection(w,h,dpr);
 assert.deepEqual([x.width,x.height],size);
 assert.deepEqual(x.clip.verify,verify);assert.deepEqual(x.clip.render,render);
 assert.deepEqual(sliceClipBoxes(x.project,x.width,x.height),x.clip);
 assert.ok(x.clip.world[0]>=39&&x.clip.world[1]>=-16&&x.clip.world[2]<=164&&x.clip.world[3]<=135);
 for(let i=0;i<4;i++)assert.equal((i<2?verify[i]-render[i]:render[i]-verify[i]),4);
}
assert.throws(()=>sliceClipBoxes([.1,.1,100,100],200,200),/escapes proven c75 support/);
assert.throws(()=>sliceClipBoxes([1,1,-60,0],200,200),/Whole verification ROI/);
assert.throws(()=>sliceClipBoxes([1,-1,0,0],200,200),/Invalid slice projection/);
const pinSizes=[[1344,756],[1990,276],[1997,1240],[1024,382],[1536,715]];
let peak=0,draws=0;
for(let i=0;i<720;i++){
 const t=i/60,point=[70+62*(i%120)/119,80+28*(i%120)/119],d={extension:0,shadow:null};
 const cmds=sliceCommands(m,{t,point,heading:0,drive:d,depth:[]});
 assert.equal(cmds.length,7);
 let T=[1,0,0,1,0,0],stack=[],reference=[];
 const mult=([a,b,c,d,e,f])=>{const[A,B,C,D,E,F]=T;T=[A*a+C*b,B*a+D*b,A*c+C*d,B*c+D*d,A*e+C*f+E,B*e+D*f+F]};
 const box=m.boxes.windmill;
 const g={save(){stack.push([...T])},restore(){T=stack.pop()},translate(x,y){mult([1,0,0,1,x,y])},rotate(a){mult([Math.cos(a),Math.sin(a),-Math.sin(a),Math.cos(a),0,0])},drawImage(im,sx,sy,sw,sh,x,y,w,h){let[A,B,C,D,E,F]=T;reference.push({source:[sx,sy,sw,sh],quad:[[x,y],[x+w,y],[x,y+h],[x+w,y+h]].flatMap(([u,v])=>[box[0]+box[2]*(A*u+C*v+E)/110,box[1]+box[3]*(B*u+D*v+F)/144])})}};
 paintWindmillAtlas(g,{},m.exterior.tiles,Math.floor(t*30)/30);
 for(let j=0;j<3;j++){
  assert.deepEqual(cmds[j+3].source,reference[j].source);
  for(let k=0;k<8;k++)peak=Math.max(peak,Math.abs(cmds[j+3].quad[k]-reference[j].quad[k]));
  const row=sliceInstance(new Float32Array(34),cmds[j+3],[1,1,0,0],[1024,382]);assert.ok(row.every(Number.isFinite));draws++;
 }
}
assert.ok(peak<1e-10);
assert.throws(()=>sliceCommands(m,{t:0,point:[80,80],drive:{extension:.5}}),/Unsupported/);
let allocs=0,deletes=0,uploads=0,calls=0,lose=0,id=1,scissors=[];
let gl=new Proxy({NO_ERROR:0,MAX_TEXTURE_SIZE:4096,getParameter:k=>k===4096?4096:"NVIDIA GeForce",getExtension:n=>n==="WEBGL_debug_renderer_info"?{UNMASKED_RENDERER_WEBGL:123}:n==="WEBGL_lose_context"?{loseContext(){lose++}}:null,createTexture(){allocs++;return {id:id++}},deleteTexture(){deletes++},texImage2D(){uploads++},drawArraysInstanced(){calls++},scissor(...args){scissors.push(args)},getShaderParameter:()=>true,getProgramParameter:()=>true,getError:()=>0,getAttribLocation:()=>1,getUniformLocation:()=>1},{get(o,k){if(k in o)return o[k];if(k.startsWith("create"))return ()=>({id:id++});if(k.toUpperCase()===k)return 1;return ()=>{};}});
let canvas={width:2019,height:1039,getContext:()=>gl,addEventListener(){},removeEventListener(){}};
let imgs=Object.fromEntries(["sky","base-0","base-consolidated-0","exteriorAtlas","playerCompact"].map((k,i)=>[k,{width:pinSizes[i][0],height:pinSizes[i][1]}]));
let isHidden=false;
assert.equal(slicePreflight(canvas,()=>true).reason,"hidden");
assert.ok(slicePreflight(canvas,()=>false).ok);
const soft={...canvas,getContext:()=>new Proxy({getParameter:()=>"ANGLE Microsoft Basic Render Driver WARP",getExtension:gl.getExtension},{get:(o,k)=>o[k]??gl[k]})};
assert.equal(slicePreflight(soft,()=>false).reason,"unidentified-or-software");
const r=createNativeSlice(canvas,imgs,m,{hidden:()=>isHidden});
assert.ok(r.ok,JSON.stringify(r));assert.equal(allocs,5);assert.equal(uploads,5);
for(let i=0;i<120;i++)assert.ok(r.draw({t:i/60,point:[80,85],heading:0,drive:{extension:0,shadow:null}},[1.5,1.5,28,53]));
assert.equal(calls,600);assert.equal(uploads,5);assert.equal(r.snapshot().frames,120);
const mockRender=sliceClipBoxes([1.5,1.5,28,53],2019,1039).render;
const [ml,mt,mr,mb]=mockRender;assert.equal(scissors.length,120);assert.ok(scissors.every(x=>JSON.stringify(x)===JSON.stringify([ml,1039-mb,mr-ml,mb-mt])));
isHidden=true;assert.equal(r.draw({t:3},[1.5,1.5,28,53]),false);
r.dispose(true);r.dispose(true);assert.equal(deletes,5);assert.equal(canvas.width,1);assert.equal(r.snapshot().textures,0);
assert.equal(r.snapshot().uploadedPixels,5530992);

// Exercise actual Canvas oracle outer clip, not just the helper. It must
// fill the complete expanded backing rectangle; windmill's authored clip
// still occurs later in world coordinates.
for(const [w,h,dpr,size,verify,render] of viewportCases){
 const projection=sliceProjection(w,h,dpr),rects=[],fills=[];
 const cx={save(){},restore(){},setTransform(){},beginPath(){},rect(...p){rects.push(p)},clip(){},fillRect(...p){fills.push(p)},translate(){},scale(){},rotate(){},drawImage(){}};
 const c={width:size[0],height:size[1],getContext:()=>cx};
 const oracle=canvasOracle(c,imgs,m);
 assert.ok(oracle.draw({t:0,point:[80,85],heading:0,drive:{extension:0,shadow:null},skyScale:projection.skyScale},projection.project));
 const [l,t,r,b]=render;
 assert.deepEqual(rects[0],[l,t,r-l,b-t]);assert.deepEqual(fills[0],[l,t,r-l,b-t]);
 oracle.dispose();assert.equal(c.width,1);assert.equal(c.height,1);
}


let opens=0,closes=0,nextCanvas=0;
const tabs=Array.from({length:10},()=>({hidden:false,created:[],retired:[],listener:null}));
function make(tab){
 return createSliceLifecycle({hidden:()=>tab.hidden,subscribe(fn){tab.listener=fn;return()=>{tab.listener=null;}},
 freshCanvas(){assert.equal(tab.hidden,false);const c={id:++nextCanvas,width:12,height:12};tab.created.push(c.id);return c;},
 retireCanvas(c){c.width=c.height=1;tab.retired.push(c.id);},
 async open(c,{signal,sharedState}){
   assert.equal(tab.hidden,false);assert.equal(signal.aborted,false);opens++;
   const state=sharedState??{time:0},rec={frames:0,uploads:5};let stopped=false;
   return {ok:true,sharedState:state,step(){assert.equal(stopped,false);assert.equal(tab.hidden,false);rec.frames++;state.time++;},
     stop(){if(!stopped){stopped=true;closes++;}},snapshot(){return {...rec,time:state.time,canvas:c.id,stopped}}};
 }});
}
const managers=tabs.map(make);
for(let i=0;i<10;i++){tabs[i].manager=managers[i];assert.ok(await managers[i].reconcile());managers[i].active.step();}
for(let i=1;i<10;i++){tabs[i].hidden=true;assert.equal(await managers[i].reconcile(),false);assert.equal(managers[i].active,null);}
assert.equal(managers.filter(m=>m.snapshot().active).length,1);assert.equal(opens,10);assert.equal(closes,9);
for(let i=0;i<60;i++)managers[0].active.step();
for(let i=1;i<10;i++){assert.equal(managers[i].snapshot().lastSnapshot.frames,1);assert.equal(managers[i].snapshot().lastSnapshot.time,1);assert.equal(tabs[i].created.length,1);assert.equal(tabs[i].retired.length,1);}
for(let n=1;n<10;n++){
 // one long parked sibling, one recent primary; prove fresh surface,
 // unchanged paused state, and no extra uploads while active.
 tabs[0].hidden=true;await managers[0].reconcile();tabs[n].hidden=false;assert.ok(await managers[n].reconcile());
 const s=managers[n].active.snapshot();assert.notEqual(s.canvas,tabs[n].created[0]);assert.equal(s.time,1);
 for(let k=0;k<8;k++)managers[n].active.step();
 assert.equal(managers[n].active.snapshot().uploads,5);assert.equal(managers[n].active.snapshot().time,9);
 tabs[n].hidden=true;await managers[n].reconcile();tabs[0].hidden=false;assert.ok(await managers[0].reconcile());
 assert.equal(managers.filter(m=>m.snapshot().active).length,1);
}
for(const m of managers)m.close();
assert.equal(opens,closes);assert.equal(opens,28);
for(const t of tabs)assert.equal(t.created.length,t.retired.length);
// Aborted stale asynchronous startup must not publish or attach even if it
// responds after visible reactivation. Canvas is retired only once.
let h=false,unblock=null,staleStops=0,retiredIds=[],seq=0,started=0;
const race=createSliceLifecycle({hidden:()=>h,subscribe:()=>()=>{},
 freshCanvas:()=>({id:++seq,width:10,height:10}),retireCanvas(c){retiredIds.push(c.id);c.width=c.height=1;},
 async open(c,{signal}){
   started++;
   if(c.id===1)await new Promise(resolve=>unblock=resolve);
   return {ok:true,sharedState:{},stop(){staleStops++},snapshot(){return {canvas:c.id,aborted:signal.aborted}}};
 }});
const first=race.reconcile();await Promise.resolve();assert.equal(started,1);
h=true;await race.reconcile();assert.deepEqual(retiredIds,[1]);h=false;assert.ok(await race.reconcile());
unblock();assert.equal(await first,false);assert.equal(staleStops,1);assert.equal(race.active.snapshot().canvas,2);
race.close();assert.equal(staleStops,2);assert.deepEqual(retiredIds,[1,2]);
let rejectOld=null,lateSeq=0;
const late=createSliceLifecycle({hidden:()=>h,subscribe:()=>()=>{},freshCanvas:()=>({id:++lateSeq}),open:async c=>{if(c.id===1)await new Promise((_,reject)=>rejectOld=reject);return {ok:true,sharedState:{},stop(){},snapshot(){return {canvas:c.id}}};}});
const initial=late.reconcile();await Promise.resolve();h=true;await late.reconcile();h=false;assert.ok(await late.reconcile());rejectOld(Error("stale boot aborted"));assert.equal(await initial,false);assert.equal(late.snapshot().lastFailure,null);assert.equal(late.active.snapshot().canvas,2);late.close();
let attempts=0;
const fail=createSliceLifecycle({hidden:()=>h,subscribe:()=>()=>{},freshCanvas:()=>({}),open:async()=>{attempts++;return {ok:false,reason:"unidentified-or-software"};}});
assert.equal(await fail.reconcile(),false);assert.equal(await fail.reconcile(),false);
h=true;await fail.reconcile();h=false;assert.equal(await fail.reconcile(),false);
assert.equal(attempts,1);fail.close();
console.log("Native GPU slice source/mock: 720 author frames, 2160 crops, max error",peak,"; 120 fake GL frames, 5 immutable uploads, 5 alloc/delete; exact original ROI + 4px backing apron on 3 projections, Canvas clip/fill and GL scissor, support rejection; 10 managers 28 starts/stops, stale-abort and no retry (not real tabs).");
