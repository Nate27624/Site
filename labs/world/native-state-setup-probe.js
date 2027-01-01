// Private source setup probe. Counts only the packed backend's exclusive
// sprite program/VAO/VBO operations, not shape/mesh/actor driver work.
// CPU wall buckets are sampled, overlapping with whole draw; not GPU timing.
const counters=["flatFlushes","flatSpriteRecords","flatShapeRecords","flatMeshRecords","spriteRuns","mainProgramBinds","mainVaoBinds","mainVboBinds","sizeLookupInit","sizeLookupDraw","mainUniformWrites","attributeWrites","repeatOffsetRuns","changedOffsetRuns","spriteTextureBinds","spriteBufferUploads","spriteBufferBytes","spriteInstancedDraws","analyticResetBinds","skippedAttributeRuns","forcedAttributeRuns","attributeEnableWrites","attributeDivisorWrites","elementResetWrites","attributeDetachBinds"];
const phases=["pack","flatSetupUpload","otherUpload","runPlan","dispatch","totalDraw"];
export function createNativeStateSetupProbe({sampleEvery=32,now=()=>performance.now(),cacheSpriteSizeUniform=false,cacheSpriteAttributeTuple=false}={}){
 if(!Number.isSafeInteger(sampleEvery)||sampleEvery<1||sampleEvery>1024||typeof now!=="function"||typeof cacheSpriteSizeUniform!=="boolean"||typeof cacheSpriteAttributeTuple!=="boolean")throw Error("Invalid private state setup probe");
 const counts=Object.fromEntries(counters.map(k=>[k,0])),timing=Object.fromEntries(phases.map(k=>[k,{samples:0,totalMs:0,maxMs:0}]));
 let attemptedFrames=0,acceptedFrames=0,abortedFrames=0,sampledFrames=0,invalid=0,timingDisabled=false,frameActive=false,sampling=false,frameAt=null,lastOffset=null;
 function count(key,n=1){counts[key]+=n;}
 // Diagnostic clocks are never authority. A bad/throwing clock disables
 // timing for this backend lifetime, but exact operation counts continue.
 // In particular, finish() runs after the original backend has accepted a
 // frame, and a diagnostic clock failure must not undo that acceptance.
 function disableTiming(){if(!timingDisabled){invalid++;timingDisabled=true;}sampling=false;return null;}
 function safeNow(){try{const t=now();return Number.isFinite(t)&&t>=0?t:disableTiming();}catch{return disableTiming();}}
 function begin(){attemptedFrames++;frameActive=true;sampling=!timingDisabled&&(attemptedFrames-1)%sampleEvery===0;if(sampling)sampledFrames++;frameAt=stamp();}
 function stamp(){return frameActive&&sampling?safeNow():null;}
 function phase(key,start){if(start===null||!sampling||!frameActive)return;const t=safeNow();if(t===null)return;const elapsed=t-start,p=timing[key];if(!Number.isFinite(elapsed)||elapsed<0||!Number.isFinite(p.totalMs+elapsed)){disableTiming();return;}p.samples++;p.totalMs+=elapsed;p.maxMs=Math.max(p.maxMs,elapsed);}
 // The program, VAO, VBO, stride and locations are fixed by the owning
 // packed backend. Offset is the only changing tuple component. This
 // The probe only counts; the backend owns any opt-in actual skip.
 function spriteOffset(start,attributes,stride,wrote=true,forced=false){const offset=start*stride*4;count("spriteRuns");if(lastOffset===offset)count("repeatOffsetRuns");else count("changedOffsetRuns");lastOffset=offset;if(wrote)count("attributeWrites",attributes);else count("skippedAttributeRuns");if(forced)count("forcedAttributeRuns");}
 function finish(ok){if(!frameActive)return;phase("totalDraw",frameAt);if(ok)acceptedFrames++;else abortedFrames++;frameActive=sampling=false;frameAt=null;}
 function snapshot(){return {scope:"Exclusive main packed sprite program/VAO/VBO attempted setup calls; other owners only in aggregate CPU buckets; no physical timing",sampleEvery,cacheSpriteSizeUniform,cacheSpriteAttributeTuple,attemptedFrames,acceptedFrames,abortedFrames,sampledFrames,invalid,timingDisabled,counts:{...counts},cpuSampled:Object.fromEntries(phases.map(k=>[k,{...timing[k]}])),skipAttributeWrites:cacheSpriteAttributeTuple,actualGpuTiming:false};}
 return Object.freeze({count,begin,stamp,phase,spriteOffset,finish,snapshot,cacheSpriteSizeUniform,cacheSpriteAttributeTuple});
}
