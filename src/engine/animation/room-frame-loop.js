import {requestSceneFrame,cancelSceneFrame} from './frame-dispatcher.js';
import {sceneInputPriority} from '../render/scene-v2/input-budget.js';
import {primingLimits,primingShouldYield} from './priming-policy.js';
import {assignPaintCadence,createFrameBudget,nextPaintTime,movingAmbientPeriod} from './paint-scheduler.js';

// The compositor receives ordered source records rather than drawing room
// artwork itself. A policy classifies changed/active visuals, the painter
// owns source pixels, and the presentation backend publishes the result.
export function createRoomFrameLoop({stage,objects,clock,compactRaster,presentation,policy,paint,
 assetsSettled,adaptivePriming,getRecentInput,profiling,sceneBudget=null}){
 let cursor=0,roomRAF=null,lastFrame=-Infinity,lastRoomTick=-Infinity;
 assignPaintCadence(objects,compactRaster);
 const frameBudget=createFrameBudget();
 function queueRoomFrame(){if(roomRAF===null&&!document.hidden)roomRAF=requestSceneFrame(frame);}
 document.addEventListener('visibilitychange',()=>{
  if(document.hidden){if(roomRAF!==null)cancelSceneFrame(roomRAF);roomRAF=null;}
  else{lastFrame=lastRoomTick=-Infinity;clock.resetLast(performance.now());queueRoomFrame();}
 });
 function frame(ms){
  roomRAF=null;if(document.hidden)return;queueRoomFrame();
  if(!assetsSettled()){clock.resetLast(ms);return;}
  const nativeGap=ms-lastFrame;lastFrame=ms;
  const settled=stage.dataset.scenePainted==='true';
  const priority=settled?sceneInputPriority(stage,sceneBudget):{moving:false,acting:false};
  // The environment and responsive cursor have independent work budgets.
  // While moving without a click reaction, retain the already-rendered
  // environment instead of spending every input frame on decorative art.
  // Freeze the ambient clock at its last pose; resume without a jump.
  if(!sceneBudget?.ambientContinuity&&sceneBudget?.freezeAmbientOnMove&&priority.holdAmbient&&!priority.acting&&!priority.interactive&&!clock.paused){clock.resetLast(ms);return;}
  const continuity=sceneBudget?.ambientContinuity&&settled&&priority.holdAmbient;
  const worldRate=(priority.acting||priority.interactive)&&sceneBudget?.priority?30:continuity||priority.ramping||priority.moving&&!priority.acting?10:sceneBudget?.roomHz;
  if(worldRate&&settled&&!clock.paused&&ms-lastRoomTick<1000/worldRate-.4)return;
  lastRoomTick=ms;
  const frameStart=performance.now(),frameGap=ms-clock.last;
  frameBudget.adjust(sceneBudget?.roomHz?nativeGap:frameGap);
  const budget=frameBudget.value,due=[],state=policy.frameState();
  const {freeze,raw,ready}=state;
  // Bootstrap every authored surface from one consistent resting instant.
  // Movement and interactive reactions keep their own input clock.
  const bootstrapHold=sceneBudget?.progressiveStartup&&!settled&&!sceneInputPriority(stage,sceneBudget,ms).acting;
  const time=clock.advance(ms,freeze||bootstrapHold),paused=clock.paused,count=objects.length;
  for(let i=0;i<count;i++){
   const index=(cursor+i)%count,o=objects[index],hidden=policy.hidden(o,state),wasHidden=o.c.hidden;
   if(hidden!==wasHidden){presentation.beforeHide(o);o.c.hidden=hidden;}
   o.syncPresentation?.(hidden,freeze);policy.synchronizeEffects(o,freeze);
   const firstPaint=!Number.isFinite(o.painted);
   if(hidden||(paused&&freeze&&!wasHidden&&!firstPaint))continue;
   if(firstPaint&&stage.staticEffectsShouldDefer?.(o.c,ms))continue;
   if(firstPaint&&sceneBudget?.progressiveStartup&&!policy.canFirstPaint(o))continue;
   const age=time-o.at,activating=policy.activating(o.id,age,time);
   // Keep a responsive character during active mouse movement. Decorative
   // ambient redraws wait for a quiet interval; direct click reactions and
   // the water surface still receive their own update deadline.
   const interactive=sceneBudget?.priority&&((o.id==='water'&&priority.pondActing)||
    (o.id==='mountain-screen'&&priority.mediaActing)||(['napping-cat','cat-dreams'].includes(o.id)&&priority.catActing));
   const petCadence=interactive&&priority.catActing&&(o.id==='napping-cat'?100:o.id==='cat-dreams'?500:0);
   if(petCadence&&!firstPaint&&!wasHidden&&!freeze&&!paused&&ms+.4<o.next)continue;
   const essential=interactive||o.id==='water'||o.id==='mountain-screen'&&stage.dataset.loungeWii==='playing';
   const pacedAmbient=continuity&&!interactive&&!firstPaint&&!wasHidden&&!activating&&!freeze&&!paused;
   const heldPeriod=pacedAmbient?movingAmbientPeriod(o.id):0;
   if(pacedAmbient){
    if(ms+.4<o.painted+heldPeriod)continue;
   }else if(!sceneBudget?.ambientContinuity){
    if(priority.holdAmbient&&!interactive&&!firstPaint&&!wasHidden&&!activating&&!freeze&&!paused)continue;
    if(priority.moving&&!firstPaint&&!wasHidden&&!activating&&!essential&&!freeze&&!paused){
     o.next=nextPaintTime(o.offset,policy.period(o)*(sceneBudget?.ambientFactor??1),ms);continue;
    }
   }
   if(!interactive&&ready&&!wasHidden&&!paused&&!freeze&&policy.shouldSkip(o,{age,activating,time,ms}))continue;
   const priorityAmbient=sceneBudget?.priority&&settled&&!priority.holdAmbient&&!freeze&&!paused&&
    (o.id==='water'||o.id==='mountain-screen'&&stage.dataset.loungeTv!=='off'||o.id==='napping-cat')&&ms+.4>=o.next;
   const urgent=wasHidden||firstPaint||activating||freeze||paused||interactive||priorityAmbient;
   due.push({o,index,age,urgent,firstPaint,activating,priorityAmbient,petCadence,heldPeriod,late:heldPeriod?ms-o.painted-heldPeriod:ms-o.next});
  }
  // Same first-paint and overdue priority, independent of room artwork.
  const priming=due.some(item=>item.firstPaint);
  const initialRank=item=>sceneBudget?.progressiveStartup?Number(item.firstPaint)*policy.firstPaintRank(item.o):Number(policy.firstPaintPriority(item.o));
  if(priming)due.sort((a,b)=>Number(b.activating)-Number(a.activating)
   ||initialRank(b)-initialRank(a)
   ||Number(b.firstPaint)-Number(a.firstPaint)||b.late-a.late);
  else due.sort((a,b)=>Number(b.urgent)-Number(a.urgent)||b.late-a.late);
  let painted=0,initialPainted=0,initialPixels=0,ambientPainted=0;
  const maxAmbient=sceneBudget?.priority&&settled?Math.min(priority.ramping?1:sceneBudget.maxAmbient??5,Math.max(1,Math.floor(frameBudget.value))):Infinity;
  const limits=priming?primingLimits({adaptive:adaptivePriming,frameGap,recentInput:frameStart-getRecentInput()<250,density:compactRaster?1:2}):null;
  for(const {o,index,age,urgent,firstPaint,activating,priorityAmbient,petCadence,heldPeriod} of due){
   const priority=policy.firstPaintPriority(o);
   // The water is first for readiness, not a license to repaint an
   // already prepared pond on every frame while other rooms initialize.
   if(priming&&!firstPaint&&!activating&&(!priority||sceneBudget?.progressiveStartup))continue;
   if(priming){
    if(primingShouldYield({limits,elapsed:performance.now()-frameStart,layers:initialPainted,
     pixels:initialPixels,nextPixels:o.c.width*o.c.height,activating}))break;
   }else if(painted&&!urgent&&performance.now()-frameStart>=budget)break;
   if(!urgent&&(continuity||o.id!=='water')){
    if(ambientPainted>=maxAmbient)break;
    ambientPainted++;
   }
   if(firstPaint&&!priority){initialPainted++;initialPixels+=o.c.width*o.c.height;}
   presentation.beforePaint(o);policy.markPainted(o,{ready,age,activating,time,ms});
   cursor=(index+1)%count;painted++;
   const ambientFactor=settled&&!urgent&&!firstPaint&&!activating&&o.id!=='water'&&!(o.id==='mountain-screen'&&stage.dataset.loungeWii==='playing')?(sceneBudget?.ambientFactor??1):1;
   const period=petCadence||heldPeriod|| (priorityAmbient&&!activating?(o.id==='napping-cat'?160:100):policy.period(o)*ambientFactor);
   o.next=nextPaintTime(o.offset,period,ms);
   paint(o,time,age);
  }
  const needsFirstRoom=!stage.hasAttribute('data-room-painted');
  const needsCompleteScene=!stage.hasAttribute('data-scene-painted')&&stage.dataset.furnitureReady==='true'&&
   stage.dataset.kitchenReady==='true'&&stage.realmFoundationPartsReady?.();
  if((needsFirstRoom||needsCompleteScene)&&raw&&policy.canMarkSceneReady()&&objects.every(o=>o.c.hidden||Number.isFinite(o.painted))){
   if(needsFirstRoom){stage.dataset.roomPainted='true';performance.mark('realm-room-painted');}
   if(needsCompleteScene){stage.dataset.scenePainted='true';performance.mark('realm-scene-painted');}
  }
  presentation.update(ms,painted);
  if(profiling)stage.roomScheduler={budget,due:due.length,painted,ms:performance.now()-frameStart};
  clock.settle(freeze);
 }
 return {start:queueRoomFrame};
}
