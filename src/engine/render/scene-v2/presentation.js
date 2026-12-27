import {onSceneFrameComplete} from '../../animation/frame-dispatcher.js';
import {createSceneSourceRegistry} from './source-registry.js';
import {createCanvasSceneBackend} from './canvas-backend.js';
import {createGpuSceneBackend} from './gpu-backend.js';

import {sceneV2Profile,boundedWorldRaster} from './profile.js';
import {interactionClock,sceneInputPriority} from './input-budget.js';
import {skyBackground} from './opaque-background.js';
const noOp=()=>{};
export function createSceneV2Presentation({stage,mode}){
 const profile=sceneV2Profile(mode),full=profile.scope==='full',progressive=!!profile.progressiveStartup,incremental=progressive&&profile.backend==='2d';
 if(profile.priority)interactionClock(stage);
 let width=profile.width,height=Math.round(width*9/16),resized=false;
 function sizeWorld(){
  if(incremental){const next=boundedWorldRaster(profile.width,innerWidth,innerHeight);width=next.width;height=next.height;}
  else if(full)height=Math.max(1,Math.round(width*innerHeight/innerWidth));
 }
 let registry=null,canvas=null,backend=null,background=null,active=false,complete=false,finalPrepared=false,failed=false,lastSerial=-1,lastPaint=-Infinity,lastRebuild=-Infinity;
 let graphPrepares=0,graphResizes=0,opaqueAttempted=false;
 let frames=0,drawCalls=0,uploads=0,cacheBuildDraws=0,maxMs=0,totalMs=0,setupMs=0,readyAt=null,failure=null;
 const style=document.createElement('style');
 style.textContent='[data-scene-v2-source]{opacity:0!important} #layered-pond-frog-hit:focus-visible,#layered-pond-turtle-hit:focus-visible{z-index:2001!important} [data-scene-v2-scope=full][data-scene-v2=active] #layered-player-fx{z-index:1212!important}';
 if(full){stage.dataset.sceneV2Scope='full';globalThis.addEventListener('resize',()=>resized=true);}
 if(profile.opaqueSky)style.textContent+=' [data-scene-v2-opaque-sky] #layered-sky{opacity:0!important}';
 if(profile.nativeFlow){stage.dataset.sceneV2NativeFlow='true';style.textContent+=' [data-scene-v2-native-flow=true][data-scene-v2=active] #layered-water-flow{z-index:1212!important}';}
 if(progressive){
  // One actual presentation target from the first painted source. A
  // temporary raw shell remains until its first frame is available.
  stage.dataset.sceneV2Booting='true';
  style.textContent+=' [data-scene-v2-booting] > :is(img,canvas,#kitchen-sprites,#layered-water-flow):not(#layered-sky,#layered-house,#realm-v2-scene,#layered-player-fx,#desk-chair-foreground){opacity:0!important}';
  setTimeout(()=>{if(!complete&&stage.hasAttribute('data-scene-v2-booting'))fail('Progressive startup timed out');},10000);
 }
 document.head.append(style);
 function makeCanvas(){
  const c=document.createElement('canvas');c.id='realm-v2-scene';c.width=width;c.height=height;c.hidden=true;
  c.setAttribute('aria-hidden','true');const rect=stage.getBoundingClientRect();
  Object.assign(c.style,full?{position:'absolute',left:-rect.left+'px',top:-rect.top+'px',width:innerWidth+'px',height:innerHeight+'px',zIndex:'1211',pointerEvents:'none'}:{position:'absolute',left:'0',top:'0',width:'100%',height:'100%',zIndex:'1190',pointerEvents:'none'});
  stage.append(c);return c;
 }
 function watchCanvasContext(c){
  if(c.hasAttribute("data-context-watched"))return;
  c.dataset.contextWatched="true";c.addEventListener("contextlost",()=>{if(canvas===c)fail("Canvas context lost");},{once:true});
 }
 function restore(){
  // Reveal native sources and remove the target within one frame.
  delete stage.dataset.sceneV2Booting;delete stage.dataset.sceneV2OpaqueSky;background=null;opaqueAttempted=false;registry?.dispose();registry=null;backend?.dispose();backend=null;
  if(canvas){canvas.remove();canvas.width=canvas.height=0;canvas=null;}
  if(profile.ceiling)document.documentElement.classList.remove('profile-static');
  active=false;complete=false;lastSerial=-1;lastPaint=-Infinity;stage.dataset.sceneV2='native-fallback';
 }
 function fail(reason){failure=String(reason?.message||reason);failed=true;restore();}
 function prepare(ms,keepTarget=false){
  const started=performance.now();
  sizeWorld();
  const booting=stage.hasAttribute('data-scene-v2-booting');
  if(booting)delete stage.dataset.sceneV2Booting;
  try{registry=createSceneSourceRegistry({stage,width,height,scope:profile.scope,progressive:progressive&&!finalPrepared,incremental});graphPrepares++;}
  finally{if(booting)stage.dataset.sceneV2Booting='true';}
  // Refuse a partial migration if the required upper-scene art hasn't
  // initialized. Native sources safely stay on screen.
  if(registry.count<50){
   if(progressive&&!finalPrepared){registry.dispose();registry=null;lastRebuild=ms;return;}
   restore();return;
  }
  background=profile.opaqueSky&&registry.records.some(r=>r.element.id==="layered-house"&&r.visible)?skyBackground(stage):null;
  if(background)opaqueAttempted=true;
  if(!keepTarget||!canvas)canvas=makeCanvas();
  if(profile.backend!=='2d')backend=createGpuSceneBackend(canvas,registry,()=>fail('WebGL context lost'));
  if(!backend){
   if(profile.backend!=='2d'&&!keepTarget){canvas.remove();canvas=makeCanvas();}
   backend=createCanvasSceneBackend(canvas,registry,{background});
   watchCanvasContext(canvas);
  }
  if(!backend){fail('No scene compositor context');return;}
  setupMs=performance.now()-started;stage.dataset.sceneV2=progressive?'starting':'priming';lastRebuild=ms;
  active=false;lastSerial=-1;lastPaint=-Infinity;
 }
 function frame(ms){
  if(failed||document.hidden)return;
  if(background&&!background.valid()){restore();lastRebuild=ms-250;return;}
  if(stage.classList.contains('layout-editing')){if(registry)restore();else delete stage.dataset.sceneV2Booting;return;}
  const ready=stage.dataset.scenePainted==='true'&&(!full||['settled','canvas','direct','partial','fallback'].includes(stage.dataset.kitchenPresentation));
  if(!ready&&!progressive)return;
  if(!ready&&progressive&&!stage.querySelector('#layered-house')?.naturalWidth)return;
  const sky=profile.opaqueSky&&stage.querySelector('#layered-sky');
  if(!registry&&sky&&!sky.complete&&!sky.hidden)return;
  if(full){
   if(resized){resized=false;if(registry){
    if(incremental&&canvas){
     const rect=stage.getBoundingClientRect();
     sizeWorld();
     Object.assign(canvas.style,{left:-rect.left+'px',top:-rect.top+'px',width:innerWidth+'px',height:innerHeight+'px'});
     backend.dispose();canvas.width=width;canvas.height=height;registry.resize(width,height);
     backend=createCanvasSceneBackend(canvas,registry,{background});if(!backend){fail('Canvas resize failed');return;}
     lastPaint=-Infinity;lastSerial=-1;graphResizes++;
    }else{restore();lastRebuild=ms;return;}
   }}
   if(!progressive&&!['settled','canvas','direct','partial','fallback'].includes(stage.dataset.kitchenPresentation))return;
  }
  if(!registry){if(ms-lastRebuild<250)return;if(progressive&&ready)finalPrepared=true;prepare(ms);if(!registry)return;}
  if(incremental&&ready&&!finalPrepared){finalPrepared=true;registry.seal();}
  const changed=registry.poll(ms)||backend.needsRebuild?.();
  if(!incremental&&progressive&&!complete&&(changed||(ready&&!finalPrepared))){
   if(!ready&&ms-lastRebuild<180)return;
   registry.dispose();registry=null;backend.dispose();backend=null;
   if(ready)finalPrepared=true;
   prepare(ms,true);if(!registry)return;
  }else if(changed){
   if(ms-lastRebuild<500){fail('Scene source geometry changed repeatedly');return;}
   restore();lastRebuild=ms;return;
  }
  try{
   if(!active&&!backend.prime())return;
   const priority=sceneInputPriority(stage,profile);
   const hz=(priority.acting||priority.interactive)&&profile.priority?25:priority.holdAmbient||priority.ramping?10:profile.hz;
   // Structural and range changes publish and mask in the same frame.
   // Otherwise a newly native source could overlap its old world pixels.
   if(active&&!registry.needsActivation&&ms-lastPaint<1000/(progressive&&!ready?8:hz)-.4)return;
   if(!priority.holdAmbient||priority.acting)registry.touchUnregistered();
   // While booting the raw shell can still be outside the source graph.
   // Switch once, atomically, on a ready-frame after its registration.
   // The previous visible target survives until the new draw succeeds.
   const nextBackground=profile.opaqueSky&&ready&&active&&!background&&!opaqueAttempted&&registry.records.some(r=>r.element.id==="layered-house"&&r.visible)?skyBackground(stage):null;
   if(active&&!registry.needsActivation&&!nextBackground&&registry.serial===lastSerial&&(!ready||complete))return;
   const start=performance.now();let result;
   const options={cache:!!profile.priority,localized:priority.holdAmbient&&priority.pondActing};
   if(nextBackground){
    opaqueAttempted=true;
    const next=makeCanvas();let nextBackend=null;
    try{
     nextBackend=createCanvasSceneBackend(next,registry,{background:nextBackground});
     if(!nextBackend)throw Error("No opaque context");
     result=nextBackend.render(options);
     const old=canvas,oldBackend=backend;canvas=next;backend=nextBackend;background=nextBackground;
     watchCanvasContext(canvas);canvas.hidden=false;stage.dataset.sceneV2OpaqueSky="true";
     old.remove();oldBackend.dispose();old.width=old.height=0;
    }catch(error){nextBackend?.dispose();next.remove();next.width=next.height=0;}
   }
   if(!result){canvas.hidden=false;result=backend.render(options);}
   lastSerial=registry.serial;lastPaint=ms;frames++;uploads+=result.uploads;drawCalls+=result.drawCalls;cacheBuildDraws+=result.cacheBuildDraws??0;
   const elapsed=performance.now()-start;totalMs+=elapsed;maxMs=Math.max(maxMs,elapsed);
   if(!active||registry.needsActivation){registry.activate();active=true;if(background)stage.dataset.sceneV2OpaqueSky="true";}
   if(ready&&!complete){
    complete=true;delete stage.dataset.sceneV2Booting;readyAt=ms;performance.mark('realm-v2-presented');
    stage.dataset.sceneV2='active';if(profile.ceiling)document.documentElement.classList.add('profile-static');
   }
  }catch(error){fail(error);}
 }
 onSceneFrameComplete(frame);
 stage.sceneV2Stats=()=>({mode,scope:profile.scope??'upper',backend:backend?.kind??null,active:complete,internalWidth:width,internalHeight:height,worldHz:profile.hz,
  opaqueSky:!!background,graphPrepares,graphResizes,registry:registry?.diagnostics?.()??null,sourceCount:registry?.count??0,visibleSources:registry?.visible??0,atlasPixels:backend?.atlasPixels??0,atlasMembers:backend?.atlasMembers??0,prime:backend?.progress()??null,
  frames,drawCalls,uploads,cacheBuildDraws,cache:backend?.cacheStats?.()??null,maxMs,meanMs:frames?totalMs/frames:0,setupMs,readyAt,failure});
 return {beforeHide:noOp,beforePaint:noOp,update:noOp};
}
