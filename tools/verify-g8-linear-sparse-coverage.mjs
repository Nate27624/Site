import fs from "node:fs";
import path from "node:path";
import {pathToFileURL} from "node:url";
const [repo,mapPath]=process.argv.slice(2);
const {createLinearSparsePlatePlan}=await import(pathToFileURL(path.resolve(repo,"labs/world/native-linear-sparse-plates.js")));
const {NATIVE_PLATES}=await import(pathToFileURL(path.resolve(repo,"labs/world/native-asset-contract.js")));
const map=JSON.parse(fs.readFileSync(mapPath,"utf8"));const rows=NATIVE_PLATES.map(id=>{const [_,l,t,r,b]=map.layers.find(x=>x[0]===id);return {id,rect:[l/1.5-28,t/1.5-53,(r-l)/1.5,(b-t)/1.5],sizes:[r-l,b-t],support:map.alphaSupport?.[id]};});
const p=createLinearSparsePlatePlan({mode:"linear",rows});if(p.stats.sourcePixelReduction/p.stats.fullSourcePixels<0.2||p.stats.splitPlates<3)throw Error("Insufficient actual source support saving");
process.stdout.write(JSON.stringify({stats:p.stats,rows:p.rows},null,2));
