// Source-only fault injection: exact owner transaction, never actual GPU timing.
import assert from "node:assert/strict";
import {createNativeMonitorRaster} from "../labs/world/native-monitor-raster.js";
import {createNativeTargetOwner} from "../labs/world/gpu-native-target-owner.js";
import {createMonitorNativeController,MONITOR_RASTER_CAPABILITIES} from "../labs/world/native-monitor-provider.js";
globalThis.Path2D=class{constructor(){}};
const ctx=new Proxy({}, {get:(o,k)=>k==="createLinearGradient"?()=>({addColorStop(){}}):()=>{},set:()=>true});
const actor=createMonitorNativeController({monitorMotion:true},{capabilities:MONITOR_RASTER_CAPABILITIES,textureSizes:{deskMonitors:[771,287]},raster:true});
const frame=t=>actor.update({t,reduced:false,visible:true}).commands, first=frame(0), second=frame(.067);
const spec={"desk-monitors-target":{width:514,height:191,raster:true,stencil:false}};
function fixture(mode="ok"){
 let error=0,lost=false,hidden=false,attempts=0,deletes=0,creates=0,restores=0,draws=0,checks=0,lostChecks=0;
 const surfaces=[],flips=[],gl={
  NO_ERROR:0,MAX_TEXTURE_SIZE:1,TEXTURE0:2,TEXTURE_2D:3,RGBA8:4,RGBA:5,UNSIGNED_BYTE:6,UNPACK_PREMULTIPLY_ALPHA_WEBGL:7,UNPACK_FLIP_Y_WEBGL:8,
  getParameter:()=>4096,createShader:()=>({}),shaderSource(){},compileShader(){},getShaderParameter:()=>true,createProgram:()=>({}),attachShader(){},linkProgram(){},deleteShader(){},getProgramParameter:()=>true,createVertexArray:()=>({}),getUniformLocation:()=>({}),useProgram(){},uniform1i(){},deleteVertexArray(){},deleteProgram(){},
  createTexture(){creates++;return{}},deleteTexture(){deletes++},activeTexture(){},bindTexture(){},texImage2D(){if(mode==="allocation-error")error=0x505;},texParameteri(){},
  isContextLost(){lostChecks++;return lost||mode==="lost-before";},getError(){checks++;const code=error;error=0;return code;},
  pixelStorei(p,v){if(p===8)flips.push(v)},
  texSubImage2D(){attempts++;if(mode==="throw-transfer")throw Error("injected transfer exception");if(mode==="upload-error")error=0x502;if(mode==="lost-after")lost=true;},
  bindVertexArray(){},uniform2f(){},uniform4fv(){},uniform1f(){},drawArrays(){draws++}
 };
 const raster=createNativeMonitorRaster(gl,{width:771,height:287},{hidden:()=>hidden,makeCanvas(w,h){const surface={width:w,height:h,getContext:()=>mode==="source-error"?null:ctx};surfaces.push(surface);return surface;},now:()=>performance.now()});
 const owner=createNativeTargetOwner(gl,spec,{hidden:()=>hidden,monitorRaster:raster});
 const prepare=groups=>owner.prepare(groups,{renderLocal(){assert.fail("Monitor must not use local target draws");},restoreParent(){restores++;}});
 const sample=group=>owner.sample(group,[1,1,0,0],960,640);
 return {owner,prepare,sample,surfaces,flips,setMode:v=>mode=v,setHidden:v=>hidden=v,setError:v=>error=v,stats:()=>({attempts,deletes,creates,restores,draws,checks,lostChecks,...owner.snapshot()})};
}
let f=fixture();assert.equal(f.prepare(first),true);let s=f.stats();
assert.deepEqual([s.builds,s.cpuPixelUploads,s.residentPixels,s.attempts,s.checks,s.lostChecks],[1,1,98174,1,2,5]);
assert.equal(s.monitorRaster.cpuGuardCheckMs.samples,3);assert.ok(s.monitorRaster.cpuGuardCheckMs.max>=0);
for(const group of first)f.sample(group);assert.equal(f.prepare(first),true);
assert.deepEqual([f.stats().attempts,f.stats().checks,f.stats().draws],[1,2,3]);
f.setHidden(true);assert.equal(f.prepare(second),false);assert.deepEqual([f.stats().cpuPixelUploads,f.stats().checks,f.stats().residentPixels,f.stats().monitorRaster.sourcePixels],[1,2,0,0]);f.setHidden(false);assert.equal(f.prepare(second),true);
assert.deepEqual([f.stats().builds,f.stats().cpuPixelUploads,f.stats().checks,f.stats().lostChecks],[2,2,4,10]);assert.deepEqual(f.flips,[true,false,true,false]);f.owner.dispose();assert.equal(f.stats().deletes,2);assert.equal(f.stats().monitorRaster.sourcePixels,0);
const success=f.stats(),failures=[];
for(const [mode,diagnostic,expectedAttempts,expectedSource] of [
 ["allocation-error",/HOLD monitor GL preflight: WebGL error 0x505/,0,0],
 ["lost-before",/HOLD monitor GL preflight: context lost/,0,0],
 ["source-error",/HOLD monitor source: Missing monitor canvas context/,0,1],
 ["upload-error",/HOLD monitor GL upload: WebGL error 0x502/,1,1],
 ["lost-after",/HOLD monitor GL upload: context lost/,1,1],
 ["throw-transfer",/HOLD monitor GL upload: injected transfer exception/,1,1]
]){
 const g=fixture(mode);assert.throws(()=>g.prepare(first),diagnostic);const t=g.stats();
 assert.deepEqual([t.builds,t.cpuPixelUploads,t.residentPixels,t.targetCount,t.attempts,t.deletes,t.monitorRaster.sourcePixels,t.monitorRaster.sourceAllocations],[0,0,0,0,expectedAttempts,1,0,expectedSource],mode);
 assert.equal(t.monitorRaster.bytes,0);assert.equal(t.monitorRaster.sourceFailures,mode==="source-error"?1:0);assert.equal(t.monitorRaster.glFailures,mode==="source-error"?0:1);assert.equal(t.restores,1);
 assert.throws(()=>g.sample(first[0]),/revision not prepared/);for(const surface of g.surfaces)assert.deepEqual([surface.width,surface.height],[1,1]);
 if(expectedAttempts)assert.deepEqual(g.flips,[true,false]);
 g.owner.dispose();assert.equal(g.stats().deletes,1);failures.push({mode,diagnostic:t.monitorRaster.lastFailure,attempts:t.attempts,verifiedUploads:t.cpuPixelUploads,checks:t.checks,lostChecks:t.lostChecks});
}
f=fixture();assert.equal(f.prepare(first),true);f.setMode("upload-error");assert.throws(()=>f.prepare(second),/HOLD monitor GL upload/);s=f.stats();
assert.deepEqual([s.builds,s.cpuPixelUploads,s.attempts,s.monitorRaster.bytes,s.targetCount,s.residentPixels,s.monitorRaster.sourcePixels],[1,1,2,392696,0,0,0]);
assert.throws(()=>f.sample(first[0]),/revision not prepared/);assert.throws(()=>f.sample(second[0]),/revision not prepared/);f.owner.dispose();
console.log(JSON.stringify({sourceOnly:true,physicalTiming:false,sourceMockCheckMeasurement:success.monitorRaster.cpuGuardCheckMs,sourceMockTransferMeasurement:success.monitorRaster.cpuUploadCallMs,checksPerAcceptedChangedRevision:2,lostChecksPerAcceptedChangedRevision:5,successfulReusesWithoutChecks:true,hiddenZeroChecks:true,failedRevisionsNeverCommitted:true,oldRevisionUnavailableAfterFailure:true,failures}));
