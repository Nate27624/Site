import assert from 'node:assert/strict';
import {sharpWorldRaster,sceneV2Profile} from '../src/engine/render/scene-v2/profile.js';
for(const [width,height,dpr] of [[709,775,2],[1536,791,2.5],[1280,720,1],[390,844,3],[3440,1440,2]]){
 const size=sharpWorldRaster(width,height,dpr);
 assert.ok(size.width*size.height<=2500000);
 assert.ok(size.width<=3072&&size.height<=3072);
 assert.ok(Math.abs(size.width/size.height-width/height)<.01);
 assert.ok(size.width<=width*dpr&&size.height<=height*dpr);
 if(width*height*dpr*dpr<=2500000&&width*dpr<=3072&&height*dpr<=3072)assert.deepEqual(size,{width:Math.floor(width*dpr),height:Math.floor(height*dpr)});
}
assert.equal(sceneV2Profile('scene-v2-sharp-gpu').hz,60);
assert.equal(sceneV2Profile('scene-v2-sharp-gpu').allowSoftwareGpu,undefined);
assert.equal(sceneV2Profile('scene-v2-sharp-gpu-lab').allowSoftwareGpu,true);
console.log('Sharp opt-in world preserves device density where feasible; physical area and texture edge bounded.');
