import {createGlassGpu,isGlassMap,reverseGlassMap,GLASS_CAP} from "./native-greenhouse-glass.js";
import {createIvyGpu,projectedIvyBox,isIvyMap,IVY_CAP} from "./native-workshop-ivy.js";
import {GEAR_CAP,createGearCelsGpu,reverseRuntimeGearMap} from "./native-original-lab-gear.js";
import {createThresholdCelOwner,splitThresholdScissors} from "./native-portal-threshold-cels.js";
import {createCabinetGpu,projectedCabinetBox,splitCabinetScissors,isCabinetDrawerMap,CABINET_CAP} from "./native-cabinet-drawers.js";
// Ordered native GPU texture pages & geometry. Original art uploaded once.
// Explicit projected authored exception is opt-in, two tiny bounded targets;
// existing/default renderer never allocates or uploads mutable source canvas.
import {createNativeGpuElapsedProfiler} from "./native-gpu-elapsed-profile.js";
import {createPrinterRasterGpu,PRINTER_RASTER_CAP} from "./native-printer-raster.js";
import {createRoofGpu,ROOF_CAP,reverseRoofMap,projectRoof,ROOF_SUPPORT} from "./native-observatory-roof-motion.js";
import {createStarDialGpu,DIAL_CAP,reverseStarDialMap} from "./native-star-dial-room.js";
import {createStarProjectorGpu,PROJECTOR_CAP,PROJECTOR_IDS} from "./native-star-projector-room.js";
import {createSakuraGpu,SAKURA_CAP,SAKURA_KEYS,reverseSakuraMap} from "./native-sakura-isle-room.js";
import {createOuterIslesGpu,OUTER_CAP,OUTER_KEYS,OUTER_CLEAN,reverseOuterMap} from "./native-original-west-isle.js";
import {createStarBeamGpu,BEAM_CAP} from "./native-star-beam-room.js";
import {createTableConstellationGpu,TABLE_CONSTELLATION_CAP} from "./native-coffee-table-light.js";
import {createShoreRasterGpu,SHORE_CAP} from "./native-shore-raster.js";
import {createCatDreamRasterGpu,CAT_DREAM_RASTER_CAP} from "./native-cat-dream-raster.js";
import {createStudyVaultGpu,VAULT_CAP} from "./native-study-vault-room.js";
import {createVaultCleanGpu,projectVaultCrop} from "./native-vault-clean-gpu.js";
import {createOriginalDishGpu,DISH_CAP,projectedDishBox,splitDishScissors} from "./native-original-dish-cels.js";
import {assertVaultDishMap} from "./native-vault-dish-map.js";
import {createStudyBooksGpu,STUDY_CAP} from "./native-study-books-room.js";
import {createWorkshopOverlayGpu,WORKSHOP_CAP} from "./native-workshop-display-scope-gpu.js";
import {assertComposedTableSeal} from "./native-study-workshop-table.js";
import {createPrivatePortalOpeningGpu,isPortalOpeningPort} from "./native-portal-opening-owner.js";
import {createNativePackedSkyMainOwner,uploadNativePackedSkyRaw} from "./gpu-native-packed-sky-main.js";
import {createPrivateResponsiveAtlasOwner} from "./native-private-responsive-atlas.js";
import {preparePrivateBootProjection,transformPrivateBootProjection,measurePrivateBootView} from "./native-static-projected-boot.js";
import {planDenseImmutableTexturePages} from "./gpu-dense-immutable-atlas.js";
import {packAtlas} from "../../src/engine/render/scene-v2/atlas-pack.js";
import {createSceneProgram,createAnalyticClipSceneProgram,sceneInstanceStride} from "../../src/engine/render/scene-v2/gpu-backend.js";
import {slicePreflight} from "./native-gpu-slice.js";
import {createShapeGpuProgram} from "./gpu-native-shapes.js";
import {createTexturedMeshProgram} from "./gpu-textured-mesh.js";
import {isHeldPuppyRasterPort} from "./native-puppy-source.js";
import {createHeldPuppyGpuParticipant} from "./native-held-puppy-gpu-participant.js";
import {createGpuDepthGroups} from "./gpu-depth-groups.js";
import {createNativeStencilScopes} from "./gpu-native-stencil-scopes.js";
import {validateScopedCommands,drawScopedCommands} from "./gpu-scoped-command-pass.js";
import {createNativeMonitorRaster} from "./native-monitor-raster.js";
import {createPersistentScreenBatch,planPersistentCRT} from "./native-persistent-screen-batch.js";
import {createTypedGestureGpuOwner} from "./native-typed-gesture-gpu-owner.js";
import {isOwnedTypedGesturePort} from "./native-typed-lounge-gesture.js";
import {createSharedActorTransaction} from "./native-shared-actor-transaction.js";
import {planProjectedTarget,PROJECTED_TARGET_LIMITS} from "./native-projected-actor-owner.js";
import {createNativeTargetOwner} from "./gpu-native-target-owner.js";
import {createNativeSpriteShadowOwner} from "./gpu-native-sprite-shadow.js";
import {createProjectedActorOwner} from "./native-projected-actor-owner.js";
// Held source-only typed upload probe. No normal draw or shader admission.
export {createHeldPackedSkyBootWriter} from "./gpu-packed-raw-sky-boot-probe.js";
const GUTTER=2;
export function planTexturePages(sizes,{maxDim=4096,maxPixels=12_000_000,maxPages=4}={}){
 const items=Object.entries(sizes).map(([id,[w,h]])=>({id,width:w+GUTTER*2,height:h+GUTTER*2}));
 const pack=group=>packAtlas(group,{maxWidth:maxDim,maxHeight:maxDim,maxArea:maxPixels});
 const chunks=[];let group=[];
 for(const item of items){
  if(!pack([item]))throw Error("Source exceeds texture page limits");
  if(group.length&&!pack([...group,item])){chunks.push(group);group=[];}
  group.push(item);
 }if(group.length)chunks.push(group);
 const pages=chunks.map(pack);if(pages.length>maxPages||pages.reduce((n,p)=>n+p.area,0)>maxPixels)throw Error("Texture residency budget exceeded");
 const locations=new Map();
 pages.forEach((page,index)=>{for(const [key,s] of page.slots)locations.set(key,{page:index,x:s.x+GUTTER,y:s.y+GUTTER,width:s.width-GUTTER*2,height:s.height-GUTTER*2});});
 return {pages,locations,pixels:pages.reduce((n,p)=>n+p.area,0),sourcePixels:Object.values(sizes).reduce((n,[w,h])=>n+w*h,0)};
}
export function compilePackedCommands(commands,plan,project,buffer){
 if(sceneInstanceStride!==34||commands.length*sceneInstanceStride>buffer.length)throw Error("Command ABI/capacity");
 const [sx,sy,ox,oy]=project;if(project.some(v=>!Number.isFinite(v))||sx<=0||sy<=0)throw Error("Invalid projection");
 const runs=[];
 for(const [i,c] of commands.entries()){
  const loc=plan.locations.get(c.key);if(!loc)throw Error("Unpinned texture "+c.key);
  const page=plan.pages[loc.page],[x,y,w,h]=c.source;
  if(w<=0||h<=0||x<0||y<0||x+w>loc.width||y+h>loc.height||!Number.isFinite(c.alpha)||c.alpha<0||c.alpha>1)throw Error("Invalid instance");
  const q=c.quad.map((v,j)=>j%2===0?v*sx+ox:v*sy+oy),[x0,y0,x1,y1,x2,y2,x3,y3]=q;
  if(q.some(v=>!Number.isFinite(v))||Math.abs(x3-x1-x2+x0)>1e-5||Math.abs(y3-y1-y2+y0)>1e-5)throw Error("Unsupported non-affine quad");
  const u=loc.x+x,v=loc.y+y,tw=page.width,th=page.height,p=c.parentLocal??[0,0,1,0,0,1,1,1];
  if(c.parentLocal!=null&&(!Array.isArray(p)||p.length!==8||p.some(n=>!Number.isFinite(n))||Math.abs(p[6]-p[2]-p[4]+p[0])>1e-6||Math.abs(p[7]-p[3]-p[5]+p[1])>1e-6))throw Error("Unsupported affine sprite parent clip");
  buffer.set([x0,y0,x1-x0,y1-y0,x2-x0,y2-y0,
   u/tw,v/th,(u+w)/tw,(v+h)/th,(u+.5)/tw,(v+.5)/th,(u+w-.5)/tw,(v+h-.5)/th,
   0,0,1,1,c.alpha,0,c.parentLocal?1:0,0,0,0,0,0,1,1,
   p[0],p[1],p[2]-p[0],p[3]-p[1],p[4]-p[0],p[5]-p[1]],i*sceneInstanceStride);
  const last=runs.at(-1);
  // Consecutive identical atlas pages only; painter ordering is immutable.
  if(last?.page===loc.page)last.count++;else runs.push({page:loc.page,start:i,count:1});
 }
 return runs;
}
// Unknown commands fail closed; never accidentally interpret a clipped vector as an ordinary sprite.
export function mixedCommandKind(c){
 if(c.kind===undefined||c.kind==="sprite")return "sprite";
 if(c.kind==="shape")return "shape";
 if(c.kind==="textured-mesh"||c.kind==="repeat-sprite")return "mesh";
 throw Error("Unsupported ordered command "+c.kind);
}
export function orderedMixedRuns(commands,plan,meshSpans){
 const runs=[];let si=0,vi=0,mi=0;
 for(const c of commands){
  const kind=mixedCommandKind(c);let page=-1,start,count=1;
  if(kind==="shape")start=vi++;
  else if(kind==="sprite"){start=si++;const loc=plan.locations.get(c.key);if(!loc)throw Error("Unpinned texture "+c.key);page=loc.page;}
  else{const span=meshSpans[mi++];if(!span)throw Error("Missing mesh span");({page,start,count}=span);if(!count)continue;}
  const last=runs.at(-1);
  // Only consecutive compatible program/page and contiguous buffer range.
  if(last?.kind===kind&&last.page===page&&last.start+last.count===start)last.count+=count;
  else runs.push({kind,page,start,count});
 }
 if(mi!==meshSpans.length)throw Error("Unused mesh spans");
 return runs;
}
const attributes=[["iWorldX",4,0],["iWorldY",2,4],["iUv",4,6],["iClamp",4,10],["iLocal",4,14],["iMeta",4,18],["iRamp",2,22],["iShadow",4,24],["iParentX",4,28],["iParentY",2,32]];
export function createOrderedGpuBackend(canvas,images,sizes,{preflight=slicePreflight,hidden=()=>document.hidden,maxCommands=1024,maxPixels=12_000_000,maxMeshVertices=0,shapeFactory=createShapeGpuProgram,onLost=()=>{},depthData=null,enableStencilScopes=false,nativeTargets=null,deferTextureUploads=false,projectedTargets=null,projectedTargetLimits=undefined,projectedOwnerFactory=createProjectedActorOwner,enableNativeSpriteShadows=false,denseImmutableAtlas=false,denseImmutableBlossom=false,boundedLibraryStencilMarks=false,denseImmutableMonitor=false,monitorRaster=false,retainTexture=null,persistentScreenSource=null,typedGestureProvider=null,batchedNativeStrokes=false,analyticSingleSpriteClips=false,privateBootProjection=null,privateResponsiveProjection=null,privatePackedSkySource=null,puppyRasterProvider=null,privatePortalOpeningPort=null,privateMonitorCropTransfers=false,privateGpuResidentPortal=false,privatePrinterRaster=false,privateCatDreamRaster=false,privateRackVariant=false,shoreSource=null,privateStudyBooksVariant=false,privateWorkshopVariant=false,workshopPostRows=null,privateStarBeam=false,privateStarProjector=false,privateSakura=false,privateWestIsle=false,privateTableLightVariant=false,privateStudyVaultVariant=false,privateDishAtlas=null,privateGearImage=null,privateVaultPatch=null,privateCabinetAtlas=null,privateIvyAtlas=null,privateGlassImage=null,gpuElapsedProfile=false,gpuElapsedPassTiming=false,privateThresholdCelImages=null,privateStarDialAtlas=null,privateRoofAtlas=null}={}){
 const packedSkyEnabled=privatePackedSkySource!==null;
 if(privateThresholdCelImages&&(!privatePortalOpeningPort||!packedSkyEnabled||!privateResponsiveProjection))return {ok:false,reason:"HOLD threshold exact original portal and static atlas scope"};
 if(privateStudyVaultVariant!==!!privateVaultPatch||privateStudyVaultVariant!==!!privateDishAtlas||privateStudyVaultVariant&&(!privateStarBeam||!privateTableLightVariant||!packedSkyEnabled||!privateRackVariant||!privateStudyBooksVariant||!privateWorkshopVariant||!shoreSource))return {ok:false,reason:"HOLD original base variants require exact composed scope"};
 let dialPredecessor=privateResponsiveProjection?.map;if(privateGlassImage){try{if(!privateRoofAtlas||!privateWestIsle||!isGlassMap(dialPredecessor))throw Error("Exact original greenhouse predecessor");dialPredecessor=reverseGlassMap(dialPredecessor);}catch(e){return {ok:false,reason:String(e)};}}if(privateRoofAtlas){try{if(!privateStarDialAtlas||!privateSakura||!privateIvyAtlas)throw Error("Exact roof after Sakura and ivy predecessor");dialPredecessor=reverseRoofMap(dialPredecessor);}catch(e){return {ok:false,reason:String(e)};}}if(privateWestIsle){try{if(!privateSakura||!privateIvyAtlas)throw Error("Exact west island predecessor");dialPredecessor=reverseOuterMap(dialPredecessor);}catch(e){return {ok:false,reason:String(e)};}}if(privateSakura){try{if(!privateStarDialAtlas||!privateGearImage||!privateCabinetAtlas||!privateStarProjector||!privateStudyVaultVariant)throw Error("Exact composed sakura predecessor");dialPredecessor=reverseSakuraMap(dialPredecessor);}catch(e){return {ok:false,reason:String(e)};}}if(privateStarDialAtlas){try{if(!privateStudyVaultVariant)throw Error("Exact star dial predecessor");dialPredecessor=reverseStarDialMap(dialPredecessor);}catch(e){return {ok:false,reason:String(e)};}}
 if(privateStudyVaultVariant){try{assertVaultDishMap(privateGearImage?reverseRuntimeGearMap(dialPredecessor):dialPredecessor);}catch(e){return {ok:false,reason:String(e)};}}
 if(privatePrinterRaster&&(!packedSkyEnabled||!puppyRasterProvider||!typedGestureProvider||!persistentScreenSource))return {ok:false,reason:"HOLD exact original printer scope"};
 if(privateCatDreamRaster&&(!packedSkyEnabled||!puppyRasterProvider||!typedGestureProvider||!persistentScreenSource))return {ok:false,reason:"HOLD exact cat dream scope"};
 if(privateStarProjector&&(!privateStarBeam||!privateStudyVaultVariant||!privateResponsiveProjection?.map?.starProjectorMotion))return {ok:false,reason:"HOLD exact original projector composition"};
 if(privateStarBeam&&(!shoreSource||!privateResponsiveProjection?.map?.starBeamMotion))return {ok:false,reason:"HOLD original beam art"};
 if(shoreSource&&(!privateRackVariant||!packedSkyEnabled||!privateCatDreamRaster||!privatePrinterRaster))return {ok:false,reason:"HOLD exact original shoreline scope"};
 if(privateRackVariant&&(!packedSkyEnabled||!puppyRasterProvider||!privateResponsiveProjection?.map?.serverRackMotion))return {ok:false,reason:"HOLD exact original rack art"};
 if(privateStarProjector&&(!privateStarBeam||!privateStudyVaultVariant||!privateResponsiveProjection?.map?.starProjectorMotion))return {ok:false,reason:"HOLD exact original projector composition"};
 if(privateStarBeam&&(!shoreSource||!privateResponsiveProjection?.map?.starBeamMotion))return {ok:false,reason:"HOLD original beam art"};
 if(privateStudyBooksVariant&&(!privateRackVariant||!privateResponsiveProjection?.map?.studyBooksMotion))return {ok:false,reason:"HOLD exact original study art"};
 if(privateIvyAtlas&&(!privateCabinetAtlas||!privateGearImage||!isIvyMap(privateResponsiveProjection?.map)))return {ok:false,reason:"HOLD exact original ivy source"};
 if(privateCabinetAtlas&&(!privateStarProjector||!privateStudyVaultVariant||!privateTableLightVariant||!privateStarBeam||!isCabinetDrawerMap(privateResponsiveProjection?.map)))return {ok:false,reason:"HOLD exact original cabinet source"};
 if(privateTableLightVariant&&(!privateStudyBooksVariant||!privateWorkshopVariant||!privateRackVariant||!shoreSource||!privateResponsiveProjection))return {ok:false,reason:"HOLD exact final coffee table source variant"};
 if(privateWorkshopVariant&&(!privateRackVariant||!workshopPostRows||privateResponsiveProjection?.map?.workshopDisplayScopeMotion?.captureRun!==53240370213))return {ok:false,reason:"HOLD exact workshop source variant"};
 const privateGearVariant=!!privateGearImage;if(privateGearVariant&&(!privateStudyVaultVariant||!privateResponsiveProjection.map.labGearMotion))return {ok:false,reason:"HOLD exact original gear predecessor"};
 if(privateStudyBooksVariant&&privateWorkshopVariant){try{assertComposedTableSeal(privateGearVariant?reverseRuntimeGearMap(dialPredecessor):dialPredecessor);}catch(e){return {ok:false,reason:String(e)};}}
 if(typeof privateMonitorCropTransfers!=="boolean"||privateMonitorCropTransfers&&(!packedSkyEnabled||!persistentScreenSource||!typedGestureProvider))return {ok:false,reason:"HOLD private monitor crop exact combined source"};
 if(puppyRasterProvider&&(!isHeldPuppyRasterPort(puppyRasterProvider)||!packedSkyEnabled||!typedGestureProvider||!persistentScreenSource||!depthData))return {ok:false,reason:"HOLD exact optional dynamic puppy owner"};
 if(packedSkyEnabled&&(!privateResponsiveProjection||privatePackedSkySource?.token!==privateResponsiveProjection.token||!privatePackedSkySource.token||!denseImmutableAtlas||!denseImmutableBlossom||!denseImmutableMonitor||deferTextureUploads))return {ok:false,reason:"HOLD typed RAW sky requires private exact responsive registry borrow"};
 if(privateResponsiveProjection&&(privateBootProjection||!denseImmutableAtlas||!denseImmutableBlossom||!denseImmutableMonitor||!monitorRaster||typeof retainTexture!=="function"||deferTextureUploads))return {ok:false,reason:"HOLD private responsive exact combined53 retained monitor and eager source"};
 if(typedGestureProvider&&(!isOwnedTypedGesturePort(typedGestureProvider)||!persistentScreenSource||projectedTargets||projectedTargetLimits!==undefined))return {ok:false,reason:"HOLD typed lounge transaction requires persistent screens and no legacy catalog"};
 if(privatePortalOpeningPort&&(!isPortalOpeningPort(privatePortalOpeningPort)||!packedSkyEnabled||!typedGestureProvider||!persistentScreenSource))return {ok:false,reason:"HOLD portal opening requires exact packed shared source"};
 const candidate=preflight(canvas,hidden);if(!candidate.ok)return candidate;
 const gl=candidate.gl,tex=[];
 let program=null,vao=null,vbo=null,shapeProgram=null,meshProgram=null,depthProgram=null,stencilProgram=null,targetOwner=null,screenOwner=null,projectedOwner=null,typedOwner=null,puppyOwner=null,actorTransaction=null,shadowOwner=null,bootProjectionOwner=null,responsiveAtlasOwner=null,packedSkyOwner=null,portalOwner=null,thresholdOwner=null,thresholdPrepared=null,thresholdBoundary=null,thresholdSamples=0,thresholdWasActive=false,printerOwner=null,catDreamOwner=null,shoreOwner=null,constellationOwner=null,beamOwner=null,projectorOwner=null,sakuraOwner=null,westIsleOwner=null,dialOwner=null,roofOwner=null,roofActive=null,roofBox=null,roofSamples=0,studyBooksOwner=null,workshopOwner=null,ivyOwner=null,glassOwner=null,ivyActive=null,ivyBox=null,ivySamples=0,cabinetOwner=null,cabinetActive=null,cabinetBox=null,cabinetSamples=0,vaultOwner=null,vaultPatchOwner=null,vaultActive=null,vaultBox=null,vaultSamples=0,gearOwner=null,dishOwner=null,dishActive=null,dishBox=null,dishSamples=0,portalBoundary=null,portalSamples=0,closed=false,listening=false,plan=null,samplePlan=null,puppySlot=null,uploads=0,uploadedPixels=0,frames=0,calls=0,geometryBytes=0,lastCommands=0,lastRuns=0,lastStrips=0;
 let gpuElapsed=null,zeroAlphaEastBaseSkipped=0;const zeroAlphaEastBase=privateWestIsle&&privateResponsiveProjection?.map?.eastIsleMotion?.cleanPlateSha256===OUTER_CLEAN;
 let buffer=new Float32Array(sceneInstanceStride*maxCommands);
 let analyticClipUniforms=null,analyticClipDraws=0,analyticClipReason=null;
 let textureReady=false;const supplied=deferTextureUploads?new Set():null;
 function putTexture(key,im){
  if(closed||hidden())throw Error("Hidden or closed before source upload");
  const loc=plan.locations.get(key);if(!loc||!im||(im.naturalWidth??im.width)!==loc.width||(im.naturalHeight??im.height)!==loc.height)throw Error("Unpinned image dimensions");
  if(supplied){if(textureReady||supplied.has(key))throw Error("Duplicate or committed native source upload");gl.activeTexture(gl.TEXTURE0);gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL,true);gl.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL,false);}
  gl.bindTexture(gl.TEXTURE_2D,tex[loc.page]);gl.texSubImage2D(gl.TEXTURE_2D,0,loc.x,loc.y,gl.RGBA,gl.UNSIGNED_BYTE,im);uploads++;uploadedPixels+=loc.width*loc.height;
  supplied?.add(key);return true;
 }
 function finishTextureUpload(){
  if(closed||hidden()||!supplied||textureReady||supplied.size!==plan.locations.size||uploads!==plan.locations.size||gl.getError()!==gl.NO_ERROR)throw Error("Incomplete native texture transaction");
  textureReady=true;return true;
 }
 const dispose=(lose=false)=>{if(closed)return;closed=true;
  gpuElapsed?.dispose();
  if(listening)canvas.removeEventListener("webglcontextlost",lost);
  responsiveAtlasOwner?.retire();bootProjectionOwner?.dispose();packedSkyOwner?.dispose();packedSkyOwner=null;portalOwner?.dispose();portalOwner=null;thresholdOwner?.dispose();thresholdOwner=null;printerOwner?.dispose();printerOwner=null;catDreamOwner?.dispose();catDreamOwner=null;shoreOwner?.dispose();shoreOwner=null;constellationOwner?.dispose();constellationOwner=null;beamOwner?.dispose();beamOwner=null;projectorOwner?.dispose();projectorOwner=null;sakuraOwner?.dispose();sakuraOwner=null;westIsleOwner?.dispose();westIsleOwner=null;dialOwner?.dispose();dialOwner=null;roofOwner?.dispose();roofOwner=null;studyBooksOwner?.dispose();studyBooksOwner=null;workshopOwner?.dispose();workshopOwner=null;ivyOwner?.dispose();ivyOwner=null;glassOwner?.dispose();glassOwner=null;cabinetOwner?.dispose();cabinetOwner=null;vaultOwner?.dispose();vaultOwner=null;vaultPatchOwner?.dispose();vaultPatchOwner=null;gearOwner?.dispose();gearOwner=null;dishOwner?.dispose();dishOwner=null;for(const t of tex)gl.deleteTexture(t);tex.length=0;shapeProgram?.dispose();shapeProgram=null;meshProgram?.dispose();meshProgram=null;depthProgram?.dispose();depthProgram=null;stencilProgram?.dispose();stencilProgram=null;targetOwner?.dispose();targetOwner=null;screenOwner?.dispose();screenOwner=null;projectedOwner?.dispose();projectedOwner=null;typedOwner?.dispose();typedOwner=null;puppyOwner?.park();puppyOwner=null;actorTransaction=null;shadowOwner?.dispose();shadowOwner=null;if(program)gl.deleteProgram(program);if(vao)gl.deleteVertexArray(vao);if(vbo)gl.deleteBuffer(vbo);
  buffer=null;canvas.width=canvas.height=1;if(lose)gl.getExtension("WEBGL_lose_context")?.loseContext();
 };
 const lost=e=>{e.preventDefault();dispose(false);onLost();};
 let locations;
 try{
  if(hidden())throw Error("Hidden");
  plan=denseImmutableAtlas?planDenseImmutableTexturePages(sizes,{maxDim:Math.min(4096,gl.getParameter(gl.MAX_TEXTURE_SIZE)),maxPixels,maxPages:2,includeBlossom:denseImmutableBlossom,includeMonitor:denseImmutableMonitor}):planTexturePages(sizes,{maxDim:Math.min(4096,gl.getParameter(gl.MAX_TEXTURE_SIZE)),maxPixels});
  samplePlan=plan;
  if(puppyRasterProvider){const page=plan.pages[1],r={x:1362,y:2503,width:68,height:52};if(plan.locations.size!==55||plan.pages.length!==2||plan.pixels!==17777160||!page||r.x+r.width>page.width||r.y+r.height>page.height||[...page.slots.values()].some(v=>v.x<r.x+r.width&&v.x+v.width>r.x&&v.y<r.y+r.height&&v.y+v.height>r.y))throw Error("HOLD original packed puppy slot overlaps");puppySlot=Object.freeze({page:1,x:1364,y:2505,width:64,height:48});samplePlan={...plan,locations:new Map([...plan.locations,["puppy-raster",puppySlot]])};}
  if(privateResponsiveProjection){
   const m=privateResponsiveProjection.measurement;
   if(!m?.view||canvas.width!==m.view.width||canvas.height!==m.view.height)throw Error("Private responsive initial backing mismatch");
   const checked=measurePrivateBootView({w:m.view.w,h:m.view.h,dpr:m.dpr,visual:m.visual});
   if(checked.key!==m.key||JSON.stringify(checked.view)!==JSON.stringify(m.view))throw Error("Private responsive measurement mismatch");
   bootProjectionOwner=preparePrivateBootProjection({map:privateResponsiveProjection.map,atlas:plan,view:checked.view,images,sizes,borrowToken:privateResponsiveProjection.token,hidden,includeMonitor:true,allowLinear:true,rawSkyRuntime:packedSkyEnabled});
   responsiveAtlasOwner=createPrivateResponsiveAtlasOwner({map:privateResponsiveProjection.map,atlas:plan,initialMeasurement:checked,initialPlan:bootProjectionOwner.plan,manifestBytes:privateResponsiveProjection.manifestBytes,fetchBytes:privateResponsiveProjection.fetchBytes,privateRackVariant,privateStudyBooksVariant,privateWorkshopVariant,privateStarBeam,privateTableLightVariant,privateStudyVaultVariant,privateStarProjector,privateGearVariant,privateCabinetDrawers:!!privateCabinetAtlas,privateIvy:!!privateIvyAtlas,privateGlass:!!privateGlassImage,privateStarDial:!!privateStarDialAtlas,privateSakura,privateWestIsle,privateRoofMotion:!!privateRoofAtlas,hidden,maxCommands,
    write(row){gl.activeTexture(gl.TEXTURE0);gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL,true);gl.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL,false);gl.bindTexture(gl.TEXTURE_2D,tex[row.page]);gl.texSubImage2D(gl.TEXTURE_2D,0,row.rect[0],row.rect[1],gl.RGBA,gl.UNSIGNED_BYTE,row.image);return true;},
    guard:()=>!gl.isContextLost()&&gl.getError()===gl.NO_ERROR&&!gl.isContextLost()});
   if(gl.isContextLost()||gl.getError()!==gl.NO_ERROR)throw Error("Private responsive pre-allocation GPU guard");
  }else if(privateBootProjection){
   if(!denseImmutableAtlas||!denseImmutableBlossom||deferTextureUploads||!privateBootProjection.view||canvas.width!==privateBootProjection.view.width||canvas.height!==privateBootProjection.view.height)throw Error("Private boot projection requires exact initial dense eager view");
   bootProjectionOwner=preparePrivateBootProjection({map:privateBootProjection.map,atlas:plan,view:privateBootProjection.view,images,sizes,borrowToken:privateBootProjection.token,hidden,includeMonitor:denseImmutableMonitor});
   if(gl.isContextLost()||gl.getError()!==gl.NO_ERROR)throw Error("Private boot projection pre-allocation GPU guard");
  }
  gl.activeTexture(gl.TEXTURE0);gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL,true);gl.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL,false);
  for(const page of plan.pages){
   if(hidden())throw Error("Hidden before texture allocation");
   const t=gl.createTexture();if(!t)throw Error("Texture page allocation");tex.push(t);gl.bindTexture(gl.TEXTURE_2D,t);
   for(const p of [gl.TEXTURE_MIN_FILTER,gl.TEXTURE_MAG_FILTER])gl.texParameteri(gl.TEXTURE_2D,p,gl.LINEAR);
   for(const p of [gl.TEXTURE_WRAP_S,gl.TEXTURE_WRAP_T])gl.texParameteri(gl.TEXTURE_2D,p,gl.CLAMP_TO_EDGE);
   gl.texImage2D(gl.TEXTURE_2D,0,packedSkyEnabled?gl.RGBA8:gl.RGBA,page.width,page.height,0,gl.RGBA,gl.UNSIGNED_BYTE,null);
  }
  if(packedSkyEnabled)packedSkyOwner=createNativePackedSkyMainOwner(gl,tex[0],plan,{hidden});
  if(bootProjectionOwner){
   const sourceGuard=()=>!gl.isContextLost()&&gl.getError()===gl.NO_ERROR&&!gl.isContextLost();
   bootProjectionOwner.commit(r=>{gl.bindTexture(gl.TEXTURE_2D,tex[r.page]);gl.texSubImage2D(gl.TEXTURE_2D,0,r.rect[0],r.rect[1],gl.RGBA,gl.UNSIGNED_BYTE,r.image);return true;},sourceGuard,packedSkyEnabled?(row,raw)=>uploadNativePackedSkyRaw(gl,tex[0],row,raw,sourceGuard):null);
   const p=bootProjectionOwner.snapshot();uploads=p.logicalSources;uploadedPixels=p.acceptedPixels;textureReady=true;
   if(privateThresholdCelImages)thresholdOwner=createThresholdCelOwner(gl,privateThresholdCelImages,images["house-3"],{hidden});
   images=null;sizes=null;privateBootProjection=null;privateResponsiveProjection=null;privatePackedSkySource=null;
  }else if(!deferTextureUploads){for(const key of plan.locations.keys())putTexture(key,images[key]);textureReady=true;}
  // Capability admission is atomic, before any frame. Use the same optional
  // program for ordinary and clipped sprites to avoid a second vertex ABI.
  if(analyticSingleSpriteClips&&enableStencilScopes){
   let trial=null;
   try{trial=createAnalyticClipSceneProgram(gl);const u=Object.fromEntries(["uClipEnabled","uProj","uClipEdges[0]"].map(k=>[k,gl.getUniformLocation(trial,k)]));
    if(Object.values(u).some(x=>x===null))throw Error("Analytic clip ABI");program=trial;trial=null;analyticClipUniforms=u;
   }catch(e){if(trial)gl.deleteProgram(trial);analyticClipReason=String(e);}
  }
  if(!program)program=createSceneProgram(gl);vao=gl.createVertexArray();vbo=gl.createBuffer();
  if(!program||!vao||!vbo)throw Error("GPU geometry allocation");
  gl.bindVertexArray(vao);gl.bindBuffer(gl.ARRAY_BUFFER,vbo);gl.bufferData(gl.ARRAY_BUFFER,buffer.byteLength,gl.DYNAMIC_DRAW);
  locations=attributes.map(([key,n,o])=>[gl.getAttribLocation(program,key),n,o]);if(locations.some(x=>x[0]<0))throw Error("GPU instance ABI");
  for(const [l] of locations){gl.enableVertexAttribArray(l);gl.vertexAttribDivisor(l,1);}
  gl.useProgram(program);gl.uniform1i(gl.getUniformLocation(program,"uAtlas"),0);if(analyticClipUniforms)gl.uniform1i(analyticClipUniforms.uClipEnabled,0);gl.enable(gl.BLEND);gl.blendFunc(gl.ONE,gl.ONE_MINUS_SRC_ALPHA);
  shapeProgram=shapeFactory(gl,maxCommands);
  if(!Number.isSafeInteger(maxMeshVertices)||maxMeshVertices<0)throw Error("Invalid mesh budget");
  if(maxMeshVertices)meshProgram=createTexturedMeshProgram(gl,maxMeshVertices);
  if(enableStencilScopes){if(gl.getParameter(gl.STENCIL_BITS)<(privateRoofAtlas?8:7))throw Error("HOLD main framebuffer lacks stencil attachment");stencilProgram=createNativeStencilScopes(gl,{maxDepth:6,batchedNativeStrokes});}
  if(depthData)depthProgram=createGpuDepthGroups(gl,depthData,{hidden,includePuppy:!!puppyRasterProvider});
  if(monitorRaster&&(!denseImmutableMonitor||!nativeTargets?.["desk-monitors-target"]?.raster||typeof retainTexture!=="function"||deferTextureUploads))throw Error("HOLD monitor raster backend ownership");
  if(persistentScreenSource){
   if(!monitorRaster||Object.keys(nativeTargets??{}).length!==1||nativeTargets["desk-monitors-target"]?.width!==514||nativeTargets["desk-monitors-target"]?.height!==191||nativeTargets["desk-monitors-target"]?.stencil!==false||!typedGestureProvider&&(!projectedTargets||Object.keys(projectedTargets).sort().join("|")!=="cat-pet-arm|cat-pet-glove-heart|mug-sip-arm|mug-sip-glove"))throw Error("HOLD persistent screen exact monitor/gesture ownership");
   screenOwner=createPersistentScreenBatch(gl,retainTexture("deskMonitors"),persistentScreenSource,{hidden,makeProgram:createSceneProgram,cropOnly:privateMonitorCropTransfers});
   if(typedGestureProvider){typedOwner=createTypedGestureGpuOwner(gl,typedGestureProvider,{hidden,makeProgram:createSceneProgram});if(puppyRasterProvider)puppyOwner=createHeldPuppyGpuParticipant(gl,puppyRasterProvider,tex[1],{hidden,depthProgram,slot:puppySlot});actorTransaction=createSharedActorTransaction(screenOwner,typedOwner,{hidden,puppy:puppyOwner});}
  }else if(nativeTargets)targetOwner=createNativeTargetOwner(gl,nativeTargets,{hidden,maxCommands,validateLocal:validateTargetLocal,...(monitorRaster?{monitorRaster:createNativeMonitorRaster(gl,retainTexture("deskMonitors"),{hidden})}:{})});
  if(enableNativeSpriteShadows){if(!stencilProgram)throw Error("HOLD sprite shadows require ordered stencil");shadowOwner=createNativeSpriteShadowOwner(gl,{hidden});}
  if(projectedTargets)projectedOwner=projectedOwnerFactory(gl,projectedTargets,{hidden,limits:projectedTargetLimits,makeProgram:createSceneProgram});
  if(privateCatDreamRaster)catDreamOwner=createCatDreamRasterGpu(gl,{hidden});
  if(shoreSource)shoreOwner=createShoreRasterGpu(gl,{hidden,source:shoreSource});
  if(privateTableLightVariant)constellationOwner=createTableConstellationGpu(gl,{hidden});if(privateStarBeam)beamOwner=createStarBeamGpu(gl,{hidden});if(privateStarDialAtlas)dialOwner=createStarDialGpu(gl,privateStarDialAtlas,{hidden});if(privateRoofAtlas){roofOwner=createRoofGpu(gl,privateRoofAtlas,{hidden});privateRoofAtlas=null;}if(privateStarProjector)projectorOwner=createStarProjectorGpu(gl,{hidden});if(privateSakura)sakuraOwner=createSakuraGpu(gl,{hidden});if(privateWestIsle)westIsleOwner=createOuterIslesGpu(gl,{hidden});if(privateGlassImage){glassOwner=createGlassGpu(gl,privateGlassImage,{hidden});privateGlassImage=null;}if(privateIvyAtlas){ivyOwner=createIvyGpu(gl,privateIvyAtlas,{hidden});privateIvyAtlas=null;}if(privateCabinetAtlas){cabinetOwner=createCabinetGpu(gl,privateCabinetAtlas,{hidden});privateCabinetAtlas=null;}
  if(privateStudyBooksVariant)studyBooksOwner=createStudyBooksGpu(gl,{hidden});
  if(privateWorkshopVariant)workshopOwner=createWorkshopOverlayGpu(gl,{postRows:workshopPostRows,hidden});
  if(privateStudyVaultVariant){vaultOwner=createStudyVaultGpu(gl,{hidden});vaultPatchOwner=createVaultCleanGpu(gl,privateVaultPatch,{hidden});privateVaultPatch=null;}
  if(privateGearImage){gearOwner=createGearCelsGpu(gl,privateGearImage,{hidden});privateGearImage=null;}
  if(privateDishAtlas){dishOwner=createOriginalDishGpu(gl,privateDishAtlas,{hidden});privateDishAtlas=null;}
  if(privatePrinterRaster)printerOwner=createPrinterRasterGpu(gl,{hidden});
  if(privatePortalOpeningPort)portalOwner=createPrivatePortalOpeningGpu(gl,privatePortalOpeningPort,{hidden,resident:privateGpuResidentPortal});
  if(gl.getError()!==gl.NO_ERROR)throw Error("GPU initialization failed");
  canvas.addEventListener("webglcontextlost",lost);listening=true;
  if(gpuElapsedProfile===true)gpuElapsed=createNativeGpuElapsedProfiler(gl,{hidden,passTiming:gpuElapsedPassTiming===true});
 }catch(e){dispose(true);return {ok:false,reason:String(e),renderer:candidate.renderer,...(bootProjectionOwner?{privateBootProjection:bootProjectionOwner.snapshot()}:{})};}
 // Shared flat ordered renderer for main framebuffer and the bounded
 // avatar FBO. Preserve all generic sprite/shape/mesh runs and source clips.
 function drawFlat(commands,projection,rects,targetWidth,targetHeight,clear=false,clipEdges=null){
  if(packedSkyEnabled&&commands.some(c=>c.key==="sky"))throw Error("HOLD typed sky cannot use ordinary sprite path");
  if(clipEdges!==null&&(!analyticClipUniforms||clear||commands.length!==1||mixedCommandKind(commands[0])!=="sprite"||!(clipEdges instanceof Float32Array)||clipEdges.length!==16||rects.length!==1))throw Error("Invalid analytic clip submission");
  if(!commands.length&&!clear)return 0;
   if(commands.length>maxCommands)throw Error("Mixed command capacity");
   const sprites=[],shapes=[],meshes=[];
   for(const c of commands){const kind=mixedCommandKind(c);(kind==="sprite"?sprites:kind==="shape"?shapes:meshes).push(c);}
   if(meshes.length&&!meshProgram)throw Error("Textured mesh capability unavailable");
   const count=sprites.length*sceneInstanceStride;
   compilePackedCommands(sprites,samplePlan,projection,buffer);
   gl.bindVertexArray(vao);gl.bindBuffer(gl.ARRAY_BUFFER,vbo);gl.useProgram(program);
   gl.viewport(0,0,targetWidth,targetHeight);gl.uniform2f(gl.getUniformLocation(program,"uSize"),targetWidth,targetHeight);
   if(analyticClipUniforms){gl.uniform1i(analyticClipUniforms.uClipEnabled,clipEdges!==null?1:0);if(clipEdges!==null){gl.uniform4fv(analyticClipUniforms.uProj,projection);gl.uniform4fv(analyticClipUniforms["uClipEdges[0]"],clipEdges);}}
   if(count){gl.bufferSubData(gl.ARRAY_BUFFER,0,buffer,0,count);geometryBytes+=count*4;}
   if(shapes.length)geometryBytes+=shapeProgram.upload(shapes,projection,targetWidth,targetHeight);
   const meshData=meshes.length?meshProgram.upload(meshes,samplePlan,projection,targetWidth,targetHeight):{spans:[],bytes:0};
   geometryBytes+=meshData.bytes;
   const runs=orderedMixedRuns(commands,samplePlan,meshData.spans);
   if(clear)gl.clearColor(16/255,24/255,41/255,1);gl.enable(gl.SCISSOR_TEST);
   for(const [l,t,r,b] of rects){gl.scissor(l,targetHeight-b,r-l,b-t);if(clear)gl.clear(gl.COLOR_BUFFER_BIT);
    for(const run of runs){
     if(run.kind==="shape")calls+=(shapeProgram.draw(run.start,run.count)??1)-1;
     else if(run.kind==="mesh"){gl.bindTexture(gl.TEXTURE_2D,tex[run.page]);meshProgram.draw(run.start,run.count);}
     else{gl.useProgram(program);gl.bindVertexArray(vao);gl.bindBuffer(gl.ARRAY_BUFFER,vbo);
      for(const [loc,n,o] of locations)gl.vertexAttribPointer(loc,n,gl.FLOAT,false,sceneInstanceStride*4,(run.start*sceneInstanceStride+o)*4);
      gl.bindTexture(gl.TEXTURE_2D,tex[run.page]);gl.drawArraysInstanced(gl.TRIANGLES,0,6,run.count);
     }calls++;
    }
   }

  gl.disable(gl.SCISSOR_TEST);return runs.length;
 }
 function clearMain(rects,projection=null){
  gl.viewport(0,0,canvas.width,canvas.height);gl.enable(gl.SCISSOR_TEST);gl.clearColor(16/255,24/255,41/255,1);
  for(const [l,t,r,b] of rects){gl.scissor(l,canvas.height-b,r-l,b-t);gl.clear(gl.COLOR_BUFFER_BIT);}
  gl.disable(gl.SCISSOR_TEST);
  if(packedSkyEnabled){if(!projection)throw Error("Missing typed sky main projection");const skyElapsed=gpuElapsed?.beginPass("sky");try{calls+=packedSkyOwner.draw(projection,rects,canvas);}finally{gpuElapsed?.endPass(skyElapsed);}}
 }
 function isTarget(c){return c.kind==="native-target-group"}
 function isProjected(c){return c.kind==="projected-authored-target"}
 function isShadow(c){return c.kind==="native-sprite-shadow-group"}
 function isTypedGesture(c){return c.kind==="projected-authored-gesture";}
 function isOrderedTarget(c){return isTarget(c)||isProjected(c)||isShadow(c)||isTypedGesture(c)||c.kind===PRINTER_RASTER_CAP||c.kind===CAT_DREAM_RASTER_CAP||c.kind===SHORE_CAP||c.kind===TABLE_CONSTELLATION_CAP||c.kind===BEAM_CAP||c.kind===PROJECTOR_CAP||c.kind===SAKURA_CAP||c.kind===OUTER_CAP||c.kind===DIAL_CAP||c.kind===ROOF_CAP||c.kind===STUDY_CAP||c.kind===WORKSHOP_CAP||c.kind===GEAR_CAP||c.kind===VAULT_CAP||c.kind===DISH_CAP||c.kind===CABINET_CAP||c.kind===IVY_CAP||c.kind===GLASS_CAP}
 function isScreenCRT(c){return !!screenOwner&&isProjected(c)&&c.key==="wii-crt";}
 function isGestureProjected(c){return isProjected(c)&&!isScreenCRT(c);}
 function validateScreenGestureBudget(groups,crt,projection){
  if(!screenOwner)return;
  if(crt.length!==1||groups.length>PROJECTED_TARGET_LIMITS.maxTargets)throw Error("HOLD persistent screen gesture count");
  let pixels=planPersistentCRT(projection).pixels;
  for(const c of groups){const spec=projectedTargets[c.key];if(!spec)throw Error("HOLD persistent screen foreign gesture");pixels+=planProjectedTarget(spec.bounds(c.state),projection,{...spec,maxDim:PROJECTED_TARGET_LIMITS.maxDim,maxTargetPixels:PROJECTED_TARGET_LIMITS.maxTargetPixels}).pixels;}
  if(pixels>PROJECTED_TARGET_LIMITS.maxResidentPixels||pixels*4>PROJECTED_TARGET_LIMITS.maxUploadBytesPerFrame)throw Error("HOLD persistent screen aggregate projected support");
 }
 function isScope(c){return c.kind==="clip-push"||c.kind==="clip-pop"||c.kind==="native-stroke-union";}
 function validateMainScopes(commands){
  if(!commands.some(isScope)){if(commands.some(isShadow))throw Error("HOLD sprite shadow outside water clip");return false;}
  if(!stencilProgram)throw Error("Native stencil scope capability unavailable");
  validateScopedCommands(commands,{allowTargetGroups:!!(targetOwner||screenOwner),allowProjectedTargets:!!(projectedOwner||screenOwner),allowTypedGesture:!!typedOwner,allowPrinterRaster:!!printerOwner,allowCatDream:!!catDreamOwner,allowShoreRaster:!!shoreOwner,allowTableConstellation:!!constellationOwner,allowStarBeam:!!beamOwner,allowStarProjector:!!projectorOwner,allowSakura:!!sakuraOwner,allowWestIsle:!!westIsleOwner,allowStarDial:!!dialOwner,allowRoofMotion:!!roofOwner,allowStudyBooks:!!studyBooksOwner,allowWorkshop:!!workshopOwner,allowVault:!!vaultOwner,allowDishCels:!!dishOwner,allowGear:!!gearOwner,allowCabinetDrawers:!!cabinetOwner,allowIvy:!!ivyOwner,allowGlass:!!glassOwner,allowShadowGroups:!!shadowOwner});return true;
 }
 // Shared ordinary runs keep original batching; only explicit scoped draws
 // split at scope boundaries. Each dirty strip gets independent stencil state.
 // Avatar FBOs currently RGBA8-only, never route nested scope commands there.
 function validateTargetLocal(commands,spec){
  if(commands.some(isScope)){
   if(!spec.stencil||!stencilProgram)throw Error("HOLD native local stencil capability unavailable");
   validateScopedCommands(commands);
  }
  // Reuse existing primitive compiler; no guessed shape conversion.
  for(const c of commands)if(!isScope(c)){
   const kind=mixedCommandKind(c);
   if(kind==="shape"&&!["rect","ellipse","roundRect","radial"].includes(c.shape)&&!(c.shape==="linear"&&shapeProgram.capabilities?.includes("native-linear-gradient")))throw Error("HOLD unsupported native target shape "+c.shape);
   if(kind==="mesh"&&!meshProgram)throw Error("HOLD native target mesh unavailable");
   if(kind==="sprite"&&!plan.locations.has(c.key))throw Error("Unpinned local target sprite "+c.key);
  }
 }
 function renderTargetLocal(commands,{width,height,stencil,projection,rect}){
  if(commands.some(isScope)){
   if(!stencil||!stencilProgram)throw Error("HOLD native local stencil unavailable");
   const q=drawScopedCommands(commands,{gl,scopes:stencilProgram,width,height,projection,rect,
    drawFlat:batch=>drawFlat(batch,projection,[rect],width,height,false)});
   calls+=q.stencilCalls;
  }else drawFlat(commands,projection,[rect],width,height,false);
 }
 function restoreMain(){
  gl.bindFramebuffer(gl.FRAMEBUFFER,null);gl.viewport(0,0,canvas.width,canvas.height);
  gl.disable(gl.SCISSOR_TEST);gl.disable(gl.STENCIL_TEST);gl.disable(gl.DEPTH_TEST);
  gl.colorMask(true,true,true,true);gl.enable(gl.BLEND);gl.blendFunc(gl.ONE,gl.ONE_MINUS_SRC_ALPHA);
 }
 function samplePortal(projection,rects){
  if(!portalOwner||!portalBoundary||portalSamples!==0)throw Error("Original portal opening painter boundary replay");
  if(rects.length!==1||rects[0].some((v,i)=>v!==[0,0,canvas.width,canvas.height][i]))throw Error("HOLD portal opening partial damage unqualified");
  const [l,t,r,b]=rects[0];gl.enable(gl.SCISSOR_TEST);gl.scissor(l,canvas.height-b,r-l,b-t);portalOwner.sample(projection,canvas.width,canvas.height);calls++;portalSamples++;gl.disable(gl.SCISSOR_TEST);
 }
 function drawMainOrdered(commands,projection,rects,clear=false){
  if(clear&&packedSkyEnabled){clearMain(rects,projection);clear=false;}
  if(!commands.some(isOrderedTarget)&&!(portalBoundary&&commands.includes(portalBoundary))&&!(thresholdPrepared&&commands.some(c=>thresholdBoundary.includes(c)))&&!((dishActive||vaultActive||roofActive)&&commands.some(c=>c.key==="base-consolidated-0"))&&!((cabinetActive||ivyActive)&&commands.some(c=>c.key==="table-consolidated-2")))return drawFlat(commands,projection,rects,canvas.width,canvas.height,clear);
  if(commands.some(isTarget)&&!targetOwner&&!screenOwner||commands.some(isGestureProjected)&&!projectedOwner||commands.some(isTypedGesture)&&!typedOwner||commands.some(isShadow)&&!shadowOwner)throw Error("HOLD ordered target capability unavailable");
  if(clear)clearMain(rects,projection);
  let pending=[],runs=0;
  const flush=()=>{if(pending.length){runs+=drawFlat(pending,projection,rects,canvas.width,canvas.height,false);pending=[]}};
  for(const c of commands){
   if(thresholdPrepared&&thresholdBoundary.includes(c)){
    flush();const cuts=rects.flatMap(r=>splitThresholdScissors(r,thresholdPrepared.pieces.map(p=>p.clip)));if(cuts.length)runs+=drawFlat([c],projection,cuts,canvas.width,canvas.height,false);
    if(c===thresholdBoundary.at(-1)){if(thresholdSamples!==0)throw Error("Duplicate original threshold boundary");restoreMain();const count=thresholdOwner.sample(thresholdPrepared);calls+=count;runs+=count;thresholdSamples++;}continue;
   }
   if(c.kind===ROOF_CAP){if(c!==roofActive)throw Error("Exact original roof current source");continue;}
   if((dishActive||vaultActive||roofActive)&&c.key==="base-consolidated-0"){
    flush();let cuts=rects;if(dishActive)cuts=cuts.flatMap(r=>splitDishScissors(r,dishBox).outside);if(vaultActive)cuts=cuts.flatMap(r=>splitDishScissors(r,vaultBox).outside);
    // Existing clip stack has max depth 6 (bits 0..5), stroke union
    // may reserve bit 6. Reserve bit 7 exclusively for this local base
    // replacement; clear only that bit in every marked dirty subrect.
    // This allows the original base to retain its one ordinary draw.
    if(roofActive){
     if(roofSamples!==0||!stencilProgram)throw Error("Exact bounded original roof base painter");
     const insides=rects.map(r=>splitDishScissors(r,roofBox).inside).filter(Boolean),box=projectRoof(projection),bit=128;
     const scissor=r=>{gl.enable(gl.SCISSOR_TEST);gl.scissor(r[0],canvas.height-r[3],r[2]-r[0],r[3]-r[1]);};
     if(insides.length){
      try{
       gl.enable(gl.STENCIL_TEST);gl.stencilMask(bit);gl.clearStencil(0);gl.colorMask(false,false,false,false);gl.stencilFunc(gl.ALWAYS,bit,bit);gl.stencilOp(gl.KEEP,gl.KEEP,gl.REPLACE);
       for(const inside of insides){scissor(inside);gl.clear(gl.STENCIL_BUFFER_BIT);roofOwner.mark(roofActive,box,canvas.width,canvas.height);calls++;runs++;}
       gl.colorMask(true,true,true,true);gl.stencilMask(0);gl.stencilFunc(gl.EQUAL,0,bit);gl.stencilOp(gl.KEEP,gl.KEEP,gl.KEEP);
       if(cuts.length)runs+=drawFlat([c],projection,cuts,canvas.width,canvas.height,false);
       gl.stencilFunc(gl.EQUAL,bit,bit);
       for(const inside of insides){scissor(inside);roofOwner.sample(roofActive,projectRoof(projection),canvas.width,canvas.height);calls++;runs++;}
      }finally{
       gl.colorMask(true,true,true,true);gl.stencilMask(bit);gl.clearStencil(0);for(const inside of insides){scissor(inside);gl.clear(gl.STENCIL_BUFFER_BIT);}
       gl.stencilMask(0xff);gl.stencilOp(gl.KEEP,gl.KEEP,gl.KEEP);gl.disable(gl.STENCIL_TEST);gl.disable(gl.SCISSOR_TEST);
      }
     }else if(cuts.length)runs+=drawFlat([c],projection,cuts,canvas.width,canvas.height,false);
     roofSamples++;
    }else if(cuts.length)runs+=drawFlat([c],projection,cuts,canvas.width,canvas.height,false);
    if(vaultActive){for(const r of rects){const inside=splitDishScissors(r,vaultBox).inside;if(!inside)continue;const [l,t,rp,b]=inside;gl.enable(gl.SCISSOR_TEST);gl.scissor(l,canvas.height-b,rp-l,b-t);vaultPatchOwner.sample(vaultActive,vaultBox,canvas.width,canvas.height);calls++;runs++;}gl.disable(gl.SCISSOR_TEST);vaultSamples++;}
    if(c===portalBoundary){samplePortal(projection,rects);runs++;}continue;
   }
   if(c.kind===VAULT_CAP&&!vaultActive)continue;
   if(c.kind===DISH_CAP){
    if(!dishOwner||dishActive!==c||dishSamples!==0)throw Error("Dish replacement painter boundary");flush();for(const r of rects){const inside=splitDishScissors(r,dishBox).inside;if(!inside)continue;const [l,t,rp,b]=inside;gl.enable(gl.SCISSOR_TEST);gl.scissor(l,canvas.height-b,rp-l,b-t);dishOwner.sample(c,dishBox,canvas.width,canvas.height);calls++;runs++;}gl.disable(gl.SCISSOR_TEST);dishSamples++;if(c===portalBoundary){samplePortal(projection,rects);runs++;}continue;
   }
   if((cabinetActive||ivyActive)&&c.key==="table-consolidated-2"){flush();let cuts=rects;if(cabinetActive)cuts=cuts.flatMap(r=>splitCabinetScissors(r,cabinetBox).outside);if(ivyActive)cuts=cuts.flatMap(r=>splitCabinetScissors(r,ivyBox).outside);if(cuts.length)runs+=drawFlat([c],projection,cuts,canvas.width,canvas.height,false);continue;}
   if(c.kind===CABINET_CAP){if(!cabinetOwner||cabinetActive!==c||cabinetSamples!==0)throw Error("Original cabinet replacement painter boundary");flush();for(const r of rects){const inside=splitCabinetScissors(r,cabinetBox).inside;if(!inside)continue;const [l,t,rp,b]=inside;gl.enable(gl.SCISSOR_TEST);gl.scissor(l,canvas.height-b,rp-l,b-t);cabinetOwner.sample(c,cabinetBox,canvas.width,canvas.height);calls+=4;runs+=4;}gl.disable(gl.SCISSOR_TEST);cabinetSamples++;continue;}
   if(c.kind===GLASS_CAP){if(!glassOwner)throw Error("Original greenhouse painter boundary");flush();for(const r of rects){const [l,t,rp,b]=r;gl.enable(gl.SCISSOR_TEST);gl.scissor(l,canvas.height-b,rp-l,b-t);glassOwner.sample(c,projection,canvas.width,canvas.height);calls++;runs++;}gl.disable(gl.SCISSOR_TEST);continue;}
   if(c.kind===IVY_CAP){if(!ivyOwner||ivyActive!==c||ivySamples!==0)throw Error("Original ivy replacement painter boundary");flush();for(const r of rects){const inside=splitCabinetScissors(r,ivyBox).inside;if(!inside)continue;const [l,t,rp,b]=inside;gl.enable(gl.SCISSOR_TEST);gl.scissor(l,canvas.height-b,rp-l,b-t);ivyOwner.sample(c,ivyBox,canvas.width,canvas.height);calls++;runs++;}gl.disable(gl.SCISSOR_TEST);ivySamples++;continue;}
   if(!isOrderedTarget(c)){pending.push(c);if(c===portalBoundary){flush();samplePortal(projection,rects);runs++;}continue}
   flush();for(const [l,t,r,b] of rects){gl.enable(gl.SCISSOR_TEST);gl.scissor(l,canvas.height-b,r-l,b-t);if(c.kind===PRINTER_RASTER_CAP)printerOwner.sample(c,canvas.width,canvas.height);else if(c.kind===CAT_DREAM_RASTER_CAP)catDreamOwner.sample(c,canvas.width,canvas.height);else if(c.kind===SHORE_CAP)shoreOwner.sample(c,canvas.width,canvas.height);else if(c.kind===TABLE_CONSTELLATION_CAP)constellationOwner.sample(c,canvas.width,canvas.height);else if(c.kind===BEAM_CAP)beamOwner.sample(c,canvas.width,canvas.height);else if(c.kind===PROJECTOR_CAP)projectorOwner.sample(c,canvas.width,canvas.height);else if(c.kind===SAKURA_CAP)sakuraOwner.sample(c,canvas.width,canvas.height);else if(c.kind===OUTER_CAP)westIsleOwner.sample(c,canvas.width,canvas.height);else if(c.kind===DIAL_CAP)dialOwner.sample(c,canvas.width,canvas.height);else if(c.kind===STUDY_CAP)studyBooksOwner.sample(c,canvas.width,canvas.height);else if(c.kind===VAULT_CAP)vaultOwner.sample(c,canvas.width,canvas.height);else if(c.kind===GEAR_CAP)gearOwner.sample(c,projection,canvas.width,canvas.height);else if(c.kind===WORKSHOP_CAP)workshopOwner.sample(c,projection,canvas.width,canvas.height);else if(isTypedGesture(c))typedOwner.sample(c,canvas.width,canvas.height);else if(isScreenCRT(c))screenOwner.sampleCRT(c,canvas.width,canvas.height);else if(isProjected(c))projectedOwner.sample(c,canvas.width,canvas.height);else if(isShadow(c))shadowOwner.sample(c,canvas.width,canvas.height);else if(screenOwner)screenOwner.sampleMonitor(c,projection,canvas.width,canvas.height);else targetOwner.sample(c,projection,canvas.width,canvas.height);calls++}
   gl.disable(gl.SCISSOR_TEST);runs++;if(c===portalBoundary){samplePortal(projection,rects);runs++;}
  }
  flush();return runs;
 }
 function drawMainFlat(commands,projection,rects,clear=false){
  if(!validateMainScopes(commands))return drawMainOrdered(commands,projection,rects,clear);
  if(commands.length>maxCommands)throw Error("Scoped command capacity");
  let meshVertices=0;
  for(const c of commands)if(!isScope(c)&&!isOrderedTarget(c)&&mixedCommandKind(c)==="mesh"){
   if(!meshProgram||!Array.isArray(c.mesh)||c.mesh.length%12)throw Error("Invalid scoped mesh");
   meshVertices+=c.mesh.length/4;
  }
  if(meshVertices>maxMeshVertices)throw Error("Mesh vertex capacity");
  if(clear)clearMain(rects,projection);
  let runs=0;
  for(const rect of rects){
   const q=drawScopedCommands(commands,{gl,scopes:stencilProgram,width:canvas.width,height:canvas.height,projection,rect,
    allowTargetGroups:!!(targetOwner||screenOwner),allowProjectedTargets:!!(projectedOwner||screenOwner),allowTypedGesture:!!typedOwner,allowPrinterRaster:!!printerOwner,allowCatDream:!!catDreamOwner,allowShoreRaster:!!shoreOwner,allowTableConstellation:!!constellationOwner,allowStarBeam:!!beamOwner,allowStarProjector:!!projectorOwner,allowSakura:!!sakuraOwner,allowWestIsle:!!westIsleOwner,allowStarDial:!!dialOwner,allowRoofMotion:!!roofOwner,allowStudyBooks:!!studyBooksOwner,allowWorkshop:!!workshopOwner,allowVault:!!vaultOwner,allowDishCels:!!dishOwner,allowGear:!!gearOwner,allowCabinetDrawers:!!cabinetOwner,allowIvy:!!ivyOwner,allowGlass:!!glassOwner,allowShadowGroups:!!shadowOwner,boundedLibraryStencilMarks,drawFlat:batch=>drawMainOrdered(batch,projection,[rect],false),
     drawAnalyticSprite:analyticClipUniforms?(sprite,edges)=>{
      // Same parent stencil mask, same scissor, same original sprite row.
      try{const n=drawFlat([sprite],projection,[rect],canvas.width,canvas.height,false,edges);analyticClipDraws++;return n;}
      finally{gl.useProgram(program);gl.uniform1i(analyticClipUniforms.uClipEnabled,0);}
     }:null});
   calls+=q.stencilCalls;runs+=q.runs;
  }
  return runs;
 }
 function renderDepth(commands,projection,rects){
  if(!depthProgram)throw Error("Avatar-depth capability unavailable");
  const at=commands.findIndex(c=>c.kind==="avatar-depth"),g=commands[at];
  if(commands.filter(c=>c.kind==="avatar-depth").length!==1||!Array.isArray(g.commands)||!g.commands.length||
    g.commands.some(c=>isScope(c)||isOrderedTarget(c)||c.kind==="avatar-depth"||c.kind==="shape"&&c.shape==="radial"))throw Error("Invalid authored avatar group");
  if(!Array.isArray(g.point)||g.point.length!==2||!g.point.every(Number.isFinite)||!Number.isFinite(g.unit)||g.unit<=0||typeof g.multi!=="boolean")throw Error("Invalid avatar-depth state");
  const before=commands.slice(0,at),after=commands.slice(at+1),flat=[...before,...g.commands,...after];
  // Reject scopes crossing the avatar target boundary, not silently close them.
  validateMainScopes(before);validateMainScopes(after);
  if(flat.length>maxCommands)throw Error("Depth group command capacity");
  // Preserve the original global frame vertex budget even when primitives
  // are submitted in separate batches around the one avatar composite.
  let meshVertices=0;for(const c of flat)if(!isScope(c)&&!isOrderedTarget(c)&&mixedCommandKind(c)==="mesh"){
   if(!meshProgram)throw Error("Textured mesh capability unavailable");
   if(!Array.isArray(c.mesh)||c.mesh.length%12)throw Error("Invalid authored mesh");
   meshVertices+=c.mesh.length/4;
  }
  if(meshVertices>maxMeshVertices)throw Error("Mesh vertex capacity");
  const flags=g.flags?.labPuppy?{...g.flags,puppyDepth:puppyOwner?.depthFor(g)}:g.flags;
  const avatarElapsed=gpuElapsed?.beginPass("avatarDepth");let mask;try{mask=depthProgram.prepare(g.point,projection,g.unit,g.multi,flags);}catch(e){gpuElapsed?.endPass(avatarElapsed);throw e;}
  if(!mask?.masked){gpuElapsed?.endPass(avatarElapsed);const runs=drawMainFlat(flat,projection,rects,true);return {count:flat.length,runs};}
  let runs=0;
  try{
   const [w,h,x,y]=depthProgram.begin(mask),local=[projection[0],projection[1],projection[2]-x,projection[3]-y];
   runs+=drawFlat(g.commands,local,[[0,0,w,h]],w,h);depthProgram.finish(mask);gpuElapsed?.endPass(avatarElapsed);
   clearMain(rects,projection);
   const beforeElapsed=gpuElapsed?.beginPass("beforeAvatar");try{runs+=drawMainFlat(before,projection,rects);}finally{gpuElapsed?.endPass(beforeElapsed);}
   const avatarCompositeElapsed=gpuElapsed?.beginPass("avatarComposite");try{for(const rect of rects){depthProgram.composite(mask,projection,canvas.width,canvas.height,rect);calls++;}
   gl.disable(gl.SCISSOR_TEST);}finally{gpuElapsed?.endPass(avatarCompositeElapsed);}
   const afterElapsed=gpuElapsed?.beginPass("afterAvatar");try{runs+=drawMainFlat(after,projection,rects);}finally{gpuElapsed?.endPass(afterElapsed);}
   return {count:flat.length,runs:runs+1};
  }catch(e){depthProgram.abort();gl.disable(gl.SCISSOR_TEST);throw e;}finally{gpuElapsed?.endPass(avatarElapsed);}
 }
 return {ok:true,renderer:candidate.renderer,isContextLost:()=>gl.isContextLost()===true,capabilities:Object.freeze(["sprite",...(packedSkyEnabled?["native-private-packed-sky-source"]:[]),"sprite-parent-clip","shape",...(meshProgram?["mesh"]:[]),...(depthProgram?["avatar-depth"]:[]),...(stencilProgram?stencilProgram.capabilities:[]),...(targetOwner?targetOwner.capabilities:[]),...(screenOwner?["native-target-group","native-target-reuse-multiple-outputs","native-monitor-raster","native-persistent-screen-raster"]:[]),...(typedOwner?["projected-authored-target","native-owned-typed-lounge-gesture-source"]:[]),...(puppyOwner?["native-owned-puppy-raster-source"]:[]),...(printerOwner?[PRINTER_RASTER_CAP]:[]),...(catDreamOwner?[CAT_DREAM_RASTER_CAP]:[]),...(shoreOwner?[SHORE_CAP]:[]),...(constellationOwner?[TABLE_CONSTELLATION_CAP]:[]),...(beamOwner?[BEAM_CAP]:[]),...(projectorOwner?[PROJECTOR_CAP]:[]),...(sakuraOwner?[SAKURA_CAP]:[]),...(westIsleOwner?[OUTER_CAP]:[]),...(dialOwner?[DIAL_CAP]:[]),...(roofOwner?[ROOF_CAP]:[]),...(studyBooksOwner?[STUDY_CAP]:[]),...(workshopOwner?[WORKSHOP_CAP]:[]),...(vaultOwner?[VAULT_CAP]:[]),...(dishOwner?[DISH_CAP]:[]),...(gearOwner?[GEAR_CAP]:[]),...(cabinetOwner?[CABINET_CAP]:[]),...(ivyOwner?[IVY_CAP]:[]),...(glassOwner?[GLASS_CAP]:[]),...(privateRackVariant?["native-original-server-rack"]:[]),...(projectedOwner?projectedOwner.capabilities:[]),...(shadowOwner?shadowOwner.capabilities:[]),...(shapeProgram.capabilities??[])]),
  ...(deferTextureUploads?{uploadSource:putTexture,finishTextureUpload}:{}),
  ...(responsiveAtlasOwner?{privateResponsiveAtlas:responsiveAtlasOwner.publicPort,privateResponsiveLiveGuard(key,w,h){try{const q=responsiveAtlasOwner.snapshot();return !closed&&textureReady&&!hidden()&&gl.isContextLost()===false&&Number.isSafeInteger(w)&&Number.isSafeInteger(h)&&w>0&&h>0&&canvas.width===w&&canvas.height===h&&!q.invalid&&!q.closed&&!q.preparing&&!q.prepared&&q.activeKey===key&&q.pendingKey===null&&(!packedSkyEnabled||packedSkyOwner&&!packedSkyOwner.snapshot().closed&&!packedSkyOwner.snapshot().pending);}catch{return false;}}}:{}),
  draw(commands,projection,rects,portalOpeningFrame=null){
   let genDraw=null,genAccepted=false,elapsed=null,drawAccepted=false;try{
   if(closed||!textureReady)return false;if(hidden()){gpuElapsed?.park();targetOwner?.park();screenOwner?.park();projectedOwner?.park();typedOwner?.park();puppyOwner?.park();shadowOwner?.park();portalOwner?.park();thresholdOwner?.park();thresholdWasActive=false;printerOwner?.park();catDreamOwner?.park();shoreOwner?.park();constellationOwner?.park();beamOwner?.park();projectorOwner?.park();sakuraOwner?.park();westIsleOwner?.park();dialOwner?.park();studyBooksOwner?.park();workshopOwner?.park();vaultOwner?.park();return false;}
   if(!rects.length||rects.some(([l,t,r,b])=>l<0||t<0||r>canvas.width||b>canvas.height||l>=r||t>=b))throw Error("Invalid disjoint support");
   for(let i=0;i<rects.length;i++)for(let j=i+1;j<rects.length;j++){const a=rects[i],b=rects[j];if(a[0]<b[2]&&a[2]>b[0]&&a[1]<b[3]&&a[3]>b[1])throw Error("Overlapping render strips");}
   const dishGroups=commands.filter(c=>c.kind===DISH_CAP);if(dishGroups.length>1||dishGroups.length&&!dishOwner)throw Error("Unexpected original dish descriptor");dishActive=dishGroups[0]??null;dishBox=dishActive?projectedDishBox(projection):null;dishSamples=0;
   if(dishActive){const n=commands.findIndex(c=>c.key==="base-consolidated-0");if(n<0||commands[n+1]!==dishActive||rects.length!==1||rects[0].some((v,i)=>v!==[0,0,canvas.width,canvas.height][i]))throw Error("Exact dish original root/full draw only");}
   if(portalOwner){
    if(!privatePortalOpeningPort.owns(portalOpeningFrame)||rects.length!==1||rects[0].some((v,i)=>v!==[0,0,canvas.width,canvas.height][i]))throw Error("HOLD portal opening frame receipt/full damage");
    const n=commands.findIndex(c=>c.key==="base-consolidated-0"),monitor=commands.filter(c=>c.kind==="native-target-group"&&c.painterSlot==="effect:desk-monitors");
    if(n<0||commands.filter(c=>c.key==="base-consolidated-0").length!==1||!([0,3].includes(monitor.length))||monitor.some((c,i)=>commands[n+i+1+Number(!!dishActive)]!==c))throw Error("Original portal opening root/monitor order");
   }else if(portalOpeningFrame!==null)throw Error("Unowned original portal opening receipt");
   elapsed=gpuElapsed?.beginFrame(!!portalOwner,gpuElapsedPassTiming?[
    ...(targetOwner||actorTransaction||screenOwner||projectedOwner?["actor"]:[]),...(printerOwner?["printer"]:[]),...(catDreamOwner?["catDream"]:[]),...(projectorOwner?["projector"]:[]),...(sakuraOwner?["sakura"]:[]),...(beamOwner?["beam"]:[]),...(dialOwner?["dial"]:[]),...(constellationOwner?["constellation"]:[]),...(shoreOwner?["shore"]:[]),...(vaultOwner||studyBooksOwner?["study"]:[]),...(workshopOwner?["workshop"]:[]),...(shadowOwner?["shadows"]:[]),"world",...(packedSkyOwner?["sky"]:[]),...(commands.some(c=>c.kind==="avatar-depth")?["avatarDepth","beforeAvatar","avatarComposite","afterAvatar"]:[])
   ]:[]);
   if(zeroAlphaEastBase){const plate=commands.filter(c=>c.key==="base-0");if(plate.length!==1||!(plate[0].kind===undefined||plate[0].kind==="sprite")||plate[0].alpha!==1||plate[0].parentLocal!=null||JSON.stringify(plate[0].source)!==JSON.stringify([0,0,1990,276]))throw Error("Exact transparent east-base canonical source");}
   if(responsiveAtlasOwner){genDraw=responsiveAtlasOwner.beginDraw(commands,projection,rects,canvas);commands=genDraw.commands;}else if(bootProjectionOwner)commands=transformPrivateBootProjection(commands,bootProjectionOwner.plan,projection,rects,canvas,maxCommands);
   if(packedSkyEnabled){if(!genDraw||commands.length>maxCommands)throw Error("Missing private packed sky generation");commands=packedSkyOwner.prepare(commands,genDraw.token.plan.view);}
   // Source registry and responsive owner still admit, validate and transfer
   // the exact selected plate. Its sealed 1990x276 decoded alpha is all zero;
   // omit only its top-level transformed sprite submissions, never source
   // inventory, pointer data, ordering checks or unrelated painter slots.
   if(zeroAlphaEastBase){const rows=commands.filter(c=>c.key==="base-0");if(!rows.length||rows.some(c=>!(c.kind===undefined||c.kind==="sprite")||c.alpha!==1||c.parentLocal!=null))throw Error("Exact transparent east-base transformed source");commands=commands.filter(c=>c.key!=="base-0");zeroAlphaEastBaseSkipped+=rows.length;}
   const puppyGroups=commands.filter(c=>c.kind==="native-owned-puppy-raster"),avatarGroup=commands.find(c=>c.kind==="avatar-depth")??null;
   if(puppyOwner?puppyGroups.length!==1:puppyGroups.length!==0)throw Error("HOLD exact native puppy descriptor");
   if(portalOwner){
     const base=commands.filter(c=>c.key==="base-consolidated-0"),monitor=commands.filter(c=>c.kind==="native-target-group"&&c.painterSlot==="effect:desk-monitors");
     if(!base.length||!([0,3].includes(monitor.length)))throw Error("Original portal opening transformed root/monitor order");
     portalBoundary=monitor.at(-1)??dishActive??base.at(-1);portalSamples=0;
    }
    if(thresholdOwner){
     if(!portalOpeningFrame?.threshold||!genDraw?.token?.source?.mode)throw Error("Original threshold frame and committed atlas witness absent");
     if(portalOpeningFrame.threshold.index){
      const rows=commands.filter(c=>c.key==="house-3");if(!rows.length||rows.some((c,i)=>commands[commands.indexOf(rows[0])+i]!==c))throw Error("Original threshold house3 contiguous painter group");thresholdBoundary=rows;thresholdSamples=0;
      try{thresholdPrepared=thresholdOwner.prepare(portalOpeningFrame.threshold.age,projection,canvas.width,canvas.height,genDraw.token.source.mode);thresholdWasActive=true;}finally{restoreMain();}
     }else if(thresholdWasActive){thresholdOwner.park();thresholdWasActive=false;}
    }else if(portalOpeningFrame?.threshold)throw Error("Unowned original threshold receipt");
    const printerGroups=commands.filter(c=>c.kind===PRINTER_RASTER_CAP);if(printerOwner?printerGroups.length!==1:printerGroups.length!==0)throw Error("Exact printer descriptor");
    const roofGroups=commands.filter(c=>c.kind===ROOF_CAP);if(roofGroups.length!==Number(!!roofOwner))throw Error("Exact roof descriptor");roofActive=roofGroups[0]??null;roofBox=roofActive?projectRoof(projection,ROOF_SUPPORT):null;roofSamples=0;
    const dialGroups=commands.filter(c=>c.kind===DIAL_CAP);if(dialOwner?dialGroups.length!==1:dialGroups.length!==0)throw Error("Exact original dial descriptor");
    const projectorGroups=commands.filter(c=>c.kind===PROJECTOR_CAP);if(projectorOwner?projectorGroups.length!==2||projectorGroups.some((c,i)=>c.key!==PROJECTOR_IDS[i]):projectorGroups.length!==0)throw Error("Exact original projector descriptors");
    const glassGroups=commands.filter(c=>c.kind===GLASS_CAP);if(glassGroups.length>1||glassGroups.length&&!glassOwner)throw Error("Exact original greenhouse descriptor");if(glassOwner&&!glassOwner.prepare(glassGroups[0]??null))return false;
    const ivyGroups=commands.filter(c=>c.kind===IVY_CAP);if(ivyGroups.length>1||ivyGroups.length&&!ivyOwner)throw Error("Exact original ivy descriptor");ivyActive=ivyGroups[0]??null;ivyBox=ivyActive?projectedIvyBox(projection):null;ivySamples=0;
    const sakuraGroups=commands.filter(c=>c.kind===SAKURA_CAP);if(sakuraOwner?sakuraGroups.length!==2||sakuraGroups.some((c,i)=>c.key!==SAKURA_KEYS[i]):sakuraGroups.length!==0)throw Error("Exact original sakura descriptors");
    const outerGroups=commands.filter(c=>c.kind===OUTER_CAP);if(westIsleOwner?outerGroups.length!==3||outerGroups.some((c,i)=>c.key!==OUTER_KEYS[i]):outerGroups.length!==0)throw Error("Exact original west descriptors");
    const cabinetGroups=commands.filter(c=>c.kind===CABINET_CAP);if(cabinetGroups.length>1||cabinetGroups.length&&!cabinetOwner)throw Error("Exact original cabinet descriptor");cabinetActive=cabinetGroups[0]??null;cabinetBox=cabinetActive?projectedCabinetBox(projection):null;cabinetSamples=0;
    const beamGroups=commands.filter(c=>c.kind===BEAM_CAP);if(beamOwner?beamGroups.length!==1:beamGroups.length!==0)throw Error("Exact original beam descriptor");
    const constellationGroups=commands.filter(c=>c.kind===TABLE_CONSTELLATION_CAP);if(constellationOwner?constellationGroups.length>1:constellationGroups.length!==0)throw Error("Exact original constellation descriptor");
    const shoreGroups=commands.filter(c=>c.kind===SHORE_CAP);if(shoreOwner?shoreGroups.length<2||shoreGroups.length>3:shoreGroups.length!==0)throw Error("Exact original shore descriptors");
    const catDreamGroups=commands.filter(c=>c.kind===CAT_DREAM_RASTER_CAP);if(catDreamOwner?catDreamGroups.length!==1:catDreamGroups.length!==0)throw Error("Exact cat dream descriptor");
    const vaultGroups=commands.filter(c=>c.kind===VAULT_CAP);if(vaultOwner?vaultGroups.length!==1:vaultGroups.length!==0)throw Error("Exact study vault descriptor");vaultActive=vaultGroups[0]&&!vaultGroups[0].state.still&&vaultGroups[0].state.age<1.45?vaultGroups[0]:null;vaultBox=vaultActive?projectVaultCrop(projection):null;vaultSamples=0;
    const studyGroups=commands.filter(c=>c.kind===STUDY_CAP);if(studyBooksOwner?studyGroups.length!==1:studyGroups.length!==0)throw Error("Exact study bookshelf descriptor");
    const gearGroups=commands.filter(c=>c.kind===GEAR_CAP);if(gearGroups.length!==Number(!!gearOwner))throw Error("Exact original gear descriptor");if(gearOwner){try{if(!gearOwner.prepare(gearGroups[0]))return false;}finally{restoreMain();}}
    const workshopGroups=commands.filter(c=>c.kind===WORKSHOP_CAP);if(workshopOwner?workshopGroups.length!==2||workshopGroups[0].key!=="lab-displays"||workshopGroups[1].key!=="lab-scope":workshopGroups.length!==0)throw Error("Exact workshop display/scope descriptors");
    const targetGroups=commands.filter(isTarget),projectedGroups=commands.filter(isGestureProjected),crtGroups=commands.filter(isScreenCRT),typedGroups=commands.filter(isTypedGesture),shadowGroups=commands.filter(isShadow);
   if(shadowGroups.length&&!shadowOwner)throw Error("HOLD sprite shadow capability unavailable");
   if(shadowGroups.length&&(rects.length!==1||rects[0].some((v,i)=>v!==[0,0,canvas.width,canvas.height][i])))throw Error("HOLD native shadow partial damage unqualified");
   if(shadowGroups.length)validateMainScopes(commands.filter(c=>c.kind!=="avatar-depth"&&c.kind!=="native-owned-puppy-raster"));
   if(projectedGroups.length&&!projectedOwner)throw Error("HOLD projected authored target capability unavailable");
   if(typedGroups.length&&!typedOwner)throw Error("HOLD typed gesture capability unavailable");
   // Full backing only until exact local old/new damage authority is qualified.
   if((projectedOwner||typedOwner)&&(rects.length!==1||rects[0].some((v,i)=>v!==[0,0,canvas.width,canvas.height][i])))throw Error("HOLD projected target partial damage unqualified");
   if(targetGroups.length&&!targetOwner&&!screenOwner)throw Error("HOLD native target capability unavailable");
   if(typedOwner){if(crtGroups.length!==1||projectedGroups.length)throw Error("HOLD typed gesture exact CRT/no legacy catalog");}
   else validateScreenGestureBudget(projectedGroups,crtGroups,projection);
   if(commands.length>maxCommands)throw Error("Frame command capacity");
   const actorElapsed=gpuElapsed?.beginPass("actor");try{
   if(targetOwner&&!targetOwner.prepare(targetGroups,{renderLocal:renderTargetLocal,restoreParent:restoreMain}))return false;
   if(actorTransaction){try{if(!actorTransaction.prepare(targetGroups,crtGroups[0],typedGroups,projection,puppyGroups,avatarGroup))return false;}finally{restoreMain();}}
   else if(screenOwner){try{if(!screenOwner.prepare(targetGroups,crtGroups[0],projection))return false;}finally{restoreMain();}}
   if(projectedOwner&&!projectedOwner.prepare(projectedGroups,projection,{restoreParent:restoreMain}))return false;
   }finally{gpuElapsed?.endPass(actorElapsed);}
    if(portalOwner){const portalElapsed=gpuElapsed?.beginPortal();try{if(!portalOwner.prepare(portalOpeningFrame))return false;}finally{gpuElapsed?.endPortal(portalElapsed);restoreMain();}}
   if(printerOwner){const q=gpuElapsed?.beginPass("printer");try{if(!printerOwner.prepare(printerGroups[0],projection))return false;}finally{gpuElapsed?.endPass(q);restoreMain();}}
   if(catDreamOwner){const q=gpuElapsed?.beginPass("catDream");try{if(!catDreamOwner.prepare(catDreamGroups[0],projection))return false;}finally{gpuElapsed?.endPass(q);restoreMain();}}
   if(projectorOwner){const q=gpuElapsed?.beginPass("projector");try{if(!projectorOwner.prepare(projectorGroups,projection))return false;}finally{gpuElapsed?.endPass(q);restoreMain();}}
   if(sakuraOwner){const q=gpuElapsed?.beginPass("sakura");try{if(!sakuraOwner.prepare(sakuraGroups,projection))return false;}finally{gpuElapsed?.endPass(q);restoreMain();}}
   if(westIsleOwner){try{const before=westIsleOwner.passCount();if(!westIsleOwner.prepare(outerGroups,projection))return false;calls+=westIsleOwner.passCount()-before;}finally{restoreMain();}}
   if(beamOwner){const q=gpuElapsed?.beginPass("beam");try{if(!beamOwner.prepare(beamGroups[0],projection))return false;}finally{gpuElapsed?.endPass(q);restoreMain();}}
   if(dialOwner){const q=gpuElapsed?.beginPass("dial");try{const before=dialOwner.snapshot().passes;if(!dialOwner.prepare(dialGroups[0],projection))return false;calls+=dialOwner.snapshot().passes-before;}finally{gpuElapsed?.endPass(q);restoreMain();}}
   if(constellationOwner){const q=gpuElapsed?.beginPass("constellation");try{if(!constellationOwner.prepare(constellationGroups[0]??null,projection))return false;}finally{gpuElapsed?.endPass(q);restoreMain();}}
   if(shoreOwner){const q=gpuElapsed?.beginPass("shore");try{if(!shoreOwner.prepare(shoreGroups,projection))return false;}finally{gpuElapsed?.endPass(q);restoreMain();}}
   const studyElapsed=gpuElapsed?.beginPass("study");try{
   if(vaultActive){try{if(!vaultOwner.prepare(vaultActive,projection))return false;}finally{restoreMain();}}
   if(studyBooksOwner){try{if(!studyBooksOwner.prepare(studyGroups[0],projection))return false;}finally{restoreMain();}}
   }finally{gpuElapsed?.endPass(studyElapsed);}
   if(workshopOwner){const q=gpuElapsed?.beginPass("workshop");try{for(const c of workshopGroups)if(!workshopOwner.prepare(c))return false;}finally{gpuElapsed?.endPass(q);restoreMain();}}
   const shadowElapsed=gpuElapsed?.beginPass("shadows");try{if(shadowOwner&&!shadowOwner.prepare(shadowGroups,projection,{renderBody:(c,p,w,h)=>drawFlat([c],p,[[0,0,w,h]],w,h,false),restoreParent:restoreMain}))return false;}finally{gpuElapsed?.endPass(shadowElapsed);}
   calls+=shadowGroups.length; // actual horizontal filter draws; body draws already counted
   const allRenderCommands=puppyOwner?commands.map(c=>c.kind==="native-owned-puppy-raster"?puppyOwner.sprite(c):c):commands;
   const flightCommands=portalOpeningFrame?.flight?allRenderCommands.filter(c=>c.portalFlight===true):[];
   if(allRenderCommands.some(c=>c.portalFlight)&&(!portalOwner||!portalOpeningFrame?.flight||flightCommands.filter(c=>c.key==="playerCompact").length!==1))throw Error("Unowned or duplicate original portal flight");
   const renderCommands=flightCommands.length?allRenderCommands.filter(c=>c.portalFlight!==true):allRenderCommands;
   const worldElapsed=gpuElapsed?.beginPass("world");let result;try{result=renderCommands.some(c=>c.kind==="avatar-depth")?renderDepth(renderCommands,projection,rects):{count:renderCommands.length,runs:drawMainFlat(renderCommands,projection,rects,true)};
   // The original .passage surface is above the authored world but below
   // the single topmost player. No main-route change outside this 3.4s event.
   if(portalOpeningFrame?.passage){restoreMain();if(!portalOwner.samplePassage(projection,canvas.width,canvas.height))throw Error("Missing portal passage sample");calls++;result.runs++;result.count++;}
   if(flightCommands.length){restoreMain();result.runs+=drawFlat(flightCommands,projection,rects,canvas.width,canvas.height,false);result.count+=flightCommands.length;}
   }finally{gpuElapsed?.endPass(worldElapsed);}
   if(portalOwner&&portalSamples!==1)throw Error("Missing original portal opening painter sample");
   if(thresholdPrepared&&thresholdSamples!==1||!thresholdPrepared&&thresholdSamples!==0)throw Error("Missing or unexpected threshold painter sample");
   if(roofActive&&roofSamples!==1)throw Error("Missing original roof base painter");if(vaultActive&&vaultSamples!==1)throw Error("Missing active vault clean painter sample");if(dishActive&&dishSamples!==1)throw Error("Missing original dish replacement painter sample");dishOwner?.frame();
    if(packedSkyEnabled)packedSkyOwner.finish();
   if(responsiveAtlasOwner){responsiveAtlasOwner.finishDraw(genDraw.token);genAccepted=true;if(!bootProjectionOwner.snapshot().firstComposeAccepted)bootProjectionOwner.acceptedCompose();}
   else if(bootProjectionOwner&&!bootProjectionOwner.snapshot().firstComposeAccepted){if(gl.isContextLost()||gl.getError()!==gl.NO_ERROR)throw Error("Private boot projected first full GPU draw guard");bootProjectionOwner.acceptedCompose();}
   if(cabinetActive&&cabinetSamples!==1)throw Error("Missing original cabinet sample");cabinetOwner?.frame();if(ivyActive&&ivySamples!==1)throw Error("Missing original ivy sample");ivyOwner?.frame();frames++;lastCommands=result.count+(packedSkyEnabled?1:0)+(portalOwner?1:0);lastRuns=result.runs+(packedSkyEnabled?1:0);lastStrips=rects.length;drawAccepted=true;return true;
   }finally{gpuElapsed?.finishFrame(elapsed,drawAccepted);portalBoundary=null;thresholdPrepared=null;thresholdBoundary=null;thresholdSamples=0;dishActive=null;dishBox=null;vaultActive=null;vaultBox=null;roofActive=null;roofBox=null;cabinetActive=null;cabinetBox=null;ivyActive=null;ivyBox=null;packedSkyOwner?.abort();if(responsiveAtlasOwner&&!genAccepted)responsiveAtlasOwner.failedDraw();}
  },
  snapshot:()=>({frames,uploads,uploadedPixels,allocatedPixels:closed?0:plan.pixels,pages:tex.length,calls,geometryBytes,lastCommands,lastRuns,lastStrips,closed,...(gpuElapsed?{gpuElapsed:gpuElapsed.snapshot()}:{}),...(deferTextureUploads?{textureReady,transactionUploaded:supplied.size}:{}),...(maxMeshVertices?{meshCapacity:maxMeshVertices}: {}),...(depthProgram?{depth:depthProgram.snapshot()}: {}),...(targetOwner?{nativeTargets:targetOwner.snapshot()}: {}),...(screenOwner?{persistentScreens:screenOwner.snapshot()}: {}),...(typedOwner?{typedGestures:typedOwner.snapshot(),sharedActorTransaction:actorTransaction.snapshot()}: {}),...(puppyOwner?{nativePuppy:puppyOwner.snapshot()}:{}),...(projectedOwner?{projectedTargets:projectedOwner.snapshot()}: {}),...(shadowOwner?{nativeSpriteShadows:shadowOwner.snapshot()}: {}),...(portalOwner?{privatePortalOpening:portalOwner.snapshot()}:{}),...(thresholdOwner?{privatePortalThreshold:thresholdOwner.snapshot()}:{}),...(printerOwner?{printerRaster:printerOwner.snapshot()}:{}),...(catDreamOwner?{catDreamRaster:catDreamOwner.snapshot()}:{}),...(shoreOwner?{shoreRaster:shoreOwner.snapshot()}:{}),...(constellationOwner?{tableConstellation:constellationOwner.snapshot()}:{}),...(beamOwner?{starBeamRaster:beamOwner.snapshot()}:{}),...(projectorOwner?{starProjectorRaster:projectorOwner.snapshot()}:{}),...(sakuraOwner?{sakuraRaster:sakuraOwner.snapshot()}:{}),...(westIsleOwner?{westIsleRaster:westIsleOwner.snapshot(),eastIsleRaster:westIsleOwner.eastSnapshot(),zeroAlphaEastBase:{selected:zeroAlphaEastBase,skippedRows:zeroAlphaEastBaseSkipped}}:{}),...(dialOwner?{starDialRaster:dialOwner.snapshot()}:{}),...(roofOwner?{observatoryRoofMotion:roofOwner.snapshot()}:{}),...(studyBooksOwner?{studyBooksRaster:studyBooksOwner.snapshot()}:{}),...(workshopOwner?{workshopDisplayScope:workshopOwner.snapshot()}:{}),...(vaultOwner?{studyVaultRaster:vaultOwner.snapshot(),vaultCleanPatch:vaultPatchOwner.snapshot()}:{}),...(dishOwner?{dishCels:dishOwner.snapshot()}:{}),...(gearOwner?{gearCels:gearOwner.snapshot()}:{}),...(cabinetOwner?{cabinetCels:cabinetOwner.snapshot()}:{}),...(ivyOwner?{ivyCels:ivyOwner.snapshot()}:{}),...(glassOwner?{glassSource:glassOwner.snapshot()}:{}),...(bootProjectionOwner?{privateBootProjection:bootProjectionOwner.snapshot()}:{}),...(packedSkyOwner?{packedSky:packedSkyOwner.snapshot()}:{}),...(responsiveAtlasOwner?{privateResponsiveAtlas:responsiveAtlasOwner.snapshot()}:{}),...(analyticSingleSpriteClips?{analyticSingleSpriteClip:{enabled:!!analyticClipUniforms,draws:analyticClipDraws,reason:analyticClipReason??(!enableStencilScopes?"stencil capability unavailable":null)}}:{}),...(stencilProgram?.strokeBatchSnapshot?{strokeBatch:stencilProgram.strokeBatchSnapshot()}: {})}),parkTargets:()=>{gpuElapsed?.park();responsiveAtlasOwner?.park();targetOwner?.park();screenOwner?.park();projectedOwner?.park();typedOwner?.park();puppyOwner?.park();shadowOwner?.park();portalOwner?.park();thresholdOwner?.park();thresholdWasActive=false;printerOwner?.park();catDreamOwner?.park();shoreOwner?.park();constellationOwner?.park();beamOwner?.park();projectorOwner?.park();sakuraOwner?.park();westIsleOwner?.park();studyBooksOwner?.park();workshopOwner?.park();vaultOwner?.park();gearOwner?.park();glassOwner?.park();},dispose
 };
}
