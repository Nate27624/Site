import {requestSceneFrame,cancelSceneFrame} from './frame-dispatcher.js';
import {primingLimits,primingShouldYield} from './priming-policy.js';
import {assignPaintCadence,createFrameBudget,nextPaintTime} from './paint-scheduler.js';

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
  if(sceneBudget?.roomHz&&settled&&!clock.paused&&ms-lastRoomTick<1000/sceneBudget.roomHz-.4)return;
  lastRoomTick=ms;
  const frameStart=performance.now(),frameGap=ms-clock.last;
  frameBudget.adjust(sceneBudget?.roomHz?nativeGap:frameGap);
  const budget=frameBudget.value,due=[],state=policy.frameState();
  const {freeze,raw,ready}=state,time=clock.advance(ms,freeze),paused=clock.paused,count=objects.length;
  for(let i=0;i<count;i++){
   const index=(cursor+i)%count,o=objects[index],hidden=policy.hidden(o,state),wasHidden=o.c.hidden;
   if(hidden!==wasHidden){presentation.beforeHide(o);o.c.hidden=hidden;}
   o.syncPresentation?.(hidden,freeze);policy.synchronizeEffects(o,freeze);
   const firstPaint=!Number.isFinite(o.painted);
   if(hidden||(paused&&freeze&&!wasHidden&&!firstPaint))continue;
   const age=time-o.at,activating=policy.activating(o.id,age,time);
   if(ready&&!wasHidden&&!paused&&!freeze&&policy.shouldSkip(o,{age,activating,time,ms}))continue;
   const urgent=wasHidden||firstPaint||activating||freeze||paused;
   due.push({o,index,age,urgent,firstPaint,activating,late:ms-o.next});
  }
  // Same first-paint and overdue priority, independent of room artwork.
  const priming=due.some(item=>item.firstPaint);
  if(priming)due.sort((a,b)=>Number(b.activating)-Number(a.activating)
   ||Number(policy.firstPaintPriority(b.o))-Number(policy.firstPaintPriority(a.o))
   ||Number(b.firstPaint)-Number(a.firstPaint)||b.late-a.late);
  else due.sort((a,b)=>Number(b.urgent)-Number(a.urgent)||b.late-a.late);
  let painted=0,initialPainted=0,initialPixels=0;
  const limits=priming?primingLimits({adaptive:adaptivePriming,frameGap,recentInput:frameStart-getRecentInput()<250,density:compactRaster?1:2}):null;
  for(const {o,index,age,urgent,firstPaint,activating} of due){
   const priority=policy.firstPaintPriority(o);
   if(priming&&!firstPaint&&!activating&&!priority)continue;
   if(priming){
    if(primingShouldYield({limits,elapsed:performance.now()-frameStart,layers:initialPainted,
     pixels:initialPixels,nextPixels:o.c.width*o.c.height,activating}))break;
   }else if(painted&&!urgent&&performance.now()-frameStart>=budget)break;
   if(firstPaint&&!priority){initialPainted++;initialPixels+=o.c.width*o.c.height;}
   presentation.beforePaint(o);policy.markPainted(o,{ready,age,activating,time,ms});
   cursor=(index+1)%count;painted++;
   const ambientFactor=settled&&!urgent&&!firstPaint&&!activating&&o.id!=='water'&&!(o.id==='mountain-screen'&&stage.dataset.loungeWii==='playing')?(sceneBudget?.ambientFactor??1):1;
   o.next=nextPaintTime(o.offset,policy.period(o)*ambientFactor,ms);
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
