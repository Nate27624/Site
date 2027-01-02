import assert from "node:assert/strict";
import fs from "node:fs";
import crypto from "node:crypto";
import {verifyRackMapPair} from "../labs/world/native-server-rack-source.js";
import {makeStudyBooksMap} from "../labs/world/native-study-books-room.js";
import {verifyWorkshopMapPair} from "../labs/world/native-workshop-display-scope-room.js";
import {makeVaultDishMap,assertVaultDishMap} from "../labs/world/native-vault-dish-map.js";
import {verifyCoffeeComposedTableMapPair} from "../labs/world/native-coffee-table-composed-source.js";
const root=process.argv[2],canonicalFile=process.argv[3],read=p=>JSON.parse(fs.readFileSync(p)),hash=b=>crypto.createHash("sha256").update(b).digest("hex");
const receipt=read(root+"/coffee-table-composition-receipt.json");
for(const row of [receipt.plate,receipt.map]){const b=fs.readFileSync(root+"/"+row.destination);assert.equal(b.length,row.bytes);assert.equal(hash(b),row.sha256);}
const canonical=read(canonicalFile),rack=read("labs/world/art/optional-server-rack/world.json"),map=read(root+"/"+receipt.map.destination);
assert.equal(hash(fs.readFileSync(canonicalFile)),"2e0d8ef969e028270e086a205462d98bf7541941ad2d9bb51c793958a4786aa0");
const rackProof=verifyRackMapPair(canonical,rack);assert(rackProof.sourceOnly&&rackProof.newSlots===61&&rackProof.oldSlots===60&&rackProof.slot.id==="server-rack");
const old=verifyCoffeeComposedTableMapPair(rack,map,receipt,{makeStudyBooksMap,verifyWorkshopMapPair});
const previous=fs.readFileSync(process.argv[4]);assert.equal(hash(previous),"3385a2965a16fd751eefeb93563ba3eff0c2399fe4e7dfbb145d3e1418efae73");assert.deepEqual(old,JSON.parse(previous));
assert.equal(assertVaultDishMap(makeVaultDishMap(old)),true);
const path="test/study-workshop-variant/";
for(const row of old.workshopDisplayScopeMotion.rows)for(const [kind,suff] of [["hit","-hit.bin"],["post","-post.rgba"]]){const b=fs.readFileSync(root+"/"+path+row.id+suff);assert.equal(hash(b),row[kind].sha256);assert.equal(b.length,row[kind].bytes);}
assert.equal(hash(fs.readFileSync(root+"/"+path+"study-source.png")),"85b15169e8890fe03782565399982f7868b2cb7f6693944fbb46c876e5318db6");
assert.throws(()=>verifyCoffeeComposedTableMapPair(rack,map,{...receipt,plate:{...receipt.plate,sha256:"0".repeat(64)}},{makeStudyBooksMap,verifyWorkshopMapPair}));
console.log("Exact canonical rack, study/workshop, coffee map reversal and vault/dish source proof; selected final plate and hit/post bytes verified.");
