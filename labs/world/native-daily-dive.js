// Reuse the original water UI and original arm/guide drawing. The only DOM
// artwork is the guide while the dialog is open, not another hidden scene.
import {initializeDailyDive} from "../../src/ui/daily-deep-dive.js";
import {createCursorView} from "../../src/player/presentation/cursor-view.js";
export function mountWorldDailyDive({heading,continuousPointerPresentation=false,frameQueue,location,move,resume,geometry,onOpen,onClose,onOpenRequest,onOpenError,canOpen,reduce,resolveAsset,observeInput=null,eventProfile=null,viewSuspension=false,privateGeometryAuthority=false,admitWorldMove=null,admitStageMove=null,authorizeViewRelease=null,hostInputAllowed=null,hostEventAllowed=null,hostFreshInputAllowed=null,hostInputFloor=null,onViewReadinessChange=null,onViewTerminalHold=null}){
 const stage=document.createElement("div");
 stage.id="world-ui-stage";
 stage.style.cssText="position:absolute;pointer-events:none;z-index:2";
 if(privateGeometryAuthority)stage.style.visibility="hidden";
 document.body.append(stage);
 let previousTime=null,ui=null;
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
 function applyGeometry({left,top,unit}=geometry()){
  Object.assign(stage.style,{left:left+'px',top:top+'px',width:1344*unit+'px',height:756*unit+'px'});
 }
 function resize(){if(ui?.viewSuspension&&!ui.viewSuspension.allows())return;applyGeometry();ui?.reposition();}
 if(!privateGeometryAuthority)resize();
 ui=initializeDailyDive({
  sceneStage:stage,resolveAsset,
  createAvatar:()=>createCursorView().querySelector(".pointer-pal"),
  queueFrame:fn=>frameQueue.request(fn),cancelFrame:id=>frameQueue.cancel(id),...(frameQueue.requestDeadline?{queueDeadline:frameQueue.requestDeadline}:{}),
  onOpenRequest,onOpenError,canOpen,cacheGuideGeometry:true,observeInput,eventProfile,viewSuspension,privateGeometryAuthority,authorizeCommittedMotion:admitWorldMove,authorizeViewRelease,hostInputAllowed,hostEventAllowed,hostFreshInputAllowed,hostInputFloor,onViewReadinessChange,onViewTerminalHold,onViewResume(){previousTime=null;},
  onOpen(token){previousTime=null;if(eventProfile)onOpen(token);else onOpen();},
  onClose(token){previousTime=null;if(eventProfile)onClose(token);else onClose();},
 });
 // Hide the native pointer only when the GPU avatar has actually been drawn.
 // The original dialog independently keeps its native cursor until guide art exists.
 // Original foundation.css registers DynaPuff at document scope. Native
 // entry has no foundation stylesheet; Chromium ignores the shadow-only
 // @font-face (actual CDP title glyphs fell back to Trebuchet MS). Register
 // the exact canonical face at document scope, with original descriptors.
 const fontStyle=document.createElement("style");
 fontStyle.textContent='@font-face{font-family:DynaPuff;src:url('+JSON.stringify(resolveAsset("fonts/dynapuff-latin.woff2"))+') format("woff2");font-style:normal;font-weight:400 700;font-display:swap}';
 document.head.append(fontStyle);
 const style=document.createElement("style");
 style.textContent=':host([data-native-avatar-presented]) .trigger,:host([data-native-avatar-presented]) .tail{cursor:none!important}';
 ui.shadow.append(style);
 stage.addEventListener("pointermove",e=>{if(ui.menu.open)return;if(admitStageMove){if(ui.viewSuspension?.freshWorldMotion(e))admitStageMove(e);return;}if(!ui.viewSuspension||ui.viewSuspension.freshWorldMotion(e)&&typeof admitWorldMove==="function"&&admitWorldMove(e))move(e);},{capture:true});
 if(continuousPointerPresentation)stage.addEventListener("pointerleave",e=>{if(!ui.menu.open&&e.relatedTarget===null){if(admitStageMove)admitStageMove(e);else move(e);}},{capture:true});
 function setAvatarPresented(value){ui.host.toggleAttribute('data-native-avatar-presented',!!value);document.documentElement.classList.toggle('realm-mouse',!!value);}
 setAvatarPresented(false);
 const port=ui.viewSuspension;
 const ownedPort=port?Object.freeze({...port,layoutLocked(epoch){const s=port.snapshot();if(!s.locked||s.failed||s.epoch!==epoch||s.laidOut)return false;const box=geometry();if(!box||![box.left,box.top,box.unit].every(Number.isFinite)||box.unit<=0){port.failLocked(epoch);return false;}applyGeometry(box);const ok=port.layoutLocked(epoch);if(ok&&privateGeometryAuthority&&stage.style.visibility==="hidden")stage.style.visibility="";return ok;}}):null;
 return {resize,setAvatarPresented,contains:element=>!!element&&(stage===element||stage.contains(element)),...ui,...(ownedPort?{viewSuspension:ownedPort}:{}),dispose(){setAvatarPresented(false);ui.dispose();fontStyle.remove();stage.remove();}};
}
