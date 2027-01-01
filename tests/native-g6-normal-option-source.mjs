import assert from "node:assert/strict";
import fs from "node:fs";
import vm from "node:vm";
const normal=fs.readFileSync("labs/world/native-packed-sky-regression-normal-entry.js","utf8");
const actual=fs.readFileSync("labs/world/native-provisional-combined-actual-entry.js","utf8");
// Extract the real source object expressions, then execute them with explicit
// dependency values. This compares effective configured flags rather than
// matching text tokens; the actual generated loopback identity proof is separate.
function objectAfter(source,marker){
 const start=source.indexOf(marker);assert(start>=0,marker);let i=source.indexOf("{",start+marker.length),depth=0,quote=null,escape=false;
 for(let j=i;j<source.length;j++){const c=source[j];if(quote){if(escape){escape=false;continue}if(c==="\\"){escape=true;continue}if(c===quote)quote=null;continue}if(c==="'"||c==='"'||c==="`"){quote=c;continue}if(c==="{")depth++;if(c==="}"&&--depth===0)return source.slice(i,j+1);}
 throw Error("Object expression not closed "+marker);
}
const object=(src,mark,context)=>vm.runInNewContext("("+objectAfter(src,mark)+")",context);
const stageRoot=new URL("https://example.invalid/g6/"),manifestURL=new URL("frozen-art-manifest.json",stageRoot),authority={kind:"authority"},n=73,gl={marker:"gl"},sourcePort={marker:"portal"},puppyPort={marker:"dog"};
function context(profile,cohort){return {URL,stageRoot,manifestURL,authority,assembly:{maxCommands:1999,privatePuppyRuntime:true},profileEnabled:profile,tabCohort:cohort,dog:true,combinedRooms:{},onError:()=>{},hostPort:null,createNativeUiRuntimePort:o=>o,createNativeAssetRegistry:o=>o,createLibraryShapeGpuProgram:(g,k,o)=>({g,k,o}),canvas:{},images:{},sizes:{},map:{depthOcclusion:{}},assets:{bytes:()=>new Uint8Array()},hidden:()=>false,onLost:()=>{},retainTexture:()=>{},persistentScreenSource:{},typedGestureProvider:{},privatePortalOpeningPort:sourcePort,puppyRasterProvider:puppyPort,MONITOR_TARGET:"monitor",prepareDepthOcclusion:()=>({}),verifiedProjectionBorrow:{},initialView:{authority},referenceBytes:new Uint8Array(),lifetime:{signal:null},by:()=>stageRoot,rows:new Map()};}
const flags=["includeUi","includeProjectedCat","includeProjectedMug","includeCombinedProjectedLounge","includeLibrary","includeDecorativeAmbient","includeOriginalAtlas","includeOrdinaryWorldPointer","includeStaticTreeLocator","includeMonitorRaster","includePersistentScreens","includeTypedWii","includeLabPuppy","continuousCustomPointer","includePlayerExhaust"];
function inspect(src,profile,cohort){
 const c=context(profile,cohort),a=object(src,"createMultiRegionAssembly(map,",c),r=object(src,"runtime=createNativeWorldRuntime(",c),u=r.uiFactory({injected:"ui"}),asset=r.registryFactory({injected:"assets"});
 const b=object(src,"createOrderedGpuBackend(canvas,images,sizes,",c),shape=b.shapeFactory(gl,n);
 return {flags:Object.fromEntries(flags.map(k=>[k,a[k]])),originalSeats:a.includeOriginalSeatActions===true,runtime:{portal:r.privatePortalOpening,puppy:r.privatePuppyRuntime,profile:r.profile,eventProfile:r.eventProfile,hasTab:Object.hasOwn(r,"tabProfile"),tab:r.tabProfile===cohort?.transition},ui:{mounted:u.privateMountedHost,continuity:u.continuousPointerPresentation},asset:{puppy:asset.privatePuppyRuntime,packed:asset.privatePackedSkyRuntime,borrow:asset.privateProjectionBorrow},backend:{dog:b.puppyRasterProvider===puppyPort,portal:b.privatePortalOpeningPort===sourcePort,exhaust:shape.o?.allowExhaust,dense:b.denseImmutableAtlas,monitor:b.monitorRaster,stencil:b.enableStencilScopes,batched:b.batchedNativeStrokes,packed:!!b.privatePackedSkySource}};
}
const tab={transition:()=>{}},p=inspect(normal,true,tab),plain=inspect(normal,false,null),diag=inspect(actual,true,null);
for(const k of flags){assert.equal(p.flags[k],true,k);assert.equal(diag.flags[k],true,"actual "+k)}
assert(p.originalSeats&&plain.originalSeats&&!diag.originalSeats,"Seat fix only enabled in fixed successor");
for(const k of ["ui","asset","backend"]) {assert.deepEqual(JSON.parse(JSON.stringify(p[k])),JSON.parse(JSON.stringify(diag[k])),k);for(const [name,v] of Object.entries(p[k]))assert.equal(v,true,k+" "+name)}
for(const row of [p,plain,diag]){assert.equal(row.runtime.portal,true);assert.equal(row.runtime.puppy,true);}
assert(p.runtime.profile&&p.runtime.eventProfile&&p.runtime.hasTab&&p.runtime.tab);
assert(!plain.runtime.profile&&!plain.runtime.eventProfile&&!plain.runtime.hasTab);
const seal=object(normal,"sourceSeal:",{SOURCE:"4912ce6da2e8f4c931facf7c3e6b469d33fa7a5e",SEAT_SOURCE:"98c9ec90f6bf28e844e3f964dfa006e5f1da17c2",BUILD_COMMIT:"unique-build",BUILD_TREE:"unique-tree",ENTRY_REVISION:"unique-revision",MAP:"map",MANIFEST:"manifest",SIDECAR:"sidecar",RAW:"raw",scopeText:{textContent:"scope"}});
assert.equal(seal.rendererCommit,"4912ce6da2e8f4c931facf7c3e6b469d33fa7a5e");assert.equal(seal.seatSourceCommit,"98c9ec90f6bf28e844e3f964dfa006e5f1da17c2");assert.equal(seal.buildCommit,"unique-build");assert.equal(seal.buildTree,"unique-tree");assert.equal(seal.entryRevision,"unique-revision");assert.deepEqual([seal.worldMapSHA256,seal.artManifestSHA256,seal.packedSkySidecarSHA256,seal.packedSkyRawSHA256],["map","manifest","sidecar","raw"]);
console.log("Effective fixed normal options equal actual combined dog/cursor/portal/exhaust owners; fixed original seats enabled, cohort profile-only, source/build seal retained.");
