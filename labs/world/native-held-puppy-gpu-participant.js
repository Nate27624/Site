// Optional held RGBA participant only. Existing shared texture page owns
// allocation; no independent GL guard, texture, RAF, or R8 upload.
import {isHeldPuppyRasterPort} from "./native-puppy-source.js";
const F=Object.freeze,ports=new WeakSet(),need=(ok,m)=>{if(!ok)throw Error("HOLD puppy staged RGBA: "+m);};
export const isHeldPuppyGpuParticipant=v=>ports.has(v);
export function createHeldPuppyGpuParticipant(gl,source,texture,{hidden=()=>false,reservation}={}){
 need(isHeldPuppyRasterPort(source)&&texture&&reservation?.immutableUploads===56&&reservation.mutableRaster?.page===1&&reservation.mutableRaster.inner?.x===1364&&reservation.mutableRaster.inner?.y===2505,"exact private source/reserved slot");
 let pending=null,written=false,current=null,uploads=0,bytes=0,failures=0,frames=0;
 function planFrame(groups){
  need(!hidden()&&!pending&&Array.isArray(groups)&&groups.length===1,"exact single current puppy group");
  const effect=groups[0];need(source.owns(effect)&&effect.kind==="native-owned-puppy-raster"&&effect.painterBand==="table"&&effect.source.join(":")==="0:0:64:48","owned exact puppy command");
  const sourcePlan=source.plan(effect);need(source.live(sourcePlan)&&!sourcePlan.requiresAlpha&&sourcePlan.depthBytes===0&&sourcePlan.rasterBytes===12288,"dynamic depth writer held");
  const dirty=!current||current.sourcePlan.generation!==sourcePlan.generation||current.sourcePlan.key!==sourcePlan.key;
  pending=F({effect,sourcePlan,dirty,bytes:dirty?12288:0,pixels:dirty?3072:0});written=false;return pending;
 }
 function writePlan(p,beforeTransfer){need(p===pending&&!written&&!hidden()&&source.live(p.sourcePlan),"foreign or stale pending write");if(p.dirty)source.write(p.sourcePlan,gl,texture,beforeTransfer);written=true;}
 function readyPlan(p){return p===pending&&written&&!hidden()&&source.live(p.sourcePlan);}
 function commitPlan(p){need(p===pending&&written,"unready commit"); // Pure metadata only: joint readiness already verified.
if(p.dirty){uploads++;bytes+=p.bytes;}frames++;current=p;pending=null;written=false;}
 function park(){current=pending=null;written=false;}
 function abortPlan(){failures++;park();}
 function sprite(effect){need(current?.effect===effect&&!pending&&!hidden()&&source.live(current.sourcePlan),"uncommitted current raster");return {kind:"sprite",key:"puppy-raster",source:effect.source,quad:effect.quad,alpha:effect.alpha,parentLocal:null};}
 const port=F({planFrame,writePlan,readyPlan,commitPlan,abortPlan,park,sprite,snapshot:()=>({frames,uploads,bytes,failures,current:!!current,dirtyPending:!!pending,allocatedPixels:0,depthUploads:0,qualified:false})});ports.add(port);return port;
}
