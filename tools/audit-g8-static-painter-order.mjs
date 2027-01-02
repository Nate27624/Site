// Exact current runtime source-map derivation, read only.
import {readFileSync} from "node:fs";import path from "node:path";import {pathToFileURL} from "node:url";
const root=path.resolve(process.argv[2]),stage=path.resolve(process.argv[3]);const mod=n=>import(pathToFileURL(path.join(root,"labs/world",n)));const read=p=>JSON.parse(readFileSync(path.join(stage,p),"utf8"));
const {verifyRackMapPair}=await mod("native-server-rack-source.js");
const {COFFEE_COMPOSED_TABLE_MAP_ROW,COFFEE_COMPOSED_RECEIPT,verifyCoffeeComposedTableMapPair}=await mod("native-coffee-table-composed-source.js");
const {GEAR_MAP_ROW,verifyGearMapPair,makeRuntimeGearMap}=await mod("native-original-lab-gear.js");
const {makeStudyBooksMap}=await mod("native-study-books-room.js");
const {verifyWorkshopMapPair}=await mod("native-workshop-display-scope-room.js");
const {makeStarBeamMap}=await mod("native-star-beam-room.js");const {makeVaultDishMap}=await mod("native-vault-dish-map.js");
const {makeStarProjectorMap}=await mod("native-star-projector-room.js");const {withCabinetDrawerMap}=await mod("native-cabinet-drawers.js");
const {makeStarDialMap}=await mod("native-star-dial-room.js");const {makeSakuraMap}=await mod("native-sakura-isle-room.js");
const canonical=read("test/world.json"),rack=read("test/rack-variant/world.json");verifyRackMapPair(canonical,rack);
const coffee=read(COFFEE_COMPOSED_TABLE_MAP_ROW.destination),gear=read(GEAR_MAP_ROW.destination);verifyGearMapPair(coffee,gear);
const base=makeStarBeamMap(verifyCoffeeComposedTableMapPair(rack,coffee,COFFEE_COMPOSED_RECEIPT,{makeStudyBooksMap,verifyWorkshopMapPair}));
const world=makeSakuraMap(makeStarDialMap(makeRuntimeGearMap(withCabinetDrawerMap(makeStarProjectorMap(makeVaultDishMap(base))),gear)));
const groups={};for(const [band,slots] of Object.entries(world.painterBands)){let a=[],runs=[];for(const slot of slots){if(slot.plate)a.push(slot.plate);else{if(a.length)runs.push(a);a=[];}}if(a.length)runs.push(a);groups[band]=runs;}
const plates=Object.fromEntries(world.layers.filter(x=>x[0]!=="player").map(x=>[x[0],{layer:x,box:world.boxes[x[0]]}]));
console.log(JSON.stringify({groups,plates,bands:world.painterBands,staticMerge:world.staticMerge,rootGrid:world.step},null,0));
