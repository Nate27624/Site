import assert from 'node:assert/strict';
import {createPondGlintBatch,glintOpacityBin,glintOpacity} from '../labs/world/pond-glint-batch.js';
import {forEachPondGlint} from '../src/rooms/pond/pond-surface-motion.js';
const f=createPondGlintBatch();
for(let t=0;t<120;t+=.137){
 let strokes=0,segments=[],x,y;
 const g={beginPath(){},moveTo(a,b){x=a;y=b},lineTo(a,b){segments.push([x,y,a,b])},stroke(){strokes++}};
 f(g,t);assert(strokes<=16);assert.equal(segments.length,76);
 const reference=[];forEachPondGlint(t,(x,y,a,b,alpha)=>{assert(Math.abs(alpha-glintOpacity(glintOpacityBin(alpha)))<=.00900000001);reference.push([x,y,a,b]);});
 assert.deepEqual(segments.sort(),reference.sort());
}
console.log('All exact native glint segments; <=16 strokes, <=.009 alpha error PASS');
