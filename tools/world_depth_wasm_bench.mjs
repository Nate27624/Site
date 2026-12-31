// Exact static c75 authored depth benchmark. No browser or scene changes.
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {createHash} from 'node:crypto';
import {join} from 'node:path';
import {prepareDepthOcclusion,activeDepth,depthScratchRect,fillDepthImage} from '../labs/world/depth-occlusion.js';
const root=process.argv[2],wasmPath=process.argv[3],jsOnly=wasmPath==='--js-only';
assert(root&&wasmPath,'Usage: node tools/world_depth_wasm_bench.mjs <exact stage/test> <depth.wasm|--js-only>');
const hash=b=>createHash('sha256').update(b).digest('hex');
const mapBytes=readFileSync(join(root,'world.json')),alpha=new Uint8Array(readFileSync(join(root,'world-depth-alpha.bin')));
assert.equal(hash(mapBytes),'2e0d8ef969e028270e086a205462d98bf7541941ad2d9bb51c793958a4786aa0');
assert.equal(hash(alpha),'86c5357a47123dcaf132b53c50d663650f62072191b44ccd94bed19064578e25');
const data=prepareDepthOcclusion(JSON.parse(mapBytes).depthOcclusion,alpha);
const init={};let wasm=null;
if(!jsOnly){
 const binary=readFileSync(wasmPath);init.wasmBytes=binary.length;init.wasmSHA=hash(binary);
 const trials=[];
 for(let i=0;i<3;i++){
  let t=performance.now();const module=new WebAssembly.Module(binary);const compile=performance.now()-t;
  t=performance.now();const instance=new WebAssembly.Instance(module,{});const instantiate=performance.now()-t;
  const e=instance.exports;t=performance.now();new Uint8Array(e.memory.buffer,e.alpha_ptr(),alpha.length).set(alpha);const copyAlpha=performance.now()-t;
  trials.push({compile,instantiate,copyAlpha,linearMemoryBytes:e.memory.buffer.byteLength});
  wasm=e;
 }
 init.coldTrialsMs=trials;
}
function projection(W,H,DPR){
 const density=Math.min(DPR,Math.sqrt(21e5/(W*H))),w=Math.floor(W*density),h=Math.floor(H*density),u=Math.min((W-2*Math.min(26,Math.max(8,W*.012)))/1344,H/862);
 return {unit:u,scaleX:w/W*u,scaleY:h/H*u,offsetX:w/W*(W-1344*u)/2,offsetY:h/H*(H-756*u)/2};
}
const ellipse=Array.from({length:480},(_,i)=>{const a=i/480*2*Math.PI;return [672+520*Math.sin(a),378+240*Math.cos(a)]});
const stress=[];
for(const g of data.groups){const [x,y,w,h]=g.base;for(let i=0;i<9;i++)for(let j=0;j<9;j++)stress.push([x+i/8*w,y-20+j/8*(h+40)]);}
const memory=new Map();
function fixtures(positions,p){
 const started=performance.now(),cases=[];
 for(const point of positions){
  const active=activeDepth(data,point,p.unit);
  if(!active.length)continue;
  const [originX,originY,width,height]=depthScratchRect(point,p),key=width+':'+height;
  if(!memory.has(key))memory.set(key,{
   image:{width,height,data:new Uint8ClampedArray(width*height*4)},
   wasmImage:{width,height,data:new Uint8ClampedArray(width*height*4)},
   buf:{object:new Float64Array(width*height),rail:new Float64Array(width*height),i0:new Int32Array(width),i1:new Int32Array(width),weight:new Float64Array(width)}
  });
  cases.push({active,point,p:{...p,originX,originY},scratch:memory.get(key)});
 }
 return {cases,selectionMs:performance.now()-started};
}
function js(c){return fillDepthImage(c.scratch.image,c.active,c.point,c.p,c.scratch.buf);}
function wasmMask(c){
 // Actual runtime would keep JS selection and dynamic puppy callback path.
 if(c.active.some(a=>a.sample))return {fallback:true,result:js(c),image:c.scratch.image};
 const e=wasm,p=c.p,img=c.scratch.wasmImage,descriptors=new Float64Array(e.memory.buffer,e.descriptor_ptr(),c.active.length*9);
 let i=0;
 for(const a of c.active){
  const v=a.plane,[l,t,bw,bh]=v.box;
  descriptors[i++]=v.offset;descriptors[i++]=v.w;descriptors[i++]=v.h;
  descriptors[i++]=l;descriptors[i++]=t;descriptors[i++]=bw;descriptors[i++]=bh;
  descriptors[i++]=a.opacity;descriptors[i++]=a.rail?1:0;
 }
 assert.equal(e.run(img.width,img.height,c.active.length,alpha.length,p.scaleX,p.scaleY,p.originX,p.originY,p.offsetX,p.offsetY,p.unit,...c.point),1);
 // Actual browser ImageData ownership stays JS; copy output at boundary.
 img.data.set(new Uint8Array(e.memory.buffer,e.output_ptr(),img.data.length));
 const m=new Uint32Array(e.memory.buffer,e.meta_ptr(),2);
 return {fallback:false,result:{maskedPixels:m[0],overlap:!!m[1]},image:img};
}
function batch(cases,impl,loops){
 let check=0;const t=performance.now();
 for(let n=0;n<loops;n++)for(const c of cases)check+=impl(c).maskedPixels;
 return {ms:performance.now()-t,check};
}
const results={diagnosticOnly:true,physicalDeviceVerified:false,releaseGatePass:false,alphaBytes:alpha.length,init,rows:[]};
for(const [name,W,H,DPR]of [['desktop',1536,791,2.5],['compact',390,844,3]])for(const [label,positions] of [['ellipse',ellipse],['occluder-stress',stress]]){
 const {cases,selectionMs}=fixtures(positions,projection(W,H,DPR));assert(cases.length);
 const exact=createHash('sha256'),digest=wasm?createHash('sha256'):null;
 let firstJsMs=null,firstWasmMs=null;
 for(const c of cases){
  let t=performance.now();const result=js(c);firstJsMs??=performance.now()-t;
  exact.update(c.scratch.image.data);exact.update(JSON.stringify(result));
  if(wasm){t=performance.now();const other=wasmMask(c);firstWasmMs??=performance.now()-t;
   assert(!other.fallback);assert.deepEqual(other.result,result);assert.deepEqual(other.image.data,c.scratch.image.data);
   digest.update(other.image.data);digest.update(JSON.stringify(other.result));}
 }
 const expected=exact.digest('hex'),actual=digest?.digest('hex');if(wasm)assert.equal(actual,expected);
 // Warm up both engines. Alternate actual matched input/order to avoid
 // comparing cold JS with warm Wasm. Times include descriptor/input/output
 // copying and result metadata in the Wasm arm, not only native kernel.
 const wrapped=c=>wasmMask(c).result;
 batch(cases,js,4);if(wasm)batch(cases,wrapped,4);
 const repeats=8,order=wasm?['js','wasm','wasm','js','wasm','js','js','wasm']:['js','js','js','js'];
 const trials=[];
 for(const arm of order){
  const {ms,check}=batch(cases,arm==='js'?js:wrapped,repeats);
  trials.push({arm,elapsedMs:ms,meanMaskMs:ms/(cases.length*repeats),amortizedMsPerSourcePosition:ms/(positions.length*repeats),check});
 }
 assert(trials.every(x=>x.check===trials[0].check),'timed masks diverged');
 results.rows.push({name,label,sourcePositions:positions.length,active:cases.length,planes:cases.reduce((n,c)=>n+c.active.length,0),maxPlanes:Math.max(...cases.map(c=>c.active.length)),maskSize:[cases[0].scratch.image.width,cases[0].scratch.image.height],sourceSelectionMs:selectionMs,jsDigest:expected,wasmDigest:actual??null,firstJsMs,firstWasmMs,trials});
}
if(wasm){
 // Callback sentinel verifies fallback rather than treating dynamic dog
 // alpha as immutable. No actual dog motion reconstructed by this test.
 const {cases}=fixtures(ellipse,projection(1536,791,2.5));const c=cases[0],dynamic={...c,active:[...c.active,{plane:{box:c.active[0].plane.box},opacity:0.3,rail:false,sample:()=>127}]};
 const r=wasmMask(dynamic);assert(r.fallback);assert.deepEqual(r.result,js(dynamic));results.dynamicCallbackFallbackWitness=true;
}
console.log(JSON.stringify(results,null,2));
