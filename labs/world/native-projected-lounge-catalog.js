// Optional immutable catalog, not four active targets. Original source
// callbacks and per-actor certified bounds unchanged; group metadata only.
import {createProjectedCatSpecs} from "./native-projected-cat.js";
import {createProjectedMugSpecs} from "./native-projected-mug.js";
export const COMBINED_PROJECTED_LOUNGE_LIMITS=Object.freeze({maxCatalogTargets:4});
export function createCombinedProjectedLoungeSpecs(){
 const group=(specs,exclusiveGroup)=>Object.fromEntries(Object.entries(specs).map(([k,s])=>[k,Object.freeze({...s,exclusiveGroup})]));
 return Object.freeze({...group(createProjectedCatSpecs(),"cat"),...group(createProjectedMugSpecs(),"mug")});
}
