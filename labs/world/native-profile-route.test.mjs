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
// Evaluate only the exact side-effect-free flag declarations, not application boot.
// Normal physical query may opt in; software gates remain diagnostic+loopback.
const params=entry.match(/const qp=new URLSearchParams\(location.search\)[^\n]*;/)[0];
const profileFlags=entry.match(/const profileEnabled=[^,]*,/)[0].slice(0,-1)+";";
const diagnosticFlags=entry.match(/const bootDiagnostic=[^\n]+;\nconst streamEnabled=[^\n]+;\nconst bootMetricsEnabled=[^\n]+;/)[0];
const flags=Function("location",params+profileFlags+diagnosticFlags+"return {soft,profileEnabled,bootDiagnostic,streamEnabled,bootMetricsEnabled};");
const check=(hostname,search,expected)=>assert.deepEqual(flags({hostname,search}),expected);
check("example.test","?decodeStrategy=stream",{soft:false,profileEnabled:false,bootDiagnostic:false,streamEnabled:false,bootMetricsEnabled:false});
check("example.test","?profile=1&decodeStrategy=stream&softwareCorrectness=1",{soft:false,profileEnabled:true,bootDiagnostic:false,streamEnabled:true,bootMetricsEnabled:true});
check("example.test","?profile=1",{soft:false,profileEnabled:true,bootDiagnostic:false,streamEnabled:false,bootMetricsEnabled:true});
check("127.0.0.1","?bootDiagnostic=1&decodeStrategy=stream",{soft:false,profileEnabled:false,bootDiagnostic:false,streamEnabled:false,bootMetricsEnabled:false});
check("127.0.0.1","?uiFixture=1&decodeStrategy=stream&softwareCorrectness=1",{soft:true,profileEnabled:false,bootDiagnostic:false,streamEnabled:false,bootMetricsEnabled:false});
check("127.0.0.1","?uiFixture=1&bootDiagnostic=1&decodeStrategy=stream&softwareCorrectness=1",{soft:true,profileEnabled:false,bootDiagnostic:true,streamEnabled:true,bootMetricsEnabled:true});
check("example.test","?uiFixture=1&bootDiagnostic=1&decodeStrategy=stream&softwareCorrectness=1",{soft:false,profileEnabled:false,bootDiagnostic:false,streamEnabled:false,bootMetricsEnabled:false});
assert.match(entry,/\.\.\.\(streamEnabled\?\{decodeStrategy:"stream"\}:\{\}\)/);
assert.match(entry,/\.\.\.\(deferTextureUploads\?\{deferTextureUploads:true\}:\{\}\)/);
console.log("PASS streaming opt-in gates: strict normal hardware, local explicit boot diagnostic, eager defaults");
