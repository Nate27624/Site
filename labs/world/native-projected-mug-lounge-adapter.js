// Explicit original mug/idle lounge paint scope. No new clock, state,
// pointer owner, cup geometry, controller or whole-scene Canvas.
import {createNativeSharedLoungePainter,SHARED_LOUNGE_TEXTURES} from "./native-shared-lounge-painter.js";
import {projectedMugPass} from "./native-projected-mug.js";
const check=(x,m)=>{if(!x)throw Error(m);};
export const PROJECTED_MUG_LOUNGE_KEYS=Object.freeze(["effect:coffee-table","effect:cat","effect:beanbag"]);
export const PROJECTED_MUG_LOUNGE_TEXTURES=Object.freeze(Object.keys(SHARED_LOUNGE_TEXTURES));
export const PROJECTED_MUG_LOUNGE_CAPS=Object.freeze(["sprite","shape","sprite-parent-clip","projected-authored-target"]);
const scope=new Set(PROJECTED_MUG_LOUNGE_KEYS),vectors=new Set(["sip-arm","sip-glove"]);
export function createProjectedMugLoungeAdapter({map,textureSizes,capabilities}){
 const caps=new Set(capabilities);
 for(const cap of PROJECTED_MUG_LOUNGE_CAPS)check(caps.has(cap),"Missing scoped mug renderer capability "+cap);
 const original=createNativeSharedLoungePainter({map,textureSizes,capabilities:PROJECTED_MUG_LOUNGE_CAPS});
 function paint(f,heldKeys){
  check(f&&Object.isFrozen(f)&&Number.isFinite(f.t)&&Array.isArray(heldKeys),"Immutable scoped mug frame and explicit held keys required");
  const out={};
  for(const key of heldKeys){
   if(!scope.has(key))continue;
   // No cat pet/sofa/beanbag/Wii rider or menu clip may be partially rendered.
   check(!f.catLayer&&!f.bagLayer&&!f.petPose?.wii&&f.petPose?.seatKind!=="beanbag","HOLD other lounge actor outside isolated mug scope");
   check(!f.sipPose||!f.petPose&&!f.deskPose&&!f.menuOpen,"HOLD conflicting shared mug owner");
   const d=original.describe(f,key);
   check(d&&Array.isArray(d.passes),"Missing original mug/idle lounge paint");
   const commands=[];
   for(const p of d.passes){
    if(p.kind==="native"){
     check((p.requires??[]).every(c=>caps.has(c))&&!(p.held??[]).length,"HOLD unsupported original native pass "+p.name);
     commands.push(...p.commands);continue;
    }
    check(key==="effect:coffee-table"&&p.kind==="vector"&&vectors.has(p.name)&&Array.isArray(p.source),"HOLD unsupported original projected mug source pass "+p.name);
    if(!p.source.some(c=>c.alpha>0)){check(!p.commands.length&&!(p.held??[]).length,"Unexpected empty mug source descriptor");continue;}
    check(!p.commands.length,"Ambiguous duplicate native and projected mug paint");
    commands.push(projectedMugPass(p.name,f));
   }
   check(commands.length>0&&commands.length<=(key==="effect:coffee-table"?5:2),"Scoped mug command budget");
   if(key==="effect:coffee-table"){
    const p=f.sipPose,ids=commands.map(c=>c.key);
    const wanted=p?["playerCompact",p.holding?"table-clean-"+p.name:"coffee-table",...(p.reach?["mug-sip-arm",...(p.holding?["cup-"+p.name]:[]),"mug-sip-glove"]:[])]:["coffee-table"];
    check(wanted.length===ids.length&&wanted.every((x,i)=>x===ids[i]),"Original rider/table/arm/cup/glove painter order drift");
    check(commands.filter(c=>c.key==="playerCompact").length===(p?1:0),"Original single sip rider lost");
   }else if(key==="effect:cat"){check(commands.length===1&&commands[0].key==="cat"&&commands[0].parentLocal?.length===8,"Idle original cat sprite/clip lost");}
   else check(commands.length===1&&commands[0].key==="beanbag","Idle original beanbag sprite lost");
   out[key]={commands};
  }
  return out;
 }
 return Object.freeze({paint});
}
