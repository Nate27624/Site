// HELD source ABI. One finite provider, two physical lanes, no arbitrary
// registered target callback/catalog. Actual transactional backend is not
// yet qualified and does not advertise this capability.
import {createNativeSharedLoungePainter} from "./native-shared-lounge-painter.js";
import {createProjectedCatSpecs,projectedPetPass} from "./native-projected-cat.js";
import {createProjectedMugSpecs,projectedMugPass} from "./native-projected-mug.js";
import {visibleOriginalWiiProps,originalWiiPropState,originalWiiPropsBounds,originalWiiPropsSignature,paintOriginalProjectedWiiProps} from "./native-typed-wii-props-source.js";
import {planProjectedTarget,PROJECTED_TARGET_LIMITS} from "./native-projected-actor-owner.js";
import {planPersistentCRT} from "./native-persistent-screen-batch.js";
export const TYPED_GESTURE_CAP="native-owned-typed-lounge-gesture-source";
// Only the shared source module can brand the finite read-only backend port.
const ownedPorts=new WeakSet();
export const isOwnedTypedGesturePort=port=>ownedPorts.has(port)&&!port.snapshot().closed;
const F=Object.freeze,need=(v,m)=>{if(!v)throw Error("HOLD typed lounge gesture: "+m);};
const cat=createProjectedCatSpecs(),mug=createProjectedMugSpecs(),wii=F({bounds:originalWiiPropsBounds,signature:originalWiiPropsSignature,paint:paintOriginalProjectedWiiProps,maxWorldWidth:40,maxWorldHeight:40,apron:2});
const same=(a,b)=>JSON.stringify(a)===JSON.stringify(b);
const bands=new Set(["tree","sofa","table","rails","front","beanbag"]);
function partSpec(kind,part){
 if(kind==="cat"&&part==="arm")return cat["cat-pet-arm"];
 if(kind==="cat"&&part==="glove-heart")return cat["cat-pet-glove-heart"];
 if(kind==="mug"&&part==="arm")return mug["mug-sip-arm"];
 if(kind==="mug"&&part==="glove")return mug["mug-sip-glove"];
 if(kind==="wii"&&part==="props")return wii;
 throw Error("HOLD typed lounge gesture: unknown finite variant/part");
}
function lane(kind,part){partSpec(kind,part);return part==="arm"||part==="props"?0:1;}
export function gestureLegacyName(c){partSpec(c.gesture,c.part);return c.gesture==="cat"?"cat-pet-"+c.part:c.gesture==="mug"?"mug-sip-"+c.part:"wii-props";}
function typed(kind,part,state,revision,band=null){
 need(Object.isFrozen(state)&&Number.isSafeInteger(revision)&&revision>=0,"immutable original state/revision");
 need(kind==="wii"?bands.has(band):band===null,"original painter band");
 return F({kind:"projected-authored-gesture",gesture:kind,part,lane:lane(kind,part),revision,state,...(band?{painterBand:band}:{})});
}
function typedVector(name,f){
 if(name==="pet-arm"||name==="pet-glove-heart"){const p=projectedPetPass(name,f);return typed("cat",name==="pet-arm"?"arm":"glove-heart",p.state,f.revision);}
 if(name==="sip-arm"||name==="sip-glove"){const p=projectedMugPass(name,f);return typed("mug",name==="sip-arm"?"arm":"glove",p.state,f.revision);}
 throw Error("HOLD typed lounge gesture: unsupported literal vector pass");
}
function wiiProps(p,t,still,band,revision){
 if(!visibleOriginalWiiProps(p))return {commands:[],complete:true,requires:[]};
 return {commands:[typed("wii","props",originalWiiPropState(p,t,still),revision,band)],complete:true,requires:[TYPED_GESTURE_CAP]};
}
export function createTypedLoungeGestureOwner({map,textureSizes,capabilities}){
 const caps=new Set(capabilities);need(caps.has(TYPED_GESTURE_CAP)&&caps.has("sprite"),"explicit typed source capability");
 const original=createNativeSharedLoungePainter({map,textureSizes,capabilities,wiiProps:(p,t,still,f)=>wiiProps(p,t,still,"beanbag",f.revision)});
 let admitted=new Map(),admittedRevision=-1,closed=false;
 function paint(f,heldKeys){
  need(!closed&&f&&Object.isFrozen(f)&&Array.isArray(heldKeys),"immutable shared frame");
  need([!!f.sipPose,!!f.catLayer,!!f.petPose?.wii].filter(Boolean).length<=1,"conflicting exclusive lounge gesture");
  const out={};
  for(const key of heldKeys){
   if(!["effect:cat","effect:coffee-table","effect:beanbag"].includes(key))continue;
   const d=original.describe(f,key);need(d&&Array.isArray(d.passes),"original lounge pass missing");
   const commands=[];
   for(const p of d.passes){
    if(p.kind==="native"){need(!(p.held??[]).length&&(p.requires??[]).every(c=>caps.has(c)),"native pass held "+p.name);commands.push(...p.commands);continue;}
    if(p.kind==="vector"){need(Array.isArray(p.source)&&!p.commands.length,"ambiguous literal vector");if(p.source.some(c=>c.alpha>0))commands.push(typedVector(p.name,f));continue;}
    if(p.kind==="external"&&p.name==="wii-props"){need(key==="effect:beanbag"&&!p.held?.length&&p.commands.length===1&&p.commands[0].gesture==="wii","original beanbag Wii pass absent");commands.push(...p.commands);continue;}
    throw Error("HOLD typed lounge gesture: unsupported pass "+p.name);
   }
   need(commands.length>0&&commands.length<=(key==="effect:cat"?8:key==="effect:coffee-table"?5:3),"original lounge painter capacity");
   if(key==="effect:cat"){need(commands.filter(c=>c.key==="cat").length===1&&commands.find(c=>c.key==="cat").parentLocal?.length===8,"cat clip/body");}
   out[key]={commands};
  }return out;
 }
 // Called only on the final structured-cloned shared runtime snapshot.
 // The runtime retains these actual descriptor identities thereafter.
 function seal(f){
  need(!closed&&Object.isFrozen(f)&&Number.isSafeInteger(f.revision)&&f.revision>=admittedRevision,"stale shared snapshot");
  const next=new Map();let kind=null;
  for(const [slot,row] of Object.entries(f.slots))for(const [i,c] of row.commands.entries()){
   if(c.kind!=="projected-authored-gesture")continue;
   need(Object.isFrozen(c)&&Object.isFrozen(c.state)&&c.revision===f.revision&&c.lane===lane(c.gesture,c.part)&&!next.has(c.lane),"invalid/duplicate lane/revision");
   need(kind===null||kind===c.gesture,"mixed exclusive gestures");kind=c.gesture;
   if(c.gesture==="cat")need(slot==="effect:cat"&&f.catLayer&&!f.bagLayer&&!f.sipPose&&!f.petPose?.wii&&!f.menuOpen&&!f.deskPose&&same(c.state,f.hand)&&!c.painterBand,"cat source ownership");
   if(c.gesture==="mug")need(slot==="effect:coffee-table"&&f.sipPose&&!f.petPose&&!f.deskPose&&!f.menuOpen&&same(c.state,f.sipPose)&&!c.painterBand,"mug source ownership");
   if(c.gesture==="wii"){
    const band=f.bagLayer?"beanbag":f.band,expected=band==="beanbag"?"effect:beanbag":"hook:avatar/"+band;
    need(f.petPose?.wii&&!f.catLayer&&!f.sipPose&&!f.deskPose&&!f.menuOpen&&visibleOriginalWiiProps(f.petPose)&&slot===expected&&c.painterBand===band&&row.commands[i-1]?.key==="playerCompact"&&same(c.state,originalWiiPropState(f.petPose,f.t,f.reduced)),"Wii same-band source ownership");
   }
   next.set(c.lane,c);
  }
  need(next.size<=PROJECTED_TARGET_LIMITS.maxTargets,"physical lane budget");
  if(f.petPose?.wii&&!f.menuOpen&&visibleOriginalWiiProps(f.petPose))need(kind==="wii"&&next.size===1,"original visible Wii prop missing");
  admitted=next;admittedRevision=f.revision;
  return f;
 }
 function owns(c){return !closed&&c?.revision===admittedRevision&&admitted.get(c.lane)===c;}
 function resolve(c){
  need(owns(c),"foreign/stale final descriptor identity");const s=partSpec(c.gesture,c.part);
  const sig=s.signature(c.state);need(Array.isArray(sig)&&sig.every(v=>typeof v==="boolean"||Number.isFinite(v)),"original source signature");
  return F({lane:c.lane,semantic:gestureLegacyName(c),bounds:F(s.bounds(c.state)),signature:F([c.gesture,c.part,...sig]),maxWorldWidth:s.maxWorldWidth,maxWorldHeight:s.maxWorldHeight,apron:s.apron});
 }
 function paintAdmitted(g,c){need(owns(c),"foreign/stale paint identity");partSpec(c.gesture,c.part).paint(g,c.state);}
 function plan(commands,projection){
  need(Array.isArray(commands)&&commands.length===admitted.size&&new Set(commands.map(c=>c.lane)).size===commands.length,"incomplete or duplicate gesture lanes");
  const entries=commands.map(c=>{const s=resolve(c),p=planProjectedTarget(s.bounds,projection,{...s,maxDim:PROJECTED_TARGET_LIMITS.maxDim,maxTargetPixels:PROJECTED_TARGET_LIMITS.maxTargetPixels});return F({descriptor:c,source:s,plan:p});});
  const pixels=entries.reduce((n,e)=>n+e.plan.pixels,0),total=pixels+planPersistentCRT(projection).pixels;
  need(total<=PROJECTED_TARGET_LIMITS.maxResidentPixels&&total*4<=PROJECTED_TARGET_LIMITS.maxUploadBytesPerFrame,"combined exact projected pixel/upload cap");
  return F({entries:F(entries),pixels,combinedPixels:total,combinedBytes:total*4,qualified:false});
 }
 function dispose(){closed=true;admitted.clear();}
 const port=F({owns,resolve,paintAdmitted,plan,snapshot:()=>F({revision:admittedRevision,lanes:admitted.size,closed,qualified:false})});
 ownedPorts.add(port);return F({paint,wiiProps,seal,port,dispose});
}
