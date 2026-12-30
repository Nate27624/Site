import assert from 'node:assert/strict';
import {makeDepthProbeRoute,depthProbeWorkload} from '../tools/world_depth_probe_workload.mjs';
assert.throws(()=>depthProbeWorkload(Buffer.from('{}'),[1536,791,2.5]));
const row={probes:Array.from({length:10},(_,i)=>({id:i===6?'lab-bench':'probe'+i,native:{axle:[150+i*80,350+i*15]}})),
 rearControl:{native:{axle:[700,265]}}};
for(const dims of [[1536,791,2.5],[709,775,2]]){
 const route=makeDepthProbeRoute(row,dims,'test');assert.equal(route.centers.length,12);
 assert.deepEqual(route.centers.at(-2),{id:'observatory-rear',point:[700,265]});
 assert.deepEqual(route.centers.at(-1),{id:'open-sky',point:[55,50]});
 for(let i=0;i<3600;i++){
  const a=2*Math.PI*i/3600,p=route.point(a);
  assert(p[0]>0&&p[0]<dims[0]&&p[1]>0&&p[1]<dims[1]);
  assert.deepEqual(p,route.point(a));
 }
 assert(route.idle.every(Number.isFinite));
}
console.log('Explicit diagnostic trajectory, authentic probe identity check, rear/open controls and deterministic bounds PASS');
