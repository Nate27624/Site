import assert from "node:assert/strict";
import {portalRegistration,portalFrame,portalPull,createPortalPainter,PORTAL_SUPPORT} from "../labs/world/portal-vortex.js";
const frozen={
  captureMembers:[{id:"kitchen-sprites",originalBand:"base"}],
  painterBands:{base:[{plate:"base-consolidated-0"}]},
  clock:{rootFilter:"none",box:[520.9375,225.34375,19.75,26.703125]}
};
const registration=portalRegistration(frozen);
assert.ok(registration);assert.equal(portalRegistration({}),null);
assert.equal(portalRegistration({...frozen,clock:{...frozen.clock,box:[0,0,19.75,26.7]}}),null);
assert.ok(registration.box[2]*registration.box[3]<9000);
assert.equal(portalFrame(1.04,false),31/30);
assert.equal(portalFrame(4,true),0);
assert.equal(portalPull(-1),0);assert.equal(portalPull(1),1);assert.equal(portalPull(2),0);
const grad={addColorStop(){}},mock=new Proxy({createRadialGradient:()=>grad},{get:(o,k)=>o[k]??(()=>{})});
let paints=0;globalThis.Path2D=class {};
globalThis.document={createElement:()=>({getContext:()=>mock})};
const p=createPortalPainter(registration),g={drawImage:()=>paints++};
p.paint(g,0);p.paint(g,0);assert.equal(p.snapshot().paints,1);
p.paint(g,1/30);assert.equal(p.snapshot().paints,2);
p.paint(g,1/30,.5);assert.equal(p.snapshot().paints,3);
assert.equal(paints,4);assert.equal(p.snapshot().pixels,PORTAL_SUPPORT[2]*PORTAL_SUPPORT[3]);
console.log("Portal registration, 30Hz time, reduced motion, scratch budget and draw reuse passed");
