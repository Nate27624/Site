import {workshopStaticEffectAssets} from './workshop-static-effect-assets.js';
import {workshopEffectRegions} from './workshop-effect-bounds.js';
// Room descriptor, not a renderer: no independent frame or paint listeners.
export const workshopStaticEffectRegion={
 id:'workshop',spec:workshopStaticEffectAssets,
 fixedIds:new Set(['lab-lining','lab-mat','lab-vials','lab-bin','lab-shadow','lab-drawers','lab-planter']),
 controllerFor:el=>el.workshopEffectController,regionsFor:workshopEffectRegions
};
