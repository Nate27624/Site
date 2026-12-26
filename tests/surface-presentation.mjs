import assert from 'node:assert/strict';
import {retiredPresentationMode,createSurfacePresentation} from '../src/engine/render/surface-presentation.js';
const stage={dataset:{}};
const native=createSurfacePresentation({stage,batch:null,surface:null});
assert.deepEqual(stage.dataset,{surfacePresentation:'native'});
for(const batch of ['1','2','live','live-dirty','live-screen','gpu-screen','gpu-snap','dom']){
 assert.equal(retiredPresentationMode(batch,'bitmap'),'batch='+batch);
 assert.equal(createSurfacePresentation({stage,batch,surface:'bitmap'}),native);
 assert.deepEqual(stage.dataset,{surfacePresentation:'native',retiredPresentation:'batch='+batch});
}
for(const surface of ['image','bitmap']){
 assert.equal(createSurfacePresentation({stage,batch:null,surface}),native);
 assert.deepEqual(stage.dataset,{surfacePresentation:'native',retiredPresentation:'surface='+surface});
}
assert.equal(createSurfacePresentation({stage,batch:'0',surface:'invalid'}),native);
assert.deepEqual(stage.dataset,{surfacePresentation:'native'});
assert.doesNotThrow(()=>{native.beforeHide();native.beforePaint();native.update()});
console.log('Historical comparison URLs report the retired renderer and use one native backend.');
