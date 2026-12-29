import assert from 'node:assert/strict';
import {mugs,mugPose} from '../labs/world/mug-motion.js';
const table=[425,405,158,114],size=[300,216],rear=Array(300).fill(95);
for(const mug of mugs){
 let max=0;
 for(let ms=0;ms<=2000;ms+=10){
  const p=mugPose(mug,table,size,rear,ms/1000);
  assert(p.clearance>=2.25-1e-8);assert(p.distance<22);
  assert.equal(p.holding,ms>=310&&ms<1745);assert(!p.done);
  assert(p.cup.every(Number.isFinite)&&p.arm.every(Number.isFinite));
  max=Math.max(max,p.contact);
 }
 assert(max>.99);
 assert(mugPose(mug,table,size,rear,2.01).done);
 const fixed=mugPose(mug,table,size,rear,.1,true);assert(fixed.holding&&fixed.contact===1);
 assert(mugPose(mug,table,size,rear,.76,true).done);
}
console.log('Native cup reach, rim clearance, lip contact, return and reduced motion PASS');
