import assert from 'node:assert/strict';
import {snapRotatedCssQuad} from '../src/engine/render/scene-v2/direct-room-node.js';
function quad(box,origin,angle,view,w,h){
 const [x,y,bw,bh]=box,[ox,oy]=origin,c=Math.cos(angle),s=Math.sin(angle);
 return [[0,0],[bw,0],[0,bh],[bw,bh]].flatMap(([u,v])=>[
 (x+ox+c*(u-ox)-s*(v-oy)-view.left)*w/view.width,
 (y+oy+s*(u-ox)+c*(v-oy)-view.top)*h/view.height]);
}
const box=[109.36,49.47,208.27,249.68],origin=[83.308,22.4712],snapped=[109,49,209,250];
const view={left:0,top:0,width:600,height:400};
for(const [w,h] of [[600,400],[1500,1000],[864,575]]){
 for(const angle of [.02,-.02,.1]){
  const measured=quad(box,origin,angle,view,w,h),actual=snapRotatedCssQuad(measured,view,w,h,angle,origin),expected=quad(snapped,origin,angle,view,w,h);
  assert(actual.every((v,i)=>Math.abs(v-expected[i])<1e-7));
  const unsupported=measured.slice();unsupported[3]+=2;
  assert.deepEqual(snapRotatedCssQuad(unsupported,view,w,h,angle,origin),unsupported);
  assert.deepEqual(snapRotatedCssQuad(measured,view,w,h,angle,[NaN,0]),measured);
 }
}
console.log('Pure rotated registration snaps original paint edges and preserves source pivot; unsupported transforms remain unchanged.');
