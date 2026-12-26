import assert from "node:assert/strict";
import {readFileSync} from "node:fs";
import {createHash} from "node:crypto";

// The approved accent atlas was formerly embedded inside the room renderer.
// Moving it to a separately cached file must not rescale or recompress it.
const atlas=readFileSync(new URL("../assets/layered/accent-atlas.webp",import.meta.url));
assert.equal(atlas.length,450722);
assert.equal(createHash("sha256").update(atlas).digest("hex"),
  "f5330f13a577c13fe7fc22ce17226c49d07456efd6320d8b47291fc850a8bfa6");
console.log("External accent atlas matches the original embedded image byte-for-byte.");
