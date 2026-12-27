const assert=require("node:assert/strict");
(async()=>{
 const {coverCrop}=await import("../src/engine/render/scene-v2/opaque-background.js");
 assert.deepEqual(coverCrop(1344,756,1344,756),{x:0,y:0,w:1344,h:756});
 const portrait=coverCrop(1344,756,390,844);
 assert(Math.abs(portrait.w/portrait.h-390/844)<1e-10);
 assert(Math.abs(portrait.x*2+portrait.w-1344)<1e-10);
 assert(Math.abs(portrait.h-756)<1e-10);
 const wide=coverCrop(1344,756,2560,1080);
 assert(Math.abs(wide.w-1344)<1e-10);
 assert(Math.abs(wide.y*2+wide.h-756)<1e-10);
 console.log("Opaque sky crop matches centered cover at all aspect ratios.");
})().catch(e=>{console.error(e);process.exitCode=1;});
