// Usage: node patch-entry.cjs exact-pixi-native-entry-shapes.js > patched-entry.js
const fs=require("fs"),crypto=require("crypto");
let s=fs.readFileSync(process.argv[2],"utf8");
function replace(a,b){if(s.split(a).length!==2)throw Error("entry anchor mismatch "+a);s=s.replace(a,b)}
replace('lr=H&&ne.get("correctnessOnly")==="1",F=', 'lr=H&&ne.get("correctnessOnly")==="1",rawNative=ne.get("backend")==="raw",F=');
replace('async function mr(){if(X.VERSION!=="8.24.0")throw Error("Pinned Pixi version changed");', 'async function mr(){if(X.VERSION!=="8.24.0")throw Error("Pinned Pixi version changed");let rawModule=null,rawPreflight=null;if(rawNative){rawModule=await import("./raw-native-kitchen-backend.mjs");rawPreflight=rawModule.preflightRawKitchen(F,{correctnessOnly:lr,identify:Dt});}');
replace('y={backend:"canvas-reference",correctnessOnly:!0}}else{let x=Object.fromEntries','y={backend:"canvas-reference",correctnessOnly:!0}}else if(rawNative){let rawSizes=Object.fromEntries(Object.entries(me).map(([key,[uri,width,height]])=>[key,[width,height]])),raw=rawModule.createRawKitchenArm(F,s,rawSizes,{preflight:rawPreflight,width:W,height:G,project:hr});u=raw.draw;y=raw.witness;window.__kitchenRawCounters=raw.snapshot}else{let x=Object.fromEntries');
replace('Ft.textContent=Ot?"Canvas reference only":y.physicalCandidate?"PixiJS native GPU \\u2022 guided kitchen slice"','Ft.textContent=Ot?"Canvas reference only":y.physicalCandidate?(rawNative?"Raw WebGL2 native GPU \\u2022 guided kitchen slice":"PixiJS native GPU \\u2022 guided kitchen slice")');

process.stdout.write(s);
