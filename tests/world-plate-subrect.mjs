import assert from 'node:assert/strict';
import {plateSubrect,dirtyIntersects} from '../labs/world/plate-subrect.js';
const rect=[13.5,-7.25,200,125],w=300,h=188;
assert.equal(plateSubrect(rect,w,h,[[300,0,10,10]]),null);
assert(plateSubrect(rect,w,h,null).full);
assert(plateSubrect(rect,w,h,[[0,-20,300,300]]).full);
for(let k=0;k<100;k++){
 const a=19+(k*73)%180,b=2+(k*17)%100,c=plateSubrect(rect,w,h,[[a,b,3,4],[a+2,b+5,5,5]]);
 if(!c)continue;
 const [x,y,sw,sh]=c.source,[dx,dy,dw,dh]=c.dest;
 assert(x>=0&&y>=0&&x+sw<=w&&y+sh<=h);assert(Math.abs(dx-(rect[0]+x*rect[2]/w))<1e-9);
 assert(Math.abs(dy-(rect[1]+y*rect[3]/h))<1e-9);assert(Math.abs(dw/sw-rect[2]/w)<1e-9);assert(Math.abs(dh/sh-rect[3]/h)<1e-9);
}
console.log('Conservative source crop preserves exact affine registration and full fallback PASS');
assert(dirtyIntersects(rect,[[0,0,30,30]]));assert(!dirtyIntersects(rect,[[300,0,30,30]]));
