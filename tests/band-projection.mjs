import assert from 'node:assert/strict';
import {deviceGrid,snapWorldBand} from '../src/engine/render/band-projection.js';
for(const [dpr,css,pixels] of [[1,1,1],[1.25,4,5],[1.5,2,3],[2,1,2],[2.5,2,5],[3,1,3],[1.1,10,11],[.75,4,3]]){
 assert.deepEqual(deviceGrid(dpr),{css,pixels});
 const out=snapWorldBand([{left:-14.81,top:2.221,right:100.12,bottom:85.995},{left:80.5,top:40.99,right:170.49,bottom:151.8}],dpr);
 assert(Number.isSafeInteger(out.width)&&Number.isSafeInteger(out.height));
 assert(Math.abs(out.css.left-Math.round(out.css.left))<1e-6);
 for(const b of out.sourceBounds){assert(b[0]>=0&&b[1]>=0&&b[2]<=out.width&&b[3]<=out.height);}
 assert.deepEqual(out.sourceBounds[0],[-15*dpr-out.left,2*dpr-out.top,100*dpr-out.left,86*dpr-out.top]);
}
assert.equal(deviceGrid(Math.PI),null);
assert.equal(snapWorldBand([{left:0,top:0,right:0.4,bottom:1}],2.5),null);
assert.equal(snapWorldBand([{left:0,top:0,right:4,bottom:-1}],2.5),null);
console.log('8 common DPI grids, negative/subpixel source boxes, and unsupported projection fallbacks passed.');
