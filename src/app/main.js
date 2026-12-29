import {runtimeOptions} from './runtime-options.js';
import {sceneV2Profile} from '../engine/render/scene-v2/profile.js';
import {sceneFrameStats} from '../engine/animation/frame-dispatcher.js';
import {canvasContextStats,observeAdaptiveCanvasContext} from '../engine/render/canvas-context.js';
import {initializeHouse} from '../engine/scene/house.js';
import {initializePlayer} from '../player/layered-player.js';
import {initializeRoomRenderer} from '../engine/render/layered-editor.js';
import {initializeLayout} from './layout.js';
import {initializeMailbox} from '../ui/mailbox.js';
import {initializeKitchen} from '../rooms/kitchen/kitchen-sprites.js';
import {initializeDailyDive} from '../ui/daily-deep-dive.js';

// Explicit, ordered scene bootstrap. Imports define modules but do not mount
// the world as a side effect. Start layout/controls synchronously, and allow
// the kitchen's asset preparation to overlap the rest of room readiness.
const lifecycle=sceneV2Profile(runtimeOptions.batch)?.tabLifecycle===true;
let mounted=false;
function mount(){
 if(mounted)return;
 mounted=true;
 if(lifecycle){document.documentElement.dataset.realmBootstrap='mounting';document.getElementById('layered-stage').sceneFrameStats=sceneFrameStats;}
 if(!document.documentElement.classList.contains('layered-home'))return;
 if(runtimeOptions.canvas2d!==null||runtimeOptions.debug==='1')document.getElementById('layered-stage').canvasContextStats=canvasContextStats;
 initializeHouse();
 initializePlayer();
 const renderer=initializeRoomRenderer();
 initializeLayout(renderer.defaults);
 initializeMailbox();
 initializeKitchen().catch(error=>console.error('Kitchen using original artwork',error));
 initializeDailyDive();
 observeAdaptiveCanvasContext(document.getElementById('layered-stage'));
}

// A tab opened in the background should not allocate the scene's many
// canvases until its first real foreground visit. Existing mounted tabs
// retain gameplay state, and resume pending callbacks rather than reload.
if(lifecycle){
 const html=document.documentElement;
 const sync=()=>{
  html.classList.toggle('realm-parked',document.hidden);
  if(!document.hidden){mount();html.dataset.realmBootstrap='mounted';}
  else if(!mounted)html.dataset.realmBootstrap='deferred';
 };
 document.addEventListener('visibilitychange',sync);sync();
}else mount();
