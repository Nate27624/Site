import assert from "node:assert/strict";
import {activeDepth,fillDepthImage,createDepthPainter} from "../labs/world/depth-occlusion.js";
const data={bytes:16,rear:[500,500,50,50],groups:[
 {id:"lab-bench",kind:"object",base:[0,0,100,100],front:90,planes:[{box:[83,83,4,4],w:4,h:4,alpha:new Uint8Array(16)}]},
 {id:"other-room",kind:"object",base:[0,0,100,100],front:90,planes:[{box:[83,83,4,4],w:4,h:4,alpha:new Uint8Array(16)}]}
]};
let samples=0,prepares=0;const dog={box:[25,20,30,40],key:"phase0",prepare:()=>{prepares++;return ()=>{samples++;return 255;};}};
const point=[50,50],projection={scaleX:1,scaleY:1,offsetX:0,offsetY:0,originX:0,originY:0,unit:1,puppyDepth:dog};
const list=activeDepth(data,point,1,false,false,dog);
assert.equal(list.filter(x=>x.sample).length,1);assert.equal(list.find(x=>x.sample).id,"lab-bench");
assert.equal(activeDepth(data,[55,96],1,false,false,dog).filter(x=>x.sample).length,0);
assert.equal(activeDepth(data,[150,150],1,false,false,dog).filter(x=>x.sample).length,0);assert.equal(prepares,1,"Only real native bench overlap prepares exact alpha");
const image={width:100,height:100,data:new Uint8ClampedArray(100*100*4)};
fillDepthImage(image,list,point,projection);
assert.ok(samples<=30*40&&samples>0);assert.equal(image.data[(30*100+30)*4+3],97);assert.equal(image.data[(5*100+5)*4+3],255);
const scratch=()=>{const g={createImageData:(w,h)=>({width:w,height:h,data:new Uint8ClampedArray(w*h*4)}),resetTransform(){},putImageData(){},save(){},restore(){},setTransform(){},drawImage(){},clearRect(){}};return {width:1,height:1,getContext:()=>g};};
const painter=createDepthPainter(data,scratch);const out={save(){},restore(){},resetTransform(){},drawImage(){},globalAlpha:1};
assert.equal(painter.draw(out,point,projection,()=>{},false,"same"),true);
const s1=painter.snapshot();assert.equal(painter.draw(out,point,projection,()=>{},false,"same"),true);
assert.equal(painter.snapshot().compositeReuses,s1.compositeReuses+1);assert.equal(prepares,2);
dog.key="phase1";assert.equal(painter.draw(out,point,projection,()=>{},false,"same"),true);
assert.equal(painter.snapshot().composites,s1.composites+1);assert.equal(prepares,3);
assert.equal(painter.draw(out,[150,150],projection,()=>{},false,"same"),false);
painter.release();assert.equal(painter.snapshot().scratchPixels,0);
console.log("Dynamic dog depth only native lab-bench front gap/overlap, bounded source sampling, phase-key cache invalidation and release PASS");
