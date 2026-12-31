// Tests the actual wrapper source in a temporary imported dependency stub.
// Native draw and GL methods are mocked, no actual raster/performance claim.
import assert from "node:assert/strict";
import {mkdtempSync,copyFileSync,writeFileSync,rmSync} from "node:fs";
import {tmpdir} from "node:os";
import {join,resolve} from "node:path";
const root=mkdtempSync(join(tmpdir(),"realm-preview-wrapper-"));
try{
 writeFileSync(join(root,"package.json"),'{"type":"module"}');
 for(const name of ["raw-native-kitchen-preview-backend.js","native-preview-layout.js"])copyFileSync(resolve(process.argv[2]??".",name),join(root,name));
 writeFileSync(join(root,"gpu-packed-backend.js"),"export function createOrderedGpuBackend(){throw Error('test requires injected mock');}");
 writeFileSync(join(root,"raw-native-kitchen-backend.js"),"export function preflightRawKitchen(){return null;}");
 const {createRawKitchenPreviewArm}=await import(join(root,"raw-native-kitchen-preview-backend.js"));
 const {previewLayout}=await import(join(root,"native-preview-layout.js"));
 let hidden=false,lost=false,builds=0,blend=0,uploads=0,calls=[],dimensions=[];
 let w=300,h=150;
 const canvas={get width(){return w},set width(n){w=n;dimensions.push(["w",n])},get height(){return h},set height(n){h=n;dimensions.push(["h",n])}};
 const gl={get drawingBufferWidth(){return w},get drawingBufferHeight(){return h},isContextLost:()=>lost,
  BLEND:1,ONE:2,ONE_MINUS_SRC_ALPHA:3,enable(x){assert.equal(x,1)},blendFunc(a,b){assert.deepEqual([a,b],[2,3]);blend++}};
 const preflight={ok:true,gl,witness:{physicalCandidate:true}};
 const project=[1.206186104263341,1.2053364269141533,198.94293793503476-455,63.8828306264501-246];
 const commands=[{key:"art"}];
 const make=(c,images,sizes,options)=>{
  builds++;uploads+=14;assert.equal(c,canvas);assert.equal(options.preflight(),preflight);
  return {ok:true,draw(cmd,projection,rects){assert.equal(cmd,commands);calls.push({projection:[...projection],rects:structuredClone(rects)});return true},
   snapshot:()=>({uploads,frames:calls.length,allocatedPixels:10095084}),dispose(){}};
 };
 const layout=previewLayout({viewportWidth:900,viewportHeight:760,dpr:1});
 const opts={preflight,width:255,height:273,project,backingWidth:layout.backingWidth,backingHeight:layout.backingHeight,hidden:()=>hidden,make};
 assert.throws(()=>createRawKitchenPreviewArm(canvas,{}, {},{...opts,width:254}),/logical crop/);
 assert.throws(()=>createRawKitchenPreviewArm(canvas,{}, {},{...opts,backingWidth:1000}),/bounded/);
 hidden=true;assert.throws(()=>createRawKitchenPreviewArm(canvas,{}, {},opts),/parked/);hidden=false;
 const raw=createRawKitchenPreviewArm(canvas,{}, {},opts);
 assert.equal(builds,1);assert.equal(uploads,14);
 assert.deepEqual(raw.witness.fullCrop,[255,273]);assert.deepEqual(raw.witness.initialBacking,[434,464]);
 raw.draw(commands);raw.draw(commands);
 assert.deepEqual(calls[0],calls[1]);assert.deepEqual(calls[0].rects,[[0,0,434,464]]);
 const expected=(width,height)=>[project[0]*width/255,project[1]*height/273,project[2]*width/255,project[3]*height/273];
 for(let i=0;i<4;i++)assert(Math.abs(calls[0].projection[i]-expected(434,464)[i])<1e-10);
 assert(!raw.resizeBacking(434,464));assert.equal(dimensions.length,2);
 hidden=true;assert.throws(()=>raw.resizeBacking(573,614),/parked/);hidden=false;
 lost=true;assert.throws(()=>raw.resizeBacking(573,614),/lost/);lost=false;
 assert(raw.resizeBacking(573,614));assert.equal(blend,1);assert.equal(dimensions.length,4);
 raw.draw(commands);assert.deepEqual(calls.at(-1).rects,[[0,0,573,614]]);
 for(let i=0;i<4;i++)assert(Math.abs(calls.at(-1).projection[i]-expected(573,614)[i])<1e-10);
 assert.equal(builds,1);assert.equal(uploads,14);assert.equal(raw.snapshot().backingResizes,1);
 assert.equal(raw.snapshot().drawingBufferWidth,573);assert.equal(raw.snapshot().drawingBufferHeight,614);
 console.log("PASS actual raw preview wrapper bounded backing, affine projection, no texture/renderer rebuild on resize");
}finally{rmSync(root,{recursive:true,force:true});}
