import assert from 'node:assert/strict';
import {createSceneV2Presentation} from '../src/engine/render/scene-v2/presentation.js';
import {permanentNativePresentation,permanentNativeStage,sceneV2Profile} from '../src/engine/render/scene-v2/profile.js';
// No browser document/context needed for the intentional native selection;
// a mistaken accelerated setup in this unit test would throw.
const stage={dataset:{}};
const p=createSceneV2Presentation({stage,mode:'scene-v2-static-native'});
assert.equal(stage.dataset.sceneV2,'native-static');
assert(permanentNativeStage(stage));
assert.equal(stage.sceneV2Stats().failure,null);
assert.equal(stage.sceneV2Stats().backend,'native');
assert.equal(stage.sceneV2Stats().graphPrepares,0);
assert.equal(stage.sceneV2Stats().earlyProbe.requested,false);
assert(sceneV2Profile('scene-v2-static-native').staticPixelAligned);
assert(!permanentNativePresentation('native-fallback',null));
assert(permanentNativePresentation('native-fallback','context lost'));
p.beforeHide();p.beforePaint();p.update();
console.log('Intentional native static route never initializes a GPU probe or a graph, and keeps terminal fallback distinct.');

const view={dataset:{}};createSceneV2Presentation({stage:view,mode:'scene-v2-static-native-atlas-view'});
assert.equal(view.sceneV2Stats().backend,'native');assert.equal(view.sceneV2Stats().graphPrepares,0);
assert.equal(sceneV2Profile('scene-v2-static-native-atlas-view').nativeAtlasViews,true);
assert.equal(sceneV2Profile('scene-v2-static-native').nativeAtlasViews,undefined);

const {isValidatedStaticSamplingEngine}=await import('../src/engine/render/scene-v2/profile.js');
assert.equal(isValidatedStaticSamplingEngine([{brand:'Chromium',version:'130'},{brand:'Google Chrome'}]),true);
assert.equal(isValidatedStaticSamplingEngine([{brand:'Chromium'},{brand:'Microsoft Edge'}]),true);
for(const b of [undefined,[],[{brand:'Safari'}],[{brand:'Firefox'}],[{brand:'Google Chrome'}],null,{}])assert.equal(isValidatedStaticSamplingEngine(b),false);
assert.equal(sceneV2Profile('scene-v2-static-native-atlas-view').verifiedStaticSampling,true);
