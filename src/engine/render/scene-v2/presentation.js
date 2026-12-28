import {runtimeOptions} from '../../../app/runtime-options.js';
import {onSceneFrameComplete} from '../../animation/frame-dispatcher.js';
import {createSceneSourceRegistry} from './source-registry.js';
import {createCanvasSceneBackend} from './canvas-backend.js';
import {createGpuSceneBackend,sceneGpuContext} from './gpu-backend.js';
import {requestPreparedTextureSheet} from './prepared-texture-sheet.js';
import {planGpuStaticRuns} from './gpu-static-runs.js';
import {snapshotGpuRecords,analyzeGpuStaticWorld} from './gpu-static-world-plan.js';
import {createGpuWorldRetentionTracker} from './gpu-world-retention.js';
import {planGpuWorldCache} from './gpu-world-cache-layout.js';
import {gpuFixedWorldRegion} from '../gpu-fixed-world-region.js';

import {sceneV2Profile,boundedWorldRaster,sharpWorldRaster} from './profile.js';
import {interactionClock,sceneInputPriority} from './input-budget.js';
const noOp=()=>{};
export function createSceneV2Presentation({stage,mode,objects=[]}){
 const profile=sceneV2Profile(mode),full=profile.scope==='full',progressive=!!profile.progressiveStartup,incremental=progressive&&profile.backend==='2d';
 if(profile.priority)interactionClock(stage);
 let width=profile.width??innerWidth,height=Math.round(width*9/16),resized=false,viewportWidth=innerWidth,viewportHeight=innerHeight,viewportDpr=devicePixelRatio;
 function sizeWorld(){
  if(profile.sharpGpu){const next=sharpWorldRaster(innerWidth,innerHeight,devicePixelRatio,profile.maxPixels,profile.maxEdge);width=next.width;height=next.height;}
  else if(incremental){const next=boundedWorldRaster(profile.width,innerWidth,innerHeight);width=next.width;height=next.height;}
  else if(full)height=Math.max(1,Math.round(width*innerHeight/innerWidth));
 }
 const earlyStaticProbe=profile.sharpGpu&&runtimeOptions.surface==="offline-static-effects"&&["static-atlas-early","static-atlas-early-world"].includes(runtimeOptions.measure);
 let earlyContext=null,earlyProbeAt=null,earlyProbeMs=0,preparedSheet=null;
 let registry=null,canvas=null,backend=null,pendingSetup=null,active=false,complete=false,finalPrepared=false,failed=false,lastSerial=-1,lastPaint=-Infinity,lastRebuild=-Infinity;
 let graphPrepares=0,graphResizes=0,lastRebuildReason=null;
 let frames=0,drawCalls=0,uploads=0,cacheBuildDraws=0,uploadPixels=0,maxMs=0,totalMs=0,setupMs=0,setupWallMs=0,readyAt=null,failure=null;
 let setupPhases={probeMs:0,graphMs:0,backendMs:0,primeCalls:0,primeSubmitMs:0,maxPrimeSubmitMs:0};
 const style=document.createElement('style');
 style.textContent='[data-scene-v2-source]{opacity:0!important} #layered-pond-frog-hit:focus-visible,#layered-pond-turtle-hit:focus-visible{z-index:2001!important} [data-scene-v2-scope=full][data-scene-v2=active] #layered-player-fx{z-index:1212!important}';
 if(full){
  stage.dataset.sceneV2Scope='full';
  const invalidateViewport=()=>resized=true;
  globalThis.addEventListener('resize',invalidateViewport);
  globalThis.visualViewport?.addEventListener('resize',invalidateViewport);
  // The browser may update CSS stage dimensions after its resize event
  // (or omit the event on an emulated orientation change).
  if(globalThis.ResizeObserver)new ResizeObserver(invalidateViewport).observe(stage);
 }
 if(profile.nativeFlow){stage.dataset.sceneV2NativeFlow='true';style.textContent+=' [data-scene-v2-native-flow=true][data-scene-v2=active] #layered-water-flow{z-index:1212!important}';}
 if(progressive){
  // One actual presentation target from the first painted source. A
  // temporary raw shell remains until its first frame is available.
  stage.dataset.sceneV2Booting='true';
  style.textContent+=' [data-scene-v2-booting] > :is(img,canvas,#kitchen-sprites,#layered-water-flow):not(#layered-sky,#layered-house,#realm-v2-scene,#layered-player-fx,#desk-chair-foreground){opacity:0!important}';
  setTimeout(()=>{if(!complete&&stage.hasAttribute('data-scene-v2-booting'))fail('Progressive startup timed out');},10000);
 }
 if(profile.sharpGpu)style.textContent+=' [data-scene-v2-source]+.layered-object-shadow{opacity:0!important} [data-scene-v2-native-flow=true][data-scene-v2=active] #layered-water-crest{z-index:1212!important}';
 document.head.append(style);
 function makeCanvas(prior=null){
  const c=prior??document.createElement('canvas');c.id='realm-v2-scene';c.width=width;c.height=height;c.hidden=true;
  c.setAttribute('aria-hidden','true');const rect=stage.getBoundingClientRect();
  Object.assign(c.style,full?{position:'absolute',left:-rect.left+'px',top:-rect.top+'px',width:innerWidth+'px',height:innerHeight+'px',zIndex:'1211',pointerEvents:'none'}:{position:'absolute',left:'0',top:'0',width:'100%',height:'100%',zIndex:'1190',pointerEvents:'none'});
  stage.append(c);return c;
 }
 function restore(){
  // Reveal native sources and remove the target within one frame.
  if(earlyContext){const gl=earlyContext.gl;earlyContext=null;gl.getExtension('WEBGL_lose_context')?.loseContext();}
  if(pendingSetup){const gl=pendingSetup.accelerated;pendingSetup=null;gl?.getExtension('WEBGL_lose_context')?.loseContext();}
  delete stage.dataset.sceneV2Booting;registry?.dispose();registry=null;backend?.dispose();backend=null;
  if(canvas){canvas.remove();canvas.width=canvas.height=0;canvas=null;}
  if(profile.ceiling)document.documentElement.classList.remove('profile-static');
  active=false;complete=false;lastSerial=-1;lastPaint=-Infinity;stage.dataset.sceneV2='native-fallback';
 }
 function fail(reason){failure=String(reason?.message||reason);failed=true;restore();}
 function discoverRegistry(ms){
  const booting=stage.hasAttribute('data-scene-v2-booting');
  if(booting)delete stage.dataset.sceneV2Booting;
  const graphStart=performance.now();
  try{registry=createSceneSourceRegistry({stage,width,height,scope:profile.scope,progressive:progressive&&!finalPrepared,incremental,sharpGpu:profile.sharpGpu===true,directComposites:profile.directComposites===true,snapNativeGeometry:profile.snapNativeGeometry===true,trustInitialGeometry:profile.trustInitialGeometry===true,clipImmutableAlpha:profile.clipImmutableAlpha===true,reuseGpuResize:profile.reuseGpuResize===true,objects});graphPrepares++;}
  finally{setupPhases.graphMs=performance.now()-graphStart;if(booting)stage.dataset.sceneV2Booting='true';}
  // Refuse a partial migration if the required upper-scene art hasn't
  // initialized. Native sources safely stay on screen.
  if(registry.count<50){
   if(progressive&&!finalPrepared){registry.dispose();registry=null;lastRebuild=ms;return false;}
   restore();return false;
  }
  return true;
 }
 function finishPrepare(ms,{started,accelerated,keepTarget}){
  const backendStart=performance.now();
  if(!canvas||!profile.sharpGpu&&!keepTarget)canvas=makeCanvas();
  if(profile.sharpGpu&&registry.unsupportedEffects.length){fail(registry.unsupportedEffects[0]);return;}
  if(profile.backend!=='2d')backend=createGpuSceneBackend(canvas,registry,()=>fail('WebGL context lost'),profile,accelerated,preparedSheet);
  if(!backend){
   if(profile.sharpGpu){fail('Sharp GPU atlas allocation or initialization failed');return;}
   if(profile.backend!=='2d'&&!keepTarget){canvas.remove();canvas=makeCanvas();}
   backend=createCanvasSceneBackend(canvas,registry);
   if(!canvas.hasAttribute('data-context-watched')){
    canvas.dataset.contextWatched='true';canvas.addEventListener('contextlost',()=>fail('Canvas context lost'),{once:true});
   }
  }
  if(!backend){fail('No scene compositor context');return;}
  setupPhases.backendMs=performance.now()-backendStart;setupWallMs=performance.now()-started;
  setupMs=profile.splitSharpSetup?setupPhases.probeMs+setupPhases.graphMs+setupPhases.backendMs:setupWallMs;
  stage.dataset.sceneV2=progressive?'starting':'priming';lastRebuild=ms;
  active=false;lastSerial=-1;lastPaint=-Infinity;
 }
 function prepare(ms,keepTarget=false){
  const started=performance.now();
  setupPhases={probeMs:0,graphMs:0,backendMs:0,primeCalls:0,primeSubmitMs:0,maxPrimeSubmitMs:0};
  sizeWorld();
  let accelerated=null;
  if(profile.sharpGpu){
   const probeStart=performance.now();
   if(earlyContext){const {target,gl}=earlyContext;earlyContext=null;canvas=makeCanvas(target);accelerated=gl.isContextLost()?null:gl;setupPhases.probeMs=earlyProbeMs;}
   else{canvas??=makeCanvas();accelerated=sceneGpuContext(canvas,profile);setupPhases.probeMs=performance.now()-probeStart;}
   if(!accelerated){fail('Accelerated WebGL2 context unavailable');return;}
   if(profile.gpuPreparedSheet&&!preparedSheet)preparedSheet=requestPreparedTextureSheet(profile.gpuPreparedWorld);
  }
  if(profile.splitSharpSetup&&accelerated){
   // Keep the native picture and pointer available between independent
   // startup tasks. Never accumulate context creation, DOM graph discovery,
   // atlas allocation and the first upload batch in a single frame.
   pendingSetup={started,accelerated,keepTarget,next:'graph'};
   stage.dataset.sceneV2='preparing';lastRebuild=ms;return;
  }
  if(discoverRegistry(ms))finishPrepare(ms,{started,accelerated,keepTarget});
 }
 function advancePrepare(ms){
  const setup=pendingSetup;if(!setup)return;
  if(setup.accelerated.isContextLost()){fail('WebGL context lost during preparation');return;}
  if(setup.next==='graph'){
   if(discoverRegistry(ms))setup.next='backend';
   return;
  }
  pendingSetup=null;finishPrepare(ms,setup);
 }
 function frame(ms){
  if(failed||document.hidden)return;
  if(stage.dataset.furnitureError){fail('Required furniture artwork unavailable: '+stage.dataset.furnitureError);return;}
  if(stage.classList.contains('layout-editing')){if(registry||pendingSetup)restore();else delete stage.dataset.sceneV2Booting;return;}
  const ready=stage.dataset.scenePainted==='true'&&(!full||['settled','canvas','direct','partial','fallback'].includes(stage.dataset.kitchenPresentation));
  if(!ready&&!progressive)return;
  if(!ready&&progressive&&!stage.querySelector('#layered-house')?.naturalWidth)return;
  if(full){
   // Compare the actual CSS viewport on the scene clock. A lost or late
   // resize event must not leave a portrait-sized target in landscape.
   if(innerWidth!==viewportWidth||innerHeight!==viewportHeight||profile.reuseGpuResize&&devicePixelRatio!==viewportDpr){
    viewportWidth=innerWidth;viewportHeight=innerHeight;viewportDpr=devicePixelRatio;resized=true;
   }
   if(resized){resized=false;if(pendingSetup){restore();lastRebuild=ms;return;}if(registry){
    if(profile.reuseGpuResize&&active&&backend?.kind==='webgl2'&&canvas){
     // Keep the actual GPU context, texture atlas and source graph across
     // zoom/resize. Project the same registered source pixels into the new
     // viewport and publish before the browser can present a blank buffer.
     try{
      const rect=stage.getBoundingClientRect();sizeWorld();
      Object.assign(canvas.style,{left:-rect.left+'px',top:-rect.top+'px',width:innerWidth+'px',height:innerHeight+'px'});
      backend.resize(width,height);registry.resize(width,height);
      lastPaint=-Infinity;lastSerial=-1;graphResizes++;
     }catch(error){fail(error);return;}
    }else if(incremental&&canvas){
     const rect=stage.getBoundingClientRect(),oldWidth=width,oldHeight=height;
     sizeWorld();
     Object.assign(canvas.style,{left:-rect.left+'px',top:-rect.top+'px',width:innerWidth+'px',height:innerHeight+'px'});
     if(width!==oldWidth||height!==oldHeight){
      backend.dispose();canvas.width=width;canvas.height=height;
      backend=createCanvasSceneBackend(canvas,registry);if(!backend){fail('Canvas resize failed');return;}
     }
     registry.resize(width,height);
     lastPaint=-Infinity;lastSerial=-1;graphResizes++;
    }else{restore();lastRebuild=ms;return;}
   }}
   if(!progressive&&!['settled','canvas','direct','partial','fallback'].includes(stage.dataset.kitchenPresentation))return;
  }
  if(pendingSetup){advancePrepare(ms);return;}
  if(!registry){if(ms-lastRebuild<250)return;if(progressive&&ready)finalPrepared=true;prepare(ms);if(!registry||pendingSetup)return;}
  if(incremental&&ready&&!finalPrepared){finalPrepared=true;registry.seal();}
  const changed=registry.poll(ms)||backend.needsRebuild?.();
  if(profile.sharpGpu&&registry.unsupportedEffects.length){fail(registry.unsupportedEffects[0]);return;}
  if(!incremental&&progressive&&!complete&&(changed||(ready&&!finalPrepared))){
   if(!ready&&ms-lastRebuild<180)return;
   registry.dispose();registry=null;backend.dispose();backend=null;
   if(ready)finalPrepared=true;
   prepare(ms,true);if(!registry)return;
  }else if(changed){
   lastRebuildReason=registry.rebuildReason??backend.rebuildReason??'source graph changed';
   if(ms-lastRebuild<500){fail('Scene source geometry changed repeatedly');return;}
   restore();lastRebuild=ms;return;
  }
  try{
   if(!active){const primeStart=performance.now(),done=backend.prime(),elapsed=performance.now()-primeStart;
    setupPhases.primeCalls++;setupPhases.primeSubmitMs+=elapsed;setupPhases.maxPrimeSubmitMs=Math.max(setupPhases.maxPrimeSubmitMs,elapsed);
    if(!done)return;
   }
   const priority=sceneInputPriority(stage,profile);
   const hz=(priority.acting||priority.interactive)&&profile.priority?25:priority.holdAmbient||priority.ramping?10:profile.hz;
   // Structural and range changes publish and mask in the same frame.
   // Otherwise a newly native source could overlap its old world pixels.
   if(active&&!registry.needsActivation&&ms-lastPaint<1000/(progressive&&!ready?8:hz)-.4)return;
   if(!priority.holdAmbient||priority.acting)registry.touchUnregistered();
   if(active&&!registry.needsActivation&&registry.serial===lastSerial&&(!ready||complete))return;
   const start=performance.now();canvas.hidden=false;
   const result=backend.render({cache:!!profile.priority,localized:priority.holdAmbient&&priority.pondActing});
   lastSerial=registry.serial;lastPaint=ms;frames++;uploads+=result.uploads;uploadPixels+=result.uploadPixels??0;drawCalls+=result.drawCalls;cacheBuildDraws+=result.cacheBuildDraws??0;
   const elapsed=performance.now()-start;totalMs+=elapsed;maxMs=Math.max(maxMs,elapsed);
   if(!active||registry.needsActivation){registry.activate();active=true;}
   if(ready&&!complete){
    complete=true;delete stage.dataset.sceneV2Booting;readyAt=ms;performance.mark('realm-v2-presented');
    stage.dataset.sceneV2='active';if(profile.ceiling)document.documentElement.classList.add('profile-static');
   }
  }catch(error){fail(error);}
 }
 // The one-pixel context is the actual context reused by the accelerated
 // backend. Native fallback can load immutable art before first paint.
 if(earlyStaticProbe&&!document.hidden){
  earlyProbeAt=performance.now();const target=document.createElement('canvas');target.width=target.height=1;
  const gl=sceneGpuContext(target,profile);earlyProbeMs=performance.now()-earlyProbeAt;
  if(gl){earlyContext={target,gl};if(profile.gpuPreparedSheet)preparedSheet=requestPreparedTextureSheet(profile.gpuPreparedWorld);}else fail('Accelerated WebGL2 context unavailable (early atlas)');
 }
 if(profile.gpuPreparedSheet&&runtimeOptions.debug==='1'){stage.sceneV2PreparedSheetProof=()=>backend?.preparedSheetProof?.()??null;stage.sceneV2PreparedFramebufferProof=()=>backend?.preparedFramebufferProof?.()??null;}
 if(runtimeOptions.debug==='1')stage.sceneV2StaticRunPlan=()=>{
  if(!active||!registry?.gpuRecords)return null;
  const fixed=r=>r.element?.tagName==='IMG'||gpuFixedWorldRegion.fixedIds.has(r.definition?.id)||r.element?.dataset?.kitchenPart==='gateway-stonework';
  return planGpuStaticRuns(registry.gpuRecords,{width,height,isFixed:fixed,shadows:registry.shadows??new Map()});
 };
 if(runtimeOptions.debug==='1'){
  stage.sceneV2StaticWorldSnapshot=()=>{
   if(!active||!registry?.gpuRecords)return null;
   const known=r=>r.element?.tagName==='IMG'||gpuFixedWorldRegion.fixedIds.has(r.definition?.id)||r.element?.dataset?.kitchenPart==='gateway-stonework';
   return snapshotGpuRecords(registry.gpuRecords,width,height,registry.shadows??new Map(),known);
  };
  stage.sceneV2AnalyzeStaticWorld=analyzeGpuStaticWorld;
  stage.sceneV2StaticWorldOracle=ids=>backend?.staticWorldOracle?.(ids)??null;
  stage.sceneV2SetLiveStaticWorldBypass=value=>backend?.setLiveStaticWorldBypass?.(value)??null;
  stage.sceneV2LiveStaticWorldProof=()=>backend?.liveStaticWorldProof?.()??null;
  let tracker=null;
  stage.sceneV2RetentionTrackerProof=(reset=false)=>{
   if(!active||!registry?.gpuRecords||!registry.retained)return null;
   if(reset||!tracker)tracker=createGpuWorldRetentionTracker({minFrames:12,minStableMs:1500,margin:24,retryMs:900,minStatic:80});
   const now=performance.now(),records=registry.gpuRecords,prior=tracker.stats(),status=tracker.update(records,{width,height,orderVersion:registry.retained.orderVersion,now});
   let proposed=0,activated=false,layout=null;
   if(!status.valid){const plan=tracker.propose(records,now);if(plan){
    proposed=plan.fixed.size;const cache=planGpuWorldCache(records,plan);
    if(cache){layout={staticMembers:cache.staticMembers,staticPixels:cache.staticPixels,dynamicPixels:cache.dynamicPixels,correctionWork:cache.correctionWork,saved:cache.saved,atlasPixels:cache.book.area,jobs:cache.jobs.length};activated=tracker.activate(plan,now);}
    else tracker.reject(now);
   }}
   return {now,prior,status,proposed,layout,activated,stats:tracker.stats()};
  };
 }
 onSceneFrameComplete(frame);
 stage.sceneV2Stats=()=>({mode,scope:profile.scope??'upper',backend:backend?.kind??null,active:complete,internalWidth:width,internalHeight:height,worldHz:profile.hz,
  graphPrepares,graphResizes,lastRebuildReason,registry:registry?.diagnostics?.()??null,sourceCount:registry?.count??0,visibleSources:registry?.visible??0,atlasPixels:backend?.atlasPixels??0,atlasMembers:backend?.atlasMembers??0,cropCount:backend?.cropCount??0,croppedPixels:backend?.croppedPixels??0,prime:backend?.progress()??null,retained:backend?.retainedStats?.()??null,
  frames,drawCalls,uploads,uploadPixels,cacheBuildDraws,cache:backend?.cacheStats?.()??null,maxMs,meanMs:frames?totalMs/frames:0,setupMs,setupWallMs,setupPhases:{...setupPhases,backend:backend?.setupPhases?.()??null},readyAt,failure,earlyProbe:{requested:earlyStaticProbe,at:earlyProbeAt,ms:earlyProbeMs}});
 return {beforeHide:noOp,beforePaint:noOp,update:noOp};
}
