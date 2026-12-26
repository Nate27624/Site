import {onSceneFrameComplete} from '../../animation/frame-dispatcher.js';
import {createSceneSourceRegistry} from './source-registry.js';
import {createCanvasSceneBackend} from './canvas-backend.js';
import {createGpuSceneBackend} from './gpu-backend.js';

import {sceneV2Profile} from './profile.js';
const noOp=()=>{};
export function createSceneV2Presentation({stage,mode}){
 const profile=sceneV2Profile(mode),width=profile.width,height=Math.round(width*9/16);
 let registry=null,canvas=null,backend=null,active=false,failed=false,lastSerial=-1,lastPaint=-Infinity,lastRebuild=-Infinity;
 let frames=0,drawCalls=0,uploads=0,maxMs=0,totalMs=0,setupMs=0,readyAt=null,failure=null;
 const style=document.createElement('style');
 style.textContent='[data-scene-v2-source]{opacity:0!important} #layered-pond-frog-hit:focus-visible,#layered-pond-turtle-hit:focus-visible{z-index:2001!important}';
 document.head.append(style);
 function makeCanvas(){
  const c=document.createElement('canvas');c.id='realm-v2-scene';c.width=width;c.height=height;c.hidden=true;
  c.setAttribute('aria-hidden','true');Object.assign(c.style,{position:'absolute',left:'0',top:'0',width:'100%',height:'100%',zIndex:'1190',pointerEvents:'none'});
  stage.append(c);return c;
 }
 function restore(){
  // Reveal native sources and remove the target within one frame.
  registry?.dispose();registry=null;backend?.dispose();backend=null;
  if(canvas){canvas.remove();canvas.width=canvas.height=0;canvas=null;}
  if(profile.ceiling)document.documentElement.classList.remove('profile-static');
  active=false;lastSerial=-1;lastPaint=-Infinity;stage.dataset.sceneV2='native-fallback';
 }
 function fail(reason){failure=String(reason?.message||reason);failed=true;restore();}
 function prepare(ms){
  const started=performance.now();
  registry=createSceneSourceRegistry({stage,width,height});
  // Refuse a partial migration if the required upper-scene art hasn't
  // initialized. Native sources safely stay on screen.
  if(registry.count<50){restore();return;}
  canvas=makeCanvas();
  if(profile.backend!=='2d')backend=createGpuSceneBackend(canvas,registry,()=>fail('WebGL context lost'));
  if(!backend){
   canvas.remove();canvas=makeCanvas();backend=createCanvasSceneBackend(canvas,registry);
   canvas.addEventListener('contextlost',()=>fail('Canvas context lost'));
  }
  if(!backend){fail('No scene compositor context');return;}
  setupMs=performance.now()-started;stage.dataset.sceneV2='priming';lastRebuild=ms;
 }
 function frame(ms){
  if(failed||document.hidden)return;
  if(stage.classList.contains('layout-editing')){if(registry)restore();return;}
  if(stage.dataset.scenePainted!=='true')return;
  if(!registry){if(ms-lastRebuild<250)return;prepare(ms);if(!registry)return;}
  if(registry.poll(ms)){
   if(ms-lastRebuild<500){fail('Scene source geometry changed repeatedly');return;}
   restore();lastRebuild=ms;return;
  }
  try{
   if(!active&&!backend.prime())return;
   if(active&&ms-lastPaint<1000/profile.hz-.4)return;
   registry.touchUnregistered();
   if(active&&registry.serial===lastSerial)return;
   const start=performance.now();canvas.hidden=false;
   const result=backend.render();
   lastSerial=registry.serial;lastPaint=ms;frames++;uploads+=result.uploads;drawCalls+=result.drawCalls;
   const elapsed=performance.now()-start;totalMs+=elapsed;maxMs=Math.max(maxMs,elapsed);
   if(!active){registry.activate();active=true;readyAt=ms;stage.dataset.sceneV2='active';if(profile.ceiling)document.documentElement.classList.add('profile-static');}
  }catch(error){fail(error);}
 }
 onSceneFrameComplete(frame);
 stage.sceneV2Stats=()=>({mode,backend:backend?.kind??null,active,internalWidth:width,internalHeight:height,worldHz:profile.hz,
  sourceCount:registry?.count??0,visibleSources:registry?.visible??0,atlasPixels:backend?.atlasPixels??0,prime:backend?.progress()??null,
  frames,drawCalls,uploads,maxMs,meanMs:frames?totalMs/frames:0,setupMs,readyAt,failure});
 return {beforeHide:noOp,beforePaint:noOp,update:noOp};
}
