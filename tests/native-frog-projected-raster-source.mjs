import assert from "node:assert/strict";
import {drawPondFrogFlight} from "../src/rooms/pond/frog.js";
import {createNativePath,createNativeVectorRecorder} from "../labs/world/native-vector-recorder.js";
import {worldPaintHelpers} from "../labs/world/paint-helpers.js";
import {recordFrogFlight,FROG_BOX,frogButtMiterOutline} from "../labs/world/native-frog-source.js";
import {parseNativeClipPath} from "../labs/world/native-shelf-clip.js";
import {measurePrivateBootView} from "../labs/world/native-static-projected-boot.js";
import {planFrogProjectedSupport,paintFrogRasterDiagnostic,FROG_PROJECTED_RASTER_RESERVE,FROG_MAX_PROJECTION,FROG_PROJECTED_RASTER_MAX} from "../labs/world/native-frog-projected-raster-source.js";
const m=FROG_MAX_PROJECTION,d=3+.4*m,area=(rx,ry,pad)=>Math.PI*rx*ry*m*m+4*pad*(rx+ry)*m+4*pad*pad;
assert(area(21,6.7,d)<1381);assert(area(3+18*1.28/1.65,1.3+5.4*1.28/1.65,d)<1010);assert(area(.65,.8,3)<64);
assert.equal(1010+7*64,FROG_PROJECTED_RASTER_MAX);assert.equal(80*73+92*92+65*65+FROG_PROJECTED_RASTER_MAX,19987);assert.equal(19987*4,79948);
const point=(m,[x,y])=>[m[0]*x+m[2]*y+m[4],m[1]*x+m[3]*y+m[5]],project=(p,[x,y])=>[p[0]*x+p[2],p[1]*y+p[3]];
const projections=[measurePrivateBootView({w:390,h:844,dpr:2}).view.projection,measurePrivateBootView({w:1920,h:1080,dpr:1}).view.projection,[m,m,0,0],[m,m,.9987,-.388],[m,m*.91,-.491,.501],[.17,.2,.759,-.9]];
let maxPixels=0,maxParts=0,maxW=0,maxH=0,checked=0,operations=0;
function trace(g,p,rect){
 const [x,y]=rect;g.lineCap="butt";g.lineJoin="miter";g.save();g.transform(p[0],0,0,p[1],p[2]-x,p[3]-y);g.translate(349,526);return g;
}
function paintWitness(q,p){
 const r=createNativeVectorRecorder(),ops=[];let lastRect=null;
 const g=new Proxy(r,{get(o,k){
  if(k==="setTransform")return (...a)=>{ops.push(["transform",a]);o.transform(...a);};
  if(k==="rect")return (...a)=>{lastRect=a;return o.rect(...a);};
  if(k==="clip")return ()=>ops.push(["clip",lastRect]);
  if(k==="clearRect")return (...a)=>ops.push(["clear",a]);
  return o[k];
 },set(o,k,v){ops.push(["set",k,v]);o[k]=v;return true;}});
 assert(paintFrogRasterDiagnostic(g,q,{Path:createNativePath}));
 const ref=trace(createNativeVectorRecorder(),p,q.rect);drawPondFrogFlight(ref,q.phase,{...worldPaintHelpers(ref),Path:createNativePath});ref.restore();
 assert.deepEqual(r.finish(),ref.finish());assert.deepEqual(ops.filter(x=>x[0]==="clip"),[["clip",[...FROG_PROJECTED_RASTER_RESERVE]],["clip",[...FROG_BOX]]]);assert.deepEqual(ops.filter(x=>x[0]==="clear"),[["clear",[...FROG_PROJECTED_RASTER_RESERVE]]]);assert(ops.some(x=>x[0]==="set"&&x[1]==="globalCompositeOperation"&&x[2]==="source-over"));operations++;
}
const times=[...Array.from({length:1280},(_,i)=>i/1000),.12-Number.EPSILON,.12,.12+Number.EPSILON,.7-Number.EPSILON,.7,.7+Number.EPSILON,.7+.58*.18-Number.EPSILON,.7+.58*.18,.7+.58*.18+Number.EPSILON,.7+.58/1.65,1.28-Number.EPSILON];
for(const p of projections)for(const phase of times){
 const q=planFrogProjectedSupport(phase,p);checked++;assert(q.pixels<=FROG_PROJECTED_RASTER_MAX);maxPixels=Math.max(maxPixels,q.pixels);maxParts=Math.max(maxParts,q.parts.length);if(q.rect){maxW=Math.max(maxW,q.rect[2]);maxH=Math.max(maxH,q.rect[3]);assert(q.rect[2]<=66&&q.rect[3]<=38);}
 const cover=new Set();for(const [x,y,w,h] of q.parts){assert([x,y,w,h].every(Number.isSafeInteger)&&w>0&&h>0);for(let j=y;j<y+h;j++)for(let i=x;i<x+w;i++){const k=i+","+j;assert(!cover.has(k),"overlapping sparse pixels");cover.add(k);}}
 assert.equal(cover.size,q.pixels);assert.equal(q.bytes,q.pixels*4);
 const original=recordFrogFlight(phase);
 function covered(v){assert(cover.has(Math.floor(v[0])+","+Math.floor(v[1])),JSON.stringify({phase,p,v,q}));}
 function check(x,y,c,stroke=0){const v=project(p,point(c.matrix,[x,y])),dx=1.99+stroke*p[0]/2,dy=1.99+stroke*p[1]/2;for(const a of [-dx,0,dx])for(const b of [-dy,0,dy])covered([v[0]+a,v[1]+b]);}
 for(const c of original){
  if(c.kind==="native-vector-path"){const pts=c.paint==="fill"?parseNativeClipPath(c.svg)[0].map(e=>e.from):frogButtMiterOutline(c.ops.map(z=>z.args),c.lineWidth);for(const [x,y] of pts)check(x,y,c);}
  else {const [x,y,w,h]=c.rect;if(c.shape==="rect"){for(const [u,v] of [[x,y],[x+w,y],[x,y+h],[x+w,y+h]])check(u,v,c);}
   else for(let j=0;j<24;j++){const angle=j*Math.PI/12;check(x+w/2+w/2*Math.cos(angle),y+h/2+h/2*Math.sin(angle),c,c.stroke);}
  }
 }
 if(q.rect&&(phase===0||phase===.12||phase===.7||phase===.9||phase===1.1))paintWitness(q,p);
}
const idle=planFrogProjectedSupport(null,projections[0]),g={};assert.equal(idle.pixels,0);assert.equal(paintFrogRasterDiagnostic(g,idle,{Path:createNativePath}),false);assert.throws(()=>paintFrogRasterDiagnostic(g,{...idle},{Path:createNativePath}),/foreign/);assert.throws(()=>planFrogProjectedSupport(.2,[m+.001,m,0,0]),/projection exceeds/);
console.log(JSON.stringify({sourceOnly:true,checked,operations,maxPixels,maxParts,maxW,maxH,analyticPixels:1458,aggregatePixels:19987,borrowHeld:true,actualGL:false,physicalFPS:false}));
