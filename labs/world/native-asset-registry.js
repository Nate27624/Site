import {C75_MANIFEST_SHA,MAIL_GLYPH_MANIFEST_SHA,NATIVE_ASSET_ALIASES,PROVIDER_ASSETS,MAIL_GLYPH_KEYS,NATIVE_PLATES} from "./native-asset-contract.js";
import {PACKED_SKY_RAW,prepareVerifiedPackedSkySource,readBoundedPackedSkyPayload,consumePackedSkySource} from "./native-packed-sky-raw-source.js";
const freeze=Object.freeze;
const own=(o,k)=>Object.hasOwn(o,k);
const fail=(ok,why)=>{if(!ok)throw Error(why);};
const hex=/^[a-f0-9]{64}$/;
const safe=(p)=>typeof p==="string"&&p.length>0&&!p.includes("\\")&&!p.includes(":")&&!/[?#%\s]/.test(p)&&p.split("/").every(x=>x&&x!=="."&&x!=="..");
const unique=(keys,label)=>{fail(Array.isArray(keys)&&keys.every(k=>typeof k==="string"&&k.length)&&new Set(keys).size===keys.length,"Invalid "+label);return keys;};
// The private synchronous factory lends exact verified original bitmaps only
// during this call. The capability cannot be forged from a shape or reused.
const privateBorrows=new WeakMap(),privateSkyShaderLeases=new WeakMap();
export function claimPrivatePackedSkyShaderLease(token){const r=privateSkyShaderLeases.get(token);fail(r&&r.active&&!r.claimed,"Foreign or stale shader sky lease");r.gate();fail(r.owner.snapshot().live&&r.owner.snapshot().rawBytes===PACKED_SKY_RAW.rawBytes,"Missing exact shader RAW owner");r.claimed=true;const check=()=>{fail(r.active&&privateSkyShaderLeases.get(token)===r,"Revoked shader sky lease");r.gate();};return freeze({map:r.map,sizes:r.sizes,assertActive:check,consume:writer=>{check();return consumePackedSkySource(r.owner.token,writer);}});}
export function claimNativeVerifiedPlateBorrow(token,images,sizes,map,{rawSkyInventoryOnly=false,rawSkyTransferOnly=false,rawSkyRuntime=false}={}){
 const r=privateBorrows.get(token);
 fail(r&&r.active&&!r.claimed&&r.images===images&&r.sizes===sizes&&r.map===map&&r.manifestSHA256===C75_MANIFEST_SHA,"Invalid or stale verified plate borrow");
 r.gate();fail(typeof rawSkyInventoryOnly==="boolean"&&rawSkyInventoryOnly===!!r.rawSkyOwner&&typeof rawSkyTransferOnly==="boolean"&&rawSkyTransferOnly===!!r.rawSkyTransfer&&(!rawSkyTransferOnly||rawSkyInventoryOnly)&&rawSkyRuntime===!!r.rawSkyRuntime,"Wrong private RAW borrow mode");
 if(rawSkyInventoryOnly)fail(r.rawSkyOwner.snapshot().live&&r.rawSkyOwner.snapshot().rawBytes===PACKED_SKY_RAW.rawBytes&&!Object.hasOwn(images,"sky")&&sizes.sky?.[0]===1344&&sizes.sky?.[1]===756,"Missing exact registry RAW sky source");
 r.claimed=true;
 const assertActive=()=>{fail(r.active&&r.claimed&&privateBorrows.get(token)===r,"Revoked verified plate borrow");r.gate();if(rawSkyInventoryOnly){const s=r.rawSkyOwner.snapshot();fail(s.live&&s.rawBytes===PACKED_SKY_RAW.rawBytes||rawSkyTransferOnly&&s.consumed&&!s.live&&s.rawBytes===0,"Retired RAW sky borrow");}};
 return freeze({manifestSHA256:r.manifestSHA256,assertActive,...(rawSkyInventoryOnly?{rawSkyInventory:()=>{assertActive();return freeze({type:"packed-sky-raw",width:1344,height:756,bytes:PACKED_SKY_RAW.rawBytes,sha256:PACKED_SKY_RAW.rawSHA256});},...(rawSkyTransferOnly?{consumeRawSky(consumer){assertActive();return consumePackedSkySource(r.rawSkyOwner.token,consumer);}}:{})}:{})});
}
const deepFreeze=(x)=>{if(x&&typeof x==="object"&&!Object.isFrozen(x)){for(const v of Object.values(x))deepFreeze(v);freeze(x);}return x;};
const decodeJSON=(bytes)=>JSON.parse(new TextDecoder("utf-8",{fatal:true}).decode(bytes));
async function sha(bytes){return Array.from(new Uint8Array(await crypto.subtle.digest("SHA-256",bytes)),x=>x.toString(16).padStart(2,"0")).join("");}
function rootURL(s,base){const u=new URL(s,base);fail(["http:","https:"].includes(u.protocol)&&!u.username&&!u.password&&!u.search&&!u.hash&&u.pathname.endsWith("/"),"Invalid native asset root");return u;}
function assetURL(root,p){fail(safe(p),"Invalid native asset path "+p);const u=new URL(p,root);fail(u.origin===root.origin&&u.pathname.startsWith(root.pathname),"Asset escapes stage root");return u;}
// The manifest itself is exact byte-pinned, not mutable trusted metadata.
export async function parseFrozenManifest(bytes,gate=()=>{}){
 gate();fail(await sha(bytes)===C75_MANIFEST_SHA,"Frozen c75 manifest hash");gate();
 const m=decodeJSON(bytes),rows=m.files;
 fail(m.schema==="native-full-world-frozen-art-v1"&&m.id==="c75-full-art-v1"&&Array.isArray(rows)&&rows.length===83,"Wrong frozen manifest schema/inventory");
 const seen=new Set(),hashes=new Set();let total=0;
 for(const r of rows){fail(safe(r.destination)&&!seen.has(r.destination.toLowerCase())&&hex.test(r.sha256)&&Number.isSafeInteger(r.bytes)&&r.bytes>0,"Invalid frozen art row");seen.add(r.destination.toLowerCase());hashes.add(r.sha256);total+=r.bytes;if(r.dimensions)fail(r.dimensions.length===2&&r.dimensions.every(n=>Number.isSafeInteger(n)&&n>0),"Invalid immutable image size");}
 fail(total===10575045&&hashes.size===81&&m.expected.stageBytes===total,"Frozen inventory totals changed");
 return deepFreeze(m);
}
export async function parseMailGlyphManifest(bytes,gate=()=>{}){
 gate();fail(await sha(bytes)===MAIL_GLYPH_MANIFEST_SHA,"Mailbox supplemental manifest hash");gate();
 const m=decodeJSON(bytes),g=m.glyphs;
 fail(m.schema==="native-mailbox-authored-glyphs-v1"&&Object.keys(g).length===12&&MAIL_GLYPH_KEYS.every(k=>own(g,k)),"Wrong mailbox glyph inventory");
 fail(Object.values(g).reduce((n,r)=>n+r.bytes,0)===10849,"Wrong mailbox glyph byte total");
 return deepFreeze(m);
}
function checkKeys(keys,label){unique(keys,label);for(const k of keys)fail(own(NATIVE_ASSET_ALIASES,k),"Unknown native input "+k);return keys;}
function checkBindings(ids,bindings,capabilities,declared){
 for(const id of ids){
  const b=bindings[id];fail(b&&typeof b.emit==="function"&&Number.isSafeInteger(b.maxCommands)&&b.maxCommands>0,"Missing bounded native provider "+id);
  const needs=unique(b.requires,"provider capabilities "+id);fail(needs.length>0,"Empty native capabilities "+id);
  for(const cap of needs)fail(capabilities.has(cap),"Missing native capability "+cap+" for "+id);
  const input=checkKeys(b.assetKeys,"provider asset keys "+id);
  for(const key of PROVIDER_ASSETS[id]??[])fail(input.includes(key),"Missing declared provider asset "+key+" for "+id);
  for(const key of input)declared.add(key);
 }
}
// Full mode fails before any art fetch if even one scene provider/capability is
// missing. Fixture mode must name exact input keys; never upgrade it to full.
export function planNativeAssets(manifest,{fixture=null,effects={},hooks={},capabilities=[]}={}){
 const caps=new Set(unique(capabilities,"native capabilities"));fail(caps.has("sprite"),"Missing native sprite capability");
 const c=manifest.consumer,needed=new Set();
 if(fixture){
  fail(typeof fixture.id==="string"&&fixture.id.length>0,"Explicit fixture id required");
  const declared=checkKeys(fixture.inputKeys,"fixture input keys"),e=unique(fixture.effects??[],"fixture effects"),h=unique(fixture.hooks??[],"fixture hooks");
  for(const id of e)fail(c.requiredEffects.includes(id),"Unrecognized fixture effect "+id);
  for(const id of h)fail(c.requiredHooks.includes(id),"Unrecognized fixture hook "+id);
  checkBindings(e,effects,caps,needed);checkBindings(h,hooks,caps,needed);
  for(const key of needed)fail(declared.includes(key),"Fixture omitted required input "+key);
  return freeze({mode:"fixture",id:fixture.id,inputKeys:freeze([...declared]),fullWorld:false});
 }
 // Validate the actual c75 scene plan's inventory and requested bindings. This
 // is an asset prerequisite, not an assertion that provider rendering works.
 for(const k of ["sky","worldMap","depthBytes",...NATIVE_PLATES])needed.add(k);
 fail(NATIVE_PLATES.length===c.staticPlates.length&&NATIVE_PLATES.every(k=>c.staticPlates.includes(k)),"Plate contract mismatch");
 checkBindings(c.requiredEffects,effects,caps,needed);checkBindings(c.requiredHooks,hooks,caps,needed);
 return freeze({mode:"full",id:"c75",inputKeys:freeze([...needed]),fullWorld:true});
}
function mime(path){return path.endsWith(".webp")?"image/webp":path.endsWith(".png")?"image/png":null;}
const defaultDecode=(bytes,path)=>{const type=mime(path);fail(type,"Unsupported GPU texture "+path);return createImageBitmap(new Blob([bytes],{type}),{premultiplyAlpha:"premultiply",colorSpaceConversion:"default"});};
// No I/O on construction. Caller must supply a separate stage manifest URL;
// the historical art manifest's 83 destinations do not include itself.
// Glyph URLs are relative to the separate supplemental root, never c75.
export function createNativeAssetRegistry({stageRoot,manifestURL,mailboxRoot,fetchBytes=async(url,{signal})=>{
 const r=await fetch(url,{signal,credentials:"same-origin",cache:"force-cache",redirect:"error"});fail(r.ok,"Asset HTTP "+r.status);return new Uint8Array(await r.arrayBuffer());
},decode=defaultDecode,hidden=()=>document.hidden,visibilityTarget=globalThis.document,base=globalThis.location?.href,decodeStrategy="eager",measureBoot=false,privateProjectionBorrow=false,privatePackedSkySourceProbe=false,privatePackedSkyBootInventory=false,privatePackedSkyShaderQualification=false,privatePackedSkyRuntime=false}={}){
 fail(["eager","stream"].includes(decodeStrategy),"Unknown native decode strategy");
 const streaming=decodeStrategy==="stream";
 fail(typeof privatePackedSkySourceProbe==="boolean"&&typeof privatePackedSkyBootInventory==="boolean"&&typeof privatePackedSkyShaderQualification==="boolean"&&typeof privatePackedSkyRuntime==="boolean"&&(!privatePackedSkySourceProbe||!streaming&&decode===defaultDecode&&!privateProjectionBorrow&&!privatePackedSkyBootInventory)&&(!privatePackedSkyBootInventory||!streaming&&decode===defaultDecode&&privateProjectionBorrow)&&(!privatePackedSkyShaderQualification||!streaming&&decode===defaultDecode&&!privateProjectionBorrow&&!privatePackedSkySourceProbe&&!privatePackedSkyBootInventory&&!privatePackedSkyRuntime)&&(!privatePackedSkyRuntime||!streaming&&decode===defaultDecode&&privateProjectionBorrow&&!privatePackedSkySourceProbe&&!privatePackedSkyBootInventory&&!privatePackedSkyShaderQualification),"RAW sky source-only registry mode");
 const rawMode=privatePackedSkySourceProbe||privatePackedSkyBootInventory||privatePackedSkyShaderQualification||privatePackedSkyRuntime;
 fail(typeof privateProjectionBorrow==="boolean"&&(!privateProjectionBorrow||!streaming&&decode===defaultDecode),"Private plate projection requires verified eager default source decode");
 const metrics=streaming||measureBoot?{strategy:decodeStrategy,liveDecodedPixels:0,peakDecodedPixels:0,decodeAwaitMs:0,uploadCallMs:0}:null;
 const now=()=>performance.now();
 const stage=rootURL(stageRoot,base),manifest=new URL(manifestURL,stage);
 fail(manifest.origin===stage.origin&&!manifest.username&&!manifest.password&&!manifest.search&&!manifest.hash,"Manifest root mismatch");
 const glyphRoot=mailboxRoot?rootURL(mailboxRoot,stage):null;
 if(glyphRoot)fail(glyphRoot.origin===stage.origin,"Supplemental root mismatch");
 let begun=false,closed=false,aborted=false,uploading=false,backend=null,controller=null,visibleListener=null;
 let images={},data={},sizes={},counts={verified:0,decoded:0,uploaded:false,manifestHashes:0};
 let rawSkyManifest=null,rawSkyOwner=null,rawSkyPending=null,rawSkyLoad=null,rawSkyInspection=null,rawBootAtlas=null,rawShaderSizes=null;
 const decoded=new Map(),verified=new Map(),retained=new Map();
 function gate(){fail(!closed&&!aborted&&!hidden(),"Native asset activity blocked while hidden or closed");}
 function attach(){
  gate();controller=new AbortController();
  visibleListener=()=>{if(hidden()){aborted=true;dispose();}};
  visibilityTarget?.addEventListener("visibilitychange",visibleListener);
 }
 function detach(){if(visibleListener)visibilityTarget?.removeEventListener("visibilitychange",visibleListener);visibleListener=null;controller=null;}
 function closeImages(){for(const im of decoded.values())im.close?.();decoded.clear();images={};if(metrics)metrics.liveDecodedPixels=[...retained.values()].reduce((n,im)=>n+im.width*im.height,0);}
 function accountDecoded(im){if(!metrics)return;metrics.liveDecodedPixels+=im.width*im.height;metrics.peakDecodedPixels=Math.max(metrics.peakDecodedPixels,metrics.liveDecodedPixels);}
 function dispose(){if(closed)return;closed=true;controller?.abort();rawSkyOwner?.retire();rawSkyManifest?.fill(0);rawSkyManifest=rawBootAtlas=rawShaderSizes=null;if(rawMode)verified.get(assetURL(stage,NATIVE_ASSET_ALIASES.sky.path).href)?.fill(0);detach();closeImages();verified.clear();data={};sizes={};try{backend?.dispose?.();}finally{backend=null;for(const im of retained.values())im.close?.();retained.clear();if(metrics)metrics.liveDecodedPixels=0;}}
 async function get(url){
  gate();const b=await fetchBytes(url.href,{signal:controller.signal});gate();
  fail(b instanceof Uint8Array,"Asset reader must return Uint8Array");return rawMode?Uint8Array.from(b):b;
 }
 async function verifyRow(row,root){
  const url=assetURL(root,row.destination),key=url.href;
  if(verified.has(key))return verified.get(key);
  const b=await get(url);gate();fail(b.byteLength===row.bytes,"Wrong asset byte length "+row.destination);
  fail(await sha(b)===row.sha256,"Wrong asset hash "+row.destination);gate();counts.verified++;verified.set(key,b);return b;
 }
 async function initManifest(){
  const bytes=await get(manifest),m=await parseFrozenManifest(bytes,gate);counts.manifestHashes++;if(rawMode)rawSkyManifest=bytes;
  return m;
 }
 async function loadImpl(options){
  fail(!begun,"Native asset registry is one-shot; create a fresh registry after dispose");begun=true;
  try{
   attach();const m=await initManifest(),plan=planNativeAssets(m,options),rows=new Map(m.files.map(r=>[r.destination,r]));
   if(privatePackedSkySourceProbe)fail(plan.mode==="fixture"&&plan.id==="packed-yuv-sky-source-lease"&&plan.inputKeys.length===1&&plan.inputKeys[0]==="sky"&&options.capabilities.length===1&&options.capabilities[0]==="sprite","RAW sky source-only fixture, no runtime route");
   if(privatePackedSkyBootInventory)fail(plan.mode==="fixture"&&plan.id==="packed-yuv-sky-boot-inventory"&&plan.inputKeys.includes("worldMap")&&plan.inputKeys.includes("sky")&&plan.inputKeys.length===56&&plan.inputKeys.filter(k=>NATIVE_ASSET_ALIASES[k].kind==="texture").length===55,"RAW full55 boot inventory source-only fixture");
   if(privatePackedSkyShaderQualification){fail(plan.mode==="fixture"&&plan.id==="packed-yuv-sky-actual-shader"&&plan.inputKeys.length===2&&plan.inputKeys.includes("worldMap")&&plan.inputKeys.includes("sky")&&options.capabilities.length===1&&options.capabilities[0]==="sprite","Exact private sky shader fixture only");rawShaderSizes=freeze(Object.fromEntries(["sky",...NATIVE_PLATES].map(id=>{const row=rows.get(NATIVE_ASSET_ALIASES[id].path);fail(row?.dimensions?.length===2,"Missing pinned static root dimension");return [id,freeze([...row.dimensions])];})));}
   if(privatePackedSkyRuntime)fail(plan.mode==="fixture"&&plan.id==="c75-kitchen-observatory-desk-mail-ui-assembly-projected-cat-projected-mug-combined-lounge-original-library-decorative-ambient-original-atlas-ordinary-world-pointer-static-tree-locator-monitor-raster-pilot-persistent-screen-held-typed-wii-source-held-native-pond-original-ambient"&&plan.inputKeys.filter(k=>NATIVE_ASSET_ALIASES[k].kind==="texture").length===55,"Exact private full53 RAW source scope");
   let glyph=null;
   if(plan.inputKeys.some(k=>NATIVE_ASSET_ALIASES[k].supplemental)){
    fail(glyphRoot,"Missing mailbox supplemental root");
    glyph=await parseMailGlyphManifest(await get(assetURL(glyphRoot,"manifest.json")),gate);counts.manifestHashes++;
   }
   // Verify all selected input bytes first; never decode partial/mismatched art.
   for(const key of plan.inputKeys){
    gate();const a=NATIVE_ASSET_ALIASES[key];if(a.kind==="glyph-manifest"){data[key]=glyph.glyphs;continue;}
    const row=a.supplemental?{...glyph.glyphs[key],dimensions:glyph.glyphs[key].size,destination:a.path}:rows.get(a.path);
    fail(row,"Unpinned native input "+key);
    const b=await verifyRow(row,a.supplemental?glyphRoot:stage);gate();
    if(a.kind==="json")data[key]=deepFreeze(decodeJSON(b));
    else if(a.kind==="bytes")data[key]=b;
    else {fail(Array.isArray(row.dimensions)&&row.dimensions.length===2,"Unpinned image size "+key);sizes[key]=freeze([...row.dimensions]);}
   }
   if(privatePackedSkyBootInventory||privatePackedSkyRuntime){const {planDenseImmutableTexturePages}=await import("./gpu-dense-immutable-atlas.js");gate();rawBootAtlas=planDenseImmutableTexturePages(sizes,{includeBlossom:true,includeMonitor:true});}
   if(rawMode){
    const source=verified.get(assetURL(stage,NATIVE_ASSET_ALIASES.sky.path).href),url=assetURL(stage,PACKED_SKY_RAW.path),signal=controller.signal;
    let payload=null;try{
     payload=(privatePackedSkyBootInventory||privatePackedSkyShaderQualification||privatePackedSkyRuntime)?await readBoundedPackedSkyPayload(await fetch(url.href,{signal,credentials:"same-origin",cache:"force-cache",redirect:"error"}),{signal,hidden:()=>closed||aborted||hidden()}):await get(url);gate();
     rawSkyPending=prepareVerifiedPackedSkySource({source,manifest:rawSkyManifest,payload,signal,hidden:()=>closed||aborted||hidden()});
     const owner=await rawSkyPending;try{gate();rawSkyOwner=owner;}catch(e){owner.retire();throw e;}
    }finally{payload?.fill(0);source?.fill(0);rawSkyManifest?.fill(0);rawSkyManifest=null;}
   }
   if(!streaming&&!privatePackedSkySourceProbe&&!privatePackedSkyShaderQualification)for(const key of plan.inputKeys){
    const a=NATIVE_ASSET_ALIASES[key];if(a.kind!=="texture"||(privatePackedSkyBootInventory||privatePackedSkyRuntime)&&key==="sky")continue;
    gate();const url=assetURL(a.supplemental?glyphRoot:stage,a.path).href;
    let im=decoded.get(url);
    if(!im){
     const began=metrics?now():0;im=await decode(verified.get(url),a.path);if(metrics)metrics.decodeAwaitMs+=now()-began;
     // Decode may not be cancellable; discard bitmap if the tab hid while
     // outstanding. No next decode, allocation, or upload can begin.
     try{gate();fail(im&&Number.isInteger(im.width)&&Number.isInteger(im.height)&&im.width===sizes[key][0]&&im.height===sizes[key][1],"Decoded asset size mismatch "+key);}
     catch(e){im?.close?.();throw e;}
     decoded.set(url,im);counts.decoded++;accountDecoded(im);
    }
    images[key]=im;
   }
   if(!streaming)verified.clear();gate();
   // Byte masks are read-only by provider contract, not defensive per-frame copies.
   const lookup=(key,kind)=>{fail(plan.inputKeys.includes(key)&&NATIVE_ASSET_ALIASES[key].kind===kind,"Undeclared or wrong type native input "+key);gate();return data[key];};
   // Packed GPU backend's own hidden() guard runs before each texture allocation
   // and upload; factory is synchronous so there is no unchecked async stage.
   function verifyBackend(value){
    fail(value&&typeof value.then!=="function"&&value.ok===true&&typeof value.dispose==="function","GPU upload/preflight failed: "+(value?.reason??"invalid backend"));
    fail(Array.isArray(value.capabilities)&&options.capabilities.every(c=>value.capabilities.includes(c)),"Actual GPU capability mismatch");
   }
   const retainMonitor=options.capabilities.includes("native-monitor-raster");
   fail(!retainMonitor||!streaming&&plan.inputKeys.includes("deskMonitors"),"Monitor raster requires one exact nonstream source");
   function retainTexture(key){gate();fail(uploading&&retainMonitor&&key==="deskMonitors"&&!retained.has(key),"Invalid monitor bitmap ownership");const im=images[key];const byImage=[...decoded].filter(([,v])=>v===im);fail(im&&byImage.length===1&&Object.values(images).filter(v=>v===im).length===1,"Nonunique monitor bitmap");decoded.delete(byImage[0][0]);retained.set(key,im);return im;}
   function upload(factory){
    try{
     gate();fail(!rawMode||privatePackedSkyRuntime,"RAW sky source-only fixture has no upload/renderer");fail(!streaming&&!uploading&&!counts.uploaded&&typeof factory==="function","Native textures already uploaded or streaming required");uploading=true;
     const began=metrics?now():0;
      const borrowedImages=freeze({...images}),borrowedSizes=freeze({...sizes}),token=privateProjectionBorrow?freeze({}):null;
      const record=token?{images:borrowedImages,sizes:borrowedSizes,map:data.worldMap,manifestSHA256:C75_MANIFEST_SHA,active:true,claimed:false,gate,...(privatePackedSkyRuntime?{rawSkyOwner,rawSkyTransfer:true,rawSkyRuntime:true}:{})}:null;
      if(record)privateBorrows.set(token,record);
      try{
       backend=factory({images:borrowedImages,sizes:borrowedSizes,hidden:()=>closed||aborted||hidden(),...(retainMonitor?{retainTexture}:{}),...(token?{verifiedProjectionBorrow:token}:{}) ,...(privatePackedSkyRuntime?{privatePackedSkyRuntime:true}:{})});
       if(record)fail(record.claimed,"Private plate borrow not consumed by synchronous factory");
      }finally{if(record){record.active=false;record.images=null;record.sizes=null;record.map=null;record.gate=null;record.rawSkyOwner=null;privateBorrows.delete(token);}}
      if(metrics)metrics.uploadCallMs+=now()-began;
     verifyBackend(backend);if(privatePackedSkyRuntime)fail(backend.capabilities.includes("native-private-packed-sky-source")&&rawSkyOwner?.snapshot().consumed&&rawSkyOwner.snapshot().rawBytes===0,"Unclaimed private RAW boot sky");fail(!retainMonitor||retained.size===1,"Unclaimed monitor bitmap");
     gate();counts.uploaded=true;closeImages();detach();return backend;
    }catch(e){dispose();throw e;}
   }
   async function uploadStreaming(factory){
    // All selected compressed bytes were verified above. Decoder is never
    // invoked and no GPU owner exists before that prerequisite succeeds.
    try{
     gate();fail(streaming&&!uploading&&!counts.uploaded&&typeof factory==="function","Native streaming upload unavailable or already started");uploading=true;
     const groups=new Map();
     for(const key of plan.inputKeys){
      const a=NATIVE_ASSET_ALIASES[key];if(a.kind!=="texture")continue;
      const url=assetURL(a.supplemental?glyphRoot:stage,a.path).href;
      if(!groups.has(url))groups.set(url,{path:a.path,keys:[]});groups.get(url).keys.push(key);
      fail(verified.has(url),"Missing previously verified native source "+key);
     }
     const began=now();backend=factory({images:freeze({}),sizes:freeze({...sizes}),hidden:()=>closed||aborted||hidden(),deferTextureUploads:true});metrics.uploadCallMs+=now()-began;
     verifyBackend(backend);
     fail(typeof backend.uploadSource==="function"&&typeof backend.finishTextureUpload==="function","Native backend lacks transactional texture upload");
     for(const [url,row] of groups){
      gate();let im=null,accounted=false;
      const began=now();
      try{
       im=await decode(verified.get(url),row.path);metrics.decodeAwaitMs+=now()-began;
       gate();fail(im&&Number.isInteger(im.width)&&Number.isInteger(im.height)&&row.keys.every(k=>im.width===sizes[k][0]&&im.height===sizes[k][1]),"Decoded asset size mismatch "+row.keys[0]);
       counts.decoded++;accountDecoded(im);accounted=true;
       for(const key of row.keys){
        gate();const t=now();fail(backend.uploadSource(key,im)===true,"Native streaming texture upload rejected "+key);metrics.uploadCallMs+=now()-t;
       }
      }finally{
       im?.close?.();if(accounted)metrics.liveDecodedPixels=0;
      }
      verified.delete(url);
     }
     gate();const t=now();fail(backend.finishTextureUpload()===true,"Incomplete native texture commit");metrics.uploadCallMs+=now()-t;
     gate();counts.uploaded=true;verified.clear();detach();return backend;
    }catch(e){dispose();throw e;}
   }
   async function inspectPackedSkyBootInventoryImpl(view,transfer=null){
    try{
     gate();fail(privatePackedSkyBootInventory&&!uploading&&!counts.uploaded&&rawSkyOwner?.snapshot().live&&Object.keys(images).length===54&&Object.keys(sizes).length===55&&!own(images,"sky"),"Missing actual private full55 RAW source inventory");uploading=true;
     // Lazy imports only for this source-only fixture. No caller factory/token
     // or RAW bytes: actual original boot preparation is the sole consumer.
     const {preparePrivateBootProjection}=await import("./native-static-projected-boot.js");const writerModule=transfer?await import("./gpu-packed-raw-sky-boot-probe.js"):null;gate();
     const borrowedImages=freeze({...images}),borrowedSizes=freeze({...sizes}),atlas=rawBootAtlas,token=freeze({}),record={images:borrowedImages,sizes:borrowedSizes,map:data.worldMap,manifestSHA256:C75_MANIFEST_SHA,active:true,claimed:false,gate,rawSkyOwner,rawSkyTransfer:!!transfer};privateBorrows.set(token,record);
     try{const hiddenGate=()=>closed||aborted||hidden(),writer=transfer?writerModule.createHeldPackedSkyBootWriter({gl:transfer.gl,atlas,view,commands:transfer.commands,hidden:hiddenGate}):null;const result=preparePrivateBootProjection({map:data.worldMap,atlas,view,images:borrowedImages,sizes:borrowedSizes,borrowToken:token,hidden:hiddenGate,includeMonitor:true,allowLinear:true,rawSkyInventoryOnly:true,rawSkyTransferOnly:!!transfer,rawSkyWriter:writer});fail(record.claimed&&result?.sourceOnly===true&&typeof result.then!=="function","Private RAW inventory must be synchronous source-only");gate();return result;}
     finally{record.active=false;record.images=record.sizes=record.map=record.gate=record.rawSkyOwner=null;privateBorrows.delete(token);}
    }finally{dispose();}
   }
   async function qualifyPackedSkyShaderImpl(softwareCorrectness){
    try{gate();fail(privatePackedSkyShaderQualification&&!uploading&&typeof softwareCorrectness==="boolean"&&rawSkyOwner?.snapshot().live&&Object.keys(images).length===0,"Private shader fixture unavailable");uploading=true;
     const {runPrivatePackedSkyShader}=await import("./native-packed-sky-actual-shader.js");gate();const token=freeze({}),record={active:true,claimed:false,gate,owner:rawSkyOwner,map:data.worldMap,sizes:rawShaderSizes};privateSkyShaderLeases.set(token,record);
     try{const result=runPrivatePackedSkyShader(token,{softwareCorrectness});fail(record.claimed&&result?.skyOnly===true&&typeof result.then!=="function","Private shader lease not synchronously claimed");gate();return result;}
     finally{record.active=false;record.owner=record.map=record.sizes=record.gate=null;privateSkyShaderLeases.delete(token);}
    }finally{dispose();}
   }
   return freeze({...(privatePackedSkyRuntime?{privatePackedSkyRuntime:true,rawSkySnapshot:rawSkyOwner.snapshot}:{}),...(privatePackedSkyShaderQualification?{qualifyPackedSkyShader:softwareCorrectness=>{const p=qualifyPackedSkyShaderImpl(softwareCorrectness);rawSkyInspection??=p;return p;},rawSkySnapshot:rawSkyOwner.snapshot}:{}),...(privatePackedSkySourceProbe?{rawSkySource:rawSkyOwner.token,rawSkySnapshot:rawSkyOwner.snapshot}:{}),...(privatePackedSkyBootInventory?{inspectPackedSkyBootInventory:view=>{const p=inspectPackedSkyBootInventoryImpl(view);rawSkyInspection??=p;return p;},inspectPackedSkyBootTransfer:(view,gl,commands)=>{const p=inspectPackedSkyBootInventoryImpl(view,{gl,commands});rawSkyInspection??=p;return p;},rawSkySnapshot:rawSkyOwner.snapshot}:{}),plan,textureSizes:freeze({...sizes}),json:key=>lookup(key,"json"),bytes:key=>lookup(key,"bytes"),glyphManifest:key=>lookup(key,"glyph-manifest"),upload,...(streaming?{uploadStreaming}:{}),dispose,snapshot:()=>freeze({...counts,closed,fullWorld:plan.fullWorld,releaseQualified:false,...(retainMonitor?{retainedBitmaps:retained.size,retainedBitmapPixels:[...retained.values()].reduce((n,im)=>n+im.width*im.height,0)}:{}),...(metrics?{bootMetrics:freeze({...metrics})}:{})})});
  }catch(e){dispose();throw e;}
 }
 // Explicit audit-only entry; all 83 destinations are byte verified, no image
 // decoding or GPU allocations. Never used by fixture or runtime startup.
 async function auditFrozen(){
  fail(!begun,"Native asset registry is one-shot");begun=true;
  try{attach();const m=await initManifest();for(const row of m.files){await verifyRow(row,stage);verified.clear();}return freeze({...counts,paths:m.files.length,decoded:0,releaseQualified:false});}
  finally{dispose();}
 }
 return freeze({load:rawMode?options=>{const p=loadImpl(options);rawSkyLoad??=p;return p;}:loadImpl,auditFrozen,dispose,...(rawMode?{drainRawSky:()=>Promise.all([rawSkyLoad?.then(()=>{},()=>{}),rawSkyInspection?.then(()=>{},()=>{})]).then(()=>{})}:{})});
}



// Explicit source-only rack registry, deliberately DISJOINT from normal
// eager/RAW/borrow modes above. It reuses canonical manifest/asset planning
// and actual byte verification, but never decodes, uploads or issues a
// normal runtime asset handle. No world render route consumes this token.
const privateRackSourceLeases=new WeakMap();
export const PRIVATE_RACK_SOURCE_MANIFEST_SHA="07e17f24a3dcfbe1772f59fbb937f0e6079c1adc51731506a24edd0ced50f5b5";
const PRIVATE_RACK_FIXTURE="c75-kitchen-observatory-desk-mail-ui-assembly-projected-cat-projected-mug-combined-lounge-original-library-decorative-ambient-original-atlas-ordinary-world-pointer-static-tree-locator-monitor-raster-pilot-persistent-screen-held-typed-wii-source-held-native-pond-original-ambient";
const privateRackRows=freeze({
 "world.json":freeze({destination:"test/world.json",bytes:131934,sha256:"47f0def69892a18a932815cbc95a3f87143fb358b96663e7fad74ce8a80bb879",oldSHA256:"2e0d8ef969e028270e086a205462d98bf7541941ad2d9bb51c793958a4786aa0"}),
 "table-consolidated-2.webp":freeze({destination:"test/table-consolidated-2.webp",bytes:594260,sha256:"2249e092ca03b3de40c211508702c6f277846f5b69393fd2e7d59d6d130fa46c",oldSHA256:"7ce457cd2820383513842c34cdf34fd3faf6e18e0c05f60f4d81394563efd425",dimensions:freeze([1793,957])}),
 "server-rack-hit.bin":freeze({destination:"test/server-rack-hit.bin",bytes:12573,sha256:"0ccc8b6fba771a7adb901e7aa16b816aaf575a51580c03861337674a8541f140",dimensions:freeze([99,127])})
});
export function consumePrivateRackSourceLease(token,consume){
 const r=privateRackSourceLeases.get(token);
 fail(r&&r.active()&&!r.claimed&&typeof consume==="function","Foreign/reused/revoked rack source-only lease");
 r.claimed=true;
 try{
  r.gate();const value=consume(r.payload);
  fail(value&&typeof value.then!=="function","Rack source lease consumer must be synchronous");
  r.gate();return value;
 }finally{r.dispose();}
}
const sameJSON=(a,b)=>JSON.stringify(a)===JSON.stringify(b);
const sourceBindings=table=>freeze(Object.fromEntries(Object.entries(table).map(([id,b])=>[id,freeze({...b,emit(frame,slot){
 const row=frame.rooms[b.owner]?.slots?.[slot.key];fail(row,"Missing actual rack fixture room emission "+slot.key);return row;
}})])));
export function createPrivateRackVerifiedSourceRegistry({stageRoot,manifestURL,rackRoot,mailboxRoot,base=globalThis.location?.href,
 fetchBytes=async(url,{signal})=>{const r=await fetch(url,{signal,credentials:"same-origin",cache:"force-cache",redirect:"error"});fail(r.ok,"Rack source asset HTTP "+r.status);return new Uint8Array(await r.arrayBuffer());},
 hidden=()=>document.hidden,visibilityTarget=globalThis.document}={}){
 const stage=rootURL(stageRoot,base),manifest=new URL(manifestURL,stage),rack=rootURL(rackRoot,stage),glyph=rootURL(mailboxRoot,stage);
 fail(manifest.href===assetURL(stage,"frozen-art-manifest.json").href&&rack.origin===stage.origin&&glyph.origin===stage.origin&&new Set([stage.href,rack.href,glyph.href]).size===3,"Rack source-only same-origin exact roots required");
 let begun=false,closed=false,controller=null,listener=null,token=null;
 const privateBytes=new Set(),memo=new Map();let counts={verified:0,verifiedBytes:0,manifestHashes:0,decoded:0,uploads:0};
 function gate(){fail(!closed&&!hidden()&&controller&&!controller.signal.aborted,"Rack source-only registry hidden/retired");}
 function dispose(){
  if(closed)return;closed=true;controller?.abort();controller=null;
  if(listener)visibilityTarget?.removeEventListener("visibilitychange",listener);listener=null;
  if(token)privateRackSourceLeases.delete(token);
  for(const b of privateBytes)b.fill(0);privateBytes.clear();memo.clear();
 }
 async function get(url){gate();const input=await fetchBytes(url.href,{signal:controller.signal});gate();fail(input instanceof Uint8Array,"Rack asset reader must return bytes");const b=Uint8Array.from(input);privateBytes.add(b);return b;}
 function discard(b){b.fill(0);privateBytes.delete(b);}
 async function bytes(root,path,row,retain=false){
  const u=assetURL(root,path),old=memo.get(u.href);
  if(old){fail(old.sha256===row.sha256&&old.bytes===row.bytes&&(!retain||old.data),"Conflicting source-only asset alias");return old.data;}
  const b=await get(u);gate();fail(b.length===row.bytes&&await sha(b)===row.sha256,"Wrong verified rack asset "+path);gate();
  counts.verified++;counts.verifiedBytes+=b.length;memo.set(u.href,{sha256:row.sha256,bytes:b.length,data:retain?b:null});
  if(!retain){discard(b);return null;}return b;
 }
 async function load(){
  fail(!begun&&!closed,"Rack source-only registry is one-shot");begun=true;controller=new AbortController();
  listener=()=>{if(hidden())dispose();};visibilityTarget?.addEventListener("visibilitychange",listener);
  try{
   gate();const originalManifestBytes=await get(manifest),m=await parseFrozenManifest(originalManifestBytes,gate);discard(originalManifestBytes);counts.manifestHashes++;
   const manifestBytes=await get(assetURL(rack,"manifest.json"));gate();fail(await sha(manifestBytes)===PRIVATE_RACK_SOURCE_MANIFEST_SHA,"Unpinned exact rack supplemental manifest");gate();
   const rm=decodeJSON(manifestBytes);discard(manifestBytes);counts.manifestHashes++;
   fail(rm.schema==="native-optional-server-rack-source-precursor-v1"&&rm.sourceOnly&&rm.enabledByDefault===false&&rm.artifactInputs===false&&rm.normalRegistryIntegrated===false&&rm.originalManifestSHA256===C75_MANIFEST_SHA&&rm.assets.length===3,"Wrong private rack manifest scope");
   const byName=new Map(rm.assets.map(r=>[r.name,r]));fail(byName.size===3,"Duplicate rack asset row");
   for(const [name,pin] of Object.entries(privateRackRows)){const row=byName.get(name);fail(row&&Object.entries(pin).every(([k,v])=>sameJSON(row[k],v)),"Wrong exact private rack row "+name);}
   const rows=new Map(m.files.map(r=>[r.destination,r]));
   const baseMapRow=rows.get("test/world.json"),baseTableRow=rows.get("test/table-consolidated-2.webp");
   fail(baseMapRow?.sha256===privateRackRows["world.json"].oldSHA256&&baseTableRow?.sha256===privateRackRows["table-consolidated-2.webp"].oldSHA256&&sameJSON(baseTableRow.dimensions,privateRackRows["table-consolidated-2.webp"].dimensions),"Wrong canonical replacement source/geometry");
   const baseMapBytes=await bytes(stage,baseMapRow.destination,baseMapRow,true),baseMap=deepFreeze(decodeJSON(baseMapBytes));
   const variantBytes=await bytes(rack,"world.json",privateRackRows["world.json"],true),map=deepFreeze(decodeJSON(variantBytes));
   const {verifyRackMapPair}=await import("./native-server-rack-source.js");gate();const planWitness=verifyRackMapPair(baseMap,map);discard(baseMapBytes);discard(variantBytes);
   // The exact actual current53 source owner registration. Only source
   // planning, no entry/normal loader and no source room clock constructed here.
   const {createMultiRegionAssembly}=await import("./native-multi-region.js"),{extendNativePondAssembly}=await import("./native-pond-assembly.js"),{extendNativeOriginalAmbientAssembly}=await import("./native-original-ambient.js");gate();
   const opts={includeUi:true,includeProjectedCat:true,includeProjectedMug:true,includeCombinedProjectedLounge:true,includeLibrary:true,includeDecorativeAmbient:true,includeOriginalAtlas:true,includeOrdinaryWorldPointer:true,includeStaticTreeLocator:true,includeMonitorRaster:true,includePersistentScreens:true,includeTypedWii:true};
   const make=x=>extendNativeOriginalAmbientAssembly(extendNativePondAssembly(createMultiRegionAssembly(x,opts),x),x);
   const old=make(baseMap),assembly=make(map);
   fail(assembly.fixture.id===PRIVATE_RACK_FIXTURE&&old.fixture.id===PRIVATE_RACK_FIXTURE&&old.fixture.slotKeys.length===53&&sameJSON(old.fixture.slotKeys,assembly.fixture.slotKeys)&&sameJSON(old.fixture.inputKeys,assembly.fixture.inputKeys)&&assembly.fixture.excludedSlotKeys.includes("effect:server-rack")&&assembly.maxCommands===old.maxCommands,"Wrong rack source-only base53 fixture");
   const effects=sourceBindings(assembly.effects),hooks=sourceBindings(assembly.hooks);
   const plan=planNativeAssets(m,{fixture:old.fixture,effects,hooks,capabilities:assembly.capabilities});
   const glyphBytes=await get(assetURL(glyph,"manifest.json")),gm=await parseMailGlyphManifest(glyphBytes,gate);discard(glyphBytes);counts.manifestHashes++;
   const sizes={},data={worldMap:map,mailGlyphManifest:gm.glyphs};
   for(const key of plan.inputKeys){
    gate();const a=NATIVE_ASSET_ALIASES[key];
    if(key==="worldMap"||key==="mailGlyphManifest")continue;
    let root=a.supplemental?glyph:stage,row=a.supplemental?{...gm.glyphs[key],dimensions:gm.glyphs[key].size,destination:a.path}:rows.get(a.path),path=a.path;
    if(key==="table-consolidated-2"){root=rack;row=privateRackRows["table-consolidated-2.webp"];path="table-consolidated-2.webp";}
    fail(row,"Missing exact source row "+key);
    const b=await bytes(root,path,row,a.kind!=="texture");gate();
    if(a.kind==="texture"){fail(row.dimensions?.length===2&&row.dimensions.every(n=>Number.isSafeInteger(n)&&n>0),"Missing source texture dimensions");sizes[key]=freeze([...row.dimensions]);}
    else if(a.kind==="bytes")data[key]=b;
    else if(a.kind==="json"){data[key]=deepFreeze(decodeJSON(b));discard(b);}
    else fail(false,"Invalid rack source-only asset kind");
   }
   const rackMask=await bytes(rack,"server-rack-hit.bin",privateRackRows["server-rack-hit.bin"],true);gate();
   fail(rackMask.length===99*127&&rackMask.every(n=>n===0||n===1)&&rackMask.reduce((n,v)=>n+v,0)===7605,"Wrong exact verified rack hit data");
   fail(Object.keys(sizes).length===55&&Object.keys(sizes).every(k=>NATIVE_ASSET_ALIASES[k].kind==="texture"),"Wrong logical original texture inventory");
   const {planDenseImmutableTexturePages}=await import("./gpu-dense-immutable-atlas.js");gate();
   const atlas=planDenseImmutableTexturePages(sizes,{includeBlossom:true,includeMonitor:true});
   fail(atlas.pages.length===2&&atlas.pixels===17777160,"Exact existing dense atlas nominal capacity drift");
   function lookup(k,kind){gate();fail(plan.inputKeys.includes(k)&&NATIVE_ASSET_ALIASES[k].kind===kind&&own(data,k),"Undeclared source-only input "+k);return data[k];}
   const assetView=freeze({sourceOnly:true,textureSizes:freeze(sizes),json:k=>lookup(k,"json"),bytes:k=>lookup(k,"bytes"),glyphManifest:k=>lookup(k,"glyph-manifest")});
   // This record is NOT a private RAW/plate borrow, and has no upload or
   // runtime-ready methods. Claim is synchronous, source-only, and retires.
   token=freeze({});const payload=freeze({map,assembly,effects,hooks,assets:assetView,rackMask,planWitness,sourceScope:freeze({sourceOnly:true,logicalTextureCount:55,nominalAtlasPages:atlas.pages.length,nominalAtlasPixels:atlas.pixels,newTexturePages:0,cpuMaskBytes:rackMask.length,verified:counts.verified,verifiedBytes:counts.verifiedBytes,manifestHashes:counts.manifestHashes,decoded:0,uploads:0,rawPackedSkyQualification:false}),assertActive:gate});
   privateRackSourceLeases.set(token,{claimed:false,payload,active:()=>!closed,gate,dispose});return token;
  }catch(e){dispose();throw e;}
 }
 return freeze({load,dispose,snapshot:()=>freeze({sourceOnly:true,closed,...counts,leaseActive:!!(token&&privateRackSourceLeases.has(token)),retainedByteArrays:privateBytes.size})});
}
