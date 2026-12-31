import {extraFixedBodyRegions} from './extra-fixed-body-regions.js';
import {terraceViewportAtlasRegion} from "../../rooms/architecture/terrace-viewport-atlas.js";
import {studyViewportAtlasRegion} from "../../rooms/study/study-viewport-atlas.js";
import {workshopViewportAtlasRegion} from "../../rooms/workshop/workshop-viewport-atlas.js";
import {runtimeOptions} from '../../app/runtime-options.js';
import {sceneV2Profile} from './scene-v2/profile.js';
import {libraryStaticEffectRegion} from '../../rooms/library/library-static-effect-presentation.js';
import {greenhouseStaticEffectRegion} from '../../rooms/greenhouse/greenhouse-static-effect-presentation.js';
import {installStaticEffectRooms} from './static-effect-rooms.js';
import {workshopStaticEffectRegion} from '../../rooms/workshop/workshop-static-effect-presentation.js';
import {studyStaticEffectRegion} from '../../rooms/study/study-static-effect-presentation.js';
// The scene owns the implementation composition; individual rooms never
// import one another or create independent scheduling processes.
export function installSceneStaticEffects(stage){
 const descriptors=["static-atlas-world","static-atlas-direct","static-atlas-early-world"].includes(runtimeOptions.measure)?[libraryStaticEffectRegion,greenhouseStaticEffectRegion,studyViewportAtlasRegion,terraceViewportAtlasRegion,workshopViewportAtlasRegion]:["static-atlas","static-atlas-direct-pair","static-atlas-early"].includes(runtimeOptions.measure)?[libraryStaticEffectRegion,greenhouseStaticEffectRegion]:[workshopStaticEffectRegion,studyStaticEffectRegion];
 if(runtimeOptions.measure==='static-atlas-early-world'&&(runtimeOptions.debug==='extra-fixed-art'||sceneV2Profile(runtimeOptions.batch)?.staticCandidate))descriptors.unshift(...extraFixedBodyRegions.filter(r=>!sceneV2Profile(runtimeOptions.batch)?.platformSafeStatic||r.id!=='mailBase'));
 installStaticEffectRooms(stage,descriptors);
}
