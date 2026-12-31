// Exact two bounded local source passes for one original shared mug pose.
// Cup/table/player remain native immutable sprites in their source order.
import {paintMugProps} from "./mugs.js";
const finite=a=>Array.isArray(a)&&a.every(Number.isFinite);
function valid(p){
 if(!p||!["left","right"].includes(p.name)||!Number.isFinite(p.left)||!Number.isFinite(p.top)||!Number.isFinite(p.reach)||p.reach<=0||p.reach>1||!finite(p.arm)||p.arm.length!==6||!finite(p.cup)||p.cup.length!==5)throw Error("Invalid original shared mug pose");
 return p;
}
export function projectedMugArmBounds(p){
 valid(p);const [ax,ay,ex,ey,gx,gy]=p.arm,pad=.825; // round cap/join, source lineWidth1.65
 return [p.left+Math.min(ax,ex,gx)-pad,p.top+Math.min(ay,ey,gy)-pad,p.left+Math.max(ax,ex,gx)+pad,p.top+Math.max(ay,ey,gy)+pad];
}
export function projectedMugGloveBounds(p){
 valid(p);const gx=p.left+p.arm[4],gy=p.top+p.arm[5];
 // Original literal grip SVG control hull [-2.8,2.8]×[-2.3,3.25].
 // Source round join/stroke radius .34, rotation preserves radius, scale .92*reach.
 const r=(Math.hypot(2.8,3.25)+.34)*.92*p.reach+1e-9;
 return [gx-r,gy-r,gx+r,gy+r];
}
export function createProjectedMugSpecs(){
 return Object.freeze({
  "mug-sip-arm":Object.freeze({bounds:projectedMugArmBounds,signature:p=>{valid(p);return [p.left,p.top,...p.arm];},paint:(g,p)=>paintMugProps(g,p,null,{part:"arm"}),maxWorldWidth:32,maxWorldHeight:48,apron:2}),
  "mug-sip-glove":Object.freeze({bounds:projectedMugGloveBounds,signature:p=>{valid(p);return [p.left,p.top,p.arm[4],p.arm[5],p.cup[4],p.reach];},paint:(g,p)=>paintMugProps(g,p,null,{part:"glove"}),maxWorldWidth:12,maxWorldHeight:12,apron:2})
 });
}
export function projectedMugPass(name,f){
 if(!f||!Object.isFrozen(f)||!f.sipPose||!Object.isFrozen(f.sipPose)||!Object.isFrozen(f.sipPose.arm)||!Object.isFrozen(f.sipPose.cup))throw Error("Projected mug pass requires immutable original shared pose");
 valid(f.sipPose);
 const key=name==="sip-arm"?"mug-sip-arm":name==="sip-glove"?"mug-sip-glove":null;
 if(!key)throw Error("Unsupported projected original mug pass");
 return Object.freeze({kind:"projected-authored-target",key,state:f.sipPose});
}
