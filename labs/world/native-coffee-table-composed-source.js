// Source-only reverse proof. Runtime callers must pin receipt rows first;
// hash validation of actual bytes is a separate I/O boundary.
import {assertComposedTableSeal,verifyComposedTableMapPair,COMPOSED_TABLE_PLATE_ROW} from "./native-study-workshop-table.js";
export const COFFEE_COMPOSED_TABLE_PLATE_ROW=Object.freeze({destination:"test/study-workshop-variant/table-consolidated-2.webp",sha256:"ec6f9428859762dbae427d9f25b25750de8d1fdaadd802b47acb527d92116cce",bytes:571782,dimensions:Object.freeze([1793,957])});
export const COFFEE_COMPOSED_TABLE_MAP_ROW=Object.freeze({destination:"test/study-workshop-variant/world.json",sha256:"6fa2cac56ecfff138d78080450cffbe350a1656b089e08f49d810cf72edb766e",bytes:135870});
export const COFFEE_COMPOSED_RECEIPT=Object.freeze({plate:COFFEE_COMPOSED_TABLE_PLATE_ROW,map:COFFEE_COMPOSED_TABLE_MAP_ROW,seal:Object.freeze({sourceCommit:"465a3e0416a4e32a55339a77a1b290f27d6ffcc1",captureRun:53242547321,parentSha256:"2b8de19c588235db6b7c07c5fb0048938c26fbd21630926723efa9af71736450",rackParentSha256:"2249e092ca03b3de40c211508702c6f277846f5b69393fd2e7d59d6d130fa46c",standaloneSha256:"f2d228f391664752c0da48e8225993d8dfd3b97333e6eddbc8a9c7787d62bf98",support:Object.freeze([557,465,740,565]),changed:7094,overlap:0,decodedSha256:"dc3ee3385627ae9c9bffdc9ddea2cac4d65ef69c2e1f8420ef54094c4601768c"})});
const group=m=>m?.staticMerge?.groups?.find(g=>g.name==="table-consolidated-2");
const eq=(a,b)=>JSON.stringify(a)===JSON.stringify(b),need=(v,m)=>{if(!v)throw Error("Coffee table composed source: "+m);};
export function reverseCoffeeTableMap(map,receipt){
 const g=group(map),s=g?.nativeCoffeeTableLight;
 need(receipt?.plate?.destination===COFFEE_COMPOSED_TABLE_PLATE_ROW.destination&&receipt.plate.sha256===COFFEE_COMPOSED_TABLE_PLATE_ROW.sha256&&receipt.plate.bytes===COFFEE_COMPOSED_TABLE_PLATE_ROW.bytes&&eq(receipt.plate.dimensions,COFFEE_COMPOSED_TABLE_PLATE_ROW.dimensions)&&receipt.map.sha256===COFFEE_COMPOSED_TABLE_MAP_ROW.sha256&&receipt.map.bytes===COFFEE_COMPOSED_TABLE_MAP_ROW.bytes&&receipt.plate.sha256===g?.sha256&&eq(s,receipt.seal),"exact selected final plate and provenance");
 need(s?.parentSha256===COMPOSED_TABLE_PLATE_ROW.sha256&&s.rackParentSha256==="2249e092ca03b3de40c211508702c6f277846f5b69393fd2e7d59d6d130fa46c"&&s.standaloneSha256==="f2d228f391664752c0da48e8225993d8dfd3b97333e6eddbc8a9c7787d62bf98"&&s.captureRun===53242547321&&eq(s.support,[557,465,740,565])&&s.overlap===0&&s.changed===7094&&s.decodedSha256==="dc3ee3385627ae9c9bffdc9ddea2cac4d65ef69c2e1f8420ef54094c4601768c","original disjoint coffee source seal");
 const old=structuredClone(map),r=group(old);delete r.nativeCoffeeTableLight;r.sha256=COMPOSED_TABLE_PLATE_ROW.sha256;
 assertComposedTableSeal(old);return old;
}
export function verifyCoffeeComposedTableMapPair(rack,map,receipt,validators){
 const old=reverseCoffeeTableMap(map,receipt);need(verifyComposedTableMapPair(rack,old,validators)===true,"original study/workshop reverse proofs");return old;
}
