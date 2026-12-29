import assert from 'node:assert/strict';
import {createDeskMotion} from '../labs/world/desk-motion.js';
const d=createDeskMotion();assert(d.start([990,433],-1,0,[8,-4]));
let samples=[];for(let i=0;i<=140;i++){const p=d.update(i/60);samples.push({a:d.angle,p});}
assert(samples.some(x=>x.p.kind==='contact')&&samples.some(x=>x.p.kind==='swivel'));
assert(Math.max(...samples.map(x=>x.a))>6.20&&d.angle===0);
assert.equal(d.snapshot().pose.kind,'settled');
d.move([989,432],2.4);assert.equal(d.snapshot().pose.kind,'settled');
d.move([900,390],2.5);assert.equal(d.snapshot().pose.kind,'push');
d.move([820,300],2.7);assert(d.update(2.8).point[0]<987);
assert.equal(d.update(3.2),null);
const e=createDeskMotion();e.start([980,430],-1,0);e.update(1);
const old=e.snapshot();assert(old.angle>0);
e.move([880,400],1);assert(Math.abs(e.angle-old.angle)<.001);
e.update(1.95);assert.equal(e.angle,0);assert.equal(e.snapshot().pose,null);
const r=createDeskMotion();r.start([990,430],-1,0,[0,0],true);assert.equal(r.snapshot().pose.kind,'settled');r.move([880,400],.2,true);assert.equal(r.snapshot().pose,null);
console.log('Native desk landing, 360 angle, momentum-preserving exit and reduced motion PASS');
