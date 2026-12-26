import assert from 'node:assert/strict';
import {sleepBreath,sleepMarkPose} from '../src/rooms/lounge/cat-sleep.js';
assert.equal(sleepBreath(0),1);assert(Math.abs(sleepBreath(1.8)+1)<1e-12);
const start=sleepMarkPose(.4,0),later=sleepMarkPose(1.8,0);
assert(later.y<start.y&&later.x<start.x&&later.size>start.size);
assert.equal(sleepMarkPose(3,0),null);
assert.deepEqual(sleepMarkPose(0,0),sleepMarkPose(3.6,0));
for(let i=0;i<3;i++)for(let t=0;t<7.2;t+=.01){const pose=sleepMarkPose(t,i);if(!pose)continue;
 assert(pose.alpha>=0&&pose.alpha<=1&&pose.x-pose.size>=0&&pose.x+pose.size<=48&&pose.y-pose.size>=0&&pose.y+pose.size<=55);}
console.log('Sleep marks rise and fade in a deterministic, bounded, staggered loop.');
