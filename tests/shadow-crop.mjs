import assert from 'node:assert/strict';
import {cropShadowGeometry} from '../src/player/depth/shadows.js';
const near=(a,b)=>assert(Math.abs(a-b)<1e-8,`${a} != ${b}`);
for(const box of [[120,350,300,150],[0,0,28,42],[54,82,200,13]]){
 for(const u of [-15,0,20,50,95,115])for(const v of [-25,20,50,100,120]){
  for(const deg of [-25,0,30]){
   const [x,y,w,h]=box,p={u,v,rx:2900/w,ry:1400/h};
   const c=cropShadowGeometry(box,p,deg),[X,Y,cw,ch]=c.box,l=X-x,t=Y-y;
   assert(l>=0&&t>=0&&l+cw<=w&&t+ch<=h);
   near(c.maskSize[0]*cw/100,w);near(c.maskSize[1]*ch/100,h);
   near((cw-w)*c.maskPosition[0]/100,-l);near((ch-h)*c.maskPosition[1]/100,-t);
   near(l+cw*c.gradient.u/100,w*u/100);near(t+ch*c.gradient.v/100,h*v/100);
   near(cw*c.gradient.rx/100,29);near(ch*c.gradient.ry/100,14);
   near(X+cw*c.origin[0]/100,x+w/2);near(Y+ch*c.origin[1]/100,y+h/2);
   assert(l<=Math.max(0,w*u/100-29)||l===0);
   assert(t<=Math.max(0,h*v/100-14)||t===0);
   assert(l+cw>=Math.min(w,w*u/100+29)||l+cw===w);
   assert(t+ch>=Math.min(h,h*v/100+14)||t+ch===h);
  }
 }
}
assert.equal(cropShadowGeometry([0,0,0,10],{u:50,v:50,rx:1,ry:1},0),null);
console.log('Cropped receiver masks preserve the original scale, radial geometry and rotation pivot across edges.');
