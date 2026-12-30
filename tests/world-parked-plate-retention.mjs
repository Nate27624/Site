import assert from "node:assert/strict";
import {createViewportPlateCache} from "../labs/world/viewport-plate-cache.js";
const prior=globalThis.OffscreenCanvas;
let created=0,closed=0,painted=0,built=[];
const context={setTransform(){},drawImage(){painted++}};
class FakeCanvas {
  constructor(w,h){this.width=w;this.height=h;created++;}
  getContext(){return context;}
  transferToImageBitmap(){let done=false;return {close(){assert(!done,"double bitmap close");done=true;closed++}};}
}
try{
  globalThis.OffscreenCanvas=FakeCanvas;
  const cache=createViewportPlateCache({enabled:true,maxPixels:250,profileBuild:(_,image,pixels)=>built.push([image.src,pixels])});
  const m=[1,1,0,0],viewport=[100,100],a={src:"a"},b={src:"b"},c={src:"c"};
  const draw=(image,w)=>cache.draw(context,image,[0,0,w,w],m,viewport,null);
  assert(draw(a,9));assert.equal(draw(b,14),null);assert(draw(c,5));
  assert.deepEqual(cache.snapshot(),{pixels:136,count:2,maxPixels:250});
  assert.equal(created,2);assert.deepEqual(built,[["a",100],["b",0],["c",36]]);
  const retained=cache.park("geometry",50);
  assert.deepEqual(retained,{pixels:36,count:1,limit:50,retained:[{name:"c",pixels:36}]});
  assert.equal(closed,1);const beforePaint=painted;
  assert.equal(draw(a,9),null);assert.equal(created,2);assert.equal(painted,beforePaint);
  assert.equal(cache.invalidateParked("geometry"),false);
  assert.equal(cache.restore("geometry"),true);
  // B was originally rejected. It must remain denied despite the temporarily
  // smaller retained cache, otherwise it could displace A on first return.
  assert.equal(draw(b,14),null);assert.equal(created,2);
  assert(draw(a,9));assert(draw(c,5));
  assert.deepEqual(cache.snapshot(),{pixels:136,count:2,maxPixels:250});
  assert.equal(created,3);
  assert.deepEqual(cache.park("geometry",110).retained,[{name:"a",pixels:100}]);
  assert.equal(cache.invalidateParked("changed"),true);assert.equal(closed,3);
  assert.deepEqual(cache.snapshot(),{pixels:0,count:0,maxPixels:250});
  assert.equal(cache.restore("changed"),false);
  assert(draw(b,14));assert.equal(cache.snapshot().pixels,225);
  cache.park("changed",250);
  assert.equal(cache.restore("different"),false);assert.equal(closed,4);
  assert.deepEqual(cache.snapshot(),{pixels:0,count:0,maxPixels:250});
  assert(draw(c,5));assert.equal(cache.park("x",0),null);assert.equal(closed,5);
  assert.deepEqual(cache.snapshot(),{pixels:0,count:0,maxPixels:250});
}finally{if(prior===undefined)delete globalThis.OffscreenCanvas;else globalThis.OffscreenCanvas=prior;}
console.log("Parked plate retention: capped whole entries, unchanged projection, hidden no build, denied entries, invalidation, and disposal pass.");
