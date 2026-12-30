import assert from "node:assert/strict";
import {createAvatarRetention,sameAvatarVisual,damageDeviceRect,AVATAR_DAMAGE_GUARD_PX} from "../labs/world/retained-avatar.js";
import {depthScratchRect,createDepthPainter,prepareDepthOcclusion} from "../labs/world/depth-occlusion.js";
import {playerBounds} from "../labs/world/player-atlas.js";
import {drivePaintKey} from "../labs/world/player-drive.js";

const view={left:8.507999999,top:192.8795,unit:.514869047619,sx:1386/709,sy:1515/775};
const projection={scaleX:view.unit*view.sx,scaleY:view.unit*view.sy,offsetX:view.left*view.sx,offsetY:view.top*view.sy,unit:view.unit,skipDesk:false,skipBag:false};
const point=[650.0000021902603,350.000024341242],bounds=playerBounds(point);
const rect=damageDeviceRect(bounds,view);
assert.deepEqual(rect,[Math.floor((view.left+bounds[0]*view.unit)*view.sx),Math.floor((view.top+bounds[1]*view.unit)*view.sy),Math.ceil(bounds[2]*view.unit*view.sx)+2,Math.ceil(bounds[3]*view.unit*view.sy)+2]);
const scratch=depthScratchRect(point,projection);
assert.deepEqual(scratch,[Math.floor(bounds[0]*projection.scaleX+projection.offsetX),Math.floor(bounds[1]*projection.scaleY+projection.offsetY),Math.ceil(bounds[2]*projection.scaleX)+2,Math.ceil(bounds[3]*projection.scaleY)+2]);
assert.equal(AVATAR_DAMAGE_GUARD_PX,3);
const visual={point,paintKey:"flight:0",band:"sofa",shadow:{x:650,y:350,dist:0,id:"upper",edge:1},view,depthEnabled:true,depthEpoch:1,skipDesk:false,skipBag:false};
const copy=()=>structuredClone(visual),retention=createAvatarRetention();
assert.equal(retention.canKeep(visual,[],[bounds],scratch),false);
retention.remember(visual,{masked:true,locator:null});
assert(sameAvatarVisual(visual,copy()));
assert(retention.canKeep(copy(),[[10,30,20,20]],[bounds],scratch));
assert.deepEqual(retention.previousResult(),{masked:true,locator:null});
assert.equal(retention.canKeep(copy(),[bounds],[bounds],scratch),false);
assert.equal(retention.canKeep(copy(),[],[],scratch),false);
// Neither depth projection, changing animation/exclusions nor geometric
// placement may carry forward pixels from the earlier compositor.
for(const key of ["paintKey","band","depthEpoch","depthEnabled","skipDesk","skipBag"]){
 const next=copy();next[key]=typeof next[key]==="boolean"?!next[key]:typeof next[key]==="number"?next[key]+1:next[key]+"-changed";
 assert.equal(retention.matches(next),false,key);
}
for(const key of ["left","top","unit","sx","sy"]){
 const next=copy();next.view[key]+=.00001;assert.equal(retention.matches(next),false,key);
}
for(const key of ["x","y","dist","edge","id"]){
 const next=copy();next.shadow[key]=typeof next.shadow[key]==="number"?next.shadow[key]+.001:"basement";
 assert.equal(retention.matches(next),false,key);
}
let next=copy();next.point[0]+=.00001;assert.equal(retention.matches(next),false);
// Disjoint ordinary bounds alone are not sufficient: a projected receiver
// or exact backing scratch may extend farther. One near/touching device
// edge also rejects retention, independently of how the world rect rounds.
const shadow=[900,600,40,20];
assert.equal(retention.canKeep(copy(),[[920,608,8,8]],[bounds,shadow],scratch),false);
const extraScratch=damageDeviceRect([1000,600,30,30],view);
assert.equal(retention.canKeep(copy(),[[1001,601,5,5]],[bounds],extraScratch),false);
const identityView={left:0,top:0,unit:1,sx:1,sy:1},v={...copy(),view:identityView};
retention.remember(v,{masked:false,locator:"tree"});
assert.equal(retention.canKeep(v,[[15,10,5,5]],[[0,0,10,10]]),false,"guarded touching");
assert.equal(retention.canKeep(v,[[16,10,5,5]],[[0,0,10,10]]),true,"strictly outside guarded support");
assert.deepEqual(retention.previousResult(),{masked:false,locator:"tree"});
// remember() snapshots the input, even if future callers mutate it in place.
const mutable=copy();retention.remember(mutable,{masked:true});mutable.point[0]++;
assert.equal(retention.matches(mutable),false);
retention.remember(copy(),null);assert.equal(retention.matches(copy()),false);
retention.remember(copy(),{masked:true});retention.reset();assert.equal(retention.previousResult(),null);
// Use the actual atlas paint key: a stable flight frame is invariant, a
// blink and exact rolling angle/phase/reach change are not.
assert.equal(drivePaintKey(0,0,true,null),drivePaintKey(.0001,.01,true,null));
assert.notEqual(drivePaintKey(0,0,true,null),drivePaintKey(0,4.8*.43,true,null));
const pose={extension:1,wheel:{frame:0},energy:0};
assert.notEqual(drivePaintKey(0,0,true,pose),drivePaintKey(.001,0,true,pose));
console.log("Avatar retention rejects changed visual, mask, projection, animation and all guarded body/shadow/scratch intersections.");
// The real mask cache uses the same backing support and reset/release epoch.
const meta={version:1,rear:[-1000,-1000,1,1],bytes:1,groups:[{id:"fixture",kind:"object",base:[620,300,60,80],front:100,planes:[{box:[620,307,60,66],size:[1,1],offset:0}]}]};
const data=prepareDepthOcclusion(meta,new Uint8Array([255]));
const calls=[];
const scratchCanvas=()=>{const g={resetTransform(){},setTransform(){},save(){},restore(){},putImageData(){},clearRect(){},createImageData(w,h){return {width:w,height:h,data:new Uint8ClampedArray(4*w*h)}},drawImage(){}};return {width:1,height:1,getContext:()=>g};};
const painter=createDepthPainter(data,scratchCanvas);
const dest={globalAlpha:1,save(){},restore(){},resetTransform(){},drawImage(canvas,x,y){calls.push([x,y,canvas.width,canvas.height]);}};
assert.equal(painter.epoch,0);
assert(painter.draw(dest,point,projection,()=>{},false,"flight:0"));
assert.deepEqual(calls[0],scratch);
assert(painter.draw(dest,point,projection,()=>{},false,"flight:0"));
assert.equal(painter.snapshot().compositeReuses,1);
painter.reset();assert.equal(painter.epoch,1);
painter.release();assert.equal(painter.epoch,2);
console.log("Depth scratch support matches actual draw destination; lifecycle epoch invalidates retained alpha.");
