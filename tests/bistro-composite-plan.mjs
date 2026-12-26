import assert from 'node:assert/strict';
import {unionBoxes,planBistroRuns,artRotation,rotationEnvelope} from '../src/rooms/kitchen/bistro-composite-plan.js';
const a={},b={},c={},d={},e={};
const runs=planBistroRuns([a,b,c,d,e],new Set([b,d]));
assert.deepEqual(runs.flatMap(r=>r.sources),[a,b,c,d,e]);
assert.deepEqual(runs.map(r=>r.retained),[true,false,true,false,true]);
assert.deepEqual(planBistroRuns([a,b,c],new Set()).map(r=>r.sources.length),[3]);
assert.deepEqual(unionBoxes([[1.2,1.5,6.1,8.2],[4,-2,3,2]]),[1,-2,7,12]);
function apply(m,x,y){return [m[0]*x+m[2]*y+m[4],m[1]*x+m[3]*y+m[5]];}
const mat=artRotation(90,2,1,100,50);const center=apply(mat,100,50),edge=apply(mat,105,50);
assert(Math.abs(center[0]-100)<1e-10&&Math.abs(center[1]-50)<1e-10);
assert(Math.abs(edge[0]-100)<1e-10&&Math.abs(edge[1]-60)<1e-10,'CSS pixel length must be preserved across anisotropic atlas scale');
const box=[10,20,35,40],pivot=[12,40],bounds=rotationEnvelope(box,pivot,1.4,.9);
for(let a=-180;a<=180;a+=5)for(const x of [box[0],box[0]+box[2]])for(const y of [box[1],box[1]+box[3]]){
 const [u,v]=apply(artRotation(a,1.4,.9,...pivot),x,y);assert(u>=bounds[0]-1e-8&&u<=bounds[0]+bounds[2]+1e-8&&v>=bounds[1]-1e-8&&v<=bounds[1]+bounds[3]+1e-8);}
console.log('Bistro source runs preserve order and exact display-pixel pivot math across aspect ratios.');
