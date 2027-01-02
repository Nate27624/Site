// Optional actual native puppy participant. Shared immutable page and R8
// reservation, shared screen guard, no second context/scheduler.
import {isHeldPuppyRasterPort} from "./native-puppy-source.js";
import {PUPPY_BOX} from "./native-puppy-depth-geometry.js";
import {rasterAlphaAt} from "./native-small-motion.js";
const F=Object.freeze,ports=new WeakSet(),need=(ok,m)=>{if(!ok)throw Error("HOLD puppy staged native: "+m);};
export const isHeldPuppyGpuParticipant=v=>ports.has(v);
export function createHeldPuppyGpuParticipant(gl,source,texture,{hidden=()=>false,depthProgram,slot,warmReturnTrace=null}={}){
 need(isHeldPuppyRasterPort(source)&&texture&&slot?.page===1&&slot.x===1364&&slot.y===2505&&slot.width===64&&slot.height===48&&depthProgram?.writePuppy,"exact private source and existing slots");
 let pending=null,written=false,current=null,rgbaKey=null,depthKey=null,depthAlpha=null,uploads=0,depthUploads=0,bytes=0,failures=0,frames=0;
 function planFrame(groups,group=null){
  need(!hidden()&&!pending&&Array.isArray(groups)&&groups.length===1,"exact single current puppy group");
  const effect=groups[0];need(source.owns(effect)&&effect.kind==="native-owned-puppy-raster"&&effect.painterBand==="table"&&effect.source.join(":")==="0:0:64:48","owned exact puppy command");
  const p=source.plan(effect,group?.flags?.labPuppy?group:null);
  need(source.live(p)&&p.rasterBytes===12288&&p.depthBytes===(p.requiresAlpha?3072:0),"exact bounded raster plan");
  const key=p.generation+":"+p.key,rgbaDirty=rgbaKey!==key,depthDirty=p.requiresAlpha&&depthKey!==key;
  const alpha=p.requiresAlpha?(depthDirty?source.alpha(p):depthAlpha):null;
  need(!p.requiresAlpha||alpha instanceof Uint8Array&&alpha.length===3072,"exact source alpha");
  pending=F({effect,sourcePlan:p,key,rgbaDirty,depthDirty,alpha,dirty:rgbaDirty||depthDirty,bytes:Number(rgbaDirty)*12288+Number(depthDirty)*3072,pixels:Number(rgbaDirty)*3072+Number(depthDirty)*3072});written=false;return pending;
 }
 function writePlan(p,beforeTransfer){need(p===pending&&!written&&!hidden()&&source.live(p.sourcePlan),"foreign/stale pending write");if(p.rgbaDirty){warmReturnTrace?.detailMark("puppy-rgba-start");source.write(p.sourcePlan,gl,texture,beforeTransfer);warmReturnTrace?.detailMark("puppy-rgba-end");}if(p.depthDirty){beforeTransfer();warmReturnTrace?.detailMark("puppy-depth-start");depthProgram.writePuppy(p.key,p.alpha);warmReturnTrace?.detailMark("puppy-depth-end");}written=true;}
 function readyPlan(p){return p===pending&&written&&!hidden()&&source.live(p.sourcePlan);}
 function commitPlan(p){need(p===pending&&written,"unready commit");if(p.rgbaDirty){uploads++;rgbaKey=p.key;}if(p.depthDirty){depthUploads++;depthKey=p.key;depthAlpha=p.alpha;}bytes+=p.bytes;frames++;current=p;pending=null;written=false;}
 function park(){current=pending=null;written=false;rgbaKey=depthKey=depthAlpha=null;depthProgram.parkPuppy();}
 function abortPlan(){failures++;park();}
 function sprite(effect){need(current?.effect===effect&&!pending&&!hidden()&&source.live(current.sourcePlan),"uncommitted current raster");return {kind:"sprite",key:"puppy-raster",source:effect.source,quad:effect.quad,alpha:effect.alpha,parentLocal:null};}
 function depthFor(group){need(current&&!pending&&!hidden()&&source.live(current.sourcePlan)&&group.flags.labPuppy===true&&group.flags.frameRevision===current.effect.revision,"uncommitted current depth");const alpha=current.alpha,[l,t,w,h]=PUPPY_BOX;return {box:PUPPY_BOX,key:current.key,alpha,prepare(){need(alpha&&depthKey===current.key,"dynamic plane was not staged for original overlap");return (x,y)=>rasterAlphaAt(alpha,(x-l)*64/w,(y-t)*48/h);}};}
 const port=F({planFrame,writePlan,readyPlan,commitPlan,abortPlan,park,sprite,depthFor,snapshot:()=>({frames,uploads,bytes,failures,current:!!current,dirtyPending:!!pending,allocatedPixels:0,depthUploads,qualified:false})});ports.add(port);return port;
}
