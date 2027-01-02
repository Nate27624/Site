// Derive only the two disjoint original base restorations from the already
// independently verified exact composed table map. No replacement map bytes
// or unverified art paths. Reverse the declared edits to the enhanced65 source.
import {assertComposedTableSeal} from "./native-study-workshop-table.js";
import {VAULT_ID,VAULT_PARENT,VAULT_CLEAN,VAULT_BYTES,VAULT_DEST,makeStudyVaultMap} from "./native-study-vault-room.js";
import {DISH_SOURCE,DISH_ASSET,withOriginalDishMap,isOriginalDishMap} from "./native-original-dish-cels.js";
const F=Object.freeze,eq=(a,b)=>JSON.stringify(a)===JSON.stringify(b),need=(v,m)=>{if(!v)throw Error("Vault/dish composed base: "+m);};
export const VAULT_DISH_SUFFIX="-study-vault-dish-cels";
export const VAULT_BASE_ROW=F({destination:"test/vault-variant/base-consolidated-0.webp",bytes:2191744,sha256:"eae4188dada1168c26fc2d07fb853931884d7841ab6a834656a1b2158ef20f51",dimensions:F([1997,1240])});
export const VAULT_PATCH=F({destination:"test/vault-variant/vault-clean-patch.png",bytes:28770,sha256:"c57c4fd76a3cc803f686d291a39425e62a4eac136c9ed975fea40bf9eb6d654e",dimensions:F([111,212])});
const support=F([1800,528,1911,740]);
const intersects=(a,b)=>a[0]<b[2]&&a[2]>b[0]&&a[1]<b[3]&&a[3]>b[1];
const group=map=>map?.staticMerge?.groups?.find(g=>g.name==="base-consolidated-0");
const freezeDeep=x=>{if(x&&typeof x==="object"&&!Object.isFrozen(x)){for(const v of Object.values(x))freezeDeep(v);F(x);}return x;};
export function assertVaultDishMap(map){
 assertComposedTableSeal(map);need(map.starBeamMotion?.cleanPlateSha256==="e1afd64cb00001709b7a9ff307a1b4fb0b26aa63bc3197a7d6896dfc9fad4aed","exact selected beam source");need(VAULT_BASE_ROW.destination===VAULT_DEST&&VAULT_BASE_ROW.bytes===VAULT_BYTES&&VAULT_BASE_ROW.sha256===VAULT_CLEAN,"exact source contract");
 const g=group(map),m=map.studyVaultMotion,s=map.painterBands?.base;
 const crop=DISH_SOURCE.deviceCrop.map((v,i)=>v-(i%2?22:61));
 need(isOriginalDishMap(map)&&map.dishMotion===DISH_ASSET.sha256&&g?.sha256===VAULT_PARENT&&m?.cleanPlateSha256===VAULT_CLEAN&&m?.parentPlateSha256===VAULT_PARENT&&eq(m?.cleanPlateRect,support)&&eq(g.nativeStudyVault?.support,support)&&g.nativeStudyVault?.affectedPixels===18628&&s?.at(-1)?.effect===VAULT_ID&&!intersects(crop,support),"exact disjoint source registration and clean base");
 return true;
}
export function makeVaultDishMap(composed){
 assertComposedTableSeal(composed);need(composed.starBeamMotion?.cleanPlateSha256==="e1afd64cb00001709b7a9ff307a1b4fb0b26aa63bc3197a7d6896dfc9fad4aed","exact selected beam predecessor");
 need(group(composed)?.sha256===VAULT_PARENT&&!composed.studyVaultMotion&&!composed.dishMotion,"exact enhanced65 predecessor");
 const active=makeStudyVaultMap(composed);group(active).sha256=VAULT_PARENT;
 const result=withOriginalDishMap(freezeDeep(active));
 assertVaultDishMap(result);
 const before=structuredClone(result),g=group(before);
 delete before.studyVaultMotion;delete before.dishMotion;delete before.boxes[VAULT_ID];
 const slots=before.painterBands.base,rows=before.effectSources;
 need(eq(slots.pop(),{effect:VAULT_ID})&&rows.at(-1)?.nativeSmallMotion===VAULT_ID,"only appended vault source slot");
 rows.pop();g.sha256=VAULT_PARENT;delete g.nativeStudyVault;
 need(eq(before,composed),"no unrelated enhanced65 map mutation");return result;
}
