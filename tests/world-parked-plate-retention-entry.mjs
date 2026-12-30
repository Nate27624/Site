import {execFileSync} from "node:child_process";
import {fileURLToPath} from "node:url";
const test=fileURLToPath(new URL("./world-static-render-plan.mjs",import.meta.url));
execFileSync(process.execPath,[test],{env:{...process.env,WORLD_PARKED_PLATE_TEST:"1"},stdio:"inherit"});
