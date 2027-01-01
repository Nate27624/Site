// Stable menu geometry cache. Only source-native CSS-transformed cards
// need live getBoundingClientRect during the short splash/recede/hover.
// No DOM mutation here; original guide reads before applying SVG transforms.
export function createGuideGeometryCache({menu,choices,tray,clock=()=>performance.now(),Resize=globalThis.ResizeObserver,windowTarget=globalThis.window,fonts=globalThis.document?.fonts,canRead=()=>true}){
 let box=null,scales=null,targets=new Map(),keyboard=new Map(),motionUntil=0;
 function invalidate(){box=scales=null;targets.clear();keyboard.clear();}
 function targetChanged(){if(!canRead())return;targets.clear();motionUntil=Math.max(motionUntil,clock()+220);}
 function read(pointed,keyboardMode=false){
  if(!menu.open||!canRead())return null;
  if(!box){box=menu.getBoundingClientRect();if(!box.width||!box.height){box=null;return null;}scales=[menu.offsetWidth/box.width,menu.offsetHeight/box.height];}
  // The parent dialog itself is not transformed. Child .dive-panel scale,
  // receding translate, and game hover/pointed translate change actual tile
  // geometry. Read transformed rect while active; never invent an easing curve.
  const moving=!menu.classList.contains("settled")||menu.classList.contains("receding")||clock()<motionUntil;
  let targetBox=null,keyboardPoint=null;
  if(pointed){
   if(moving)targetBox=pointed.getBoundingClientRect();
   else {if(!targets.has(pointed))targets.set(pointed,pointed.getBoundingClientRect());targetBox=targets.get(pointed);}
   if(keyboardMode){
    if(!keyboard.has(pointed)){
     const right=choices.indexOf(pointed)%2!==0;
     keyboard.set(pointed,[tray.offsetLeft+pointed.offsetLeft+(right?8:pointed.offsetWidth-8),tray.offsetTop+pointed.offsetTop+pointed.offsetHeight/2-12]);
    }
    keyboardPoint=keyboard.get(pointed);
   }
  }
  return {box,scaleX:scales[0],scaleY:scales[1],targetBox,keyboardPoint};
 }
 const invalidateIfActive=()=>{if(canRead())invalidate();};
 const observer=typeof Resize==="function"?new Resize(invalidateIfActive):null;
 if(observer)for(const item of [menu,tray,...choices])observer.observe(item);
 windowTarget?.addEventListener("resize",invalidateIfActive,{passive:true});
 fonts?.addEventListener("loadingdone",invalidateIfActive);
 menu.addEventListener("animationend",targetChanged);
 function transition(e){if(e.target===menu||choices.includes(e.target)||e.target?.classList?.contains("dive-panel"))targetChanged();}
 const types=["transitionrun","transitionend","transitioncancel"];
 for(const type of types)menu.addEventListener(type,transition);
 function dispose(){observer?.disconnect();windowTarget?.removeEventListener("resize",invalidateIfActive);fonts?.removeEventListener("loadingdone",invalidateIfActive);
  menu.removeEventListener("animationend",targetChanged);for(const type of types)menu.removeEventListener(type,transition);invalidate();}
 return {read,invalidate,targetChanged,dispose};
}
