// Shared original Wii/TV source provider. One external lounge seat controller
// owns the avatar; this provider never creates a second player, RAF, or Canvas.
import {registerLoungeMedia} from "../../src/rooms/lounge/media.js";
import {paintWiiProps} from "./wii-props.js";
import {worldPaintHelpers} from "./paint-helpers.js";
import {paintRadialHalo} from "../../src/engine/render/radial-light.js";
import {spriteHit} from "./sprite-hit.js";
import {createNativePath,createNativeVectorRecorder,nativeVectorRequirements} from "./native-vector-recorder.js";
const TV=[239,386,55,50],PINS={
 "mountain-screen":{size:[55,50],box:TV,sha256:"350d2fc3e62abbdb292c11fa39dc819d08dcd2150b909f71b362521e90ee8f23"},
 "lounge-wii-console":{size:[73,42],box:[236,437,73,42],sha256:"778f9d3160471c89a342d0a71273206d03e2fa6c2c2fba35be98fe30f3927af6"},
 "media-console":{size:[121,116],box:[199,377,121,116],sha256:"fbe2d0bd2305cad065eedc9f6cbfb2b4d35ed1ec48d814b5b4b3f41d592ce7e2"}
};
const same=(a,b)=>JSON.stringify(a)===JSON.stringify(b),quad=([x,y,w,h])=>[x,y,x+w,y,x,y+h,x+w,y+h];
const inside=([l,t,r,b],x,y)=>x>=l&&x<=r&&y>=t&&y<=b;
const noop=()=>{};
export const CRT_NATIVE_TARGET_SPEC=Object.freeze({width:55,height:50,stencil:true});
export function createNativeLoungeMediaProvider({map,masks,stage,controls,lounge,reduce,motion={checked:true},detachDesk=noop,shotRandom=Math.random,screenMode="native-vector"}){
 if(!same(map?.boxes?.["mountain-screen"],TV)||!stage?.dataset||!controls?.setLoungeTv||!controls?.toggleLoungeTv||!lounge?.wiiState)throw Error("Pinned native lounge dependencies required");
 for(const [key,p] of Object.entries(PINS)){const o=map.mediaMasks?.[key];if(!o||!same(o.size,p.size)||!same(o.box,p.box)||o.sha256!==p.sha256||masks[key]?.length!==p.size[0]*p.size[1])throw Error("Unpinned lounge mask "+key)}
 if(!["native-vector","bounded-crt"].includes(screenMode))throw Error("Unknown CRT source mode");
 const screenRecorder=screenMode==="native-vector"?createNativeVectorRecorder():null,propsRecorder=createNativeVectorRecorder();
 let activeScreen=null,helperCtx=null,helpers=null;const ctx=()=>screenRecorder??activeScreen;
 const getHelpers=()=>{const g=ctx();if(!g)throw Error("Missing authored CRT paint context");if(g!==helperCtx){helperCtx=g;helpers=worldPaintHelpers(g)}return helpers};
 let screen=null,sceneNow=0,last=null,wii=null,disposed=false;
 const {wiiShot}=registerLoungeMedia({
  registerSprite(id,label,box,paint){if(id==="mountain-screen"){if(!same(box,TV))throw Error("Wrong native CRT registration");screen=paint}},
  registerAddition:noop,getContext:ctx,stage,motion,reduce,clockNow:()=>sceneNow*1000,shotRandom,...(screenRecorder?{pathFactory:createNativePath}:{}),
  contact:noop,groundStain:noop,halo:(...a)=>paintRadialHalo(ctx(),...a),...Object.fromEntries(["oval","path","ramp"].map(k=>[k,(...a)=>getHelpers()[k](...a)]))
 });
 if(!screen)throw Error("Original CRT painter unavailable");
 const hit=(name,x,y,unit)=>spriteHit(masks[name],PINS[name].size,PINS[name].box,[x,y],unit);
 function activate({x,y,unit,owner,heading,time,visible,trusted,primary}={}){
  if(disposed||!visible||!trusted||!primary||![x,y,unit,time,heading].every(Number.isFinite)||unit<=0||time<0)return false;
  // The exact shared seat owner exclusively starts Wii; media only
  // samples its immutable state and handles power/speakers. Never start a
  // second gesture from this adapter even if the console mask hits.
  if(owner==="lounge-wii-console")return false;
  if((owner==="mountain-screen"||owner==="tv-power")&&inside(controls.tvBox,x,y)&&(hit("mountain-screen",x,y,unit)||hit("media-console",x,y,unit))){
   controls.toggleLoungeTv();return true;
  }
  if(owner==="left-speaker"&&inside(controls.leftSpeaker,x,y)&&hit("media-console",x,y,unit)||
     owner==="right-speaker"&&inside(controls.rightSpeaker,x,y)&&hit("media-console",x,y,unit)){
   controls.playGuitarRiff();return true;
  }
  return false;
 }
 // Existing shared lounge owner must sample its pose first, exactly as c75
 // world does. State passed from caller; no private player clock or timer.
 function update({time,visible=true}){
  if(disposed)throw Error('Disposed original lounge source');
  if(!visible){park();return null}
  if(!Number.isFinite(time)||time<0)throw Error("Invalid shared source clock");
  sceneNow=time;wii=lounge.wiiState(time);stage.dataset.loungeWii=wii?.playing?"playing":"idle";
  stage.wiiBootAt=wii?.bootAt==null?null:wii.bootAt*1000;stage.wiiStartedAt=wii?wii.readyAt*1000:null;
  const still=reduce.matches||!motion.checked,off=stage.dataset.loungeTv==="off",playing=!!wii?.playing,
   phase=off?"off":wii?.bootAt!=null&&(!playing||time<wii.readyAt)&&!still?"boot":playing?"bowling":"fire",frozen=off||(phase==="fire"?reduce.matches:still);
  const revision=[phase,wii?.start??"",stage.wiiBootAt??"",stage.wiiStartedAt??"",still,frozen?"static":time].join(":");
  if(last?.revision===revision)return last;
  if(screenMode==="bounded-crt"){
   const d={kind:"native-crt-raster",key:"lounge-crt-target",size:[55,50],revision,source:[0,0,55,50],quad:quad(TV),alpha:1,parentLocal:null,painterSlot:"table:mountain-screen",
    paint(g){if(last!==d||!g)throw Error("Stale authored CRT frame");activeScreen=g;try{g.lineJoin=g.lineCap="round";screen(reduce.matches?0:time)}finally{activeScreen=null}}};
   last=Object.freeze(d);return last;
  }
  screen(reduce.matches?0:time);
  const commands=screenRecorder.finish(),requirements=["native-target-group","native-target-local-stencil",...nativeVectorRequirements(commands)];
  last=Object.freeze({kind:"native-target-group",key:"lounge-crt-target",size:[55,50],revision,commands,source:[0,0,55,50],quad:quad(TV),alpha:1,parentLocal:null,painterSlot:"table:mountain-screen",requirements,rasterQualified:false});
  return last;
 }
 function props(pose,time){
  if(disposed)throw Error('Disposed original lounge source');
  if(!pose?.wii)return [];
  if(!Number.isFinite(time)||!Array.isArray(pose.point)||!Array.isArray(pose.scale))throw Error("Invalid original Wii pose");
  const [x,y]=pose.point;propsRecorder.save();propsRecorder.translate(x,y);propsRecorder.scale(...pose.scale);propsRecorder.translate(-x,-y);
  paintWiiProps(propsRecorder,pose,time,reduce.matches,createNativePath);propsRecorder.restore();
  // Original drawPlayer paints these directly after avatar body and before
  // later furniture/depth painter slots; no global z change.
  return propsRecorder.finish();
 }
 function snapshot(){const now=sceneNow*1000;return {power:stage.dataset.loungeTv,wii,shot:wii?.playing&&now>=stage.wiiStartedAt?wiiShot(now):null}}
 function park(){last=null;helperCtx=helpers=null;activeScreen=null;}
 function dispose(){if(disposed)return;disposed=true;park();controls.dispose?.();}
 return {activate,update,props,snapshot,park,dispose,qualified:false};
}
