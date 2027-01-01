// Upload only the original fixed source grid while its one-shot action is active.
// Existing immutable page reservation, one shared transaction; no FBO, MSAA,
// vector approximations, per-viewport redraw or independent scheduler.
import {isFrogGridPort,FROG_SLOT,FROG_BOX} from "./native-frog-grid-source.js";
import {rectQuad} from "./gpu-command-stream.js";
const F=Object.freeze,ports=new WeakSet(),need=(v,m)=>{if(!v)throw Error("HOLD frog source-grid transfer: "+m);};
export const isFrogGridOwner=v=>ports.has(v);
export function createFrogGridOwner(gl,source,texture,{hidden=()=>false,makeCanvas=()=>document.createElement("canvas")}={}){
 need(isFrogGridPort(source)&&texture,"original current frog source");
 let c=null,g=null,lastPhase=null,pending=null,current=null,written=false,uploads=0,bytes=0,frames=0,failures=0,paints=0,paintMax=0,releases=0;
 function planFrame(groups,projection){need(!hidden()&&!pending&&Array.isArray(groups)&&groups.length<=1,"at most one original frog flight or splash");
  const effect=groups[0]??null;need(!effect||source.owns(effect),"foreign/current phase");const dirty=!!effect&&effect.state.phase!==lastPhase;
  pending=F({effect,dirty,pixels:dirty?37400:0,bytes:dirty?149600:0,projection:F([...projection])});written=false;return pending;
 }
 function release(){if(c){c.width=c.height=1;releases++;}c=g=null;lastPhase=null;}
 function writePlan(p,beforeTransfer){need(p===pending&&!hidden()&&!written&&(!p.effect||source.owns(p.effect)),"stale staged frog frame");
  if(!p.effect)release();
  if(p.dirty){if(!c){c=makeCanvas();c.width=220;c.height=170;g=c.getContext("2d");need(g&&typeof g.reset==="function","original same-type Canvas2D source");}
   const start=performance.now();source.paint(g,p.effect);paintMax=Math.max(paintMax,performance.now()-start);paints++;
   beforeTransfer();need(!hidden()&&source.owns(p.effect),"retired before transfer");gl.activeTexture(gl.TEXTURE0);gl.bindTexture(gl.TEXTURE_2D,texture);gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL,true);gl.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL,false);
   gl.texSubImage2D(gl.TEXTURE_2D,0,FROG_SLOT.x,FROG_SLOT.y,gl.RGBA,gl.UNSIGNED_BYTE,c);
  }written=true;
 }
 function readyPlan(p){return p===pending&&written&&!hidden()&&(!p.effect||source.owns(p.effect));}
 function commitPlan(p){need(p===pending&&written,"unready frog commit");if(p.dirty){uploads++;bytes+=p.bytes;lastPhase=p.effect.state.phase;}frames++;current=p;pending=null;written=false;}
 function park(){release();pending=current=null;written=false;}
 function abortPlan(){failures++;park();}
 function sprite(c){need(current?.effect===c&&source.owns(c)&&!pending,"uncommitted exact original plane");const [sx,sy,ox,oy]=current.projection;
  // Retain the archived verified CSS edge placement. Raster coverage, not
  // further alignment or MSAA, is changed in this source-grid experiment.
  const q=rectQuad(FROG_BOX).map((v,i)=>i%2?(Math.round(v*sy+oy)-oy)/sy:(Math.round(v*sx+ox)-ox)/sx);
  return {kind:"sprite",key:"frog-grid",source:[0,0,220,170],quad:q,alpha:1,parentLocal:null};
 }
 const owner=F({planFrame,writePlan,readyPlan,commitPlan,park,abortPlan,sprite,snapshot:()=>({frames,uploads,bytes,paints,paintMaxMs:paintMax,failures,releases,allocatedPixels:0,scratchPixels:c?37400:0,currentPhase:current?.effect?.state.phase??null,qualified:false})});ports.add(owner);return owner;
}
