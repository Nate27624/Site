import assert from "node:assert/strict";
import fs from "node:fs";
import {createHash} from "node:crypto";
import {createPrivateRackVerifiedSourceRegistry,consumePrivateRackSourceLease,PRIVATE_RACK_SOURCE_MANIFEST_SHA,createNativeAssetRegistry} from "../labs/world/native-asset-registry.js";
import {compilePrivateRackSourceFrame} from "../labs/world/native-server-rack-frame-source.js";
import {createNativePath} from "../labs/world/native-vector-recorder.js";
const baseDir="labs/world/art/frozen-c75/",rackDir="labs/world/art/optional-server-rack/",glyphDir="labs/world/art/native-mailbox-glyphs/";
const read=p=>new Uint8Array(fs.readFileSync(p)),hash=b=>createHash("sha256").update(b).digest("hex");
const manifestBytes=read(baseDir+"full-world-manifest.json"),manifest=JSON.parse(new TextDecoder().decode(manifestBytes)),rows=new Map(manifest.files.map(r=>[r.destination,r]));
const rackBytes=read(rackDir+"manifest.json");assert.equal(hash(rackBytes),PRIVATE_RACK_SOURCE_MANIFEST_SHA);
class Doc extends EventTarget {
 hidden=false;listeners=new Set();
 addEventListener(k,f){if(k==="visibilitychange")this.listeners.add(f);super.addEventListener(k,f);}
 removeEventListener(k,f){if(k==="visibilitychange")this.listeners.delete(f);super.removeEventListener(k,f);}
 hide(){this.hidden=true;this.dispatchEvent(new Event("visibilitychange"));}
 createElement(){throw Error("No DOM/Canvas creation in source fixture");}
}
globalThis.Path2D=class{constructor(s){return createNativePath(s);}};
globalThis.createImageBitmap=()=>{throw Error("No decode in rack source registry");};
globalThis.OffscreenCanvas=class{constructor(){throw Error("No OffscreenCanvas in source fixture");}};
let storageWrites=0;
globalThis.localStorage={getItem:()=>null,setItem(){storageWrites++;throw Error("Source-only original UI cannot write");}};
function file(url){
 const u=new URL(url);assert.equal(u.origin,"https://source.invalid");
 const m=u.pathname.match(/^\/(base|rack|glyph)\/(.+)$/);assert.ok(m,url);
 const [,root,path]=m;
 if(root==="rack")return read(rackDir+path);
 if(root==="glyph")return read(glyphDir+path);
 if(path==="frozen-art-manifest.json")return manifestBytes.slice();
 const row=rows.get(path);assert.ok(row,path);return read(row.source);
}
const opts={stageRoot:"https://source.invalid/base/",manifestURL:"frozen-art-manifest.json",rackRoot:"https://source.invalid/rack/",mailboxRoot:"https://source.invalid/glyph/"};
function make(doc,override=null){
 const requests=[];
 const registry=createPrivateRackVerifiedSourceRegistry({...opts,hidden:()=>doc.hidden,visibilityTarget:doc,
  fetchBytes:async(url,{signal})=>{assert(!signal.aborted);requests.push(new URL(url).pathname);const value=file(url);return override?override(url,value,signal):value;}});
 return {registry,requests};
}
const doc=new Doc();globalThis.document=doc;
const good=make(doc),initial=good.registry.snapshot();assert.equal(initial.verified,0);
const token=await good.registry.load();
assert.deepEqual(Object.keys(token),[]);assert(!Object.hasOwn(token,"upload")&&!Object.hasOwn(token,"json"));
const before=good.registry.snapshot();
assert.equal(before.decoded,0);assert.equal(before.uploads,0);assert.equal(before.manifestHashes,3);assert.equal(before.leaseActive,true);
assert.equal(new Set(good.requests).size,good.requests.length,"actual URL dedup");
assert.ok(good.requests.includes("/rack/table-consolidated-2.webp")&&good.requests.includes("/rack/world.json")&&good.requests.includes("/rack/server-rack-hit.bin"));
assert.ok(!good.requests.includes("/base/test/table-consolidated-2.webp"),"no duplicate original full-res plate");
assert.ok(!good.requests.some(p=>p.includes("packed-yuv-sky-rowdelta")),"separate source-only compressed sky verification, no RAW lease");
assert.throws(()=>consumePrivateRackSourceLease({},()=>({})),/Foreign/);
// Exact original room owners and original scheduler source callback; no
// native clock/GL/host injected. Explicit controlled source fixture only.
const report=compilePrivateRackSourceFrame(token,{doc,measurement:{w:1920,h:1080,dpr:1},controlledSchedulerTimestamp:33.333333333333336,wallMs:1798783200000});
assert.equal(report.descriptorOnly,true);assert.equal(report.normalRuntimeReady,false);assert.equal(report.sourceScope.logicalTextureCount,55);assert.equal(report.sourceScope.nominalAtlasPages,2);assert.equal(report.sourceScope.nominalAtlasPixels,17777160);assert.equal(report.sourceScope.cpuMaskBytes,12573);assert.equal(report.commandCap,1505);
assert.equal(report.trace.length,54);assert.equal(report.rackRows.length,12);assert.equal(report.scheduler.callbacks,1);assert.equal(report.scheduler.submitted,0);assert.equal(report.scheduler.simulated,0);assert.equal(report.scheduler.pending,false);
assert.equal(report.initializations,report.originalRooms+1);assert.ok(report.originalRooms>=8);
assert.equal(report.controlledSchedulerTimestamp,33.333333333333336);
assert.equal(report.revision,0);assert.equal(report.sourceClock.t,0);assert.ok(report.commandCount>report.trace.length);
assert.equal(report.trace.find(r=>r.key==="effect:server-rack").count,12);
assert.ok(report.trace.find(r=>r.key==="effect:desk-monitors").count>0&&report.trace.find(r=>r.key==="effect:mountain-screen").count>0);
assert.equal(report.rawPackedSkyQualification,false);assert.equal(report.inputQualified,false);assert.equal(report.releaseGatePass,false);
assert.equal(good.registry.snapshot().closed,true);assert.equal(good.registry.snapshot().retainedByteArrays,0);assert.equal(good.registry.snapshot().leaseActive,false);assert.equal(doc.listeners.size,0);assert.equal(storageWrites,0);
assert.throws(()=>compilePrivateRackSourceFrame(token,{doc,measurement:{w:1920,h:1080,dpr:1},controlledSchedulerTimestamp:0,wallMs:0}),/Foreign/);
await assert.rejects(()=>good.registry.load(),/one-shot/);
// Invalid supplemental manifest, replacement asset, actual hidden before
// lease and during pending read all fail closed. No partial normal target.
const invalidManifest=make(new Doc(),(url,b)=>{if(url.endsWith("/rack/manifest.json"))b[0]^=1;return b;});
await assert.rejects(()=>invalidManifest.registry.load(),/Unpinned/);
assert.equal(invalidManifest.registry.snapshot().closed,true);
const invalidPlate=make(new Doc(),(url,b)=>{if(url.endsWith("/rack/table-consolidated-2.webp"))b[0]^=1;return b;});
await assert.rejects(()=>invalidPlate.registry.load(),/Wrong verified rack asset/);assert.equal(invalidPlate.registry.snapshot().retainedByteArrays,0);
const d3=new Doc(),held=make(d3);const heldToken=await held.registry.load();d3.hide();
assert.equal(held.registry.snapshot().leaseActive,false);assert.throws(()=>consumePrivateRackSourceLease(heldToken,()=>({})),/Foreign/);
const d4=new Doc();let resume,announce;
const entered=new Promise(resolve=>{announce=resolve;});
const delayed=make(d4,(url,b)=>url.endsWith("/rack/world.json")?new Promise(resolve=>{resume=()=>resolve(b);announce();}):b);
const loading=delayed.registry.load();await Promise.race([entered,loading.then(()=>{throw Error("delayed source read did not execute");})]);d4.hide();resume();await assert.rejects(()=>loading,/hidden|retired/);
assert.equal(delayed.registry.snapshot().closed,true);assert.equal(delayed.registry.snapshot().retainedByteArrays,0);
const d5=new Doc(),syncOnly=make(d5),syncToken=await syncOnly.registry.load();
await assert.rejects(async()=>consumePrivateRackSourceLease(syncToken,()=>Promise.resolve({})),/synchronous/);assert.equal(syncOnly.registry.snapshot().retainedByteArrays,0);
const normal=createNativeAssetRegistry({stageRoot:opts.stageRoot,manifestURL:opts.manifestURL,base:opts.stageRoot,visibilityTarget:doc});assert.equal(typeof normal.load,"function");normal.dispose();
console.log(JSON.stringify({sourceOnly:true,verified:before.verified,verifiedBytes:before.verifiedBytes,uniqueURLs:good.requests.length,manifestHashes:before.manifestHashes,logicalTextureCount:report.sourceScope.logicalTextureCount,nominalAtlasPages:report.sourceScope.nominalAtlasPages,nominalAtlasPixels:report.sourceScope.nominalAtlasPixels,extraCpuMaskBytes:report.sourceScope.cpuMaskBytes,selectedSlots:report.trace.length,originalRooms:report.originalRooms,roomInitializations:report.initializations,declaredCapacity:report.declaredCapacity,commandCap:report.commandCap,commandCount:report.commandCount,rackCommands:report.rackRows.length,schedulerCallbacks:report.scheduler.callbacks,schedulerSubmissions:report.scheduler.submitted,physicalDeviceVerified:false,strictRasterQualified:false,actualCadenceQualified:false,inputQualified:false,rawPackedSkyQualification:false,releaseGatePass:false,decoded:before.decoded,uploaded:before.uploads,leaseRetired:true},null,2));
