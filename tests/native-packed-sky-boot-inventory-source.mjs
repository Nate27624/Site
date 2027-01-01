import assert from "node:assert/strict";
import {readFile} from "node:fs/promises";
import {createNativeAssetRegistry} from "../labs/world/native-asset-registry.js";
import {measurePrivateBootView} from "../labs/world/native-static-projected-boot.js";
import {PACKED_SKY_RAW as R,readBoundedPackedSkyPayload} from "../labs/world/native-packed-sky-raw-source.js";
const KEYS=["deskCompact","base-consolidated-0","base-0","playerCompact","sky","house-consolidated-1","house-3","orreryAtlas","journalAtlas","blueAtlas","exteriorAtlas","pond-0","sofa-0","pond-1","shelfAtlas","waterfallVeil","waterfallStreaks","mail-glyph-interior-fill","mail-glyph-interior-stroke","mail-door","mailbox","shelfSource","mail-glyph-letter-body-fill","mail-glyph-letter-body-stroke","mail-glyph-letter-fold-fill","mail-glyph-letter-fold-stroke","mail-glyph-flag-fill","mail-glyph-flag-stroke","beanbag","mail-glyph-pole-dark","mail-glyph-pole-light","kitchen-pan-1","kitchen-pan-0","cup-left","kitchen-pan-3","cat","kitchen-pan-2","clockFace","cup-right","mail-glyph-seal","mail-glyph-star","table-consolidated-2","kitchenFridge","orangeAtlas","stool-0","stool-2","stool-1","scopeAtlas","rails-0","coffee-table","table-clean-left","table-clean-right","lilies","branches","deskMonitors"];
const stage="http://127.0.0.1/stage/",manifestPath="frozen-art-manifest.json",skyPath="assets/layered/sky.webp";
const opts={fixture:{id:"packed-yuv-sky-boot-inventory",inputKeys:["worldMap",...KEYS]},capabilities:["sprite"]};
const sha=async b=>Array.from(new Uint8Array(await crypto.subtle.digest("SHA-256",b)),x=>x.toString(16).padStart(2,"0")).join("");
function imageDimensions(bytes){
 const d=new DataView(bytes.buffer,bytes.byteOffset,bytes.byteLength),text=(i,n)=>String.fromCharCode(...bytes.subarray(i,i+n));
 if(bytes[0]===137&&text(1,3)==="PNG"){assert.equal(text(12,4),"IHDR");return [d.getUint32(16),d.getUint32(20)];}
 assert.equal(text(0,4),"RIFF");assert.equal(text(8,4),"WEBP");
 for(let i=12;i+8<=bytes.length;){const key=text(i,4),n=d.getUint32(i+4,true),j=i+8;assert(j+n<=bytes.length);
  if(key==="VP8X")return [1+bytes[j+4]+256*bytes[j+5]+65536*bytes[j+6],1+bytes[j+7]+256*bytes[j+8]+65536*bytes[j+9]];
  if(key==="VP8L"){assert.equal(bytes[j],47);const v=d.getUint32(j+1,true);return [1+(v&16383),1+((v>>>14)&16383)];}
  if(key==="VP8 "){assert.deepEqual([...bytes.subarray(j+3,j+6)],[157,1,42]);return [d.getUint16(j+6,true)&16383,d.getUint16(j+8,true)&16383];}
  i=j+n+(n&1);
 }
 throw Error("No genuine image header");
}
export async function runPackedSkyBootTests({readStage,payload}){
 const origDecode=globalThis.createImageBitmap,origCanvas=globalThis.OffscreenCanvas,origFetch=globalThis.fetch;
 let opened=0,closed=0,skyDecode=0,cacheOpened=0,cacheClosed=0,ordinary=false,previous=null;
 // Source-only ImageBitmap stand-in reads genuine dimensions from exact
 // verified PNG/WebP headers. No fake raw sky bitmap or actual DOM claim.
 globalThis.createImageBitmap=async blob=>{const b=new Uint8Array(await blob.arrayBuffer()),[width,height]=imageDimensions(b);if(await sha(b)===R.sourceSHA256){skyDecode++;assert(ordinary,"RAW sky must not enter DOM decoder");}opened++;let done=false;return {width,height,close(){assert(!done);done=true;closed++;}};};
 globalThis.OffscreenCanvas=class{constructor(w,h){this.width=w;this.height=h;}getContext(){return {setTransform(){},drawImage(){}};}transferToImageBitmap(){cacheOpened++;let done=false;return {width:this.width,height:this.height,close(){assert(!done);done=true;cacheClosed++;}};}};
 globalThis.fetch=async(url,options)=>{assert.equal(url,stage+R.path);assert.equal(options.credentials,"same-origin");return new Response(payload,{headers:{"content-length":String(payload.length)}});};
 const fetchBytes=async url=>{assert(url.startsWith(stage));const b=Uint8Array.from(await readStage(url.slice(stage.length)));if(previous&&!ordinary)previous.fill(0);previous=b;return b;};
 function registry(raw=true){previous=null;return createNativeAssetRegistry({stageRoot:stage,manifestURL:manifestPath,mailboxRoot:"test/mail-glyphs/",privateProjectionBorrow:true,privatePackedSkyBootInventory:raw,hidden:()=>false,visibilityTarget:new EventTarget(),fetchBytes});}
 try{
  assert.equal(KEYS.length,55);const begin=performance.now();
  for(const rawView of [{w:1920,h:1080,dpr:1},{w:390,h:844,dpr:2}]){
   const start=opened,reg=registry(),a=await reg.load(opts);assert.equal(a.snapshot().decoded,54);assert.equal(a.snapshot().uploaded,false);assert.equal(a.rawSkySnapshot().rawBytes,4064256);assert(!("rawSkySource" in a));assert.equal(opened-start,54);
   const view=measurePrivateBootView(rawView).view,p=await a.inspectPackedSkyBootInventory(view);assert(p.sourceOnly&&Object.isFrozen(p)&&Object.isFrozen(p.inventory)&&!p.commit);assert.equal(p.logicalCount,55);assert.equal(p.logicalImages,54);assert.equal(p.rawRows,1);assert.equal(p.atlasPixels,17777160);assert.equal(p.atlasPages,2);assert.equal(p.mode,rawView.w===390?"projected":"linear");assert.equal(p.physicalRows,rawView.w===390?58:55);
   const row=p.inventory.filter(r=>r.kind==="packed-sky-raw");assert.equal(row.length,1);assert.deepEqual(row[0].rect,[2054,721,1344,756]);assert.equal(row[0].page,0);assert.equal(row[0].bytes,4064256);assert.equal(row[0].sha256,R.rawSHA256);assert(!("image" in row[0]));assert.equal(a.rawSkySnapshot().rawBytes,0);assert.equal(opened,closed);assert.equal(cacheOpened,cacheClosed);await reg.drainRawSky();
   await assert.rejects(a.inspectPackedSkyBootInventory(view),/blocked/);
  }
  assert.equal(skyDecode,0);
  const bad=registry(),ba=await bad.load(opts);assert.throws(()=>ba.upload(()=>{throw Error("backend must not be called");}),/no upload/);assert.equal(ba.rawSkySnapshot().rawBytes,0);
  // Bounded Response reader normal, wrong header, overrun, truncation, cancellation.
  const body=new ReadableStream({start(c){c.enqueue(payload.subarray(0,4000));c.enqueue(payload.subarray(4000));c.close();}});const got=await readBoundedPackedSkyPayload(new Response(body),{hidden:()=>false});assert.equal(await sha(got),R.payloadSHA256);
  await assert.rejects(readBoundedPackedSkyPayload(new Response(payload,{headers:{"content-length":"1"}}),{hidden:()=>false}),/content length/);
  await assert.rejects(readBoundedPackedSkyPayload(new Response(payload.subarray(0,-1)),{hidden:()=>false}),/truncated/);
  await assert.rejects(readBoundedPackedSkyPayload(new Response(Uint8Array.from([...payload,0])),{hidden:()=>false}),/overflow/);
  const controller=new AbortController();let canceled=false;const delayed=new ReadableStream({start(c){c.enqueue(payload.subarray(0,1000));},cancel(){canceled=true;}});
  const reading=readBoundedPackedSkyPayload(new Response(delayed),{signal:controller.signal,hidden:()=>false});await Promise.resolve();controller.abort();await assert.rejects(reading,/canceled/);assert(canceled);
  // Actual registry cancellation while its bounded sidecar response is live.
  let beganResponse,canceledResponse=false;const responseEntered=new Promise(r=>{beganResponse=r;});
  globalThis.fetch=async()=>new Response(new ReadableStream({start(c){c.enqueue(payload.subarray(0,1000));beganResponse();},cancel(){canceledResponse=true;}}));
  const pending=registry(),loading=pending.load(opts);await responseEntered;pending.dispose();await assert.rejects(loading,/canceled|blocked/);await pending.drainRawSky();assert(canceledResponse);
  ordinary=true;const normal=registry(false),na=await normal.load({...opts,fixture:{...opts.fixture,id:"ordinary-full55-registry"}});assert.equal(na.snapshot().decoded,55);assert.equal(skyDecode,1);assert(!("inspectPackedSkyBootInventory" in na));normal.dispose();assert.equal(opened,closed);
  console.log("PASS actual full55 source registry/boot inventory: 54 bitmap stand-ins from genuine source headers + one typed RAW row; source-only linear/projected, no DOM/GL claim",performance.now()-begin,"ms total fixture");
 }finally{globalThis.fetch=origFetch;globalThis.createImageBitmap=origDecode;globalThis.OffscreenCanvas=origCanvas;}
}
if(process.argv[2])await runPackedSkyBootTests({readStage:p=>readFile(process.argv[2]+"/"+p),payload:new Uint8Array(await readFile(process.argv[3]))});
