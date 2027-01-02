// Source-only reverse proof. Runtime callers must pin receipt rows first;
// hash validation of actual bytes is a separate I/O boundary.
import {assertComposedTableSeal,verifyComposedTableMapPair,COMPOSED_TABLE_PLATE_ROW} from "./native-study-workshop-table.js";
const group=m=>m?.staticMerge?.groups?.find(g=>g.name==="table-consolidated-2");
const eq=(a,b)=>JSON.stringify(a)===JSON.stringify(b),need=(v,m)=>{if(!v)throw Error("Coffee table composed source: "+m);};
export function reverseCoffeeTableMap(map,receipt){
 const g=group(map),s=g?.nativeCoffeeTableLight;
 need(receipt?.plate?.destination===COMPOSED_TABLE_PLATE_ROW.destination&&receipt.plate.sha256===g?.sha256&&eq(s,receipt.seal),"exact selected final plate and provenance");
 need(s?.parentSha256===COMPOSED_TABLE_PLATE_ROW.sha256&&s.rackParentSha256==="2249e092ca03b3de40c211508702c6f277846f5b69393fd2e7d59d6d130fa46c"&&s.standaloneSha256==="f2d228f391664752c0da48e8225993d8dfd3b97333e6eddbc8a9c7787d62bf98"&&s.captureRun===53242547321&&eq(s.support,[557,465,740,565])&&s.overlap===0&&s.changed>0,"original disjoint coffee source seal");
 const old=structuredClone(map),r=group(old);delete r.nativeCoffeeTableLight;r.sha256=COMPOSED_TABLE_PLATE_ROW.sha256;
 assertComposedTableSeal(old);return old;
}
export function verifyCoffeeComposedTableMapPair(rack,map,receipt,validators){
 const old=reverseCoffeeTableMap(map,receipt);need(verifyComposedTableMapPair(rack,old,validators)===true,"original study/workshop reverse proofs");return old;
}
