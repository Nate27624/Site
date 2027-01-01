import assert from "node:assert/strict";
import {recordFixedFrogFlight,planFixedFrogConditionalSupport,FROG_FIXED_SIZE,FROG_FIXED_SCALE} from "../labs/world/native-frog-fixed-raster-source.js";
import {recordFrogFlight,FROG_BOX} from "../labs/world/native-frog-source.js";
import {planFrogProjectedSupport,FROG_MAX_PROJECTION} from "../labs/world/native-frog-projected-raster-source.js";
import {measurePrivateBootView} from "../labs/world/native-static-projected-boot.js";
assert.deepEqual(FROG_FIXED_SIZE,[220,170]);assert.equal(FROG_FIXED_SCALE,2);
const m=FROG_MAX_PROJECTION,d=3+(1.25+.4)*m,a=21*m,b=6.7*m,lateArea=Math.PI*a*b+4*d*(a+b)+4*d*d;
assert(lateArea>1458);assert.equal(Math.ceil((22+2.5)*m)+6,39);assert.equal(Math.ceil((17.9+2.5)*m)+6,34);
const projections=[measurePrivateBootView({w:390,h:844,dpr:2}).view.projection,measurePrivateBootView({w:1920,h:1080,dpr:1}).view.projection,[m,m,0,0],[m,m,.9987,-.388],[m,m,-.491,.501]];
const times=[...Array.from({length:1280},(_,i)=>i/1000),.12-Number.EPSILON,.12,.12+Number.EPSILON,.7-Number.EPSILON,.7,.7+Number.EPSILON,.7+.58*.18-Number.EPSILON,.7+.58*.18,.7+.58*.18+Number.EPSILON,.7+.58/1.65,.7+.58/1.28-Number.EPSILON,1.28-Number.EPSILON];
function cells(parts,max=null){const set=new Set();for(const [x,y,w,h] of parts){assert([x,y,w,h].every(Number.isSafeInteger)&&w>0&&h>0);if(max)assert(x>=0&&y>=0&&x+w<=max[0]&&y+h<=max[1]);for(let j=y;j<y+h;j++)for(let i=x;i<x+w;i++){const k=i+","+j;assert(!set.has(k));set.add(k);}}return set;}
function compare(phase){
 const world=recordFrogFlight(phase),fixed=recordFixedFrogFlight(phase);assert.equal(world.length,fixed.length);
 for(let i=0;i<world.length;i++){
  const a=world[i],b=fixed[i],[A,B,C,D,E,G]=a.matrix,expect=[2*A,2*B,2*C,2*D,2*(E-FROG_BOX[0]),2*(G-FROG_BOX[1])];
  assert(b.matrix.every((v,j)=>Math.abs(v-expect[j])<1e-9));
  const {matrix:ma,quad:qa,...aa}=a,{matrix:mb,quad:qb,...bb}=b;assert.deepEqual(aa,bb);
  if(qa)assert(qb.every((v,j)=>Math.abs(v-2*(qa[j]-FROG_BOX[j%2]))<1e-9));
 }
}
let count=0,max=0,maxDirect=0,maxParts=0,maxSourceW=0,maxSourceH=0,maxSrcPatch=0,exceeded=0,first=null,worst=null,maxW=0,maxH=0;
for(const phase of times)compare(phase);
for(const p of projections)for(const phase of times){
 const q=planFixedFrogConditionalSupport(phase,p),direct=planFrogProjectedSupport(phase,p);assert(q.conditionalBilinear&&!q.exactOriginalCSSColor&&q.sourceOnly);count++;
 const source=cells(q.sourceParts,FROG_FIXED_SIZE),projected=cells(q.parts);assert.equal(source.size,q.sourcePixels);assert.equal(projected.size,q.pixels);assert.equal(q.bytes,q.pixels*4);assert(q.parts.length<=q.partsBound);
 if(q.sourceRect){const [, ,w,h]=q.sourceRect;maxSourceW=Math.max(maxSourceW,w);maxSourceH=Math.max(maxSourceH,h);maxSrcPatch=Math.max(maxSrcPatch,(w+2)*(h+2));}
 if(q.rect){maxW=Math.max(maxW,q.rect[2]);maxH=Math.max(maxH,q.rect[3]);}
 for(const [x,y,w,h] of q.sourceParts){
  // Independent exact source texel-center map: any nearest output center
  // at a part's extreme source texel is covered, including 2px guard.
  for(const [u,v] of [[x+.5,y+.5],[x+w-.5,y+.5],[x+.5,y+h-.5],[x+w-.5,y+h-.5]]){
   const cx=p[0]*(349+u/2)+p[2],cy=p[1]*(526+v/2)+p[3];
   for(const dx of [-1,0,1])for(const dy of [-1,0,1])assert(projected.has((Math.floor(cx)+dx)+","+(Math.floor(cy)+dy)));
  }
 }
 maxDirect=Math.max(maxDirect,direct.pixels);maxParts=Math.max(maxParts,q.parts.length);
 if(q.pixels>max){max=q.pixels;worst={phase,p,rect:q.rect,pixels:q.pixels,directPixels:direct.pixels,parts:q.parts.length};}
 if(!q.fitsExistingCap){exceeded++;if(!first)first={phase,p,rect:q.rect,pixels:q.pixels,directPixels:direct.pixels};}
}
// Exact admitted cap-bound fractional pixel phase (not a measured hardware viewport).
// Use the literal phase just before the original first ring disappears.
const counterPhase=.7+.58*((1-1e-12)/1.28),counterProjection=[m,m,.05,.345];
const counter=planFixedFrogConditionalSupport(counterPhase,counterProjection);
assert.equal(counter.pixels,1472);assert.equal(counter.fitsExistingCap,false);assert.equal(counter.pixels+18529,20001);assert.equal(counter.bytes+18529*4,80004);
const idle=planFixedFrogConditionalSupport(null,projections[0]);assert.equal(idle.pixels,0);assert.equal(idle.sourcePixels,0);
console.log(JSON.stringify({sourceOnly:true,conditionalBilinear:true,exactOriginalCSSColor:false,checked:count,literalPhases:times.length,max,maxDirect,maxParts,analyticMaxRegions:272,maxW,maxH,maxSourceW,maxSourceH,maxSrcPatch,analyticLateArea:lateArea,analyticSinkHeight:39,exceeded,first,worst,counterexample:{phase:counterPhase,projection:counterProjection,pixels:counter.pixels,combined:counter.pixels+18529,rect:counter.rect,parts:counter.parts.length,directPixels:planFrogProjectedSupport(counterPhase,counterProjection).pixels},fitQualified:false,writerHeld:true,actualGL:false,physicalFPS:false}));
