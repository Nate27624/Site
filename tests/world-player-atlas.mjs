import assert from 'node:assert/strict';
import { atlasRect, createPlayerHeading, drawHeading, playerBounds, headingFrame, FLIGHT_ATLAS } from '../labs/world/player-atlas.js';
import { waitUntilVisible } from '../labs/world/tab-lifecycle.js';
const tau=2*Math.PI;
const frames=Array.from({length:64},(_,i)=>headingFrame(-Math.PI+i*tau/64));
assert.equal(new Set(frames).size,64);
assert.equal(headingFrame(-Math.PI),headingFrame(Math.PI));
for(let i=0;i<64;i++){
  const heading=-Math.PI+i*tau/64;
  const a=atlasRect(heading),b=atlasRect(heading,true);
  for(const [x,y,w,h] of [a,b])assert(x>=0&&y>=0&&x+w<=1344&&y+h<=720);
  assert.equal(b[1]-a[1],360);
}
let facing=createPlayerHeading();
facing.steer(20,0);
let old=facing.angle;
for(let i=0;i<30;i++){
  const next=facing.step(1/60);
  assert(Math.abs(Math.atan2(Math.sin(next-old),Math.cos(next-old)))<Math.PI/2);
  old=next;
}
assert(Math.abs(Math.atan2(Math.sin(facing.angle),Math.cos(facing.angle)))<.004);
facing.steer(0,100);facing.step(1/60,false);
assert(Math.abs(facing.angle-Math.PI/2)<.01);
const pos=[200,400],bounds=playerBounds(pos);let args;
drawHeading({drawImage(...a){args=a;}},{},pos,0,1);
assert.equal(args.length,9);
assert(args[5]>=bounds[0]&&args[6]>=bounds[1]&&args[5]+args[7]<=bounds[0]+bounds[2]&&args[6]+args[8]<=bounds[1]+bounds[3]);
class Doc extends EventTarget {hidden=true;}
const doc=new Doc();let done=false;const pending=waitUntilVisible(doc).then(x=>{done=true;return x;});
await Promise.resolve();assert(!done);
doc.dispatchEvent(new Event('visibilitychange'));await Promise.resolve();assert(!done);
doc.hidden=false;doc.dispatchEvent(new Event('visibilitychange'));assert.equal(await pending,true);
assert.equal(await waitUntilVisible(doc),false);
console.log('64 heading poses, blink rows, continuous steering, bounded single draw, true visibility startup: PASS');
const {drawHeadingFrame}=await import('../labs/world/player-atlas.js');
const entries=Array.from({length:128},()=>({cell:[3,4,60,70],offset:[12,10]}));let compact;
drawHeadingFrame({drawImage(...a){compact=a;}},{atlas:'packed',compactEntries:entries},[100,120],0,true);
assert.equal(compact[0],'packed');assert.deepEqual(compact.slice(1,5),[3,4,60,70]);
assert.deepEqual(compact.slice(5),[80,120-40+10*60/90,40,70*60/90]);
