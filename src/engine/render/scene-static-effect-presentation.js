import {installStaticEffectRooms} from './static-effect-rooms.js';
import {workshopStaticEffectRegion} from '../../rooms/workshop/workshop-static-effect-presentation.js';
import {studyStaticEffectRegion} from '../../rooms/study/study-static-effect-presentation.js';
// The scene owns the implementation composition; individual rooms never
// import one another or create independent scheduling processes.
export function installSceneStaticEffects(stage){
 installStaticEffectRooms(stage,[workshopStaticEffectRegion,studyStaticEffectRegion]);
}
