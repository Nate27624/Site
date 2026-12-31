// Reuse the original water UI and original arm/guide drawing. The only DOM
// artwork is the guide while the dialog is open, not another hidden scene.
import {initializeDailyDive} from "../../src/ui/daily-deep-dive.js";
import {createCursorView} from "../../src/player/presentation/cursor-view.js";
export function mountWorldDailyDive({heading,frameQueue,location,move,resume,geometry,onOpen,onClose,onOpenRequest,onOpenError,canOpen,reduce,resolveAsset}){
 const stage=document.createElement("div");
 stage.id="world-ui-stage";
 stage.style.cssText="position:absolute;pointer-events:none;z-index:2";
 document.body.append(stage);
 let previousTime=null;
 stage.playerMenuFacing={
  steer(dx,dy){heading.steer(dx,dy);},
  step(now){
   heading.step(previousTime===null?0:Math.max(0,now-previousTime)/1000,!reduce.matches);
   previousTime=now;const angle=heading.angle;
   return {heading:angle,turning:heading.turning,lookX:Math.cos(angle)*.85+'px',lookY:Math.sin(angle)*.55+'px'};
  },
  rest(){heading.rest();},
  location,
  resumeMouse(x,y){resume(x,y);},
 };
 function resize(){
  const {left,top,unit}=geometry();
  Object.assign(stage.style,{left:left+'px',top:top+'px',width:1344*unit+'px',height:756*unit+'px'});
 }
 resize();
 const ui=initializeDailyDive({
  sceneStage:stage,resolveAsset,
  createAvatar:()=>createCursorView().querySelector(".pointer-pal"),
  queueFrame:fn=>frameQueue.request(fn),cancelFrame:id=>frameQueue.cancel(id),
  onOpenRequest,onOpenError,canOpen,cacheGuideGeometry:true,
  onOpen(){previousTime=null;onOpen();},
  onClose(){previousTime=null;onClose();},
 });
 // Avoid the native mouse cursor on the waterfall trigger: the one world
 // avatar follows its exact position until the menu guide takes over.
 const style=document.createElement("style");
 style.textContent='@font-face{font-family:DynaPuff;src:url("'+resolveAsset("fonts/dynapuff-latin.woff2")+'") format("woff2");font-weight:400 700;font-display:swap}.trigger,.tail{cursor:none!important}';
 ui.shadow.append(style);
 stage.addEventListener("pointermove",e=>{if(!ui.menu.open)move(e);},{capture:true});
 return {resize,contains:element=>!!element&&(stage===element||stage.contains(element)),...ui};
}
