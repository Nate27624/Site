import assert from "node:assert/strict";
import {prepareDepthOcclusion,objectLevel,railInFront,activeDepth,sampleAlpha,fillDepthImage,createDepthPainter} from "../labs/world/depth-occlusion.js";
const size=[10,10],box=[100,100,100,100],rear=[543,193,312,90];
const object={id:"workstation",kind:"object",base:box,front:90,planes:[{id:"workstation",size,box,offset:0}]};
const rail={id:"garden-vines",kind:"rail",base:box,segments:[[[100,180],[200,180]]],width:6,height:46,planes:[{id:"garden-vines",size,box,offset:100}]};
const data=new Uint8Array(200).fill(255);data[0]=0;data[1]=78;data[2]=139;data[3]=206;
const meta={version:1,rear,bytes:200,groups:[object,rail]},prepared=prepareDepthOcclusion(meta,data);
for(const alpha of [0,77,78,138,139,205,206,255])assert.equal(objectLevel(alpha),alpha<78?0:alpha<139?1:alpha<206?2:3);
assert.equal(sampleAlpha(prepared.groups[0].planes[0],105,105),0);
assert.equal(sampleAlpha(prepared.groups[0].planes[0],115,105),78);
assert.equal(sampleAlpha(prepared.groups[0].planes[0],110,105),39);
assert.equal(sampleAlpha(prepared.groups[0].planes[0],99,105),0);
assert.equal(activeDepth(prepared,[150,160],1).length,2);
assert.equal(activeDepth(prepared,[150,200],1).length,0);
assert.equal(activeDepth(prepared,[20,20],1).length,0);
assert.equal(railInFront(rail,[150,175],1,rear),true);
assert.equal(railInFront(rail,[150,181],1,rear),false);
assert.equal(railInFront({...rail,segments:[[[550,260],[840,260]]]},[700,250],1,rear),false);
for(const mutation of [
 m=>m.groups[1].id="observatory-rail",m=>m.groups[0].planes[0].offset=1,
 m=>m.groups[1].segments=[],m=>m.bytes++,m=>m.groups.push(m.groups[0]),m=>m.groups[0].front=[[0,0],[0,1]],
]){
 const bad=structuredClone(meta);mutation(bad);assert.throws(()=>prepareDepthOcclusion(bad,data));
}
const p={scaleX:1,scaleY:1,originX:135,originY:130,offsetX:0,offsetY:0,unit:1};
const image={width:10,height:10,data:new Uint8ClampedArray(400)};
let active=activeDepth(prepared,[150,160],1);
assert.equal(fillDepthImage(image,active,[150,160],p).maskedPixels,100);
assert.equal(image.data[3],0,"solid rail fully occludes");
active=active.filter(a=>!a.rail);
assert.equal(fillDepthImage(image,active,[150,160],p).maskedPixels,100);
assert.equal(image.data[3],Math.round(255*.38),"legacy strongest object opacity");
const calls=[],fakeCtx=()=>({
 save(){},restore(){},resetTransform(){},setTransform(...a){calls.push(["transform",...a])},
 createImageData(w,h){calls.push(["allocate",w,h]);return {width:w,height:h,data:new Uint8ClampedArray(w*h*4)}},
 putImageData(...a){calls.push(["write",a[0].width,a[0].height])},
 drawImage(...a){calls.push(["draw",...a])},
 getImageData(){throw Error("No runtime pixel readback allowed");}
});
let allocations=0,canvas;
const painter=createDepthPainter(prepared,()=>{allocations++;const ctx=fakeCtx();return canvas={width:1,height:1,getContext:()=>ctx}});
const view={scaleX:1.3,scaleY:1.3,offsetX:14.7,offsetY:10.2,unit:1},ctx=fakeCtx();
assert.equal(painter.draw(ctx,[10,10],view,()=>assert.fail("empty region")),false);
assert.equal(allocations,0);
assert.equal(painter.draw(ctx,[150,160],view,g=>g.drawImage("avatar")),true);
assert.equal(allocations,1);assert(painter.snapshot().maskedPixels>0);
assert.deepEqual(painter.snapshot().groups,["workstation"]);
assert.deepEqual(painter.snapshot().railIds,["garden-vines"]);
assert(painter.snapshot().scratchPixels<65536);
assert(calls.some(c=>c[0]==="write"));const n=calls.filter(c=>c[0]==="allocate").length;
assert.equal(painter.draw(ctx,[150,160],view,g=>g.drawImage("avatar")),true);
assert.equal(calls.filter(c=>c[0]==="allocate").length,n);
painter.release();assert.equal(canvas.width,1);assert.equal(canvas.height,1);assert.equal(painter.snapshot().scratchPixels,0);
console.log("Native contact lines, rear rail exclusion, bounded alpha-only stencil, lazy scratch, stationary reuse and suspension PASS");
// Check the optimized scanline sampler against independent bilinear
// point sampling over different, fractional source and backing transforms.
const synth=Uint8Array.from({length:200},(_,i)=>(i*17+i%23)%256);
const fractional=structuredClone(meta);
fractional.groups[0].planes[0].box=[101.2,102.1,99.3,97.8];
const fdata=prepareDepthOcclusion(fractional,synth),fpoint=[155,160],factive=activeDepth(fdata,fpoint,1);
const fproj={scaleX:1.4,scaleY:1.5,originX:170,originY:180,offsetX:.7,offsetY:.2,unit:1};
const fimg={width:82,height:88,data:new Uint8ClampedArray(82*88*4)};
fillDepthImage(fimg,factive,fpoint,fproj);
for(let y=0;y<fimg.height;y++)for(let x=0;x<fimg.width;x++){
 const wx=(fproj.originX+x+.5-fproj.offsetX)/fproj.scaleX,wy=(fproj.originY+y+.5-fproj.offsetY)/fproj.scaleY;
 let o=0,r=0;
 for(const a of factive){
  const alpha=sampleAlpha(a.plane,wx,wy)*a.opacity;
  if(a.rail)r+=alpha*(1-r/255);else o+=alpha*(1-o/255);
 }
 assert.equal(fimg.data[(y*fimg.width+x)*4+3],Math.round(255*(1-[0,.20,.43,.62][objectLevel(o)])*(1-r/255)));
}
console.log("Fractional scanline mask matches independent sample formula at every pixel PASS");
// A roll pose is composed of multiple vector components. The alpha-only
// mask must not source-in each tire, glow and body independently.
let multiCount=0;
const multiCalls=[];
const multiCanvas=()=>{multiCount++;const id=multiCount,g={
 save(){},restore(){},resetTransform(){},setTransform(){},
 createImageData(w,h){return {width:w,height:h,data:new Uint8ClampedArray(w*h*4)}},
 putImageData(){multiCalls.push([id,"mask"]);},clearRect(){multiCalls.push([id,"clear"]);},
 drawImage(...a){multiCalls.push([id,"draw",...a]);}
};return {width:1,height:1,getContext:()=>g};};
const multi=createDepthPainter(prepared,multiCanvas);
assert(multi.draw(ctx,[150,160],view,g=>{g.drawImage("wheel");g.drawImage("body");},true));
assert.equal(multiCount,2);
assert.deepEqual(multiCalls.filter(a=>a[0]===2&&a[1]==='draw').map(a=>a[2]),['wheel','body']);
assert.equal(multiCalls.filter(a=>a[0]===1&&a[1]==='draw').length,1);
assert(multi.snapshot().avatarScratchPixels<65536);
multi.release();assert.equal(multi.snapshot().avatarScratchPixels,0);
console.log("Optional alpha stencil composes multi-part avatar once, releases both small scratches: PASS");
// The exact stationary paint key reuses final masked sprite, not only the
// CPU alpha plane. A change in paint key or point must composite again.
let renders=0;const cache=createDepthPainter(prepared,multiCanvas),paint=()=>renders++;
assert(cache.draw(ctx,[150,160],view,paint,true,"poseA"));
assert(cache.draw(ctx,[150,160],view,paint,true,"poseA"));
assert.equal(renders,1);assert.equal(cache.snapshot().compositeReuses,1);
assert(cache.draw(ctx,[150,160],view,paint,true,"poseB"));
assert(cache.draw(ctx,[151,160],view,paint,true,"poseB"));
assert.equal(renders,3);
cache.reset();assert(cache.draw(ctx,[151,160],view,paint,true,"poseB"));assert.equal(renders,4);
cache.release();assert(cache.draw(ctx,[151,160],view,paint,true,"poseB"));assert.equal(renders,5);
console.log("Exact masked draw cache invalidates on pose, contact, reset and hidden release: PASS");
