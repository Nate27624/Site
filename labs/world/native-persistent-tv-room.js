// Original TV power/fire source, optional original speaker ingress. Wii stays
// with the shared player; no independent player, DOM island or scheduler.
import {createLoungeMediaControls} from "../../src/player/interactions/lounge-media.js";
import {createNativeLoungeMediaProvider} from "./native-lounge-media-provider.js";
import {bindPersistentCRTSource} from "./native-persistent-screen-batch.js";
import {spriteHit} from "./sprite-hit.js";
export const PERSISTENT_SCREEN_CAP="native-persistent-screen-raster";
const MASKS=["mountain-screen","lounge-wii-console","media-console"];
const need=(v,m)=>{if(!v)throw Error("HOLD persistent TV: "+m);};
export function createPersistentTvRoom({map,assets,doc,player,enableTypedWii=false,enableOriginalSpeakers=false}){
 need(doc===globalThis.document&&typeof player==="function","original document and shared player required");
 const masks=Object.fromEntries(MASKS.map(k=>[k,assets.bytes(k+"Hit")]));
 const stage=new EventTarget();stage.dataset={};stage.classList={contains:()=>false};
 let source,media,closed=false,clock=null,latest=null,actions=0,focusPorts=0,tvPressed=null;
 const reduce={get matches(){return !!clock?.reduced;}};
 // Pointer actions are selected; real keyboard focus remains held. The
 // original controller retains audio/power/storage authority.
 const controls=createLoungeMediaControls({stage,lookup:()=>null,focusTarget(label){focusPorts++;return {setAttribute(name,value){if(label==="Toggle TV power"&&name==="aria-pressed"&&(value==="true"||value==="false"))tvPressed=value;}};},onHidden:()=>source?.park()});
 const lounge={wiiState(t){const s=player();need(s&&s.t===t&&(enableTypedWii||!s.wii),"Wii exact shared player clock/source scope required");return s.wii;}};
 try{media=createNativeLoungeMediaProvider({map,masks,stage,controls,lounge,reduce,screenMode:"bounded-crt"});source=bindPersistentCRTSource(media);}
 catch(e){controls.dispose();throw e;}
 need(focusPorts===3,"original media ports missing");
 function advance(ctx){
  need(!closed&&ctx.clock?.visible===true,"invalid visible source step");clock=ctx.clock;latest=source.update(clock);
 }
 function hit(route,p){
  if(closed||route!=="media"||!controls.cabinetVisible()||!p?.point)return null;
  const [x,y]=p.point,inside=([l,t,r,b])=>x>=l&&x<=r&&y>=t&&y<=b;
  const onArt=id=>{const meta=map.mediaMasks[id];return spriteHit(masks[id],meta.size,meta.box,p.point,p.unit);};
  // Original interaction-router: speaker cabinet art has priority over TV
  // in their overlapping small rectangles. Cabin art and masks are unchanged.
  if(enableOriginalSpeakers){
   if(inside(controls.leftSpeaker)&&onArt("media-console"))return "left-speaker";
   if(inside(controls.rightSpeaker)&&onArt("media-console"))return "right-speaker";
  }
  if(inside(controls.tvBox)&&(onArt("mountain-screen")||onArt("media-console")))return "tv-power";
  return null;
 }
 function activate(route,target,p,ctx){
  if(!["tv-power","left-speaker","right-speaker"].includes(target)||hit(route,p)!==target)return false;
  const s=player();need(s&&(enableTypedWii||!s.wii)&&Number.isFinite(s.heading),"original shared player heading required");
  const ok=media.activate({x:p.point[0],y:p.point[1],unit:p.unit,owner:target,heading:s.heading,time:ctx.clock.t,visible:ctx.clock.visible,trusted:true,primary:true});
  if(ok)actions++;return ok;
 }
 function prepareTrustedSpeaker(target,p){
  if(!enableOriginalSpeakers||!["left-speaker","right-speaker"].includes(target)||hit("media",p)!==target)return false;
  return controls.prepareGuitarAudio();
 }
 function prepareKeyboardSpeaker(target){return !closed&&enableOriginalSpeakers&&["left-speaker","right-speaker"].includes(target)&&controls.prepareGuitarAudio();}
 function activateKeyboardSpeaker(target){if(closed||!enableOriginalSpeakers||!["left-speaker","right-speaker"].includes(target))return false;controls.playGuitarRiff();actions++;return true;}
 function snapshot(){need(latest&&source.owns(latest),"stale original media snapshot");return {slots:{"effect:mountain-screen":{commands:[latest]}},state:{power:stage.dataset.loungeTv,actions,serial:latest.state.serial,revision:source.snapshot().revision,sourceTime:clock.t,wiiHeld:!enableTypedWii,wiiSourceHeld:enableTypedWii,speakerHeld:!enableOriginalSpeakers,keyboardFocusHeld:true}};}
 function wakeWii(){need(enableTypedWii&&!closed,"Wii source route held");if(stage.dataset.loungeTv==="off")controls.setLoungeTv(true);}
 function park(){if(!closed){source.park();latest=null;}}
 function dispose(){if(closed)return;closed=true;source.dispose();latest=null;}
 return {initialize:advance,advance,refresh:advance,snapshot,hit,activate,...(enableOriginalSpeakers?{prepareTrustedSpeaker,prepareKeyboardSpeaker,activateKeyboardSpeaker}:{}),park,dispose,screenSource:source,wakeWii,keyboardPressed:()=>tvPressed,wantsFrame:frame=>stage.dataset.loungeTv!=="off"&&!frame.reduced};
}
