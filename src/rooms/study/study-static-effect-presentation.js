import {studyStaticEffectAssets} from './study-static-effect-assets.js';
import {studyEffectRegions} from './study-effect-bounds.js';
// The actual contiguous 680–760 painter band, not the whole study room.
export const studyStaticEffectRegion={
 id:'study',spec:studyStaticEffectAssets,fixedIds:new Set(['crystal-cabinet']),
 controllerFor:el=>el.authoredEffectController,regionsFor:studyEffectRegions
};
