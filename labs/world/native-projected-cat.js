// Two source-over passes only; exact shared frame hand geometry. Never render
// the cat, player, table, shadows or an entire room into these local targets.
import {paintPetArm,paintPetGlove} from "./lounge-cat.js";
// Exact visible fields, never dirty an unchanged arm for invisible heart phase.
const armSignature=p=>[p.ax,p.ay,p.x,p.y,p.side,p.reach,p.release];
const gloveSignature=p=>[p.x,p.y,p.side,p.reach,p.release,...(!p.still&&p.heart>0&&p.heart<1?[1,p.tx,p.ty,p.heart]:[0])];
const box=(xs,ys,pad)=>[Math.min(...xs)-pad,Math.min(...ys)-pad,Math.max(...xs)+pad,Math.max(...ys)+pad];
export function projectedPetArmBounds(p){
 const cx=p.ax+(p.x-p.ax)*.51,cy=p.ay+2.8*p.reach-p.release,ex=p.x-p.side*1.5*p.reach;
 // Quadratic convex hull includes the entire source stroke; round cap 0.85.
 return box([p.ax,cx,ex],[p.ay,cy,p.y],.85);
}
export function projectedPetGloveBounds(p){
 // Exact SVG control hull within [−3.6,4.5]×[−2.4,2.75], round
 // stroke conservative outer radius including default miter-limit10 join. Scale+rotation
 // original <=1. Heart separate source paint in same contiguous pass.
 const radius=10.5*p.reach,xs=[p.x-radius,p.x+radius],ys=[p.y-radius,p.y+radius];
 if(!p.still&&p.heart>0&&p.heart<1){
  const hx=p.tx+3*p.heart,hy=p.ty-5-12*p.heart;xs.push(hx-7.5,hx+7.5);ys.push(hy-7.5,hy+7.5);
 }
 return box(xs,ys,0);
}
export function createProjectedCatSpecs(){
 return Object.freeze({
  "cat-pet-arm":Object.freeze({bounds:projectedPetArmBounds,signature:armSignature,paint:paintPetArm,maxWorldWidth:64,maxWorldHeight:64,apron:2}),
  "cat-pet-glove-heart":Object.freeze({bounds:projectedPetGloveBounds,signature:gloveSignature,paint:paintPetGlove,maxWorldWidth:44,maxWorldHeight:44,apron:2}),
 });
}
export function projectedPetPass(name,f){
 if(!f||!Object.isFrozen(f)||!f.hand||!Object.isFrozen(f.hand)||!f.hand.reach)throw Error("Projected cat pass requires actual immutable shared source geometry");
 const key=name==="pet-arm"?"cat-pet-arm":name==="pet-glove-heart"?"cat-pet-glove-heart":null;
 if(!key)throw Error("Unsupported projected original source pass");
 return Object.freeze({kind:"projected-authored-target",key,state:f.hand});
}
