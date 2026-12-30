// Supplemental *diagnostic* route, not a replacement for the normal fixed
// ten-tab acceptance path. Match the exact previously accepted resting
// native axle positions on both depth-on and depth-off runs.
import {createHash} from 'node:crypto';
import assert from 'node:assert/strict';
export const DEPTH_PROBE_SHA='4b98ced8c6d367a5edeef97dc465dc7bc6ff2245127cd37191ba3b60cbaf44f3';
export function depthProbeWorkload(bytes,viewport){
 const sha=createHash('sha256').update(bytes).digest('hex');
 assert.equal(sha,DEPTH_PROBE_SHA,'Native depth probe evidence changed');
 const row=JSON.parse(bytes).find(r=>JSON.stringify(r.viewport)===JSON.stringify(viewport));
 assert(row&&row.probes.length===10&&!row.errors.length,'No accepted depth probe row for this viewport');
 return makeDepthProbeRoute(row,viewport,sha);
}
export function makeDepthProbeRoute(row,viewport,sha){
 const centers=row.probes.map(p=>({id:p.id,point:p.native.axle}));
 centers.push({id:'observatory-rear',point:row.rearControl.native.axle},{id:'open-sky',point:[55,50]});
 const idleCenter=centers.find(c=>c.id==='lab-bench').point;
 const [w,h]=viewport,unit=Math.min((w-2*Math.min(26,Math.max(8,w*.012)))/1344,h/862);
 const css=p=>[w/2+(p[0]-672)*unit,h/2+(p[1]-378)*unit];
 return {
  sha,centers,idle:css(idleCenter),
  // Elliptical ±30px scene sweeps around each probe. Each phase travels
  // the same path exactly once; the 60s warm phase spends ~5s per center.
  point(angle){
   const q=angle/(2*Math.PI)*centers.length,i=Math.max(0,Math.min(centers.length-1,Math.floor(q))),s=q-i;
   const [x,y]=centers[i].point;
   return css([Math.max(2,Math.min(1342,x+30*Math.sin(2*Math.PI*s))),Math.max(2,Math.min(754,y+30*Math.cos(2*Math.PI*s)))]);
  }
 };
}
