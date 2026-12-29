import assert from "node:assert/strict";
import {spriteHit} from "../labs/world/sprite-hit.js";
const m=new Uint8Array(58*30);
m[24*58+49]=m[24*58+50]=1;
const box=[429,365,57.984375,30];
assert(spriteHit(m,[58,30],box,[479,389],.9176334));
// The actual integer coordinate from Chrome at the laptop-equivalent size.
assert(spriteHit(m,[58,30],box,[478.7469768,388.6823279],.514869));
assert(spriteHit(m,[58,30],box,[479.1125158,388.352718],.9176334));
assert(!spriteHit(m,[58,30],box,[475,385],.9176334));
assert(!spriteHit(m,[58,30],box,[420,370],.514869));
console.log("Native alpha silhouette with bounded CSS pointer quantization: PASS");
