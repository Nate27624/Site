import assert from "node:assert/strict";
import {createViewportPlateCache} from "../labs/world/viewport-plate-cache.js";
const previousCanvas=globalThis.OffscreenCanvas,previousClock=globalThis.performance;
let clock=0,clockReads=0,buildMs=0,allocations=0,closed=0,draws=0;
const ctx={setTransform(){},drawImage(){draws++;}};
class Canvas{
  constructor(){clock+=buildMs;allocations++;}
  getContext(){return ctx;}
  transferToImageBitmap(){let done=false;return {close(){assert(!done);done=true;closed++;}};}
}
function draw(cache,image,pixels,ms){
  // Exact successful whole-entry area with the production bounding function.
  let w=Math.floor(Math.sqrt(pixels));
  while(pixels%w)w--;
  const h=pixels/w;buildMs=ms;
  return cache.draw(ctx,image,[0,0,w-1,h-1],[1,1,0,0],[10000000,10000000],null);
}
const plates=[
 ["sky",2097741,26.9],["base-0",59688,7.2],
 ["base-consolidated",1609000,55.9],["pond-0",155331,5.1],
 ["pond-1",65728,2],["house-consolidated",110678,11.2],
 ["house-3",406072,9.6],["sofa",70848,2.8],
 ["table-consolidated",1114768,25.8],["rails",100156,2.2]
].map(([src,pixels,ms])=>({image:{src},pixels,ms}));
const full=(cache)=>{for(const {image,pixels,ms} of plates)assert(draw(cache,image,pixels,ms));};
try{
 globalThis.OffscreenCanvas=Canvas;
 globalThis.performance={now(){clockReads++;return clock;}};
 const defaultCache=createViewportPlateCache({enabled:true});
 full(defaultCache);assert.equal(clockReads,0,"Default must not measure");
 assert.equal(defaultCache.snapshot().pixels,5790010);
 const old=defaultCache.park("viewport",3000000);
 assert.equal(old.pixels,2940826);
 assert.equal(old.retained[0].name,"sky");
 defaultCache.reset();
 const cost=createViewportPlateCache({enabled:true,costAwarePark:true});
 full(cost);assert.equal(cost.snapshot().pixels,5790010);
 const hitClock=clockReads;full(cost);assert.equal(clockReads,hitClock,"No timing reads for already-built entries");
 const denied={src:"denied"};
 assert.equal(draw(cost,denied,400000,99),null);
 const retained=cost.park("viewport",3000000);
 assert(retained.pixels<=3000000);
 const names=retained.retained.map(r=>r.name);
 assert(names.includes("base-consolidated")&&names.includes("table-consolidated"));
 assert(!names.includes("sky"));
 const snapshot=cost.snapshot(),beforeBuild=allocations,beforeClock=clockReads,beforeDraw=draws;
 for(const {image,pixels,ms} of plates)assert.equal(draw(cost,image,pixels,ms),null);
 assert.equal(allocations,beforeBuild);assert.equal(clockReads,beforeClock);assert.equal(draws,beforeDraw);
 assert.equal(cost.invalidateParked("viewport"),false);assert.equal(cost.restore("viewport"),true);
 assert.equal(draw(cost,denied,400000,99),null);
 full(cost);assert.equal(cost.snapshot().pixels,5790010);
 assert.deepEqual(cost.park("viewport",3000000),retained,"Stable samples select the same cache");
 assert(cost.invalidateParked("changed"));assert.equal(cost.snapshot().pixels,0);
 assert.equal(cost.restore("changed"),false);
 const zero=createViewportPlateCache({enabled:true,costAwarePark:true});
 for(const p of plates)assert(draw(zero,p.image,p.pixels,0));
 assert.deepEqual(zero.park("viewport",3000000),old,"Zero-resolution clock preserves largest-first selection");
 zero.reset();
 // One slow scheduling outlier cannot dominate a substantial measured entry.
 const noisy=createViewportPlateCache({enabled:true,costAwarePark:true});
 for(const p of plates)assert(draw(noisy,p.image,p.pixels,p.image.src==="rails"?10000:p.ms));
 const selection=noisy.park("viewport",3000000);
 assert(selection.pixels<=3000000);
 assert(selection.retained.some(x=>x.name==="base-consolidated"));
 assert(selection.retained.some(x=>x.name==="table-consolidated"));
 noisy.reset();
 // More than fourteen entries trigger bounded greedy instead of exhaustive search.
 const many=createViewportPlateCache({enabled:true,costAwarePark:true});
 const extra=Array.from({length:30},(_,i)=>({src:"small-"+i}));
 for(let i=0;i<extra.length;i++)assert(draw(many,extra[i],100000,i+1));
 const limited=many.park("viewport",1200000);
 assert(limited.pixels<=1200000&&limited.count===12);
 assert(many.restore("viewport"));
 for(let i=0;i<extra.length;i++)assert(draw(many,extra[i],100000,i+1));
 assert.deepEqual(many.park("viewport",1200000),limited);
 many.reset();
 const hold=createViewportPlateCache({enabled:true,costAwarePark:true,holdEvictedOnRestore:true,profileBuild(){holdBuilds++;}});
 let holdBuilds=0;
 full(hold);
 const holdChoice=hold.park("viewport",3000000);
 assert.deepEqual(holdChoice,retained);
 const beforeHoldAlloc=allocations,beforeHoldClock=clockReads,beforeHoldBuild=holdBuilds;
 const unknown={src:"unknown"};
 for(const p of plates)assert.equal(draw(hold,p.image,p.pixels,p.ms),null);
 assert.equal(draw(hold,unknown,100000,10),null);
 assert.equal(hold.restore("viewport"),true);
 for(let i=0;i<120;i++){
   for(const p of plates){
    const actual=draw(hold,p.image,p.pixels,p.ms);
    if(names.includes(p.image.src))assert(actual);
    else assert.equal(actual,null);
   }
   assert.equal(draw(hold,unknown,100000,10),null);
 }
 assert.equal(allocations,beforeHoldAlloc);assert.equal(clockReads,beforeHoldClock);assert.equal(holdBuilds,beforeHoldBuild);
 assert.deepEqual(hold.snapshot(),{pixels:retained.pixels,count:retained.count,maxPixels:6000000});
 assert.deepEqual(hold.park("viewport",3000000),holdChoice);
 assert(hold.restore("viewport"));
 assert.equal(draw(hold,unknown,100000,10),null);
 assert.equal(allocations,beforeHoldAlloc);
 hold.park("viewport",3000000);
 assert(hold.invalidateParked("changed"));assert.equal(hold.snapshot().pixels,0);
 assert.equal(hold.restore("changed"),false);
 full(hold);assert.equal(hold.snapshot().pixels,5790010);hold.reset();
 assert.equal(allocations,closed,"Every bitmap allocated was released exactly once");
 console.log(JSON.stringify({old,retained,selection,allocations,closed,clockReads}));
}finally{
 if(previousCanvas===undefined)delete globalThis.OffscreenCanvas;else globalThis.OffscreenCanvas=previousCanvas;
 globalThis.performance=previousClock;
}
