// Bounded continuous authored projection in a free existing atlas slot.
// Exact destination-aligned pixels; unchanged endpoints never repaint.
import {isOwnedTurtleRasterPort,TURTLE_SLOT,TURTLE_MAX_PIXELS} from "./native-turtle-source.js";
import {prepareProjectedCanvas} from "./native-projected-actor-owner.js";
import {rectQuad} from "./gpu-command-stream.js";
const F=Object.freeze,ports=new WeakSet(),need=(v,m)=>{if(!v)throw Error("HOLD turtle transfer: "+m);},same=(a,b)=>!!a&&a.length===b.length&&a.every((v,i)=>Object.is(v,b[i]));
export const isTurtleGpuOwner=v=>ports.has(v);
export function createTurtleGpuOwner(gl,source,texture,{hidden=()=>false,makeCanvas=()=>new OffscreenCanvas(1,1)}={}){
 need(isOwnedTurtleRasterPort(source)&&texture,"exact original retained projection port");
 let c=null,g=null,pending=null,current=null,signature=null,written=false,uploads=0,bytes=0,frames=0,failures=0,paintMax=0;
 function planFrame(groups,projection){need(!hidden()&&!pending&&groups.length===1&&source.owns(groups[0]),"exact one current descriptor");
  const effect=groups[0],plan=source.plan(effect,projection),[x,y,w,h]=plan.rect;need(w<=TURTLE_SLOT.width&&h<=TURTLE_SLOT.height&&w*h<=TURTLE_MAX_PIXELS,"exact bounded atlas slot");
  const sig=F([effect.state.active,effect.state.pose,effect.state.target,...projection,...plan.rect]),dirty=!same(signature,sig);
  pending=F({effect,plan,sig,dirty,bytes:dirty?plan.pixels*4:0,pixels:dirty?plan.pixels:0,projection:F([...projection])});written=false;return pending;
 }
 function writePlan(p,beforeTransfer){need(p===pending&&!hidden()&&!written&&source.owns(p.effect),"stale pending");
  if(p.dirty){if(!c){c=makeCanvas();g=c.getContext("2d",{alpha:true,colorSpace:"srgb"});need(g&&typeof g.reset==="function","exact local Canvas2D");}
   const start=performance.now();prepareProjectedCanvas(c,g,p.plan,(ctx,e)=>source.paint(ctx,e),p.effect);paintMax=Math.max(paintMax,performance.now()-start);
   beforeTransfer();need(!hidden()&&source.owns(p.effect),"retired source during transfer");
   gl.activeTexture(gl.TEXTURE0);gl.bindTexture(gl.TEXTURE_2D,texture);gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL,true);gl.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL,false);
   gl.texSubImage2D(gl.TEXTURE_2D,0,TURTLE_SLOT.x,TURTLE_SLOT.y,gl.RGBA,gl.UNSIGNED_BYTE,c);
  }written=true;
 }
 function readyPlan(p){return p===pending&&written&&!hidden()&&source.owns(p.effect);}
 function commitPlan(p){need(p===pending&&written,"unready commit");if(p.dirty){uploads++;bytes+=p.bytes;signature=p.sig;}frames++;current=p;pending=null;written=false;}
 function park(){if(c)c.width=c.height=1;c=g=null;pending=current=signature=null;written=false;}
 function abortPlan(){failures++;park();}
 function sprite(effect){need(current?.effect===effect&&!pending&&source.owns(effect),"uncommitted turtle pixel source");
  const [x,y,w,h]=current.plan.rect,[sx,sy,ox,oy]=current.projection;
  return {kind:"sprite",key:"turtle-raster",source:[0,0,w,h],quad:rectQuad([(x-ox)/sx,(y-oy)/sy,w/sx,h/sy]),alpha:1,parentLocal:null};
 }
 const owner=F({planFrame,writePlan,readyPlan,commitPlan,park,abortPlan,sprite,snapshot:()=>({frames,uploads,bytes,failures,allocatedPixels:0,scratchPixels:c?c.width*c.height:0,paintMaxMs:paintMax,current:current?.plan.rect??null})});ports.add(owner);return owner;
}
