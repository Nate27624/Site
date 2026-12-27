import assert from 'node:assert/strict';
import {pondRoute,easedKoiTail,koiPose,paintKoi} from '../src/rooms/pond/koi-motion.js';
for(let i=0;i<2;i++)for(const t of [0,1,10,90]){
 const p=pondRoute(t,i);assert(Number.isFinite(p.angle)&&p.x>(i?350:200)&&p.x<(i?465:340));
 const pose=koiPose(t,i,{...p,bite:t-.1},2.5);
 assert(Math.abs(pose.chew-.52)<1e-9);assert.equal(pose.tailAmplitude,2.5);
 const calls=[],g=new Proxy({},{get:(o,k)=>o[k]??((...args)=>calls.push([k,...args]))});
 const texture={};paintKoi(g,texture,pose);
 const segments=calls.filter(c=>c[0]==='drawImage');
 assert.equal(segments.length,i?15:14);assert.equal(segments[0][1],texture);
 assert.equal(calls[0][0],'save');assert.equal(calls.at(-1)[0],'restore');
}
assert.equal(easedKoiTail(undefined,'initial',.075),4.1);
const linger=easedKoiTail(4.1,'linger',.075);assert(linger<4.1&&linger>1.55);
assert(easedKoiTail(linger,'cruise',.075)>linger);
assert.equal(easedKoiTail(2.8,'linger',0),2.8);
console.log('Koi pose, continuous tail envelope and original segment painting are renderer-independent.');
