// Explicit scoped cat/sofa painter. Same shared player's immutable frame and
// original source passes. No new controller, clock, context, or input owner.
import {createNativeSharedLoungePainter,SHARED_LOUNGE_TEXTURES} from "./native-shared-lounge-painter.js";
import {projectedPetPass} from "./native-projected-cat.js";
const check=(v,m)=>{if(!v)throw Error(m);};
export const PROJECTED_CAT_LOUNGE_KEYS=Object.freeze(["effect:cat","effect:coffee-table","effect:beanbag"]);
export const PROJECTED_CAT_LOUNGE_TEXTURES=Object.freeze(Object.keys(SHARED_LOUNGE_TEXTURES));
export const PROJECTED_CAT_LOUNGE_CAPS=Object.freeze(["sprite","shape","sprite-parent-clip","projected-authored-target"]);
const projectedNames=new Set(["pet-arm","pet-glove-heart"]);
const scope=new Set(PROJECTED_CAT_LOUNGE_KEYS);
const limits=Object.freeze({"effect:cat":8,"effect:coffee-table":2,"effect:beanbag":2});
export function createProjectedCatLoungeAdapter({map,textureSizes,capabilities}){
 const caps=new Set(capabilities);
 for(const cap of PROJECTED_CAT_LOUNGE_CAPS)check(caps.has(cap),"Missing scoped cat renderer capability "+cap);
 const original=createNativeSharedLoungePainter({map,textureSizes,capabilities:PROJECTED_CAT_LOUNGE_CAPS});
 function paint(f,heldKeys){
  check(f&&Object.isFrozen(f)&&Number.isFinite(f.t)&&Array.isArray(heldKeys),"Immutable scoped cat frame and explicit held keys required");
  const out={};
  for(const key of heldKeys){
   if(!scope.has(key))continue;
   // No partially rendered mug, Wii, bag rider or dreams may be exposed.
   if(key==="effect:coffee-table")check(!f.sipPose,"HOLD mug renderer outside cat scope");
   if(key==="effect:beanbag")check(!f.bagLayer&&!f.petPose?.wii&&f.petPose?.seatKind!=="beanbag","HOLD beanbag/Wii renderer outside cat scope");
   if(key==="effect:cat")check(!f.sipPose&&!f.petPose?.wii&&!f.bagLayer,"HOLD conflicting lounge owner");
   const d=original.describe(f,key);
   check(d&&Array.isArray(d.passes),"Missing original cat/adjacent paint pass");
   const commands=[];
   for(const p of d.passes){
    if(p.kind==="native"){
     check((p.requires??[]).every(c=>caps.has(c))&&!(p.held??[]).length,"HOLD unsupported original native pass "+p.name);
     commands.push(...p.commands);continue;
    }
    check(key==="effect:cat"&&p.kind==="vector"&&projectedNames.has(p.name),"HOLD unsupported original source pass "+p.name);
    check(Array.isArray(p.source),"Missing literal original pet paint witness");
    // The source painter emits nothing for absent/zero-reach hand. Do not
    // synthesize a local target, nor flatten or replace the original curve.
    const active=p.source.some(c=>c.alpha>0);
    if(!active){check(!p.commands.length&&!(p.held??[]).length,"Unexpected empty pet source descriptor");continue;}
    check(f.hand&&Object.isFrozen(f.hand)&&f.hand.reach>0,"Projected pet source state not frozen");
    check(!p.commands.length,"Ambiguous duplicate native and projected pet paint");
    commands.push(projectedPetPass(p.name,f));
   }
   check(commands.length>0&&commands.length<=limits[key],"Scoped original lounge command budget");
   if(key==="effect:cat"){
    const bodies=commands.filter(c=>c.key==="cat"),riders=commands.filter(c=>c.key==="playerCompact");
    check(bodies.length===1&&bodies[0].parentLocal?.length===8,"Original cat body/parent clip lost");
    check(riders.length===(f.catLayer&&!f.menuOpen?1:0),"Shared original sofa rider not exclusive");
   }else check(commands.length===1&&commands[0].key===(key==="effect:beanbag"?"beanbag":"coffee-table"),"Idle surrounding lounge body changed");
   out[key]={commands};
  }
  return out;
 }
 return Object.freeze({paint});
}
