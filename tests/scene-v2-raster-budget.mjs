import assert from 'node:assert/strict';
import {boundedWorldRaster} from '../src/engine/render/scene-v2/profile.js';
for(const [w,h] of [[1536,791],[768,1024],[390,844],[320,640],[2560,1080],[3440,1440],[800,800],[1024,768]]){
 const out=boundedWorldRaster(800,w,h);
 assert.ok(out.width<=Math.min(w,800),JSON.stringify(out));
 assert.ok(out.width*out.height<=360000,JSON.stringify(out));
 assert.ok(Math.abs(out.height-out.width*h/w)<=1,JSON.stringify(out));
}
assert.deepEqual(boundedWorldRaster(800,1536,791),{width:800,height:412});
assert.deepEqual(boundedWorldRaster(800,390,844),{width:390,height:844});
console.log('Bounded world raster preserves desktop and prevents portrait pixel-area inflation.');
