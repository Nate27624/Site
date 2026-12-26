import assert from 'node:assert/strict';
import {extraIdleRetained,idleRetainReady} from '../src/engine/animation/idle-paint-policy.js';
for(const id of ['water','lab-core','mountain-screen','napping-cat','lab-puppy','pond-frog','pond-turtle','garden-lamps','garden-vines','brass-scope','open-journal']){
 assert(!extraIdleRetained.has(id),id);
}
for(const id of ['portal-return','mailbox','mail-door','lab-gear','garden-glass']){
 assert(extraIdleRetained.has(id),id);
 assert(!idleRetainReady(id,100,true),id);
 assert(!idleRetainReady(id,2.5,false),id);
 assert(idleRetainReady(id,3,false),id);
}
assert(!idleRetainReady('reading-chair',3,false));
assert(idleRetainReady('reading-chair',5.01,false));
console.log('Reviewed retained-idle policy excludes all continuous and manually painted interactions.');
