// Explicit held original TV power/fire source. No Wii or speaker route and
// no independent player, DOM media island, clock, scheduler or focus buttons.
import {createLoungeMediaControls} from "../../src/player/interactions/lounge-media.js";
import {createNativeLoungeMediaProvider} from "./native-lounge-media-provider.js";
import {bindPersistentCRTSource} from "./native-persistent-screen-batch.js";
import {spriteHit} from "./sprite-hit.js";
export const PERSISTENT_SCREEN_CAP="native-persistent-screen-raster";
const MASKS=["mountain-screen","lounge-wii-console","media-console"];
const need=(v,m)=>{if(!v)throw Error("HOLD persistent TV: "+m);};
export function createPersistentTvRoom({map,assets,doc,player,enableTypedWii=false}){
 need(doc===globalThis.document&&typeof player==="function","original document and shared player required");
 const masks=Object.fromEntries(MASKS.map(k=>[k,assets.bytes(k+"Hit")]));
 const stage=new EventTarget();stage.dataset={};stage.classList={contains:()=>false};
 let source,media,closed=false,clock=null,latest=null,actions=0,focusPorts=0;
 const reduce={get matches(){return !!clock?.reduced;}};
 // Pointer actions are selected; real keyboard/speaker focus integration is
 // deliberately held. The original controller retains power/storage authority.
 const controls=createLoungeMediaControls({stage,lookup:()=>null,focusTarget(){focusPorts++;return {setAttribute(){}};},onHidden:()=>source?.park()});
 const lounge={wiiState(t){const s=player();need(s&&s.t===t&&(enableTypedWii||!s.wii),"Wii exact shared player clock/source scope required");return s.wii;}};
 try{media=createNativeLoungeMediaProvider({map,masks,stage,controls,lounge,reduce,screenMode:"bounded-crt"});source=bindPersistentCRTSource(media);}
 catch(e){controls.dispose();throw e;}
 need(focusPorts===3,"original media ports missing");
 function advance(ctx){
  need(!closed&&ctx.clock?.visible===true,"invalid visible source step");clock=ctx.clock;latest=source.update(clock);
 }
 function hit(route,p){
  if(closed||route!=="media"||!controls.cabinetVisible()||!p?.point)return null;
  const [x,y]=p.point,[l,t,r,b]=controls.tvBox;
  if(x<l||x>r||y<t||y>b)return null;
  for(const id of ["mountain-screen","media-console"]){const meta=map.mediaMasks[id];if(spriteHit(masks[id],meta.size,meta.box,p.point,p.unit))return "tv-power";}
  return null;
 }
 function activate(route,target,p,ctx){
  if(target!=="tv-power"||hit(route,p)!==target)return false;
  const s=player();need(s&&(enableTypedWii||!s.wii)&&Number.isFinite(s.heading),"original shared player heading required");
  const ok=media.activate({x:p.point[0],y:p.point[1],unit:p.unit,owner:target,heading:s.heading,time:ctx.clock.t,visible:ctx.clock.visible,trusted:true,primary:true});
  if(ok)actions++;return ok;
 }
 function snapshot(){need(latest&&source.owns(latest),"stale original media snapshot");return {slots:{"effect:mountain-screen":{commands:[latest]}},state:{power:stage.dataset.loungeTv,actions,serial:latest.state.serial,revision:source.snapshot().revision,sourceTime:clock.t,wiiHeld:!enableTypedWii,wiiSourceHeld:enableTypedWii,speakerHeld:true,keyboardFocusHeld:true}};}
 function wakeWii(){need(enableTypedWii&&!closed,"Wii source route held");if(stage.dataset.loungeTv==="off")controls.setLoungeTv(true);}
 function park(){if(!closed){source.park();latest=null;}}
 function dispose(){if(closed)return;closed=true;source.dispose();latest=null;}
 return {initialize:advance,advance,refresh:advance,snapshot,hit,activate,park,dispose,screenSource:source,wakeWii,wantsFrame:frame=>stage.dataset.loungeTv!=="off"&&!frame.reduced};
}
