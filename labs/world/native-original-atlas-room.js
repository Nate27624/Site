// Optional shared-clock original exterior/clock/telescope owner. No raster fallback.
import {createAtlasActorSystem} from "./gpu-atlas-actors.js";
import {createNativeVectorRecorder,NativePath} from "./gpu-native-vector-witness.js";
import {SIMPLE_ATLAS_IDS,SIMPLE_ATLAS_CAPS,lowerAtlasBatch} from "./gpu-simple-atlas.js";
const freeze=Object.freeze,need=(ok,m)=>{if(!ok)throw Error(m)};
export const ORIGINAL_ATLAS_IDS=freeze(["sky-city","wall-clock","brass-scope"]);
export const ORIGINAL_ATLAS_ROUTES=freeze(["scope","city"]);
export const ORIGINAL_ATLAS_REQUIRES=freeze(["sprite","sprite-parent-clip","shape","native-analytic-atlas-shape"]);
export const ORIGINAL_ATLAS_LIMITS=freeze({"sky-city":32,"wall-clock":8,"brass-scope":24});
const targets=freeze({scope:"brass-scope",city:"sky-city",orrery:"orrery"});
export function createOriginalAtlasRoom({map,assets,slotKeys}){
 const hitMasks={scope:assets.bytes("scopeHit"),city:assets.bytes("cityHit"),orrery:assets.bytes("orreryHit")};
 need(Object.values(hitMasks).every(v=>v instanceof Uint8Array),"Missing original atlas masks");
 const system=createAtlasActorSystem(map,{actorIds:SIMPLE_ATLAS_IDS,onlySelectedControllers:true,capabilities:SIMPLE_ATLAS_CAPS,makeRecorder:createNativeVectorRecorder,Path:NativePath,hitMasks});
 need(system.selectedControllers.orrery&&!system.selectedControllers.library&&typeof system.advanceState==="function"&&typeof system.recordCurrent==="function","Original atlas selected controller isolation");
 let frame=null,last=-1,events=0,lastActionAt=null,lastTarget=null;
 function hit(route,p){
  if(!targets[route]||!p?.point)return null;
  const id=system.hit(...p.point,p.unit);
  return id===targets[route]?id:null;
 }
 function activate(route,target,p,ctx){
  if(!target||target!==hit(route,p))return false;
  const ok=system.action(target,ctx.clock.t,ctx.clock.reduced);
  if(ok){events++;lastActionAt=ctx.clock.t;lastTarget=target;}return ok;
 }
 function advance({clock:c}){
  need(c.revision>last,"Duplicate original atlas advance");
  last=c.revision;system.advanceState(c.revision,c.t,c.wallMs,c.reduced);frame=null;
 }
 function snapshot(){
  frame=system.recordCurrent();
  need(frame&&frame.revision===last&&frame.complete&&frame.batches.length===SIMPLE_ATLAS_IDS.length,"Missing current original atlas frame");
  const slots={};
  for(const key of slotKeys["exterior-orrery"]){
   const id=key.slice(7),b=frame.batches.find(s=>s.id===id);need(b,"Missing atlas slot "+id);
   const lowered=lowerAtlasBatch(b);need(lowered.commands.length<=(ORIGINAL_ATLAS_LIMITS[id]??(id==="windmill"?3:64)),"Original atlas command cap "+id);
   slots[key]=lowered.commands.length?{commands:lowered.commands}:{commands:[],inactive:"original source inactive"};
  }
  const o=frame.state.orrery;
  return {slots,state:{events,lastActionAt,lastTarget,orrerySerial:o.serial,active:o.active,frame:structuredClone(o.frame),cityAge:frame.state.cityAge,cityTime:frame.state.cityTime,scopeAge:frame.state.scopeAge,scopeTime:frame.state.scopeTime,clockHands:structuredClone(frame.state.clockHands),selectedControllers:system.selectedControllers}};
 }
 return {initialize:advance,advance,snapshot,hit,activate,wantsFrame:frame=>!frame.reduced};
}
