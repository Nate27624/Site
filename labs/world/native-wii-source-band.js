// HOLD: source-only original Wii player-band ownership. No normal runtime
// selects these projected props or CRT. The independent opaque CRT and
// paired source alpha/contextual qualification are still unresolved.
import {createNativeSharedLoungePainter} from "./native-shared-lounge-painter.js";
export const WII_SOURCE_BAND_CAP="original-wii-same-band-props";
const F=Object.freeze,need=(v,m)=>{if(!v)throw Error("HOLD original Wii band: "+m);};
const bands=new Set(["tree","sofa","table","rails","front","beanbag"]);
export function createWiiSourceBandAdapter({map,textureSizes,capabilities,projected}){
 need(capabilities.includes(WII_SOURCE_BAND_CAP)&&capabilities.includes("projected-authored-target")&&projected?.props,"Explicit held source adapter required");
 const baseProps=(p,t,reduced)=>projected.props(p,t,reduced);
 const painter=createNativeSharedLoungePainter({map,textureSizes,capabilities,wiiProps:baseProps});
 function props(p,t,reduced,band){
  need(bands.has(band),"Original authored painter band required");
  const q=baseProps(p,t,reduced);
  need(q.complete&&q.commands.length===1&&q.commands[0].key==="wii-props"&&Object.isFrozen(q.commands[0].state),"Exact held original prop descriptor required");
  return {...q,commands:[F({...q.commands[0],painterBand:band})]};
 }
 function renderSpecial(frame,heldKeys){
  const out={};
  // The original seated beanbag body and props are drawn immediately
  // after its own transformed bag in the existing effect slot.
  if(heldKeys.includes("effect:beanbag")){
   const d=painter.describe(frame,"effect:beanbag");
   need(d?.complete&&d.commands.length,"Original beanbag source held");
   const commands=d.commands.map(c=>c.key==="wii-props"?F({...c,painterBand:"beanbag"}):c);
   const wanted=frame.bagLayer&&!frame.menuOpen?["beanbag","playerCompact",...(frame.petPose?.wii&&frame.petPose.seated?["wii-props"]:[])]:["beanbag"];
   need(commands.map(c=>c.key).join("|")===wanted.join("|"),"Original beanbag body/props order");
   out["effect:beanbag"]={commands};
  }
  // Shared ordinary locator must not be invented for a special Wii pose.
  for(const k of heldKeys)if(k.startsWith("hook:avatar-locator/")&&!frame.ordinary)out[k]={commands:[],inactive:"Original special avatar has no ordinary locator"};
  return out;
 }
 return F({props,renderSpecial,qualified:false,opaqueCrtQualified:false,pairedVisualQualified:false});
}
