import assert from 'node:assert/strict';
import {wiiPose,discDock,remoteSwing,wiiTiming} from '../labs/world/wii-motion.js';
import {createLoungeCat} from '../labs/world/lounge-cat.js';
const from=[250,455],to=[328,467.6],a=.1,d=-2.4;
let p=wiiPose(from,to,a,d,0);assert.deepEqual(p.point,from);assert.equal(p.phase,'approach');
p=wiiPose(from,to,a,d,.6);assert.deepEqual(p.point,discDock);assert.equal(p.phase,'insert');
p=wiiPose(from,to,a,d,1.0);assert.equal(p.show,0);assert.equal(p.slide,1);
p=wiiPose(from,to,a,d,1.06);assert.deepEqual(p.point,discDock);
p=wiiPose(from,to,a,d,1.64);assert.deepEqual(p.point,to);assert(p.seated&&p.phase==='boot');
assert.equal(wiiPose(from,to,a,d,2.26).phase,'bowling');
assert.equal(remoteSwing(-1,false),0);assert.equal(remoteSwing(2,true),0);
assert(Math.abs(remoteSwing(4.4*.23,false)-37*Math.PI/180)<1e-9);
const c=createLoungeCat([429,365,58,30]);
assert(c.startWii(from,a,10));assert.equal(c.update(10).kind,'loading');
c.move([251,457],10.3);assert.equal(c.update(10.3).kind,'loading');
c.update(10.9);assert(c.wiiState(10.9).bootAt===10+wiiTiming.boot);
assert(c.update(11.7).seated);assert(c.wiiState(12.3).playing);
assert(c.bagScale(12.3)[0]>1.04);
c.move([600,550],12.3);assert.equal(c.update(12.3).kind,'departing');assert.equal(c.wiiState(12.3),null);
assert.equal(c.update(13),null);
assert(c.startWii(from,a,14,true));assert(c.update(14).seated);assert.deepEqual(c.bagScale(14),[1,1]);
console.log('Exact Wii approach/insert/return/boot timing, seat state, remote swing, departure and reduced motion PASS');

// Native seat anchors tolerate 18 CSS px at every viewport scale, including
// the disc-approach phase before the first loading splash.
for(const unit of [.5148690476190476,.9176334106728539,1,1.25]){
 const anchor=[258,463],c=createLoungeCat([429,365,58,30]);
 assert(c.startWii(anchor,0,100));
 c.move([anchor[0]-17/unit,anchor[1]],100.2,false,unit);
 assert.equal(c.update(100.2).kind,'loading','17 CSS px jitter must not cancel Wii');
 assert.equal(c.wiiState(100.2).phase,'approach');
 c.update(101.7);assert(c.wiiState(102.3).playing);
 c.move([anchor[0]-19/unit,anchor[1]],102.3,false,unit);
 assert.equal(c.update(102.3).kind,'departing','19 CSS px intentional movement departs');
 assert.equal(c.wiiState(102.3),null);
 const sofa=createLoungeCat([429,365,58,30]),seat={x:393,y:402,area:[317,328,674,464],dir:-1.03,sofa:true};
 assert(sofa.sitAt(seat,[393,402],0,200,false,false,[393,402]));
 sofa.update(201);sofa.move([393-17/unit,402],201,false,unit);
 assert.equal(sofa.update(201).kind,'seated');
 sofa.move([393-19/unit,402],201.1,false,unit);
 assert.equal(sofa.update(201.1).kind,'departing');
}
console.log('Native 18 CSS px Wii and sofa retention at compact/desktop/zoom scales: PASS');
