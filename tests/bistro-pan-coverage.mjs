import assert from 'node:assert/strict';
import {panCoverage,panSpecs} from '../src/rooms/kitchen/bistro-art-data.js';
// Numeric oracle for every relevant pan wall sample and fractional row,
// preserving the authored basin/lever formula exactly.
function original(x,y){
 let coverage=0;
 for(const [cx,cy,rx,ry,hinge,hx] of panSpecs){
  const basin=1.6-Math.hypot((x-cx-.75)/(rx+1.2),(y-cy-2.7)/(ry+1.2))*1.27;
  const lever=y>hinge+4&&y<cy-ry+2?(4.2-Math.abs(x-hx-.72))*.38:0;
  coverage=Math.max(coverage,basin,lever);
 }
 return Math.min(1,Math.max(0,coverage));
}
for(let y=205;y<355;y+=.37)for(let x=235;x<506;x+=.73)assert.equal(panCoverage(x,y),original(x,y));
console.log('Pan coverage optimization matches original fractional mask samples exactly.');
