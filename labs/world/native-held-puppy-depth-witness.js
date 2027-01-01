// CPU source-only proof of original dynamic depth order. No runtime route,
// GPU writer, source alpha escape, or arbitrary sampler supplied by callers.
import {ownsHeldCompiledProjection} from "./native-scene-order.js";
import {verifyHeldPuppyFrame} from "./native-held-puppy-frame-witness.js";
import {ownsHeldSharedLabDepth} from "./native-shared-player-room.js";
import {ownsHeldPuppyDepthInputs,PUPPY_BOX} from "./native-puppy-source.js";
import {planHeldPuppyReservation} from "./native-puppy-atlas-reservation.js";
import {activeDepth,fillDepthImage,depthScratchRect} from "./depth-occlusion.js";
import {playerBounds} from "./player-atlas.js";
import {frontGap} from "../../src/engine/core/scene-space.js";
const need=(ok,m)=>{if(!ok)throw Error("HOLD puppy CPU depth: "+m);};
const overlap=(a,b)=>a[0]<b[0]+b[2]&&a[0]+a[2]>b[0]&&a[1]<b[1]+b[3]&&a[1]+a[3]>b[1];
export function heldOriginalPuppyCpuDepth(pair,{owner,depth,sizes,projection}){
 verifyHeldPuppyFrame(pair);const {frame,playerSnapshot,group,puppyEffect}=pair,band=playerSnapshot.band;
 need(ownsHeldSharedLabDepth(playerSnapshot,group,frame.revision,band)&&["front","rails"].includes(band),"exact source lab group and no original locator band");
 need(ownsHeldPuppyDepthInputs(owner,puppyEffect,depth),"foreign owner or depth context");
 const reservation=planHeldPuppyReservation(sizes,depth),slot=reservation.depth.mutableDepth;
 need(slot.x===260&&slot.y===0&&slot.width===64&&slot.height===48&&reservation.depth.maxPlanes===40,"exact reserved R8 plane");
 const {scaleX,scaleY,offsetX,offsetY,unit}=projection??{};
 need([scaleX,scaleY,offsetX,offsetY,unit].every(Number.isFinite)&&scaleX>0&&scaleY>0&&unit===group.unit&&ownsHeldCompiledProjection(pair.compiled,frame,projection),"exact compiled CSS unit/projection");
 const q=group.point,bench=depth.groups.find(g=>g.id==="lab-bench"),gap=frontGap(bench.base,bench.front,...q);
 need(gap>0,"original positive front contact");
 const plan=owner.plan(puppyEffect),flags=group.flags,needsAlpha=overlap(playerBounds(q),PUPPY_BOX);
 // Bind to the private current pose, evaluate world inverse in original
 // fillDepthImage. Source sampler exists only during this synchronous call.
 let prepares=0,samples=0;const dyn={box:PUPPY_BOX,key:plan.key,prepare(){prepares++;return (x,y)=>{samples++;return owner.alphaAt(plan,x,y);};}};
 const active=activeDepth(depth,q,unit,flags.skipDesk,flags.skipBag,dyn),positions=active.map((a,i)=>a.sample?i:-1).filter(i=>i>=0);
 need(active.length<=40&&positions.length===Number(needsAlpha)&&prepares===positions.length,"dynamic plane count/actual overlap");
 if(needsAlpha){const i=positions[0];need(active[i].id==="lab-bench"&&active[i].opacity===Math.min(1,gap*unit/8)&&active.slice(i+1).every(a=>a.id!=="lab-bench"),"original per-group dynamic order");}
 const [originX,originY,width,height]=depthScratchRect(q,projection);
 need(width>=1&&height>=1&&width<=256&&height<=256&&width*height*(group.multi?2:1)<=65536,"original bounded scratch");
 const image={width,height,data:new Uint8ClampedArray(width*height*4)};
 const report=fillDepthImage(image,active,q,{scaleX,scaleY,offsetX,offsetY,unit,originX,originY});
 verifyHeldPuppyFrame(pair);
 const alpha=Uint8Array.from({length:width*height},(_,i)=>image.data[i*4+3]);
 return {alpha,report,rect:[originX,originY,width,height],order:active.map(a=>a.sample?"lab-puppy-dynamic":a.plane.id),prepares,samples,needsAlpha,
  sourceOnly:true,locatorEligible:false,locatorAdmitted:false,dynamicDepthAdmitted:false,actualUpload:false,releaseQualified:false};
}
