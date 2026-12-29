// Preserve the original authored painters, but don't invalidate the whole
// tree in between the 15 Hz branch animation's actual atlas steps.
import {petalPose,pondPetalPose} from "../../src/rooms/pond/petal-motion.js";
function bounds(box,cx,cy,rx,ry,sw,sh){
 const [x,y,w,h]=box;
 const l=Math.max(0,cx-rx),r=Math.min(sw,cx+rx),t=Math.max(0,cy-ry),b=Math.min(sh,cy+ry);
 if(l>=r||t>=b)return null;
 return [x+l*w/sw,y+t*h/sh,(r-l)*w/sw,(b-t)*h/sh];
}
export function petalDamage(tree,prior,next){
 const pond=[152,393,123,186];
 if(!prior)return [tree,pond];
 const regions=[];
 if(prior.step!==next.step)regions.push(tree);
 else for(const f of [prior,next]){
  for(let i=0;i<20;i++){
   const p=petalPose(i,f.time,f.time-f.burst);
   if(!p.visible)break;
   // 3x1.5 ellipse, arbitrary rotation; generously include AA guard.
   const r=bounds(tree,p.x,p.y,8,8,260,241);if(r)regions.push(r);
  }
 }
 for(const f of [prior,next]){
  for(let i=0;i<5;i++){
   const p=pondPetalPose(i,f.time);
   // Include the stroked ripple, petal and ample raster guard.
   const r=bounds(pond,p.x,p.y,Math.max(8,p.radius+5),Math.max(8,p.radius*.37+5),123,186);if(r)regions.push(r);
  }
 }
 return regions;
}
