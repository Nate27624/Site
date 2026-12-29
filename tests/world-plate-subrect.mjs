import assert from 'node:assert/strict';
import {plateSubrect,plateSubrects,dirtyIntersects} from '../labs/world/plate-subrect.js';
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

// Sparse moving islands must not create a full-width crop merely because
// their single bounding union would cover most of the texture.
const whole=[0,0,1000,800],distant=[[10,10,50,50],[920,710,50,50]];
const sparse=plateSubrects(whole,2000,1600,distant);
assert.equal(sparse.length,2);assert(sparse.reduce((n,c)=>n+c.source[2]*c.source[3],0)<50000);
assert(plateSubrects(whole,2000,1600,null)[0].full);
assert.equal(plateSubrects(whole,2000,1600,[[1010,0,50,50]]).length,0);
function validate(rect,width,height,damage){
 const rows=plateSubrects(rect,width,height,damage),[x,y,w,h]=rect;
 assert(rows.length<=3);
 for(let i=0;i<rows.length;i++){
  const [a,b,c,d]=rows[i].source,[e,f,g,h2]=rows[i].dest;
  assert(a>=0&&b>=0&&a+c<=width&&b+d<=height);
  assert(Math.abs(e-x-a*w/width)<1e-8&&Math.abs(f-y-b*h/height)<1e-8);
  assert(Math.abs(g/c-w/width)<1e-8&&Math.abs(h2/d-h/height)<1e-8);
  for(let j=i+1;j<rows.length;j++){const [u,v,r,s]=rows[j].source;assert(a+c<u||u+r<a||b+d<v||v+s<b,'overlapping source draws');}
 }
 for(const [l,t,ww,hh] of damage){
  const a=Math.max(x,l),b=Math.max(y,t),r=Math.min(x+w,l+ww),s=Math.min(y+h,t+hh);
  if(a>=r||b>=s)continue;
  assert(rows.some(q=>{const [e,f,g,h]=q.dest;return e<=a+1e-8&&f<=b+1e-8&&e+g>=r-1e-8&&f+h>=s-1e-8;}),'uncovered damage');
 }
}
for(let k=0;k<150;k++){
 const d=Array.from({length:1+k%26},(_,i)=>[(k*73+i*293)%1200-50,(k*17+i*163)%900-50,20+(i*31)%200,20+(k*i*7)%110]);
 validate(whole,2000,1600,d);
}
console.log('Sparse source regions preserve damage coverage, disjoint alpha and exact sampling, at most three draws PASS');
