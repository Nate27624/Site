// Isolated physical catalog only. The existing six literal source output
// descriptors remain unchanged; one bounded resource may sample two planes
// in the original painter slots. No auto-selection, no release qualification.
import {createProjectedCatSpecs} from "./native-projected-cat.js";
import {createProjectedMugSpecs} from "./native-projected-mug.js";
import {createProjectedActorOwner,PROJECTED_TARGET_LIMITS} from "./native-projected-actor-owner.js";
const F=Object.freeze;
const spec=(v,w,h)=>!!v&&Object.isFrozen(v)&&v.maxWorldWidth===w&&v.maxWorldHeight===h&&v.apron===2&&typeof v.bounds==="function"&&typeof v.signature==="function"&&typeof v.paint==="function";
export const PROJECTED_LOUNGE_PAIR_CAP="projected-authored-paired-gestures";
export const PAIRED_LOUNGE_LIMITS=F({...PROJECTED_TARGET_LIMITS,maxCatalogTargets:4});
export function createProjectedLoungePairCatalog(wii){
 const cat=createProjectedCatSpecs(),mug=createProjectedMugSpecs();
 const arm=cat["cat-pet-arm"],glove=cat["cat-pet-glove-heart"],ma=mug["mug-sip-arm"],mg=mug["mug-sip-glove"];
 if(!Object.isFrozen(wii)||!spec(wii["wii-crt"],55,50)||!spec(wii["wii-props"],40,40)||!spec(arm,64,64)||!spec(glove,44,44)||!spec(ma,32,48)||!spec(mg,12,12))throw Error("HOLD exact paired source catalog");
 // Isolated source-derived vertical arm bound only: actual original pet
 // x406..507, seated y374..415, source control/brush/stroke hull height<38.45.
 // Existing individual/default cat target retains64x64. Browser visual HOLD.
 return F({"wii-crt":wii["wii-crt"],"wii-props":wii["wii-props"],
  "cat-pair":F({planes:F({"cat-pet-arm":F({...arm,maxWorldHeight:40}),"cat-pet-glove-heart":glove})}),
  "mug-pair":F({planes:F({"mug-sip-arm":ma,"mug-sip-glove":mg})})});
}
// Explicit experimental factory injection; callers must opt into the
// physical catalog and one existing ordered GPU owner. No default changes.
export function createProjectedLoungePairOwner(gl,catalog,options={}){
 const limits={...PAIRED_LOUNGE_LIMITS,...options.limits};
 if(limits.maxCatalogTargets!==4)throw Error("HOLD paired source catalog budget");
 return createProjectedActorOwner(gl,catalog,{...options,limits,pairedLounge:true});
}
