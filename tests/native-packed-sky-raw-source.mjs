import assert from "node:assert/strict";
import {readFile} from "node:fs/promises";
import {createNativeAssetRegistry} from "../labs/world/native-asset-registry.js";
import {PACKED_SKY_RAW as R,consumePackedSkySource,createPackedSkyRowSink} from "../labs/world/native-packed-sky-raw-source.js";
export async function runPackedSkyRawTests({manifest,sky,payload}){
 const opts={fixture:{id:"packed-yuv-sky-source-lease",inputKeys:["sky"]},capabilities:["sprite"]};
 const stage="http://127.0.0.1/stage/",manifestPath="frozen-art-manifest.json",skyPath="assets/layered/sky.webp";
 let decodes=0;const prior=globalThis.createImageBitmap;globalThis.createImageBitmap=()=>{decodes++;throw Error("RGBA decode forbidden for typed RAW fixture");};
 function make(p=payload,extra={}){
  return createNativeAssetRegistry({stageRoot:stage,manifestURL:manifestPath,privatePackedSkySourceProbe:true,visibilityTarget:new EventTarget(),hidden:()=>false,fetchBytes:async url=>{
   const path=url.slice(stage.length);if(path===manifestPath)return manifest;if(path===skyPath)return sky;if(path===R.path)return p;throw Error("unexpected asset "+path);
  },...extra});
 }
 try{
  const reg=make(),assets=await reg.load(opts);assert.equal(assets.snapshot().decoded,0);assert.equal(assets.snapshot().uploaded,false);assert.equal(assets.rawSkySnapshot().rawBytes,R.rawBytes);assert.equal(assets.textureSizes.sky[0],1344);
  assert.throws(()=>consumePackedSkySource({},()=>true));let escaped;
  assert(consumePackedSkySource(assets.rawSkySource,(raw,meta)=>{assert.equal(meta,R);assert.equal(raw.length,4064256);assert.deepEqual([...raw.slice(0,16)],[40,153,119,255,40,153,119,255,40,153,119,255,40,153,119,255]);assert.deepEqual([...raw.slice(-4)],[117,0,0,255]);escaped=raw;return true;}));
  assert.equal(assets.rawSkySnapshot().rawBytes,0);assert.equal(assets.rawSkySnapshot().consumed,true);assert(escaped.every(x=>x===0));assert.throws(()=>consumePackedSkySource(assets.rawSkySource,()=>true));reg.dispose();await reg.drainRawSky();
  const parked=make(),unconsumed=await parked.load(opts);parked.dispose();await parked.drainRawSky();assert.equal(unconsumed.rawSkySnapshot().rawBytes,0);assert.throws(()=>consumePackedSkySource(unconsumed.rawSkySource,()=>true));
  const refused=make(),noUpload=await refused.load(opts);assert.throws(()=>noUpload.upload(()=>{throw Error("must not touch a backend");}),/RAW sky source-only fixture has no upload/);assert.equal(noUpload.rawSkySnapshot().rawBytes,0);
  const asyncReg=make(),asyncAssets=await asyncReg.load(opts);let asyncBytes;assert.throws(()=>consumePackedSkySource(asyncAssets.rawSkySource,b=>{asyncBytes=b;return Promise.resolve(true);}),/synchronously/);assert(asyncBytes.every(x=>x===0));asyncReg.dispose();
  for(const bad of [payload.subarray(0,-1),Uint8Array.from([...payload,0]),(()=>{const p=Uint8Array.from(payload);p[100]^=1;return p;})()]){
   const badReg=make(bad);await assert.rejects(badReg.load(opts),/sidecar length\/hash/);await badReg.drainRawSky();
  }
  let release,entered;const pendingEntered=new Promise(r=>{entered=r;});
  const pending=make(payload,{fetchBytes:async url=>{
   const path=url.slice(stage.length);if(path===manifestPath)return manifest;if(path===skyPath)return sky;if(path===R.path){entered();return await new Promise(r=>{release=r;});}throw Error("unexpected");
  }});
  const loading=pending.load(opts);await pendingEntered;pending.dispose();let drained=false;const drain=pending.drainRawSky().then(()=>{drained=true;});await Promise.resolve();assert.equal(drained,false);release(payload);await assert.rejects(loading,/blocked/);await drain;assert(drained);
  const overflow=createPackedSkyRowSink();try{assert.throws(()=>overflow.append(new Uint8Array(R.planeBytes+1)),/overflow/);}finally{overflow.discard();}
  const truncated=createPackedSkyRowSink();try{truncated.append(new Uint8Array(1));assert.throws(()=>truncated.finish(),/truncation/);}finally{truncated.discard();}
  const wrong=make();await assert.rejects(wrong.load({fixture:{id:"other",inputKeys:["sky"]},capabilities:["sprite"]}),/source-only fixture/);
  assert.equal(decodes,0);console.log("PASS real registry RAW-only source fixture: exact payload+hash, synchronous one-shot lease, zeroed retirement, no image decode/upload, truncation/corruption/trailing/overflow, cancel/drain.");
 }finally{globalThis.createImageBitmap=prior;}
}
if(process.argv[2])await runPackedSkyRawTests({manifest:new Uint8Array(await readFile(process.argv[2])),sky:new Uint8Array(await readFile(process.argv[3])),payload:new Uint8Array(await readFile(process.argv[4]))});
