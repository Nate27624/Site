// Ordered native GPU texture pages & geometry. Original art uploaded once.
// Explicit projected authored exception is opt-in, two tiny bounded targets;
// existing/default renderer never allocates or uploads mutable source canvas.
import {isCanonicalActorSourcePort,claimCanonicalActorSourceReceiver,takeCanonicalActorSourceFrame,canonicalActorSourceFrameCurrent,prepareCanonicalActorSourceAcceptance} from "./native-world-runtime.js";
import {createPrivateResponsiveAtlasOwner} from "./native-private-responsive-atlas.js";
import {preparePrivateBootProjection,transformPrivateBootProjection,measurePrivateBootView} from "./native-static-projected-boot.js";
import {planDenseImmutableTexturePages} from "./gpu-dense-immutable-atlas.js";
import {packAtlas} from "../../src/engine/render/scene-v2/atlas-pack.js";
import {createSceneProgram,createAnalyticClipSceneProgram,sceneInstanceStride} from "../../src/engine/render/scene-v2/gpu-backend.js";
import {slicePreflight} from "./native-gpu-slice.js";
import {createShapeGpuProgram} from "./gpu-native-shapes.js";
import {createTexturedMeshProgram} from "./gpu-textured-mesh.js";
import {createGpuDepthGroups} from "./gpu-depth-groups.js";
import {createNativeStencilScopes} from "./gpu-native-stencil-scopes.js";
import {validateScopedCommands,drawScopedCommands} from "./gpu-scoped-command-pass.js";
import {createNativeMonitorRaster} from "./native-monitor-raster.js";
import {createPersistentScreenBatch,planPersistentCRT} from "./native-persistent-screen-batch.js";
import {createTypedGestureGpuOwner} from "./native-typed-gesture-gpu-owner.js";
import {isOwnedTypedGesturePort} from "./native-typed-lounge-gesture.js";
import {createSharedActorTransaction,createProvisionalActorSourceTransaction} from "./native-shared-actor-transaction.js";
import {planProjectedTarget,PROJECTED_TARGET_LIMITS} from "./native-projected-actor-owner.js";
import {createNativeTargetOwner} from "./gpu-native-target-owner.js";
import {createNativeSpriteShadowOwner} from "./gpu-native-sprite-shadow.js";
import {createProjectedActorOwner} from "./native-projected-actor-owner.js";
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
export function createOrderedGpuBackend(canvas,images,sizes,{preflight=slicePreflight,hidden=()=>document.hidden,maxCommands=1024,maxPixels=12_000_000,maxMeshVertices=0,shapeFactory=createShapeGpuProgram,onLost=()=>{},depthData=null,enableStencilScopes=false,nativeTargets=null,deferTextureUploads=false,projectedTargets=null,projectedTargetLimits=undefined,projectedOwnerFactory=createProjectedActorOwner,enableNativeSpriteShadows=false,denseImmutableAtlas=false,denseImmutableBlossom=false,boundedLibraryStencilMarks=false,denseImmutableMonitor=false,monitorRaster=false,retainTexture=null,persistentScreenSource=null,typedGestureProvider=null,batchedNativeStrokes=false,analyticSingleSpriteClips=false,privateBootProjection=null,privateResponsiveProjection=null,canonicalActorSourcePort=null,privateCatDreamSourceOnly=false,privateCatDreamWriterSourceOnly=false}={}){
 if(privateCatDreamWriterSourceOnly&&!privateCatDreamSourceOnly)return {ok:false,reason:"Cat writer fixture requires canonical source diagnostic"};
 if(privateCatDreamSourceOnly&&!canonicalActorSourcePort)return {ok:false,reason:"Cat diagnostic needs actual canonical owner"};
 if(canonicalActorSourcePort&&(!isCanonicalActorSourcePort(canonicalActorSourcePort)||!privateResponsiveProjection||!typedGestureProvider||!persistentScreenSource))return {ok:false,reason:"HOLD canonical combined53 diagnostic authority"};
 if(privateResponsiveProjection&&(privateBootProjection||!denseImmutableAtlas||!denseImmutableBlossom||!denseImmutableMonitor||!monitorRaster||typeof retainTexture!=="function"||deferTextureUploads))return {ok:false,reason:"HOLD private responsive exact combined53 retained monitor and eager source"};
 if(typedGestureProvider&&(!isOwnedTypedGesturePort(typedGestureProvider)||!persistentScreenSource||projectedTargets||projectedTargetLimits!==undefined))return {ok:false,reason:"HOLD typed lounge transaction requires persistent screens and no legacy catalog"};
 const candidate=preflight(canvas,hidden);if(!candidate.ok)return candidate;
 const canonicalReceiver=canonicalActorSourcePort?claimCanonicalActorSourceReceiver(canonicalActorSourcePort):null;
 const gl=candidate.gl,tex=[];
 let program=null,vao=null,vbo=null,shapeProgram=null,meshProgram=null,depthProgram=null,stencilProgram=null,targetOwner=null,screenOwner=null,projectedOwner=null,typedOwner=null,actorTransaction=null,shadowOwner=null,bootProjectionOwner=null,responsiveAtlasOwner=null,closed=false,listening=false,plan=null,uploads=0,uploadedPixels=0,frames=0,calls=0,geometryBytes=0,lastCommands=0,lastRuns=0,lastStrips=0;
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
 let diagnosticRetirementErrors=0,canonicalFrames=0,canonicalPendingFrames=0,canonicalAcceptedCalls=0,canonicalAcceptedGeometryBytes=0,pendingActorSamples=null,canonicalRetiredActors=null;
 const dispose=(lose=false)=>{if(closed)return;closed=true;
  if(canonicalActorSourcePort){
   // A failed cleanup must not keep either authority or the large visible
   // backing alive. Deletion failure is diagnosed, never claimed rollback.
   let fault=null;const attempt=fn=>{try{fn();}catch(e){diagnosticRetirementErrors++;fault??=e;}};
   attempt(()=>{if(listening)canvas.removeEventListener("webglcontextlost",lost);});
   pendingActorSamples=null;attempt(()=>actorTransaction?.retirePending?.());
   attempt(()=>{canonicalRetiredActors={screen:screenOwner?.snapshot(),gesture:typedOwner?.snapshot(),transaction:actorTransaction?.snapshot()};});
   attempt(()=>responsiveAtlasOwner?.retire());attempt(()=>bootProjectionOwner?.dispose());
   for(const t of tex)attempt(()=>gl.deleteTexture(t));tex.length=0;
   for(const o of [shapeProgram,meshProgram,depthProgram,stencilProgram,targetOwner,projectedOwner,shadowOwner])attempt(()=>o?.dispose());attempt(()=>screenOwner?.retireFault());attempt(()=>typedOwner?.retireFault());
   shapeProgram=meshProgram=depthProgram=stencilProgram=targetOwner=screenOwner=projectedOwner=typedOwner=shadowOwner=actorTransaction=null;
   attempt(()=>{if(program)gl.deleteProgram(program);});attempt(()=>{if(vao)gl.deleteVertexArray(vao);});attempt(()=>{if(vbo)gl.deleteBuffer(vbo);});
   program=vao=vbo=buffer=null;attempt(()=>{canvas.width=1;});attempt(()=>{canvas.height=1;});
   if(lose)attempt(()=>gl.getExtension("WEBGL_lose_context")?.loseContext());if(fault)throw Error("Canonical source retirement cleanup failed",{cause:fault});return;
  }
  if(listening)canvas.removeEventListener("webglcontextlost",lost);
  responsiveAtlasOwner?.retire();bootProjectionOwner?.dispose();for(const t of tex)gl.deleteTexture(t);tex.length=0;shapeProgram?.dispose();shapeProgram=null;meshProgram?.dispose();meshProgram=null;depthProgram?.dispose();depthProgram=null;stencilProgram?.dispose();stencilProgram=null;targetOwner?.dispose();targetOwner=null;screenOwner?.dispose();screenOwner=null;projectedOwner?.dispose();projectedOwner=null;typedOwner?.dispose();typedOwner=null;actorTransaction=null;shadowOwner?.dispose();shadowOwner=null;if(program)gl.deleteProgram(program);if(vao)gl.deleteVertexArray(vao);if(vbo)gl.deleteBuffer(vbo);
  buffer=null;canvas.width=canvas.height=1;if(lose)gl.getExtension("WEBGL_lose_context")?.loseContext();
 };
 const lost=e=>{e.preventDefault();if(canonicalActorSourcePort){try{dispose(false);}finally{onLost();}}else{dispose(false);onLost();}};
 let locations;
 try{
  if(hidden())throw Error("Hidden");
  plan=denseImmutableAtlas?planDenseImmutableTexturePages(sizes,{maxDim:Math.min(4096,gl.getParameter(gl.MAX_TEXTURE_SIZE)),maxPixels,maxPages:2,includeBlossom:denseImmutableBlossom,includeMonitor:denseImmutableMonitor}):planTexturePages(sizes,{maxDim:Math.min(4096,gl.getParameter(gl.MAX_TEXTURE_SIZE)),maxPixels});
  if(privateResponsiveProjection){
   const m=privateResponsiveProjection.measurement;
   if(!m?.view||canvas.width!==m.view.width||canvas.height!==m.view.height)throw Error("Private responsive initial backing mismatch");
   const checked=measurePrivateBootView({w:m.view.w,h:m.view.h,dpr:m.dpr,visual:m.visual});
   if(checked.key!==m.key||JSON.stringify(checked.view)!==JSON.stringify(m.view))throw Error("Private responsive measurement mismatch");
   bootProjectionOwner=preparePrivateBootProjection({map:privateResponsiveProjection.map,atlas:plan,view:checked.view,images,sizes,borrowToken:privateResponsiveProjection.token,hidden,includeMonitor:true,allowLinear:true});
   responsiveAtlasOwner=createPrivateResponsiveAtlasOwner({map:privateResponsiveProjection.map,atlas:plan,initialMeasurement:checked,initialPlan:bootProjectionOwner.plan,manifestBytes:privateResponsiveProjection.manifestBytes,fetchBytes:privateResponsiveProjection.fetchBytes,hidden,maxCommands,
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
   gl.texImage2D(gl.TEXTURE_2D,0,gl.RGBA,page.width,page.height,0,gl.RGBA,gl.UNSIGNED_BYTE,null);
  }
  if(bootProjectionOwner){
   bootProjectionOwner.commit(r=>{gl.bindTexture(gl.TEXTURE_2D,tex[r.page]);gl.texSubImage2D(gl.TEXTURE_2D,0,r.rect[0],r.rect[1],gl.RGBA,gl.UNSIGNED_BYTE,r.image);return true;},()=>!gl.isContextLost()&&gl.getError()===gl.NO_ERROR);
   const p=bootProjectionOwner.snapshot();uploads=p.logicalSources;uploadedPixels=p.acceptedPixels;textureReady=true;
   images=null;sizes=null;privateBootProjection=null;privateResponsiveProjection=null;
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
  if(enableStencilScopes){if(gl.getParameter(gl.STENCIL_BITS)<7)throw Error("HOLD main framebuffer lacks stencil attachment");stencilProgram=createNativeStencilScopes(gl,{batchedNativeStrokes});}
  if(depthData)depthProgram=createGpuDepthGroups(gl,depthData,{hidden});
  if(monitorRaster&&(!denseImmutableMonitor||!nativeTargets?.["desk-monitors-target"]?.raster||typeof retainTexture!=="function"||deferTextureUploads))throw Error("HOLD monitor raster backend ownership");
  if(persistentScreenSource){
   if(!monitorRaster||Object.keys(nativeTargets??{}).length!==1||nativeTargets["desk-monitors-target"]?.width!==514||nativeTargets["desk-monitors-target"]?.height!==191||nativeTargets["desk-monitors-target"]?.stencil!==false||!typedGestureProvider&&(!projectedTargets||Object.keys(projectedTargets).sort().join("|")!=="cat-pet-arm|cat-pet-glove-heart|mug-sip-arm|mug-sip-glove"))throw Error("HOLD persistent screen exact monitor/gesture ownership");
   screenOwner=createPersistentScreenBatch(gl,retainTexture("deskMonitors"),persistentScreenSource,{hidden,makeProgram:createSceneProgram,provisionalSourceOnly:!!canonicalReceiver,catDiagnosticSourceOnly:privateCatDreamSourceOnly,catWriterSourceOnly:privateCatDreamWriterSourceOnly});
   if(typedGestureProvider){typedOwner=createTypedGestureGpuOwner(gl,typedGestureProvider,{hidden,makeProgram:createSceneProgram,provisionalSourceOnly:!!canonicalReceiver});actorTransaction=canonicalReceiver?createProvisionalActorSourceTransaction(screenOwner,typedOwner,{hidden}):createSharedActorTransaction(screenOwner,typedOwner,{hidden});}
  }else if(nativeTargets)targetOwner=createNativeTargetOwner(gl,nativeTargets,{hidden,maxCommands,validateLocal:validateTargetLocal,...(monitorRaster?{monitorRaster:createNativeMonitorRaster(gl,retainTexture("deskMonitors"),{hidden})}:{})});
  if(enableNativeSpriteShadows){if(!stencilProgram)throw Error("HOLD sprite shadows require ordered stencil");shadowOwner=createNativeSpriteShadowOwner(gl,{hidden});}
  if(projectedTargets)projectedOwner=projectedOwnerFactory(gl,projectedTargets,{hidden,limits:projectedTargetLimits,makeProgram:createSceneProgram});
  if(gl.getError()!==gl.NO_ERROR)throw Error("GPU initialization failed");
  canvas.addEventListener("webglcontextlost",lost);listening=true;
 }catch(e){dispose(true);return {ok:false,reason:String(e),renderer:candidate.renderer,...(bootProjectionOwner?{privateBootProjection:bootProjectionOwner.snapshot()}:{})};}
 // Shared flat ordered renderer for main framebuffer and the bounded
 // avatar FBO. Preserve all generic sprite/shape/mesh runs and source clips.
 function drawFlat(commands,projection,rects,targetWidth,targetHeight,clear=false,clipEdges=null){
  if(clipEdges!==null&&(!analyticClipUniforms||clear||commands.length!==1||mixedCommandKind(commands[0])!=="sprite"||!(clipEdges instanceof Float32Array)||clipEdges.length!==16||rects.length!==1))throw Error("Invalid analytic clip submission");
  if(!commands.length&&!clear)return 0;
   if(commands.length>maxCommands)throw Error("Mixed command capacity");
   const sprites=[],shapes=[],meshes=[];
   for(const c of commands){const kind=mixedCommandKind(c);(kind==="sprite"?sprites:kind==="shape"?shapes:meshes).push(c);}
   if(meshes.length&&!meshProgram)throw Error("Textured mesh capability unavailable");
   const count=sprites.length*sceneInstanceStride;
   compilePackedCommands(sprites,plan,projection,buffer);
   gl.bindVertexArray(vao);gl.bindBuffer(gl.ARRAY_BUFFER,vbo);gl.useProgram(program);
   gl.viewport(0,0,targetWidth,targetHeight);gl.uniform2f(gl.getUniformLocation(program,"uSize"),targetWidth,targetHeight);
   if(analyticClipUniforms){gl.uniform1i(analyticClipUniforms.uClipEnabled,clipEdges!==null?1:0);if(clipEdges!==null){gl.uniform4fv(analyticClipUniforms.uProj,projection);gl.uniform4fv(analyticClipUniforms["uClipEdges[0]"],clipEdges);}}
   if(count){gl.bufferSubData(gl.ARRAY_BUFFER,0,buffer,0,count);geometryBytes+=count*4;}
   if(shapes.length)geometryBytes+=shapeProgram.upload(shapes,projection,targetWidth,targetHeight);
   const meshData=meshes.length?meshProgram.upload(meshes,plan,projection,targetWidth,targetHeight):{spans:[],bytes:0};
   geometryBytes+=meshData.bytes;
   const runs=orderedMixedRuns(commands,plan,meshData.spans);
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
 function clearMain(rects){
  gl.viewport(0,0,canvas.width,canvas.height);gl.enable(gl.SCISSOR_TEST);gl.clearColor(16/255,24/255,41/255,1);
  for(const [l,t,r,b] of rects){gl.scissor(l,canvas.height-b,r-l,b-t);gl.clear(gl.COLOR_BUFFER_BIT);}
  gl.disable(gl.SCISSOR_TEST);
 }
 function isTarget(c){return c.kind==="native-target-group"}
 function isProjected(c){return c.kind==="projected-authored-target"}
 function isShadow(c){return c.kind==="native-sprite-shadow-group"}
 function isTypedGesture(c){return c.kind==="projected-authored-gesture";}
 function isCatDream(c){return c.kind==="native-cat-dream-source";}
 function isOrderedTarget(c){return isTarget(c)||isProjected(c)||isShadow(c)||isTypedGesture(c)||isCatDream(c)}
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
  validateScopedCommands(commands,{allowTargetGroups:!!(targetOwner||screenOwner),allowProjectedTargets:!!(projectedOwner||screenOwner),allowTypedGesture:!!typedOwner,allowCatDreamSourceOnly:privateCatDreamWriterSourceOnly,allowShadowGroups:!!shadowOwner});return true;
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
 function drawMainOrdered(commands,projection,rects,clear=false){
  if(!commands.some(isOrderedTarget))return drawFlat(commands,projection,rects,canvas.width,canvas.height,clear);
  if(commands.some(isTarget)&&!targetOwner&&!screenOwner||commands.some(isGestureProjected)&&!projectedOwner||commands.some(isTypedGesture)&&!typedOwner||commands.some(isCatDream)&&!privateCatDreamWriterSourceOnly||commands.some(isShadow)&&!shadowOwner)throw Error("HOLD ordered target capability unavailable");
  if(clear)clearMain(rects);
  let pending=[],runs=0;
  const flush=()=>{if(pending.length){runs+=drawFlat(pending,projection,rects,canvas.width,canvas.height,false);pending=[]}};
  for(const c of commands){
   if(!isOrderedTarget(c)){pending.push(c);continue}
   flush();for(const [l,t,r,b] of rects){gl.enable(gl.SCISSOR_TEST);gl.scissor(l,canvas.height-b,r-l,b-t);if(isCatDream(c)){if(!privateCatDreamWriterSourceOnly||!pendingActorSamples)throw Error("Pending source-only cat sample unavailable");calls+=pendingActorSamples.dream(c);continue;}if(isTypedGesture(c)){if(canonicalReceiver){if(!pendingActorSamples)throw Error("Pending typed sample unavailable");pendingActorSamples.gesture(c);}else typedOwner.sample(c,canvas.width,canvas.height);}else if(isScreenCRT(c)){if(canonicalReceiver){if(!pendingActorSamples)throw Error("Pending CRT sample unavailable");pendingActorSamples.crt(c);}else screenOwner.sampleCRT(c,canvas.width,canvas.height);}else if(isProjected(c))projectedOwner.sample(c,canvas.width,canvas.height);else if(isShadow(c))shadowOwner.sample(c,canvas.width,canvas.height);else if(screenOwner){if(canonicalReceiver){if(!pendingActorSamples)throw Error("Pending monitor sample unavailable");pendingActorSamples.monitor(c);}else screenOwner.sampleMonitor(c,projection,canvas.width,canvas.height);}else targetOwner.sample(c,projection,canvas.width,canvas.height);calls++}
   gl.disable(gl.SCISSOR_TEST);runs++;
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
  if(clear)clearMain(rects);
  let runs=0;
  for(const rect of rects){
   const q=drawScopedCommands(commands,{gl,scopes:stencilProgram,width:canvas.width,height:canvas.height,projection,rect,
    allowTargetGroups:!!(targetOwner||screenOwner),allowProjectedTargets:!!(projectedOwner||screenOwner),allowTypedGesture:!!typedOwner,allowCatDreamSourceOnly:privateCatDreamWriterSourceOnly,allowShadowGroups:!!shadowOwner,boundedLibraryStencilMarks,drawFlat:batch=>drawMainOrdered(batch,projection,[rect],false),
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
  const mask=depthProgram.prepare(g.point,projection,g.unit,g.multi,g.flags);
  if(!mask?.masked){const runs=drawMainFlat(flat,projection,rects,true);return {count:flat.length,runs};}
  let runs=0;
  try{
   const [w,h,x,y]=depthProgram.begin(mask),local=[projection[0],projection[1],projection[2]-x,projection[3]-y];
   runs+=drawFlat(g.commands,local,[[0,0,w,h]],w,h);depthProgram.finish(mask);
   clearMain(rects);
   runs+=drawMainFlat(before,projection,rects);
   for(const rect of rects){depthProgram.composite(mask,projection,canvas.width,canvas.height,rect);calls++;}
   gl.disable(gl.SCISSOR_TEST);
   runs+=drawMainFlat(after,projection,rects);
   return {count:flat.length,runs:runs+1};
  }catch(e){depthProgram.abort();gl.disable(gl.SCISSOR_TEST);throw e;}
 }
 return {ok:true,renderer:candidate.renderer,capabilities:Object.freeze(["sprite","sprite-parent-clip","shape",...(meshProgram?["mesh"]:[]),...(depthProgram?["avatar-depth"]:[]),...(stencilProgram?stencilProgram.capabilities:[]),...(targetOwner?targetOwner.capabilities:[]),...(screenOwner?["native-target-group","native-target-reuse-multiple-outputs","native-monitor-raster","native-persistent-screen-raster"]:[]),...(typedOwner?["projected-authored-target","native-owned-typed-lounge-gesture-source"]:[]),...(projectedOwner?projectedOwner.capabilities:[]),...(shadowOwner?shadowOwner.capabilities:[]),...(shapeProgram.capabilities??[])]),
  ...(deferTextureUploads?{uploadSource:putTexture,finishTextureUpload}:{}),
  ...(responsiveAtlasOwner?{privateResponsiveAtlas:responsiveAtlasOwner.publicPort,privateResponsiveLiveGuard(key,w,h){try{const q=responsiveAtlasOwner.snapshot();return !closed&&textureReady&&!hidden()&&gl.isContextLost()===false&&Number.isSafeInteger(w)&&Number.isSafeInteger(h)&&w>0&&h>0&&canvas.width===w&&canvas.height===h&&!q.invalid&&!q.closed&&!q.preparing&&!q.prepared&&q.activeKey===key&&q.pendingKey===null;}catch{return false;}}}:{}),
  draw(commands,projection,rects,canonicalReceipt=null){
   let genDraw=null,genAccepted=false,canonical=null;const callsBefore=calls,bytesBefore=geometryBytes;try{
   if(closed||!textureReady)return false;if(hidden()){targetOwner?.park();screenOwner?.park();projectedOwner?.park();typedOwner?.park();shadowOwner?.park();return false;}
   if(!rects.length||rects.some(([l,t,r,b])=>l<0||t<0||r>canvas.width||b>canvas.height||l>=r||t>=b))throw Error("Invalid disjoint support");
   for(let i=0;i<rects.length;i++)for(let j=i+1;j<rects.length;j++){const a=rects[i],b=rects[j];if(a[0]<b[2]&&a[2]>b[0]&&a[1]<b[3]&&a[3]>b[1])throw Error("Overlapping render strips");}
   if(canonicalActorSourcePort)canonical=takeCanonicalActorSourceFrame(canonicalActorSourcePort,canonicalReceipt,commands,projection,rects,canonicalReceiver);
   if(responsiveAtlasOwner){genDraw=responsiveAtlasOwner.beginDraw(commands,projection,rects,canvas);commands=genDraw.commands;}else if(bootProjectionOwner)commands=transformPrivateBootProjection(commands,bootProjectionOwner.plan,projection,rects,canvas,maxCommands);
   const targetGroups=commands.filter(isTarget),projectedGroups=commands.filter(isGestureProjected),crtGroups=commands.filter(isScreenCRT),typedGroups=commands.filter(isTypedGesture),shadowGroups=commands.filter(isShadow);
   if(canonical){const dreams=commands.filter(isCatDream);if(privateCatDreamSourceOnly!==!!canonical.catLease||privateCatDreamWriterSourceOnly!==!!canonical.catLease?.writerSourceOnly||dreams.length!==(privateCatDreamWriterSourceOnly?1:0)||privateCatDreamWriterSourceOnly&&dreams[0]!==canonical.catLease.descriptor||commands.some(c=>c.key==="cat-dreams"&&!isCatDream(c)))throw Error("HOLD foreign cat source-only occurrence");const same=(a,b)=>a.length===b.length&&a.every((c,i)=>c===b[i]);if(!same(canonical.monitor,targetGroups)||!same([canonical.crt],crtGroups)||!same(canonical.typed,typedGroups)||canonical.geometry.width!==canvas.width||canonical.geometry.height!==canvas.height)throw Error("HOLD changed canonical actor occurrence");}
   if(shadowGroups.length&&!shadowOwner)throw Error("HOLD sprite shadow capability unavailable");
   if(shadowGroups.length&&(rects.length!==1||rects[0].some((v,i)=>v!==[0,0,canvas.width,canvas.height][i])))throw Error("HOLD native shadow partial damage unqualified");
   if(shadowGroups.length)validateMainScopes(commands.filter(c=>c.kind!=="avatar-depth"));
   if(projectedGroups.length&&!projectedOwner)throw Error("HOLD projected authored target capability unavailable");
   if(typedGroups.length&&!typedOwner)throw Error("HOLD typed gesture capability unavailable");
   // Full backing only until exact local old/new damage authority is qualified.
   if((projectedOwner||typedOwner)&&(rects.length!==1||rects[0].some((v,i)=>v!==[0,0,canvas.width,canvas.height][i])))throw Error("HOLD projected target partial damage unqualified");
   if(targetGroups.length&&!targetOwner&&!screenOwner)throw Error("HOLD native target capability unavailable");
   if(typedOwner){if(crtGroups.length!==1||projectedGroups.length)throw Error("HOLD typed gesture exact CRT/no legacy catalog");}
   else validateScreenGestureBudget(projectedGroups,crtGroups,projection);
   if(commands.length>maxCommands)throw Error("Frame command capacity");
   if(canonical){
    const finish=responsiveAtlasOwner.readyFinish(genDraw,canonical,canvas);
    const bootAccept=!bootProjectionOwner.snapshot().firstComposeAccepted?bootProjectionOwner.prepareAcceptedCompose():null;
    let result=null;
    const actorFinish=actorTransaction.stageJoint(canonical.monitor,canonical.crt,canonical.typed,canonical.geometry,samples=>{
     // Original parent restore after actor uploads, original shadow work and
     // exact scoped/depth renderer; only the actor sample source is pending.
     restoreMain();
     if(shadowOwner&&!shadowOwner.prepare(shadowGroups,projection,{renderBody:(c,p,w,h)=>drawFlat([c],p,[[0,0,w,h]],w,h,false),restoreParent:restoreMain}))return false;
     calls+=shadowGroups.length;
     pendingActorSamples=samples;
     try{result=commands.some(c=>c.kind==="avatar-depth")?renderDepth(commands,projection,rects):{count:commands.length,runs:drawMainFlat(commands,projection,rects,true)};return true;}
     finally{pendingActorSamples=null;}
    },finish,canonical.catLease??null);
    if(!actorFinish||!result)throw Error("HOLD canonical provisional full draw");
    const nextCanonicalCalls=canonicalAcceptedCalls+calls-callsBefore,nextCanonicalBytes=canonicalAcceptedGeometryBytes+geometryBytes-bytesBefore,nextCommands=result.count,nextRuns=result.runs,nextStrips=rects.length,nextPending=canonicalPendingFrames+(finish.needsFullGuard?1:0);
    // The final dirty/static guard already completed; current measured view
    // and all source identities are checked again before pure metadata.
    const accepted=prepareCanonicalActorSourceAcceptance(canonicalActorSourcePort,canonicalReceipt,canonical,canonicalReceiver,finish,actorFinish);
    if(!canonicalActorSourceFrameCurrent(canonicalActorSourcePort,canonicalReceipt,canonical,canonicalReceiver)||!finish.valid()||!actorFinish.valid()||!accepted.valid())throw Error("Canonical joint full draw authority expired");
    actorFinish.commit();finish.commit();if(bootAccept)bootAccept();
    canonicalFrames++;canonicalPendingFrames=nextPending;canonicalAcceptedCalls=nextCanonicalCalls;canonicalAcceptedGeometryBytes=nextCanonicalBytes;frames++;lastCommands=nextCommands;lastRuns=nextRuns;lastStrips=nextStrips;accepted.commit();genAccepted=true;return true;
   }
   if(targetOwner&&!targetOwner.prepare(targetGroups,{renderLocal:renderTargetLocal,restoreParent:restoreMain}))return false;
   if(actorTransaction){try{if(!actorTransaction.prepare(targetGroups,crtGroups[0],typedGroups,projection))return false;}finally{restoreMain();}}
   else if(screenOwner){try{if(!screenOwner.prepare(targetGroups,crtGroups[0],projection))return false;}finally{restoreMain();}}
   if(projectedOwner&&!projectedOwner.prepare(projectedGroups,projection,{restoreParent:restoreMain}))return false;
   if(shadowOwner&&!shadowOwner.prepare(shadowGroups,projection,{renderBody:(c,p,w,h)=>drawFlat([c],p,[[0,0,w,h]],w,h,false),restoreParent:restoreMain}))return false;
   calls+=shadowGroups.length; // actual horizontal filter draws; body draws already counted
   const result=commands.some(c=>c.kind==="avatar-depth")?renderDepth(commands,projection,rects):{count:commands.length,runs:drawMainFlat(commands,projection,rects,true)};
   if(responsiveAtlasOwner){responsiveAtlasOwner.finishDraw(genDraw.token);genAccepted=true;if(!bootProjectionOwner.snapshot().firstComposeAccepted)bootProjectionOwner.acceptedCompose();}
   else if(bootProjectionOwner&&!bootProjectionOwner.snapshot().firstComposeAccepted){if(gl.isContextLost()||gl.getError()!==gl.NO_ERROR)throw Error("Private boot projected first full GPU draw guard");bootProjectionOwner.acceptedCompose();}
   frames++;lastCommands=result.count;lastRuns=result.runs;lastStrips=rects.length;return true;
   }finally{if(responsiveAtlasOwner&&!genAccepted){if(canonicalActorSourcePort){try{responsiveAtlasOwner.failedDraw();}finally{dispose(false);}}else responsiveAtlasOwner.failedDraw();}}
  },
  snapshot:()=>({frames,uploads,...(canonicalActorSourcePort?{canonicalSourceOnly:{frames:canonicalFrames,pendingFrames:canonicalPendingFrames,retirementErrors:diagnosticRetirementErrors,jointActorCommit:true,acceptedCalls:canonicalAcceptedCalls,acceptedGeometryBytes:canonicalAcceptedGeometryBytes,retiredActors:canonicalRetiredActors}}:{}),uploadedPixels,allocatedPixels:closed?0:plan.pixels,pages:tex.length,calls,geometryBytes,lastCommands,lastRuns,lastStrips,closed,...(deferTextureUploads?{textureReady,transactionUploaded:supplied.size}:{}),...(maxMeshVertices?{meshCapacity:maxMeshVertices}: {}),...(depthProgram?{depth:depthProgram.snapshot()}: {}),...(targetOwner?{nativeTargets:targetOwner.snapshot()}: {}),...(screenOwner?{persistentScreens:screenOwner.snapshot()}: {}),...(typedOwner?{typedGestures:typedOwner.snapshot(),sharedActorTransaction:actorTransaction.snapshot()}: {}),...(projectedOwner?{projectedTargets:projectedOwner.snapshot()}: {}),...(shadowOwner?{nativeSpriteShadows:shadowOwner.snapshot()}: {}),...(bootProjectionOwner?{privateBootProjection:bootProjectionOwner.snapshot()}:{}),...(responsiveAtlasOwner?{privateResponsiveAtlas:responsiveAtlasOwner.snapshot()}:{}),...(analyticSingleSpriteClips?{analyticSingleSpriteClip:{enabled:!!analyticClipUniforms,draws:analyticClipDraws,reason:analyticClipReason??(!enableStencilScopes?"stencil capability unavailable":null)}}:{}),...(stencilProgram?.strokeBatchSnapshot?{strokeBatch:stencilProgram.strokeBatchSnapshot()}: {})}),parkTargets:()=>{responsiveAtlasOwner?.park();targetOwner?.park();screenOwner?.park();projectedOwner?.park();typedOwner?.park();shadowOwner?.park();},dispose
 };
}
