import fs from "node:fs";import crypto from "node:crypto";import {execFileSync} from "node:child_process";
const m=JSON.parse(fs.readFileSync("source-lock.json","utf8"));
for(const [p,h] of Object.entries(m)){const b=fs.readFileSync(p);const d=crypto.createHash("sha1").update(Buffer.from("blob "+b.length+"\0")).update(b).digest("hex");if(d!==h)throw Error(p+" source bytes differ");}
const lock=JSON.parse(fs.readFileSync("package-lock.json","utf8"));if(lock.packages["node_modules/pixi.js"].version!=="8.24.0"||lock.packages["node_modules/pixi.js"].integrity!=="sha512-7RiwAqZAtePa9t52rQkeP/thD6uvfo+mN3/ysJAdTvfYmYhB9Oe7DtDrQ0CZrM03j4dVUC5UbI2VBtGFY1potw==")throw Error("wrong Pixi version/integrity");
console.log("Exact source blobs and dependency lock verified");
