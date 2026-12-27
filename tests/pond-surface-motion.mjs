import assert from 'node:assert/strict';
import {forEachPondGlint,forEachPondRing,pondPelletPose,pondFlightBounds,createPondFlightDirtyBounds} from '../src/rooms/pond/pond-surface-motion.js';
for(const t of [0,.17,1.2,10,100]){
 const glints=[],rings=[];
 forEachPondGlint(t,(...v)=>glints.push(v));forEachPondRing(t,(...v)=>rings.push(v));
 assert.equal(glints.length,76);assert.equal(rings.length,6);
 assert.deepEqual(glints[0],[94+Math.sin(t)*3,675,94+Math.sin(t)*3+3,674.35,.15+.135*Math.sin(t*1.65)]);
 for(const [x,y,xx,yy,alpha] of glints){assert(xx-x>=3-1e-9&&xx-x<=8+1e-9);assert(Math.abs(y-yy-.65)<1e-9);assert(alpha>=.015-1e-9&&alpha<=.285+1e-9);}
 for(const [, ,rx,ry,alpha] of rings){assert(rx>=12&&rx<34&&ry>=4&&ry<13&&alpha>=0&&alpha<=.43);}
}
console.log('Original 76 surface glints and six ripple poses retain authored motion and alpha.');

const pellet={x:320,y:720,sx:280,sy:680,start:0,land:.5,size:1.9};
assert.equal(pondPelletPose(pellet,-.01,true),null);
assert.equal(pondPelletPose(pellet,.5,true),null);
const pose=pondPelletPose(pellet,.25,true);assert.deepEqual(pose,{x:300,y:685,q:.5});
const first=pondFlightBounds([pellet],0),next=pondFlightBounds([pellet],.25),dirty=createPondFlightDirtyBounds();
assert.deepEqual(dirty([pellet],0,560,340),first);
const combined=dirty([pellet],.25,560,340);
const covers=(a,b)=>a[0]<=b[0]&&a[1]<=b[1]&&a[0]+a[2]>=b[0]+b[2]&&a[1]+a[3]>=b[1]+b[3];
assert(covers(combined,first)&&covers(combined,next));
assert.deepEqual(dirty([pellet],.6,560,340),next);
assert.equal(dirty([],1,560,340),null);
console.log('Food flight dirty footprints cover both previous and current clipped pixels.');
