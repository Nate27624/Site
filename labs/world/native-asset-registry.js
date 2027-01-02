import {GLASS_CAP,GLASS_ID,GLASS_SUFFIX,GLASS_COLOR,GLASS_ALPHA,GLASS_HIT,withGlassMap} from "./native-greenhouse-glass.js";
import {IVY_CAP,IVY_ASSET,IVY_HIT,IVY_SUFFIX,withIvyMap} from "./native-workshop-ivy.js";
import {GEAR_CAP,GEAR_SUFFIX,GEAR_ASSETS,GEAR_MAP_ROW,GEAR_PLATE_ROW,verifyGearMapPair,makeRuntimeGearMap} from "./native-original-lab-gear.js";
import {DISH_CAP,DISH_ASSET} from "./native-original-dish-cels.js";
import {VAULT_CAP,VAULT_PARENT} from "./native-study-vault-room.js";
import {ROOF_CAP,ROOF_SUFFIX,ROOF_ASSET,makeRoofMap} from "./native-observatory-roof-motion.js";
import {DIAL_CAP,DIAL_SUFFIX,DIAL_ASSET,DIAL_CLEAN,DIAL_PARENT,makeStarDialMap} from "./native-star-dial-room.js";
import {SAKURA_CAP,SAKURA_ID,SAKURA_SUFFIX,SAKURA_CLEAN,SAKURA_BYTES,SAKURA_DEST} from "./native-sakura-isle-room.js";
import {OUTER_CAP,OUTER_IDS,OUTER_SUFFIX,OUTER_PARENT,OUTER_CLEAN,OUTER_BYTES,OUTER_DEST} from "./native-original-west-isle.js";
import {PROJECTOR_CAP,PROJECTOR_IDS,PROJECTOR_SUFFIX,PROJECTOR_CLEAN,PROJECTOR_BYTES,PROJECTOR_DEST} from "./native-star-projector-room.js";
import {VAULT_DISH_SUFFIX,VAULT_PATCH,makeVaultDishMap} from "./native-vault-dish-map.js";
import {CABINET_CAP,CABINET_ASSET,CABINET_HIT,CABINET_SUFFIX,withCabinetDrawerMap} from "./native-cabinet-drawers.js";
import {STUDY_CAP,makeStudyBooksMap} from "./native-study-books-room.js";
import {WORKSHOP_ASSETS,verifyWorkshopMapPair} from "./native-workshop-display-scope-room.js";
import {WORKSHOP_CAP} from "./native-workshop-display-scope-gpu.js";
import {COMPOSED_TABLE_SUFFIX,COMPOSED_TABLE_MAP_ROW,COMPOSED_TABLE_PLATE_ROW,composedWorkshopRow,verifyComposedTableMapPair} from "./native-study-workshop-table.js";
import {C75_MANIFEST_SHA,MAIL_GLYPH_MANIFEST_SHA,NATIVE_ASSET_ALIASES,PROVIDER_ASSETS,MAIL_GLYPH_KEYS,NATIVE_PLATES} from "./native-asset-contract.js";
import {PUPPY_SOURCE_CAP,PUPPY_SOURCE_SHA,PUPPY_ALPHA_SHA} from "./native-puppy-lease.js";
import {TABLE_CONSTELLATION_CAP} from "./native-coffee-table-light.js";
import {COFFEE_COMPOSED_TABLE_MAP_ROW,COFFEE_COMPOSED_TABLE_PLATE_ROW,COFFEE_COMPOSED_RECEIPT,verifyCoffeeComposedTableMapPair} from "./native-coffee-table-composed-source.js";
import {SHORE_CAP,SHORE_PINS} from "./native-shore-raster.js";
const shoreConsumers=new WeakSet();
export const isVerifiedShoreSource=value=>shoreConsumers.has(value);
import {drawNativePuppy} from "./native-small-motion.js";
const puppyConsumers=new WeakSet();
export const isVerifiedPuppyConsumer=value=>puppyConsumers.has(value);
import {PACKED_SKY_RAW,prepareVerifiedPackedSkySource,readBoundedPackedSkyPayload,consumePackedSkySource} from "./native-packed-sky-raw-source.js";
const freeze=Object.freeze;
const own=(o,k)=>Object.hasOwn(o,k);
const fail=(ok,why)=>{if(!ok)throw Error(why);};
const hex=/^[a-f0-9]{64}$/;
const safe=(p)=>typeof p==="string"&&p.length>0&&!p.includes("\\")&&!p.includes(":")&&!/[?#%\s]/.test(p)&&p.split("/").every(x=>x&&x!=="."&&x!=="..");
const unique=(keys,label)=>{fail(Array.isArray(keys)&&keys.every(k=>typeof k==="string"&&k.length)&&new Set(keys).size===keys.length,"Invalid "+label);return keys;};
import {NATIVE_BINARY_TRANSPORT,inflatePinnedBinary} from "./native-binary-transport.js";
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
  const glass=fixture.id.endsWith(GLASS_SUFFIX)&&capabilities.includes(GLASS_CAP),preGlass=glass?fixture.id.slice(0,-GLASS_SUFFIX.length):fixture.id,roof=preGlass.endsWith(ROOF_SUFFIX)&&capabilities.includes(ROOF_CAP),preRoof=roof?preGlass.slice(0,-ROOF_SUFFIX.length):preGlass,outer=preRoof.endsWith(OUTER_SUFFIX)&&capabilities.includes(OUTER_CAP),preOuter=outer?preRoof.slice(0,-OUTER_SUFFIX.length):preRoof,sakura=preOuter.endsWith(SAKURA_SUFFIX)&&capabilities.includes(SAKURA_CAP),preSakura=sakura?preOuter.slice(0,-SAKURA_SUFFIX.length):preOuter,dial=preSakura.endsWith(DIAL_SUFFIX)&&capabilities.includes(DIAL_CAP),preDial=dial?preSakura.slice(0,-DIAL_SUFFIX.length):preSakura,ivy=preDial.endsWith(IVY_SUFFIX)&&capabilities.includes(IVY_CAP),preIvy=ivy?preDial.slice(0,-IVY_SUFFIX.length):preDial,gear=preIvy.endsWith(GEAR_SUFFIX)&&capabilities.includes(GEAR_CAP),gid=gear?preIvy.slice(0,-GEAR_SUFFIX.length):preIvy;
  const cabinet=gid.endsWith(CABINET_SUFFIX)&&capabilities.includes(CABINET_CAP),preCabinet=cabinet?gid.slice(0,-CABINET_SUFFIX.length):gid,projector=preCabinet.endsWith(PROJECTOR_SUFFIX)&&capabilities.includes(PROJECTOR_CAP),preProjector=projector?preCabinet.slice(0,-PROJECTOR_SUFFIX.length):preCabinet;
  const pair=preProjector.endsWith(VAULT_DISH_SUFFIX)&&capabilities.includes(VAULT_CAP)&&capabilities.includes(DISH_CAP),prePair=pair?preProjector.slice(0,-VAULT_DISH_SUFFIX.length):preProjector;
  const beam=prePair.endsWith("-star-beam")&&capabilities.includes("native-original-star-beam"),baseId=beam?prePair.slice(0,-"-star-beam".length):prePair;
  const composed=baseId.endsWith("-rack-variant"+COMPOSED_TABLE_SUFFIX)&&capabilities.includes(STUDY_CAP)&&capabilities.includes(WORKSHOP_CAP);
  for(const id of e)fail(c.requiredEffects.includes(id)||id==="server-rack"&&(baseId.endsWith("-rack-variant")||composed)&&capabilities.includes("native-original-server-rack")||composed&&(id==="study-books"||["lab-displays","lab-scope"].includes(id))||beam&&id==="star-beam"&&(baseId.endsWith("-rack-variant")||composed)||pair&&composed&&beam&&capabilities.includes(TABLE_CONSTELLATION_CAP)&&["wall-vault","satellite-dish"].includes(id)||ivy&&gear&&pair&&composed&&beam&&id==="lab-ivy"||gear&&pair&&composed&&beam&&id==="lab-gear"||projector&&pair&&composed&&beam&&PROJECTOR_IDS.includes(id)||cabinet&&projector&&pair&&beam&&composed&&capabilities.includes(TABLE_CONSTELLATION_CAP)&&id==="cabinet-drawers"||dial&&pair&&composed&&beam&&id==="star-dial"||sakura&&dial&&gear&&cabinet&&projector&&pair&&id===SAKURA_ID||outer&&sakura&&ivy&&OUTER_IDS.includes(id)||roof&&sakura&&ivy&&dial&&id==="observatory-roof-motion"||glass&&roof&&outer&&id===GLASS_ID,"Unrecognized fixture effect "+id);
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
},decode=defaultDecode,hidden=()=>document.hidden,visibilityTarget=globalThis.document,base=globalThis.location?.href,decodeStrategy="eager",measureBoot=false,privateProjectionBorrow=false,privatePackedSkySourceProbe=false,privatePackedSkyBootInventory=false,privatePackedSkyShaderQualification=false,privatePackedSkyRuntime=false,privatePuppyRuntime=false,privateParallelVerifiedFetch=false,privateParallelTextureDecode=false,privateIncrementalBootRetirement=false,privatePackedBinaryTransport=false,privateRackVariant=false,privateShoreRaster=false,privateSelectedRackPlate=false,privateStudyBooksVariant=false,privateWorkshopVariant=false,privateStarBeam=false,privateTableLightVariant=false,privateStudyVaultVariant=false,privateDishCels=false,privateStarProjector=false,privateCabinetDrawers=false,privateIvy=false,privateGearVariant=false,privateStarDial=false,privateSakura=false,privateWestIsle=false,privateRoofMotion=false,privateGlass=false}={}){
 fail(["eager","stream"].includes(decodeStrategy),"Unknown native decode strategy");
 const streaming=decodeStrategy==="stream";
 fail(typeof privatePackedSkySourceProbe==="boolean"&&typeof privatePackedSkyBootInventory==="boolean"&&typeof privatePackedSkyShaderQualification==="boolean"&&typeof privatePackedSkyRuntime==="boolean"&&(!privatePackedSkySourceProbe||!streaming&&decode===defaultDecode&&!privateProjectionBorrow&&!privatePackedSkyBootInventory)&&(!privatePackedSkyBootInventory||!streaming&&decode===defaultDecode&&privateProjectionBorrow)&&(!privatePackedSkyShaderQualification||!streaming&&decode===defaultDecode&&!privateProjectionBorrow&&!privatePackedSkySourceProbe&&!privatePackedSkyBootInventory&&!privatePackedSkyRuntime)&&(!privatePackedSkyRuntime||!streaming&&decode===defaultDecode&&privateProjectionBorrow&&!privatePackedSkySourceProbe&&!privatePackedSkyBootInventory&&!privatePackedSkyShaderQualification),"RAW sky source-only registry mode");
 fail(typeof privatePuppyRuntime==="boolean"&&(!privatePuppyRuntime||privatePackedSkyRuntime&&privateProjectionBorrow&&!streaming&&decode===defaultDecode),"Private puppy requires exact packed native runtime");
 fail(typeof privateParallelVerifiedFetch==="boolean"&&(!privateParallelVerifiedFetch||privatePackedSkyRuntime&&privatePuppyRuntime&&privateProjectionBorrow&&!streaming&&decode===defaultDecode),"Private exact eager verified fetch option only");
 fail(typeof privateParallelTextureDecode==="boolean"&&(!privateParallelTextureDecode||privateParallelVerifiedFetch&&privatePackedSkyRuntime&&!streaming&&decode===defaultDecode),"Exact private ordered decode scope");
 fail(typeof privateIncrementalBootRetirement==="boolean"&&(!privateIncrementalBootRetirement||privateParallelTextureDecode&&privateProjectionBorrow&&privatePackedSkyRuntime&&!streaming),"Exact private ordered retirement scope");
 const bootRetirement={sources:0,pixels:0};
 fail(typeof privatePackedBinaryTransport==="boolean"&&(!privatePackedBinaryTransport||privateParallelVerifiedFetch&&privatePackedSkyRuntime&&privateGearVariant&&!streaming&&decode===defaultDecode),"Exact optional binary transport scope");
 fail(typeof privateRackVariant==="boolean"&&(!privateRackVariant||privatePuppyRuntime&&privatePackedSkyRuntime&&privateProjectionBorrow&&!streaming),"Exact private clean rack asset scope");
 fail(typeof privateSelectedRackPlate==="boolean"&&(!privateSelectedRackPlate||privateRackVariant&&privateParallelVerifiedFetch&&privatePackedSkyRuntime&&privatePuppyRuntime&&privateProjectionBorrow&&!streaming&&decode===defaultDecode),"Selected rack plate requires exact eager guarded batch");
 fail(typeof privateStudyBooksVariant==="boolean"&&typeof privateWorkshopVariant==="boolean"&&privateStudyBooksVariant===privateWorkshopVariant&&(!privateStudyBooksVariant||privateSelectedRackPlate&&privateRackVariant),"Exact composed table requires both verified source variants and selected plate path");
 fail(typeof privateTableLightVariant==="boolean"&&(!privateTableLightVariant||privateStudyBooksVariant&&privateWorkshopVariant&&privateSelectedRackPlate&&privateShoreRaster),"Exact final coffee table composition scope");
 fail(typeof privateShoreRaster==="boolean"&&(!privateShoreRaster||privateRackVariant&&privatePuppyRuntime&&privatePackedSkyRuntime&&privateProjectionBorrow&&!streaming),"Exact original shoreline scope");
 fail(typeof privateStarProjector==="boolean"&&(!privateStarProjector||privateStarBeam&&privateStudyVaultVariant&&privateDishCels&&privateTableLightVariant),"Exact ordered original projector composition");
 fail(typeof privateIvy==="boolean"&&(!privateIvy||privateCabinetDrawers&&privateGearVariant&&privateStarDial),"Exact ivy mounted source scope");
 fail(typeof privateCabinetDrawers==="boolean"&&(!privateCabinetDrawers||privateStarProjector&&privateStudyVaultVariant&&privateDishCels&&privateStarBeam&&privateTableLightVariant&&privateStudyBooksVariant&&privateWorkshopVariant&&privateParallelVerifiedFetch),"Exact cabinet mounted source scope");
 fail(typeof privateStarBeam==="boolean"&&(!privateStarBeam||privateShoreRaster&&privateRackVariant&&privateParallelVerifiedFetch),"Exact star beam source scope");
 fail(typeof privateGlass==="boolean"&&(!privateGlass||privateRoofMotion&&privateWestIsle),"Exact original greenhouse source scope");
 fail(typeof privateRoofMotion==="boolean"&&(!privateRoofMotion||privateSakura&&privateStarDial&&privateIvy),"Exact original roof after Sakura and ivy source");
 fail(typeof privateStarDial==="boolean"&&(!privateStarDial||privateStudyVaultVariant&&privateDishCels&&privateStarBeam&&privateTableLightVariant),"Exact star dial source scope");
 fail(typeof privateSakura==="boolean"&&(!privateSakura||privateStarDial&&privateGearVariant&&privateCabinetDrawers&&privateStarProjector&&privateStudyVaultVariant&&privateDishCels),"Exact composed original island source scope");
 fail(typeof privateWestIsle==="boolean"&&(!privateWestIsle||privateSakura&&privateIvy),"Exact composed west island source scope");
 fail(typeof privateStudyVaultVariant==="boolean"&&typeof privateDishCels==="boolean"&&privateStudyVaultVariant===privateDishCels&&(!privateStudyVaultVariant||privateStarBeam&&privateTableLightVariant&&privateStudyBooksVariant&&privateWorkshopVariant&&privateParallelVerifiedFetch&&privateSelectedRackPlate&&privateShoreRaster),"Exact combined original base variants require exact enhanced65 predecessor");
 const shoreKey=k=>privateShoreRaster&&own(SHORE_PINS,k);
 const rawMode=privatePackedSkySourceProbe||privatePackedSkyBootInventory||privatePackedSkyShaderQualification||privatePackedSkyRuntime;
 fail(typeof privateProjectionBorrow==="boolean"&&(!privateProjectionBorrow||!streaming&&decode===defaultDecode),"Private plate projection requires verified eager default source decode");
 const metrics=streaming||measureBoot?{strategy:decodeStrategy,liveDecodedPixels:0,peakDecodedPixels:0,decodeAwaitMs:0,uploadCallMs:0}:null;
 const now=()=>performance.now();
 const stage=rootURL(stageRoot,base),manifest=new URL(manifestURL,stage);
 fail(manifest.origin===stage.origin&&!manifest.username&&!manifest.password&&!manifest.search&&!manifest.hash,"Manifest root mismatch");
 const glyphRoot=mailboxRoot?rootURL(mailboxRoot,stage):null;
 if(glyphRoot)fail(glyphRoot.origin===stage.origin,"Supplemental root mismatch");
 let begun=false,closed=false,aborted=false,uploading=false,backend=null,controller=null,visibleListener=null;
 fail(typeof privateGearVariant==="boolean"&&(!privateGearVariant||privateDishCels&&privateStudyVaultVariant),"Exact gear composed source");
 let roofBitmap=null,roofClaimed=false,dialBitmap=null,dialClaimed=false,gearBitmap=null,gearClaimed=false,dishBitmap=null,dishClaimed=false,vaultBitmap=null,vaultClaimed=false,images={},data={},sizes={},counts={verified:0,decoded:0,uploaded:false,manifestHashes:0};
 let rawSkyManifest=null,rawSkyOwner=null,rawSkyPending=null,rawSkyLoad=null,rawSkyInspection=null,rawBootAtlas=null,rawShaderSizes=null;
 const decoded=new Map(),verified=new Map(),retained=new Map(),preparedDecodes=new Map(),puppyRevoke=[];
 const fetchBatch={limit:4,maxInFlight:0,verified:0},decodeBatch={limit:3,maxInFlight:0,completed:0,orderedAdoptions:0,wallMs:0,prepareLivePixels:0,preparePeakPixels:0};
 const binaryTransport={reads:0,encodedBytes:0,rawBytes:0,inflateMs:0};
 let selectedRackSource=null,selectedVaultSource=null,cabinetBitmap=null,cabinetClaimed=false,ivyBitmap=null,ivyClaimed=false,glassBitmap=null,glassAlphaBitmap=null,glassClaimed=false;
 function gate(){fail(!closed&&!aborted&&!hidden(),"Native asset activity blocked while hidden or closed");}
 function attach(){
  gate();controller=new AbortController();
  visibleListener=()=>{if(hidden()){aborted=true;dispose();}};
  visibilityTarget?.addEventListener("visibilitychange",visibleListener);
 }
 function detach(){if(visibleListener)visibilityTarget?.removeEventListener("visibilitychange",visibleListener);visibleListener=null;controller=null;}
 function closeImages(){for(const im of decoded.values())im.close?.();decoded.clear();for(const im of preparedDecodes.values())im.close?.();preparedDecodes.clear();decodeBatch.prepareLivePixels=0;roofBitmap=dialBitmap=gearBitmap=dishBitmap=vaultBitmap=cabinetBitmap=ivyBitmap=glassBitmap=glassAlphaBitmap=null;images={};if(metrics)metrics.liveDecodedPixels=[...retained.values()].reduce((n,im)=>n+im.width*im.height,0);}
 function accountDecoded(im){if(!metrics)return;metrics.liveDecodedPixels+=im.width*im.height;metrics.peakDecodedPixels=Math.max(metrics.peakDecodedPixels,metrics.liveDecodedPixels);}
 function dispose(){if(closed)return;closed=true;controller?.abort();rawSkyOwner?.retire();rawSkyManifest?.fill(0);rawSkyManifest=rawBootAtlas=rawShaderSizes=null;if(rawMode)verified.get(assetURL(stage,NATIVE_ASSET_ALIASES.sky.path).href)?.fill(0);detach();closeImages();verified.clear();data={};sizes={};try{backend?.dispose?.();}finally{backend=null;try{for(const revoke of puppyRevoke.splice(0))revoke();}finally{for(const im of retained.values())im.close?.();retained.clear();}if(metrics)metrics.liveDecodedPixels=0;}}
 async function get(url){
  gate();const b=await fetchBytes(url.href,{signal:controller.signal});gate();
  fail(b instanceof Uint8Array,"Asset reader must return Uint8Array");return rawMode?Uint8Array.from(b):b;
 }
 async function verifyRow(row,root){
  const url=assetURL(root,row.destination),key=url.href;
  if(verified.has(key))return verified.get(key);
  const pin=privatePackedBinaryTransport&&root.href===stage.href?NATIVE_BINARY_TRANSPORT[row.destination]:null;
  let b;
  if(pin){fail(row.bytes===pin.rawBytes&&row.sha256===pin.rawSha256,"Packed binary canonical source pin "+row.destination);const packed=await get(assetURL(stage,pin.destination));gate();fail(packed.byteLength===pin.bytes&&await sha(packed)===pin.sha256,"Wrong packed binary transport "+row.destination);gate();const began=metrics?now():0;b=await inflatePinnedBinary(packed,pin,gate);gate();binaryTransport.reads++;binaryTransport.encodedBytes+=packed.byteLength;binaryTransport.rawBytes+=b.byteLength;if(metrics)binaryTransport.inflateMs+=now()-began;}
  else b=await get(url);
  gate();fail(b.byteLength===row.bytes,"Wrong asset byte length "+row.destination);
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
   if(privatePackedSkyRuntime){
    const fixture=options.fixture,printer=options.capabilities.includes("native-original-printer-raster"),dreams=options.capabilities.includes("native-original-cat-dream-raster"),rack=options.capabilities.includes("native-original-server-rack"),beam=options.capabilities.includes("native-original-star-beam"),projector=options.capabilities.includes(PROJECTOR_CAP);
    const shore=options.capabilities.includes(SHORE_CAP),study=options.capabilities.includes(STUDY_CAP),workshop=options.capabilities.includes(WORKSHOP_CAP),vault=options.capabilities.includes(VAULT_CAP),dish=options.capabilities.includes(DISH_CAP),dial=options.capabilities.includes(DIAL_CAP);fail(shore===privateShoreRaster&&study===privateStudyBooksVariant&&workshop===privateWorkshopVariant&&vault===privateStudyVaultVariant&&dish===privateDishCels&&dial===privateStarDial,"Exact original shore/composed table capabilities");
    const ivy=options.capabilities.includes(IVY_CAP);fail(ivy===privateIvy,"Exact ivy capability");const cabinet=options.capabilities.includes(CABINET_CAP);fail(cabinet===privateCabinetDrawers,"Exact cabinet capability");
    const table=options.effects?.["coffee-table"];fail(options.capabilities.includes(TABLE_CONSTELLATION_CAP)===privateTableLightVariant,"Exact original table-light capability");if(privateTableLightVariant)fail(table?.maxCommands===48&&["shape",TABLE_CONSTELLATION_CAP].every(k=>table.requires.includes(k)),"Exact original table-light owner capacity");
    const sakura=options.capabilities.includes(SAKURA_CAP),roof=options.capabilities.includes(ROOF_CAP);fail(roof===privateRoofMotion,"Exact original roof capability");fail(sakura===privateSakura,"Exact original island capability");
    const outer=options.capabilities.includes(OUTER_CAP);fail(outer===privateWestIsle,"Exact west island capability");
    const glass=options.capabilities.includes(GLASS_CAP);fail(glass===privateGlass,"Exact original greenhouse capability");const extra=Number(glass)+Number(outer)+Number(sakura)+Number(privateGearVariant)+Number(ivy)+Number(cabinet)+Number(printer)+Number(dreams)+Number(rack)+4*Number(shore)+Number(study)+2*Number(workshop)+Number(beam)+Number(vault)+Number(dish)+2*Number(projector)+Number(dial)+Number(roof);
    const id="c75-kitchen-observatory-desk-mail-ui-assembly-projected-cat-projected-mug-combined-lounge-original-library-decorative-ambient-original-atlas-ordinary-world-pointer-static-tree-locator-monitor-raster-pilot-persistent-screen-held-typed-wii-source-held-native-pond"+(shore?"-shore-animals":"")+"-original-ambient"+(privatePuppyRuntime?"-puppy-actual":"")+(printer?"-printer-raster":"")+(dreams?"-cat-dream-raster":"")+(rack?"-rack-variant":"")+(study&&workshop?COMPOSED_TABLE_SUFFIX:"")+(beam?"-star-beam":"")+(vault&&dish?VAULT_DISH_SUFFIX:"")+(projector?PROJECTOR_SUFFIX:"")+(cabinet?CABINET_SUFFIX:"")+(privateGearVariant?GEAR_SUFFIX:"")+(ivy?IVY_SUFFIX:"")+(dial?DIAL_SUFFIX:"")+(sakura?SAKURA_SUFFIX:"")+(outer?OUTER_SUFFIX:"")+(roof?ROOF_SUFFIX:"")+(glass?GLASS_SUFFIX:"");
    fail(plan.mode==="fixture"&&plan.id===id&&plan.inputKeys.filter(k=>NATIVE_ASSET_ALIASES[k].kind==="texture").length===55+Number(privatePuppyRuntime)+4*Number(shore)+Number(vault)+Number(dish)+Number(privateGearVariant)+Number(ivy)+Number(cabinet)+Number(dial)+Number(roof)+2*Number(glass)&&rack===privateRackVariant&&beam===privateStarBeam&&projector===privateStarProjector,"Exact private RAW source scope");
    if(extra){
     fail(privatePuppyRuntime&&fixture?.slotKeys?.length===54+extra&&fixture?.excludedSlotKeys?.length===6-Number(printer)-Number(dreams)-4*Number(shore),"Exact extended slot inventory");
     if(printer)fail(fixture.effects?.includes("printer")&&fixture.routes?.includes("printer")&&plan.inputKeys.includes("printerHit")&&fixture.slotKeys.includes("effect:printer")&&!fixture.excludedSlotKeys.includes("effect:printer"),"Exact original printer fixture");
     if(dreams)fail(fixture.effects?.includes("cat-dreams")&&fixture.slotKeys.includes("effect:cat-dreams")&&!fixture.excludedSlotKeys.includes("effect:cat-dreams"),"Exact original cat dream fixture");
     if(shore)fail(fixture.routes?.includes("frog-turtle")&&["frog","frog-flight","frog-splash","turtle"].every(k=>fixture.effects.includes(k)&&fixture.slotKeys.includes("effect:"+k)&&!fixture.excludedSlotKeys.includes("effect:"+k))&&Object.entries(SHORE_PINS).every(([k,[hash,w,h]])=>plan.inputKeys.includes(k)&&rows.get(NATIVE_ASSET_ALIASES[k].path)?.sha256===hash&&JSON.stringify(rows.get(NATIVE_ASSET_ALIASES[k].path)?.dimensions)===JSON.stringify([w,h])),"Exact original shore source pins");
     if(roof)fail(sakura&&ivy&&dial&&fixture.effects?.includes("observatory-roof-motion")&&!fixture.routes?.includes("observatory-roof-motion")&&fixture.slotKeys.includes("effect:observatory-roof-motion")&&!fixture.excludedSlotKeys.includes("effect:observatory-roof-motion"),"Exact original roof fixture");
     if(dial)fail(vault&&dish&&beam&&fixture.effects?.includes("star-dial")&&!fixture.routes?.includes("star-dial")&&fixture.slotKeys.includes("effect:star-dial")&&!fixture.excludedSlotKeys.includes("effect:star-dial"),"Exact original dial fixture");
     if(projector)fail(beam&&vault&&dish&&PROJECTOR_IDS.every(id=>fixture.effects.includes(id)&&fixture.slotKeys.includes("effect:"+id))&&fixture.routes.includes("star-projector"),"Exact original two-plane projector fixture");
     if(glass)fail(fixture.effects?.includes(GLASS_ID)&&fixture.routes?.includes(GLASS_ID)&&fixture.slotKeys.includes("effect:"+GLASS_ID)&&!fixture.excludedSlotKeys.includes("effect:"+GLASS_ID)&&plan.inputKeys.includes("glassColor")&&plan.inputKeys.includes("glassAlpha")&&plan.inputKeys.includes("glassHit"),"Exact original greenhouse fixture");
     if(ivy)fail(fixture.effects?.includes("lab-ivy")&&fixture.routes?.includes("lab-ivy")&&fixture.slotKeys.includes("effect:lab-ivy")&&!fixture.excludedSlotKeys.includes("effect:lab-ivy")&&plan.inputKeys.includes("ivyCels")&&plan.inputKeys.includes("ivyHit"),"Exact original ivy fixture");
     if(cabinet)fail(beam&&study&&workshop&&fixture.effects?.includes("cabinet-drawers")&&fixture.routes?.includes("cabinet-drawers")&&fixture.slotKeys.includes("effect:cabinet-drawers")&&!fixture.excludedSlotKeys.includes("effect:cabinet-drawers")&&plan.inputKeys.includes("cabinetCels")&&plan.inputKeys.includes("cabinetHit"),"Exact original cabinet fixture");
     if(beam)fail(shore&&rack&&fixture.effects?.includes("star-beam")&&fixture.routes?.includes("star-beam")&&fixture.slotKeys.includes("effect:star-beam")&&!fixture.excludedSlotKeys.includes("effect:star-beam"),"Exact original beam fixture");
     if(study)fail(fixture.effects?.includes("study-books")&&fixture.routes?.includes("study-books")&&fixture.slotKeys.includes("effect:study-books")&&!fixture.excludedSlotKeys.includes("effect:study-books"),"Exact original study fixture");
     if(workshop)for(const id of ["lab-displays","lab-scope"])fail(fixture.effects?.includes(id)&&fixture.routes?.includes(id)&&plan.inputKeys.includes(id+"Hit")&&plan.inputKeys.includes(id+"Post")&&fixture.slotKeys.includes("effect:"+id)&&!fixture.excludedSlotKeys.includes("effect:"+id),"Exact original workshop effect fixture");
     if(vault)fail(fixture.effects?.includes("wall-vault")&&fixture.routes?.includes("wall-vault")&&fixture.slotKeys.includes("effect:wall-vault")&&!fixture.excludedSlotKeys.includes("effect:wall-vault"),"Exact original vault fixture");
     if(dish)fail(fixture.effects?.includes("satellite-dish")&&fixture.routes?.includes("satellite-dish")&&plan.inputKeys.includes("dishCels")&&fixture.slotKeys.includes("effect:satellite-dish")&&!fixture.excludedSlotKeys.includes("effect:satellite-dish"),"Exact original dish fixture");
     if(rack)fail(fixture.effects?.includes("server-rack")&&fixture.routes?.includes("server-rack")&&plan.inputKeys.includes("serverRackHit")&&fixture.slotKeys.includes("effect:server-rack")&&!fixture.excludedSlotKeys.includes("effect:server-rack"),"Exact original rack fixture");
    }
   }
   if(privatePuppyRuntime)fail(options.capabilities.includes(PUPPY_SOURCE_CAP)&&plan.inputKeys.includes("puppy")&&plan.inputKeys.includes("puppyAlpha")&&rows.get(NATIVE_ASSET_ALIASES.puppy.path)?.sha256===PUPPY_SOURCE_SHA&&rows.get(NATIVE_ASSET_ALIASES.puppyAlpha.path)?.sha256===PUPPY_ALPHA_SHA,"Exact original private puppy asset lease");
   if(privateRackVariant){fail(plan.id.endsWith("-rack-variant"+(privateStudyBooksVariant?COMPOSED_TABLE_SUFFIX:"")+(privateStarBeam?"-star-beam":"")+(privateStudyVaultVariant?VAULT_DISH_SUFFIX:"")+(privateStarProjector?PROJECTOR_SUFFIX:"")+(privateCabinetDrawers?CABINET_SUFFIX:"")+(privateGearVariant?GEAR_SUFFIX:"")+(privateIvy?IVY_SUFFIX:"")+(privateStarDial?DIAL_SUFFIX:"")+(privateSakura?SAKURA_SUFFIX:"")+(privateWestIsle?OUTER_SUFFIX:"")+(privateRoofMotion?ROOF_SUFFIX:"")+(privateGlass?GLASS_SUFFIX:"")),"Explicit guarded rack fixture");rows.set("test/rack-variant/server-rack-hit.bin",freeze({destination:"test/rack-variant/server-rack-hit.bin",bytes:12573,sha256:"0ccc8b6fba771a7adb901e7aa16b816aaf575a51580c03861337674a8541f140"}));}
   if(privateWorkshopVariant)for(const row of Object.values(WORKSHOP_ASSETS))rows.set(row.destination,composedWorkshopRow(row));
   if(privateGearVariant){fail(options.capabilities.includes(GEAR_CAP)&&plan.inputKeys.includes("gearCels")&&options.fixture.slotKeys.includes("effect:lab-gear")&&options.fixture.routes.includes("lab-gear"),"Exact gear fixture");for(const row of Object.values(GEAR_ASSETS)){fail(!rows.has(row.destination),"Unique gear asset");rows.set(row.destination,row);}}
   if(privateDishCels){fail(!rows.has(DISH_ASSET.destination)&&!rows.has(VAULT_PATCH.destination),"New unique final base source paths");rows.set(DISH_ASSET.destination,DISH_ASSET);rows.set(VAULT_PATCH.destination,VAULT_PATCH);}
   if(privateStudyVaultVariant){const row=rows.get("test/base-consolidated-0.webp");fail(plan.inputKeys.includes("base-consolidated-0")&&row?.sha256===VAULT_PARENT&&row.dimensions?.[0]===1997&&row.dimensions?.[1]===1240&&Number.isSafeInteger(row.bytes),"Exact canonical vault source pin");fail(plan.inputKeys.includes("vaultCleanPatch"),"Exact bounded vault clean patch input");selectedVaultSource=freeze({canonicalBytes:row.bytes,canonicalSHA256:row.sha256,selectedBytes:VAULT_PATCH.bytes,selectedSHA256:VAULT_PATCH.sha256,selectedPath:VAULT_PATCH.destination});}
   // The frozen manifest is byte-pinned, including the unused predecessor's
   // hash, length and dimensions. The selected clean plate has its own
   // exact pin and URL. Never fetch/decode the unrendered predecessor or
   // put bytes verified under one URL/hash into another URL's cache key.
   const rackMapRow=freeze({destination:"test/rack-variant/world.json",bytes:131934,sha256:"47f0def69892a18a932815cbc95a3f87143fb358b96663e7fad74ce8a80bb879"});
   const rackPlateRow=freeze({destination:"test/rack-variant/table-consolidated-2.webp",bytes:594260,sha256:"2249e092ca03b3de40c211508702c6f277846f5b69393fd2e7d59d6d130fa46c",dimensions:freeze([1793,957])});
   const finalPlateRow=privateGearVariant?GEAR_PLATE_ROW:privateTableLightVariant?COFFEE_COMPOSED_TABLE_PLATE_ROW:privateStudyBooksVariant?COMPOSED_TABLE_PLATE_ROW:rackPlateRow;
   const finalMapRow=privateTableLightVariant?COFFEE_COMPOSED_TABLE_MAP_ROW:COMPOSED_TABLE_MAP_ROW;
   if(privateRackVariant){
    const mapRow=rows.get("test/world.json"),tableRow=rows.get("test/table-consolidated-2.webp");
    fail(mapRow?.sha256==="2e0d8ef969e028270e086a205462d98bf7541941ad2d9bb51c793958a4786aa0"&&tableRow?.sha256==="7ce457cd2820383513842c34cdf34fd3faf6e18e0c05f60f4d81394563efd425"&&tableRow.dimensions?.[0]===1793&&tableRow.dimensions?.[1]===957,"Exact canonical rack predecessors");
    if(privateSelectedRackPlate){fail(plan.inputKeys.includes("table-consolidated-2")&&plan.inputKeys.includes("worldMap")&&Number.isSafeInteger(tableRow.bytes),"Exact selected clean source inputs");selectedRackSource=freeze({skippedPredecessorBytes:tableRow.bytes,skippedIntermediateBytes:privateStudyBooksVariant?rackPlateRow.bytes:0,skippedIndependentComposedBytes:privateTableLightVariant?COMPOSED_TABLE_PLATE_ROW.bytes:0,selectedBytes:finalPlateRow.bytes,selectedSHA256:finalPlateRow.sha256,selectedPath:finalPlateRow.destination});}
   }
   if(privateRoofMotion){fail(!rows.has(ROOF_ASSET.destination)&&plan.inputKeys.includes("roofAtlas"),"Exact unique roof endpoint source");rows.set(ROOF_ASSET.destination,ROOF_ASSET);}
   let dialRow=null;if(privateStarDial){const row=rows.get("test/house-consolidated-1.webp");fail(row?.sha256===DIAL_PARENT&&row.dimensions?.[0]===1156&&row.dimensions?.[1]===817&&!rows.has(DIAL_ASSET.destination)&&plan.inputKeys.includes("starDialAtlas"),"Exact canonical dial predecessor and atlas");dialRow=DIAL_CLEAN;rows.set(DIAL_ASSET.destination,DIAL_ASSET);}
   let beamRow=null;if(privateStarBeam){const row=rows.get("test/house-3.webp");fail(row?.sha256==="86e9c2f7e845f7bc9c631dcdca47fa2d7f78b7e475ce9dedd2b28f8f681033b7"&&row.bytes===176978&&Array.isArray(row.dimensions)&&row.dimensions.length===2,"Exact original beam predecessor");beamRow=freeze({...row,...(privateStarProjector?{destination:PROJECTOR_DEST,bytes:PROJECTOR_BYTES,sha256:PROJECTOR_CLEAN}:{destination:"test/beam-variant/house-3.webp",bytes:164296,sha256:"e1afd64cb00001709b7a9ff307a1b4fb0b26aa63bc3197a7d6896dfc9fad4aed"})});}
   if(privateGlass){fail(!rows.has(GLASS_COLOR.destination)&&!rows.has(GLASS_ALPHA.destination)&&!rows.has(GLASS_HIT.destination),"Exact unique original greenhouse source");rows.set(GLASS_COLOR.destination,GLASS_COLOR);rows.set(GLASS_ALPHA.destination,GLASS_ALPHA);rows.set(GLASS_HIT.destination,GLASS_HIT);}
   if(privateIvy){fail(!rows.has(IVY_ASSET.destination)&&!rows.has(IVY_HIT.destination),"Exact unique ivy sources");rows.set(IVY_ASSET.destination,IVY_ASSET);rows.set(IVY_HIT.destination,IVY_HIT);}
   if(privateCabinetDrawers){fail(!rows.has(CABINET_ASSET.destination)&&!rows.has(CABINET_HIT.destination),"Exact unique cabinet sources");rows.set(CABINET_ASSET.destination,CABINET_ASSET);rows.set(CABINET_HIT.destination,CABINET_HIT);}
   let sakuraRow=null;if(privateSakura){const row=rows.get("test/base-consolidated-0.webp");fail(row?.sha256===VAULT_PARENT&&row.dimensions?.[0]===1997&&row.dimensions?.[1]===1240,"Exact canonical island predecessor");sakuraRow=freeze({...row,destination:SAKURA_DEST,bytes:SAKURA_BYTES,sha256:SAKURA_CLEAN});fail(options.fixture.effects.includes(SAKURA_ID)&&options.fixture.slotKeys.includes("effect:"+SAKURA_ID)&&options.fixture.routes.includes(SAKURA_ID),"Exact original island fixture");}
   let outerRow=null;if(privateWestIsle){const row=rows.get("test/base-0.webp");fail(row?.sha256===OUTER_PARENT&&row.bytes===30088&&row.dimensions?.[0]===1990&&row.dimensions?.[1]===276,"Exact separate original west predecessor");outerRow=freeze({...row,destination:OUTER_DEST,bytes:OUTER_BYTES,sha256:OUTER_CLEAN});fail(OUTER_IDS.every(id=>options.fixture.effects.includes(id)&&options.fixture.slotKeys.includes("effect:"+id)&&options.fixture.routes.includes(id)),"Exact west island fixture");}
   const selectedRow=(key,a,glyph)=>a.supplemental?{...glyph.glyphs[key],dimensions:glyph.glyphs[key].size,destination:a.path}:privateSelectedRackPlate&&key==="table-consolidated-2"?finalPlateRow:privateStarBeam&&key==="house-3"?beamRow:privateStarDial&&key==="house-consolidated-1"?dialRow:privateSakura&&key==="base-consolidated-0"?sakuraRow:privateWestIsle&&key==="base-0"?outerRow:rows.get(a.path);
   let glyph=null;
   if(plan.inputKeys.some(k=>NATIVE_ASSET_ALIASES[k].supplemental)){
    fail(glyphRoot,"Missing mailbox supplemental root");
    glyph=await parseMailGlyphManifest(await get(assetURL(glyphRoot,"manifest.json")),gate);counts.manifestHashes++;
   }
   // A bounded compressed-byte verification lane only. No change to image
   // decode ordering, verified inventory, sky transfer, or GL/ready gates.
   // Abort every outstanding fetch on first failure and await all workers
   // before disposing the verified registry. No decode can begin early.
   if(privateParallelVerifiedFetch){
    const selected=new Map();
    for(const key of plan.inputKeys){gate();const a=NATIVE_ASSET_ALIASES[key];if(a.kind==="glyph-manifest")continue;
     const row=selectedRow(key,a,glyph),root=a.supplemental?glyphRoot:stage;
     fail(row,"Unpinned native batch input "+key);const url=assetURL(root,row.destination).href,old=selected.get(url);
     if(old)fail(old.row.bytes===row.bytes&&old.row.sha256===row.sha256&&JSON.stringify(old.row.dimensions)===JSON.stringify(row.dimensions),"Conflicting exact batch alias");
     else selected.set(url,{row,root});
    }
    if(privateSelectedRackPlate){
     for(const row of privateStudyBooksVariant?[rackMapRow,finalMapRow,...(privateGearVariant?[GEAR_MAP_ROW]:[])]:[rackMapRow]){const url=assetURL(stage,row.destination).href;fail(!selected.has(url),"Duplicate selected original map URL");selected.set(url,{row,root:stage});}
    }
    const queue=[...selected.values()];let index=0,inFlight=0,failed=false,firstFailure=null;
    async function worker(){
     while(!failed&&index<queue.length){const {row,root}=queue[index++];inFlight++;fetchBatch.maxInFlight=Math.max(fetchBatch.maxInFlight,inFlight);
      try{gate();await verifyRow(row,root);gate();fetchBatch.verified++;}
      catch(error){if(!failed){failed=true;firstFailure=error;aborted=true;controller?.abort();}return;}
      finally{inFlight--;}
     }
    }
    await Promise.all(Array.from({length:Math.min(fetchBatch.limit,queue.length)},worker));
    if(failed)throw firstFailure;gate();fail(inFlight===0&&fetchBatch.verified===queue.length&&verified.size===queue.length,"Incomplete exact verified fetch batch");
   }
   // Verify all selected input bytes first; never decode partial/mismatched art.
   for(const key of plan.inputKeys){
    gate();const a=NATIVE_ASSET_ALIASES[key];if(a.kind==="glyph-manifest"){data[key]=glyph.glyphs;continue;}
    const row=selectedRow(key,a,glyph);
    fail(row,"Unpinned native input "+key);
    const b=await verifyRow(row,a.supplemental?glyphRoot:stage);gate();
    if(a.kind==="json")data[key]=deepFreeze(decodeJSON(b));
    else if(a.kind==="bytes")data[key]=b;
    else {fail(Array.isArray(row.dimensions)&&row.dimensions.length===2,"Unpinned image size "+key);if(privateRoofMotion&&key==="roofAtlas")fail(row===ROOF_ASSET,"Exact roof endpoint row");else if(privateStarDial&&key==="starDialAtlas")fail(row===DIAL_ASSET,"Exact dial atlas row");else if(privateGearVariant&&key==="gearCels")fail(row===GEAR_ASSETS.gearCels,"Exact gear atlas row");else if(privateDishCels&&key==="dishCels")fail(row===DISH_ASSET,"Exact dish atlas row");else if(privateStudyVaultVariant&&key==="vaultCleanPatch")fail(row===VAULT_PATCH,"Exact bounded vault asset row");else if(privateGlass&&key==="glassAlpha")fail(row===GLASS_ALPHA,"Exact resident greenhouse alpha");else if(privateGlass&&key==="glassColor")fail(row===GLASS_COLOR,"Exact bounded greenhouse color");else if(privateIvy&&key==="ivyCels")fail(row===IVY_ASSET,"Exact bounded ivy atlas");else if(privateCabinetDrawers&&key==="cabinetCels")fail(row===CABINET_ASSET,"Exact bounded cabinet atlas");else if(shoreKey(key)){const [,w,h]=SHORE_PINS[key];fail(row.dimensions[0]===w&&row.dimensions[1]===h,"Exact retained shore size");}else if(!(privatePuppyRuntime&&key==="puppy"))sizes[key]=freeze([...row.dimensions]);else fail(row.dimensions[0]===80&&row.dimensions[1]===65,"Exact retained puppy size");}
   }
   if(privateRackVariant){
    const nextMap=deepFreeze(decodeJSON(await verifyRow(rackMapRow,stage)));
    const {verifyRackMapPair}=await import("./native-server-rack-source.js");gate();verifyRackMapPair(data.worldMap,nextMap);data.worldMap=nextMap;
    let rawGear=null;if(privateStudyBooksVariant){const composed=deepFreeze(decodeJSON(await verifyRow(finalMapRow,stage)));gate();if(privateTableLightVariant)data.worldMap=deepFreeze(verifyCoffeeComposedTableMapPair(data.worldMap,composed,COFFEE_COMPOSED_RECEIPT,{makeStudyBooksMap,verifyWorkshopMapPair}));else{verifyComposedTableMapPair(data.worldMap,composed,{makeStudyBooksMap,verifyWorkshopMapPair});data.worldMap=composed;}if(privateGearVariant){rawGear=deepFreeze(decodeJSON(await verifyRow(GEAR_MAP_ROW,stage)));gate();verifyGearMapPair(composed,rawGear);}}
    if(privateStarBeam){const {makeStarBeamMap}=await import("./native-star-beam-room.js");gate();data.worldMap=deepFreeze(makeStarBeamMap(data.worldMap));const bytes=await verifyRow(beamRow,stage);gate();fail(!verified.has(assetURL(stage,"test/house-3.webp").href)&&verified.get(assetURL(stage,beamRow.destination).href)===bytes&&(!privateStarProjector||!verified.has(assetURL(stage,"test/beam-variant/house-3.webp").href)),"Only selected final beam/projector plate verified and decoded");}
    if(privateStudyVaultVariant)data.worldMap=makeVaultDishMap(data.worldMap);
    if(privateStarProjector){const {makeStarProjectorMap}=await import("./native-star-projector-room.js");gate();data.worldMap=deepFreeze(makeStarProjectorMap(data.worldMap));}
    if(privateCabinetDrawers)data.worldMap=withCabinetDrawerMap(data.worldMap);if(privateIvy)data.worldMap=withIvyMap(data.worldMap);if(privateGearVariant)data.worldMap=deepFreeze(makeRuntimeGearMap(data.worldMap,rawGear));
    if(privateStarDial){data.worldMap=makeStarDialMap(data.worldMap);const bytes=await verifyRow(dialRow,stage);gate();fail(!verified.has(assetURL(stage,"test/house-consolidated-1.webp").href)&&verified.get(assetURL(stage,dialRow.destination).href)===bytes,"Only selected clean dial plate verified");}
    if(privateSakura){const {makeSakuraMap}=await import("./native-sakura-isle-room.js");gate();data.worldMap=deepFreeze(makeSakuraMap(data.worldMap));const bytes=await verifyRow(sakuraRow,stage);gate();fail(!verified.has(assetURL(stage,"test/base-consolidated-0.webp").href)&&verified.get(assetURL(stage,sakuraRow.destination).href)===bytes,"Only selected island clean plate verified and decoded");}
    if(privateWestIsle){const {makeOuterMap}=await import("./native-original-west-isle.js");gate();data.worldMap=deepFreeze(makeOuterMap(data.worldMap));const bytes=await verifyRow(outerRow,stage);gate();fail(!verified.has(assetURL(stage,"test/base-0.webp").href)&&verified.get(assetURL(stage,outerRow.destination).href)===bytes,"Only selected separate west island clean plate verified");}if(privateRoofMotion)data.worldMap=makeRoofMap(data.worldMap);if(privateGlass)data.worldMap=deepFreeze(withGlassMap(data.worldMap));
    const clean=await verifyRow(finalPlateRow,stage);gate();
    if(!privateSelectedRackPlate)verified.set(assetURL(stage,"test/table-consolidated-2.webp").href,clean);
    else fail(!verified.has(assetURL(stage,"test/table-consolidated-2.webp").href)&&verified.get(assetURL(stage,finalPlateRow.destination).href)===clean&&(!privateStudyBooksVariant||!verified.has(assetURL(stage,rackPlateRow.destination).href)),"Only selected clean plate verified and decoded");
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
   const validateTexture=(key,im)=>{fail(im&&Number.isInteger(im.width)&&Number.isInteger(im.height)&&im.width===(privateRoofMotion&&key==="roofAtlas"?ROOF_ASSET.dimensions[0]:privateStarDial&&key==="starDialAtlas"?DIAL_ASSET.dimensions[0]:privateGearVariant&&key==="gearCels"?GEAR_ASSETS.gearCels.dimensions[0]:privateDishCels&&key==="dishCels"?DISH_ASSET.dimensions[0]:privateStudyVaultVariant&&key==="vaultCleanPatch"?VAULT_PATCH.dimensions[0]:privateGlass&&key==="glassAlpha"?GLASS_ALPHA.dimensions[0]:privateGlass&&key==="glassColor"?GLASS_COLOR.dimensions[0]:privateIvy&&key==="ivyCels"?IVY_ASSET.dimensions[0]:privateCabinetDrawers&&key==="cabinetCels"?CABINET_ASSET.dimensions[0]:shoreKey(key)?SHORE_PINS[key][1]:privatePuppyRuntime&&key==="puppy"?80:sizes[key][0])&&im.height===(privateRoofMotion&&key==="roofAtlas"?ROOF_ASSET.dimensions[1]:privateStarDial&&key==="starDialAtlas"?DIAL_ASSET.dimensions[1]:privateGearVariant&&key==="gearCels"?GEAR_ASSETS.gearCels.dimensions[1]:privateDishCels&&key==="dishCels"?DISH_ASSET.dimensions[1]:privateStudyVaultVariant&&key==="vaultCleanPatch"?VAULT_PATCH.dimensions[1]:privateGlass&&key==="glassAlpha"?GLASS_ALPHA.dimensions[1]:privateGlass&&key==="glassColor"?GLASS_COLOR.dimensions[1]:privateIvy&&key==="ivyCels"?IVY_ASSET.dimensions[1]:privateCabinetDrawers&&key==="cabinetCels"?CABINET_ASSET.dimensions[1]:shoreKey(key)?SHORE_PINS[key][2]:privatePuppyRuntime&&key==="puppy"?65:sizes[key][1]),"Decoded asset size mismatch "+key);};
   // Start no decode until the full guarded byte inventory is verified.
   // Bounded three-way noncancelable ImageBitmap work, stage only in this
   // generation; ownership and all alias adoptions still original order.
   if(privateParallelTextureDecode){
    const requests=[],seen=new Set();
    for(const key of plan.inputKeys){const a=NATIVE_ASSET_ALIASES[key];if(a.kind!=="texture"||(privatePackedSkyBootInventory||privatePackedSkyRuntime)&&key==="sky")continue;
     const path=privateSelectedRackPlate&&key==="table-consolidated-2"?finalPlateRow.destination:privateStarBeam&&key==="house-3"?beamRow.destination:privateStarDial&&key==="house-consolidated-1"?dialRow.destination:privateSakura&&key==="base-consolidated-0"?sakuraRow.destination:privateWestIsle&&key==="base-0"?outerRow.destination:a.path,url=assetURL(a.supplemental?glyphRoot:stage,path).href;
     fail(!seen.has(url)&&verified.has(url),"Private parallel decode requires unique verified texture path "+key);seen.add(url);requests.push({key,path,url});
    }
    let next=0,inFlight=0,error=null;const wall=metrics?now():0;
    const worker=async()=>{while(!error&&next<requests.length){const {key,path,url}=requests[next++];let im=null;
     try{gate();inFlight++;decodeBatch.maxInFlight=Math.max(decodeBatch.maxInFlight,inFlight);const began=metrics?now():0;try{im=await decode(verified.get(url),path);}finally{inFlight--;if(metrics)metrics.decodeAwaitMs+=now()-began;}gate();validateTexture(key,im);if(error){im.close?.();return;}preparedDecodes.set(url,im);decodeBatch.completed++;decodeBatch.prepareLivePixels+=im.width*im.height;decodeBatch.preparePeakPixels=Math.max(decodeBatch.preparePeakPixels,decodeBatch.prepareLivePixels);im=null;}
     catch(e){im?.close?.();error??=e;return;}
    }};
    await Promise.all(Array.from({length:Math.min(decodeBatch.limit,requests.length)},worker));if(metrics)decodeBatch.wallMs=now()-wall;
    if(error)throw error;gate();fail(!inFlight&&decodeBatch.completed===requests.length&&preparedDecodes.size===requests.length,"Incomplete bounded parallel decode");
   }
   if(!streaming&&!privatePackedSkySourceProbe&&!privatePackedSkyShaderQualification)for(const key of plan.inputKeys){
    const a=NATIVE_ASSET_ALIASES[key];if(a.kind!=="texture"||(privatePackedSkyBootInventory||privatePackedSkyRuntime)&&key==="sky")continue;
    gate();const path=privateSelectedRackPlate&&key==="table-consolidated-2"?finalPlateRow.destination:privateStarBeam&&key==="house-3"?beamRow.destination:privateStarDial&&key==="house-consolidated-1"?dialRow.destination:privateSakura&&key==="base-consolidated-0"?sakuraRow.destination:privateWestIsle&&key==="base-0"?outerRow.destination:a.path,url=assetURL(a.supplemental?glyphRoot:stage,path).href;
    let im=decoded.get(url);
    if(!im){
     if(privateParallelTextureDecode){im=preparedDecodes.get(url);fail(im,"Missing exact prepared bitmap "+key);preparedDecodes.delete(url);decodeBatch.prepareLivePixels-=im.width*im.height;decodeBatch.orderedAdoptions++;}
     else{const began=metrics?now():0;im=await decode(verified.get(url),path);if(metrics)metrics.decodeAwaitMs+=now()-began;}
     // Decode may not be cancellable; discard bitmap if the tab hid while
     // outstanding. No next decode, allocation, or upload can begin.
     try{gate();validateTexture(key,im);}
     catch(e){im?.close?.();throw e;}
     decoded.set(url,im);counts.decoded++;accountDecoded(im);
    }
    if(privateRoofMotion&&key==="roofAtlas"){fail(!roofBitmap,"Duplicate roof endpoint bitmap");roofBitmap=im;}else if(privateStarDial&&key==="starDialAtlas"){fail(!dialBitmap,"Duplicate dial bitmap");dialBitmap=im;}else if(privateGearVariant&&key==="gearCels"){fail(!gearBitmap,"Duplicate gear atlas");gearBitmap=im;}else if(privateDishCels&&key==="dishCels"){fail(!dishBitmap,"Duplicate dish bitmap");dishBitmap=im;}else if(privateStudyVaultVariant&&key==="vaultCleanPatch"){fail(!vaultBitmap,"Duplicate vault clean patch");vaultBitmap=im;}else if(privateGlass&&key==="glassAlpha"){fail(!glassAlphaBitmap,"Duplicate resident greenhouse alpha");glassAlphaBitmap=im;}else if(privateGlass&&key==="glassColor"){fail(!glassBitmap,"Duplicate original greenhouse color");glassBitmap=im;}else if(privateIvy&&key==="ivyCels"){fail(!ivyBitmap,"Duplicate ivy atlas");ivyBitmap=im;}else if(privateCabinetDrawers&&key==="cabinetCels"){fail(!cabinetBitmap,"Duplicate cabinet atlas");cabinetBitmap=im;}else if(shoreKey(key)||privatePuppyRuntime&&key==="puppy"){fail(!retained.has(key),"Duplicate private puppy decode");decoded.delete(url);retained.set(key,im);}else images[key]=im;
   }
   if(privateParallelTextureDecode)fail(preparedDecodes.size===0&&decodeBatch.prepareLivePixels===0&&decodeBatch.orderedAdoptions===decodeBatch.completed,"Unclaimed bounded decode bitmap");if(!streaming)verified.clear();gate();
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
   function retainPuppySource(generation){gate();fail(privatePuppyRuntime&&uploading&&Number.isSafeInteger(generation)&&generation>0&&puppyRevoke.length===0,"Invalid puppy source lease");const im=retained.get("puppy");fail(im,"Missing retained original puppy");let live=true,subscriber=null;const consumer=freeze({generation,live:()=>live&&!closed,paint(g,p){gate();fail(live,"Revoked puppy lease");drawNativePuppy(g,im,p);},subscribe(cb){fail(live&&typeof cb==="function"&&!subscriber,"Invalid puppy subscription");subscriber=cb;return ()=>{if(subscriber===cb)subscriber=null;};}});puppyConsumers.add(consumer);puppyRevoke.push(()=>{live=false;const cb=subscriber;subscriber=null;cb?.();});return consumer;}
   let shoreClaimed=false;
   function retainShoreSource(){gate();fail(privateShoreRaster&&uploading&&!shoreClaimed&&Object.keys(SHORE_PINS).every(k=>retained.has(k)),"Fresh original shoreline source lease");shoreClaimed=true;const lease=freeze({paint(g,k,box){gate();fail(shoreClaimed&&own(SHORE_PINS,k)&&retained.has(k),"Exact original shore lease");g.drawImage(retained.get(k),...box);}});shoreConsumers.add(lease);return lease;}
   function takeRoofAtlas(){gate();fail(privateRoofMotion&&uploading&&roofBitmap&&!roofClaimed,"Exact unclaimed roof atlas lease");roofClaimed=true;return roofBitmap;}
   function takeDialAtlas(){gate();fail(privateStarDial&&uploading&&dialBitmap&&!dialClaimed,"Exact unclaimed dial immutable atlas");dialClaimed=true;return dialBitmap;}
   function takeVaultPatch(){gate();fail(privateStudyVaultVariant&&uploading&&vaultBitmap&&!vaultClaimed,"Exact unclaimed vault clean patch lease");vaultClaimed=true;return vaultBitmap;}
   function takeGearAtlas(){gate();fail(privateGearVariant&&uploading&&gearBitmap&&!gearClaimed,"Exact unclaimed gear texture lease");gearClaimed=true;return gearBitmap;}
   function takeDishAtlas(){gate();fail(privateDishCels&&uploading&&dishBitmap&&!dishClaimed,"Exact unclaimed dish texture lease");dishClaimed=true;return dishBitmap;}
   function takeGlassImage(){gate();fail(privateGlass&&uploading&&glassBitmap&&glassAlphaBitmap&&!glassClaimed,"Exact unclaimed greenhouse source");glassClaimed=true;return freeze({color:glassBitmap,alpha:glassAlphaBitmap});}
   function takeIvyAtlas(){gate();fail(privateIvy&&uploading&&ivyBitmap&&!ivyClaimed,"Exact unclaimed ivy atlas");ivyClaimed=true;return ivyBitmap;}
   function takeCabinetAtlas(){gate();fail(privateCabinetDrawers&&uploading&&cabinetBitmap&&!cabinetClaimed,"Exact unclaimed cabinet atlas");cabinetClaimed=true;return cabinetBitmap;}
   // Solely ordinary page-0 sources whose only post-preflight consumer is the
   // original atlas transaction. Raw sky, threshold backing, monitor, retained
   // puppy/shore and every specialized immutable source keep their old ownership.
   const retireBootKeys=new Set(["deskCompact","base-consolidated-0","base-0","playerCompact","house-consolidated-1","orreryAtlas","journalAtlas","blueAtlas","exteriorAtlas","pond-0","sofa-0","pond-1"]);
   function retireBootTexture(key){
    gate();fail(privateIncrementalBootRetirement&&uploading&&retireBootKeys.has(key)&&plan.inputKeys.includes(key)&&NATIVE_ASSET_ALIASES[key]?.kind==="texture","Undeclared early bitmap retirement");
    const im=images[key],byImage=[...decoded].filter(([,value])=>value===im);
    fail(im&&byImage.length===1&&Object.values(images).filter(value=>value===im).length===1&&![...retained.values()].includes(im),"Nonunique early bitmap ownership");
    const pixels=im.width*im.height;fail(Number.isSafeInteger(pixels)&&pixels>0,"Invalid early bitmap dimensions");
    im.close();decoded.delete(byImage[0][0]);delete images[key];bootRetirement.sources++;bootRetirement.pixels+=pixels;
    if(metrics){metrics.liveDecodedPixels-=pixels;fail(metrics.liveDecodedPixels>=0,"Early bitmap accounting");}
    return true;
   }
   function upload(factory){
    try{
     gate();fail(!rawMode||privatePackedSkyRuntime,"RAW sky source-only fixture has no upload/renderer");fail(!streaming&&!uploading&&!counts.uploaded&&typeof factory==="function","Native textures already uploaded or streaming required");uploading=true;
     const began=metrics?now():0;
      const borrowedImages=freeze({...images}),borrowedSizes=freeze({...sizes}),token=privateProjectionBorrow?freeze({}):null;
      const record=token?{images:borrowedImages,sizes:borrowedSizes,map:data.worldMap,manifestSHA256:C75_MANIFEST_SHA,active:true,claimed:false,gate,...(privatePackedSkyRuntime?{rawSkyOwner,rawSkyTransfer:true,rawSkyRuntime:true}:{})}:null;
      if(record)privateBorrows.set(token,record);
      try{
       backend=factory({images:borrowedImages,sizes:borrowedSizes,hidden:()=>closed||aborted||hidden(),...(retainMonitor?{retainTexture}:{}),...(privatePuppyRuntime?{retainPuppySource}:{}),...(privateShoreRaster?{retainShoreSource}:{}),...(token?{verifiedProjectionBorrow:token}:{}) ,...(privateIncrementalBootRetirement?{retireBootTexture:key=>{fail(record?.active&&record.claimed,"Inactive early bitmap lease");return retireBootKeys.has(key)?retireBootTexture(key):true;}}:{}),...(privatePackedSkyRuntime?{privatePackedSkyRuntime:true}:{})});
       if(record)fail(record.claimed,"Private plate borrow not consumed by synchronous factory");
      }finally{if(record){record.active=false;record.images=null;record.sizes=null;record.map=null;record.gate=null;record.rawSkyOwner=null;privateBorrows.delete(token);}}
      if(metrics)metrics.uploadCallMs+=now()-began;
     verifyBackend(backend);if(privateIncrementalBootRetirement)fail(bootRetirement.sources===retireBootKeys.size,"Incomplete unique early bitmap retirement");if(privateRoofMotion)fail(roofClaimed,"Unclaimed roof endpoint atlas");if(privateStarDial)fail(dialClaimed,"Unclaimed dial immutable atlas");if(privateGearVariant)fail(gearClaimed,"Unclaimed gear immutable atlas");if(privateDishCels)fail(dishClaimed,"Unclaimed dish immutable atlas");if(privatePackedSkyRuntime)fail(backend.capabilities.includes("native-private-packed-sky-source")&&rawSkyOwner?.snapshot().consumed&&rawSkyOwner.snapshot().rawBytes===0,"Unclaimed private RAW boot sky");fail(!retainMonitor||retained.size===1+Number(privatePuppyRuntime)+4*Number(privateShoreRaster),"Unclaimed retained original bitmap");if(privatePuppyRuntime)fail(retained.has("puppy")&&puppyRevoke.length===1,"Unclaimed puppy source lease");if(privateShoreRaster)fail(shoreClaimed,"Unclaimed shore source lease");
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
   return freeze({...(privatePackedSkyRuntime?{privatePackedSkyRuntime:true,rawSkySnapshot:rawSkyOwner.snapshot,...(privatePuppyRuntime?{privatePuppyRuntime:true}:{})}:{}),...(privatePackedSkyShaderQualification?{qualifyPackedSkyShader:softwareCorrectness=>{const p=qualifyPackedSkyShaderImpl(softwareCorrectness);rawSkyInspection??=p;return p;},rawSkySnapshot:rawSkyOwner.snapshot}:{}),...(privatePackedSkySourceProbe?{rawSkySource:rawSkyOwner.token,rawSkySnapshot:rawSkyOwner.snapshot}:{}),...(privatePackedSkyBootInventory?{inspectPackedSkyBootInventory:view=>{const p=inspectPackedSkyBootInventoryImpl(view);rawSkyInspection??=p;return p;},inspectPackedSkyBootTransfer:(view,gl,commands)=>{const p=inspectPackedSkyBootInventoryImpl(view,{gl,commands});rawSkyInspection??=p;return p;},rawSkySnapshot:rawSkyOwner.snapshot}:{}),...(privateGearVariant?{takeGearAtlas}:{}),...(privateStarDial?{takeDialAtlas}:{}),...(privateRoofMotion?{takeRoofAtlas}:{}),...(privateDishCels?{takeDishAtlas,takeVaultPatch}:{}),...(privateCabinetDrawers?{takeCabinetAtlas}:{}),...(privateIvy?{takeIvyAtlas}:{}),...(privateGlass?{takeGlassImage}:{}),plan,textureSizes:freeze({...sizes}),json:key=>lookup(key,"json"),bytes:key=>lookup(key,"bytes"),glyphManifest:key=>lookup(key,"glyph-manifest"),upload,...(streaming?{uploadStreaming}:{}),dispose,snapshot:()=>freeze({...counts,closed,fullWorld:plan.fullWorld,releaseQualified:false,...(retainMonitor?{retainedBitmaps:retained.size,retainedBitmapPixels:[...retained.values()].reduce((n,im)=>n+im.width*im.height,0)}:{}),...(metrics?{bootMetrics:freeze({...metrics})}:{}),...(privateParallelTextureDecode?{parallelDecode:freeze({...decodeBatch})}:{}),...(privateIncrementalBootRetirement?{bootRetirement:freeze({...bootRetirement})}:{}),...(privatePackedBinaryTransport?{binaryTransport:freeze({...binaryTransport})}:{}),...(privateParallelVerifiedFetch?{startupFetchBatch:freeze({...fetchBatch,orderedDecode:true,...(selectedRackSource?{selectedRackSource}:{}),...(selectedVaultSource?{selectedVaultSource}:{})})}:{})})});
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
