/** Print only exact production-selected asset rows for a pinned original G8 source. */
import {resolve} from "node:path";
import {pathToFileURL} from "node:url";
const root=resolve(process.argv[2]),module=p=>import(pathToFileURL(resolve(root,"labs/world",p)));
const {NATIVE_ASSET_ALIASES}=await module("native-asset-contract.js");
const {SHORE_PINS}=await module("native-shore-raster.js");
const {COMPOSED_STUDY_SOURCE_ROW,composedWorkshopRow}=await module("native-study-workshop-table.js");
const {COFFEE_COMPOSED_TABLE_MAP_ROW,COFFEE_COMPOSED_TABLE_PLATE_ROW}=await module("native-coffee-table-composed-source.js");
const {WORKSHOP_ASSETS}=await module("native-workshop-display-scope-room.js");
const {BEAM_DEST,BEAM_BYTES,BEAM_CLEAN,BEAM_PARENT}=await module("native-star-beam-room.js");
const {DISH_ASSET}=await module("native-original-dish-cels.js");
const {VAULT_PATCH,VAULT_BASE_ROW}=await module("native-vault-dish-map.js");
const {PROJECTOR_DEST,PROJECTOR_BYTES,PROJECTOR_CLEAN,PROJECTOR_CHART}=await module("native-star-projector-room.js");
const {GEAR_MAP_ROW,GEAR_PLATE_ROW,GEAR_ASSETS}=await module("native-original-lab-gear.js");
const {CABINET_ASSET,CABINET_HIT}=await module("native-cabinet-drawers.js");
const {DIAL_CLEAN,DIAL_ASSET}=await module("native-star-dial-room.js");
const {SAKURA_DEST,SAKURA_CLEAN,SAKURA_BYTES,SAKURA_SOURCES}=await module("native-sakura-isle-room.js");
const {IVY_ASSET,IVY_HIT}=await module("native-workshop-ivy.js");
const {OUTER_DEST,OUTER_BYTES,OUTER_CLEAN,OUTER_SOURCES}=await module("native-original-west-isle.js");
const {ROOF_ASSET}=await module("native-observatory-roof-motion.js");
const {THRESHOLD_CEL_ASSETS}=await module("native-portal-threshold-cels.js");
const rows=[
 ...THRESHOLD_CEL_ASSETS.map(a=>({destination:"test/threshold-cels/"+a.name,bytes:a.bytes,sha256:a.sha256,dimensions:a.dimensions})),
 {destination:"test/rack-variant/world.json",bytes:131934,sha256:"47f0def69892a18a932815cbc95a3f87143fb358b96663e7fad74ce8a80bb879"},
 {destination:"test/rack-variant/server-rack-hit.bin",bytes:12573,sha256:"0ccc8b6fba771a7adb901e7aa16b816aaf575a51580c03861337674a8541f140"},
 COMPOSED_STUDY_SOURCE_ROW,COFFEE_COMPOSED_TABLE_MAP_ROW,GEAR_MAP_ROW,GEAR_PLATE_ROW,...Object.values(GEAR_ASSETS),
 ...Object.values(WORKSHOP_ASSETS).map(composedWorkshopRow),
 {destination:PROJECTOR_DEST,bytes:PROJECTOR_BYTES,sha256:PROJECTOR_CLEAN},PROJECTOR_CHART,
 DISH_ASSET,VAULT_PATCH,CABINET_ASSET,CABINET_HIT,DIAL_CLEAN,DIAL_ASSET,IVY_ASSET,IVY_HIT,{destination:SAKURA_DEST,bytes:SAKURA_BYTES,sha256:SAKURA_CLEAN},...SAKURA_SOURCES,{destination:OUTER_DEST,bytes:OUTER_BYTES,sha256:OUTER_CLEAN},...OUTER_SOURCES,ROOF_ASSET,
 ...Object.entries(SHORE_PINS).map(([key,[sha256,w,h]])=>({destination:NATIVE_ASSET_ALIASES[key].path,sha256,dimensions:[w,h]}))
];
const destinations=new Set();
for(const row of rows){if(!row.destination.startsWith("test/")||row.destination.includes("..")||!(/^[a-f0-9]{64}$/.test(row.sha256))||destinations.has(row.destination))throw Error("Unpinned/duplicate production asset "+row.destination);destinations.add(row.destination);}
console.log(JSON.stringify({rows,remove:["test/base-0.webp","test/house-3.webp","test/table-consolidated-2.webp","test/house-consolidated-1.webp","test/base-consolidated-0.webp"],canonicalBeamSha256:BEAM_PARENT,canonicalVaultSha256:"9e59ed9db971ce8520e76303c9c9ef44200d59c557fcadc9f201efb9645af1b3",unusedVaultWhole:VAULT_BASE_ROW.destination},null,2));
