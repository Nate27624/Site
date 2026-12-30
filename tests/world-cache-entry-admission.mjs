import assert from "node:assert/strict";
import {createViewportPlateCache} from "../labs/world/viewport-plate-cache.js";
const orig=globalThis.OffscreenCanvas;
let allocations=0,copies=0,closed=0;
class FakeCanvas {
 constructor(w,h){allocations++;this.width=w;this.height=h}
 getContext(){return {setTransform(){},drawImage(){copies++}}}
 transferToImageBitmap(){return {close(){closed++}}}
}
try{
 globalThis.OffscreenCanvas=FakeCanvas;
 const cache=createViewportPlateCache({enabled:true,maxEntryPixels:100,maxPixels:1000});
 const ctx={drawImage(){},setTransform(){}},m=[1,1,0,0],view=[80,80];
 const large={},small={};
 assert.equal(cache.draw(ctx,large,[0,0,20,20],m,view,null),null);
 assert.equal(cache.draw(ctx,large,[0,0,20,20],m,view,null),null);
 assert.equal(allocations,0,"Rejected plate must never build or defer an allocation");
 assert.ok(cache.draw(ctx,small,[0,0,4,4],m,view,null));
 assert.equal(allocations,1);assert.equal(copies,1);
 assert.ok(cache.draw(ctx,small,[0,0,4,4],m,view,null));
 assert.equal(allocations,1,"Retained plate builds once");
 assert.equal(cache.snapshot().count,1);
 cache.reset();assert.equal(closed,1);assert.equal(cache.snapshot().count,0);
 assert.equal(cache.draw(ctx,large,[0,0,20,20],m,view,null),null);
 assert.equal(allocations,1,"Rejected plate remains rejected after reset at same geometry");
}finally{if(orig===undefined)delete globalThis.OffscreenCanvas;else globalThis.OffscreenCanvas=orig}
console.log("Viewport cache-entry admission tests pass");
