// Source-guard witness for opt-in normal route. Actual browser qualification
// must independently instrument Canvas context and readPixels calls.
import assert from "node:assert/strict";
import {readFileSync} from "node:fs";
const entry=readFileSync(new URL("./native-multi-region-entry.js",import.meta.url),"utf8");
const profile=readFileSync(new URL("./native-entry-profile.js",import.meta.url),"utf8");
assert.match(entry,/diagnostic=manual\|\|realUi/);
assert.match(entry,/profileEnabled=!diagnostic&&qp\.get\("profile"\)==="1"/);
assert.match(entry,/soft=diagnostic&&loopback&&qp\.get\("softwareCorrectness"\)==="1"/);
assert.match(entry,/if\(diagnostic\)oracle=await buildOracle\(map,assembly,manifest\)/);
assert.match(entry,/if\(diagnostic\)targets=makeTargets\(map,assets,includeUi\)/);
assert.match(entry,/if\(ok&&diagnostic&&captureNext\)\{raw=rawPNG\(\)/);
assert.match(entry,/observe:diagnostic\?/);
assert.match(entry,/debugTrace:diagnostic,profile:profileEnabled/);
assert.match(entry,/if\(diagnostic\)window\.__MULTI=Object\.freeze/);
assert.match(entry,/if\(profileEnabled\)\{[\s\S]*entryBoot\.submitted\(first\.firstSubmissionAtMs\)/);
assert.match(entry,/disposeProfileExport=mountNativeProfileExport\(document,readProfile\)/);
assert.doesNotMatch(profile,/requestAnimationFrame|getContext\(|readPixels\(|createImageBitmap/);
assert.match(profile,/if\(!e\.isTrusted\)return/);
console.log("PASS source guards: normal explicit profile excludes diagnostic source oracle/capture, software bypass still fixture-only, no profile utility RAF/context/readback");
