import assert from "node:assert/strict";
import fs from "node:fs";
const {createGpuLibrarySystem:old}=await import("../base/labs/world/gpu-library-provider.js");
const {createGpuLibrarySystem:next}=await import("../patch/labs/world/gpu-library-provider.js");
const map=JSON.parse(fs.readFileSync("patch/labs/world/art/optional-server-rack/world.json","utf8"));
const a=old(map,{pathHit:()=>true,onlySelectedControllers:true});
const b=next(map,{pathHit:()=>true,onlySelectedControllers:true,deferLibraryPaint:true});
let recorded=0,active=0,hovered=0;
for(let i=0;i<840;i++){
 const t=i/60,wall=1798850000000+i*1000/60,reduced=i>=500&&i<560;
 const p=i%137<56?[568,229]:i%137<108?[606,252]:[700,470];
 a.pointer(...p);b.pointer(...p);
 if([4,17,29,120,145,173,240,480,510,570,594,720].includes(i))assert.equal(a.action("observatory-library",t,reduced),b.action("observatory-library",t,reduced));
 if([7,33,200,399,590,750].includes(i))assert.equal(a.action("open-journal",t,reduced),b.action("open-journal",t,reduced));
 const f=a.advance(i,t,wall,reduced);b.advanceState(i,t,wall,reduced);
 if(i%3===2||i===839){
  const g=b.recordCurrent();assert.deepEqual(g,f,"Exact original final paint and shelf reversal state "+i);
  recorded++;if(f.state.liveShelves.size)active++;if(f.state.journalActive)hovered++;
 }
}
assert.equal(recorded,280);assert(active>60&&hovered>20);
console.log(JSON.stringify({simSteps:840,recorded,activeShelves:active,activeJournal:hovered,exact:true}));
