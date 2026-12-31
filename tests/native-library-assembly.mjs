// Exact immutable assembly test: original library controller shares the common
// pointer, clock, depth and UI owner. No browser/RGB/FPS qualification here.
import assert from "node:assert/strict";import fs from "node:fs";import crypto from "node:crypto";
import {createMultiRegionAssembly,MULTI_PROJECTED_CAT_CAPS} from "../labs/world/native-multi-region.js";
import {createNativeWorldRuntime,validateNativeWorldAssembly} from "../labs/world/native-world-runtime.js";
import {createNativeScenePlan} from "../labs/world/native-scene-order.js";
import {NATIVE_ASSET_ALIASES} from "../labs/world/native-asset-contract.js";
import {createNativeMailboxHit,MAIL_MASKS} from "../labs/world/native-mailbox-provider.js";
import {createGpuLibrarySystem,LIBRARY_IDS} from "../labs/world/gpu-library-provider.js";
import {parseNativeClipPath,shelfForegroundClip} from "../labs/world/native-shelf-clip.js";
import {compoundContains} from "../labs/world/gpu-native-stencil-scopes.js";
import {validateScopedCommands} from "../labs/world/gpu-scoped-command-pass.js";
import {prepareDepthOcclusion,activeDepth} from "../labs/world/depth-occlusion.js";
import {spriteHit} from "../labs/world/sprite-hit.js";
const manifest=JSON.parse(fs.readFileSync("labs/world/art/frozen-c75/full-world-manifest.json")),rows=new Map(manifest.files.map(r=>[r.destination,r])),gr="labs/world/art/native-mailbox-glyphs/";
const hash=b=>crypto.createHash("sha256").update(b).digest("hex");
const glyphRaw=fs.readFileSync(gr+"manifest.json");assert.equal(hash(glyphRaw),"6a76ce7f3eb0621ff5360c94af88c9aa3f3e4ceae7a63502fe7edb0ace33615d");const glyphs=JSON.parse(glyphRaw).glyphs;
for(const [k,r] of Object.entries(glyphs)){const b=fs.readFileSync(gr+k+".png");assert.equal(b.length,r.bytes);assert.equal(hash(b),r.sha256);}
const cache=new Map();
function bytes(k){if(cache.has(k))return cache.get(k);const r=rows.get(NATIVE_ASSET_ALIASES[k].path);assert.ok(r,k);const b=fs.readFileSync(r.source);assert.equal(hash(b),r.sha256);const q=new Uint8Array(b);cache.set(k,q);return q;}
const map=JSON.parse(new TextDecoder().decode(bytes("worldMap"))),hitMailbox=createNativeMailboxHit(map,Object.fromEntries(Object.keys(MAIL_MASKS).map(k=>[k,bytes(k+"Hit")])));
const paths=new Map(),pathHit=(d,x,y)=>{let q=paths.get(d);if(!q){q={paths:[{op:"intersect",rule:"nonzero",segments:parseNativeClipPath(d)}]};paths.set(d,q);}return compoundContains(q,[x,y]);};
const core=createMultiRegionAssembly(map,{includeUi:true,includeProjectedCat:true});
assert.equal(core.fixture.slotKeys.length,37);assert.equal(core.fixture.excludedSlotKeys.length,23);assert.equal(core.capabilities,MULTI_PROJECTED_CAT_CAPS);assert.equal(core.maxCommands,640);assert.ok(!core.owners.library);
const west=[565.5,266.5],east=[605.5,257.5],journal=[590.5,292.5],scope=[638.5,228.5],rear=[587.5,271.5],front=[590.5,352.5];
const dep=prepareDepthOcclusion(map.depthOcclusion,bytes("depthBytes"));
assert.ok(activeDepth(dep,rear,1).some(d=>d.id==="lectern"));assert.ok(!activeDepth(dep,front,1).some(d=>d.id==="lectern"));
assert.ok(spriteHit(bytes("scopeHit"),[158,203],map.boxes["brass-scope"],scope,1));
function find(box,pred){const [x,y,w,h]=box;for(let v=y+.5;v<y+h;v++)for(let u=x+.5;u<x+w;u++)if(pred([u,v]))return [u,v];throw Error("No exact hit");}
const mail=find(map.boxes.mailbox,p=>hitMailbox(p,1));
class Doc extends EventTarget{hidden=false;}
async function cohort(reduced){
 const obs=new Map(),ref=createGpuLibrarySystem(map,{pathHit});let refEvents=0,sourceFrames=0,sourceBatches=0,foregroundScopes=0,maxRows=0,depthWitnesses=0;
 for(const [p,id] of [[west,"observatory-library"],[east,"library-east"],[journal,"open-journal"]])assert.equal(ref.hit(...p,1),id);
 const assembly=createMultiRegionAssembly(map,{includeUi:true,includeProjectedCat:true,includeLibrary:true,observe:(id,s,c)=>{
  obs.set(id,{...s,clock:c});if(id!=="library")return;
  const state=s.state;assert.equal(state.revision,c.revision);assert.equal(state.advances,++sourceFrames);
  ref.pointer(...state.pointer);
  if(state.events!==refEvents){assert.equal(state.events,refEvents+1);assert.ok(ref.action(state.target,state.actionAt,c.reduced));refEvents=state.events;}
  const f=ref.advance(c.revision,c.t,c.wallMs,c.reduced);assert.deepEqual(state.shelfState,f.shelfState);assert.equal(state.journalActive,f.state.journalActive);assert.equal(state.journalAge,f.state.journalAge);assert.deepEqual(state.liveShelves,[...f.state.liveShelves]);
  for(const b of f.batches){const row=s.slots["effect:"+b.id];assert.deepEqual(row.commands,b.commands);sourceBatches++;if(row.commands.length){validateScopedCommands(row.commands);maxRows=Math.max(maxRows,row.commands.length);if(b.id!=="open-journal"){assert.deepEqual(row.commands[0].scope.paths,shelfForegroundClip().paths);foregroundScopes++;}}}
 }}),v=validateNativeWorldAssembly(assembly);
 assert.equal(assembly.pointerOwner,"player-room");assert.equal(assembly.fixture.slotKeys.length,40);assert.equal(assembly.fixture.excludedSlotKeys.length,20);assert.equal(assembly.fixture.libraryVisualQualification,"held-strict-rgb");assert.deepEqual(v.routes,["desk","mailbox","cat","lounge-seats","kitchen","orrery","journal","shelves"]);
 assert.deepEqual(createNativeScenePlan(map).filter(s=>assembly.fixture.slotKeys.includes(s.key)).map(s=>s.key),assembly.fixture.slotKeys);
 const textureSizes=Object.fromEntries(assembly.fixture.inputKeys.filter(k=>NATIVE_ASSET_ALIASES[k].kind==="texture").map(k=>[k,NATIVE_ASSET_ALIASES[k].supplemental?glyphs[k].size:rows.get(NATIVE_ASSET_ALIASES[k].path).dimensions]));
 const doc=new Doc(),pending=new Map(),errors=[];let serial=0,time=0,mounts=0,uploads=0,owner=null,uiArgs=null,submits=0,draws=0,modalActions=0,lastCommands=null,motionAt=null,maxCommands=0;
 const assets={plan:{fullWorld:false},textureSizes,json:()=>map,bytes,glyphManifest:k=>glyphs,upload:make=>{uploads++;return make({images:{},sizes:textureSizes,hidden:()=>doc.hidden});}};
 const rt=createNativeWorldRuntime({...assembly,doc,reduced:()=>reduced,registryFactory:()=>({async load(){return assets;},dispose(){}}),backendFactory:()=>({capabilities:assembly.capabilities,draw(cmds){draws++;maxCommands=Math.max(maxCommands,cmds.length);lastCommands=cmds;return true;},dispose(){}}),
 uiFactory(a){mounts++;uiArgs=a;const port=a.pointer.uiPort;return {blocked:()=>!!owner,state:()=>({owner,mailbox:{open:owner==="mailbox",motionAt,openedAt:motionAt}}),hitMailbox:(p,u)=>!owner&&hitMailbox(p,u),activateMailbox(p,u,timestamp){if(owner||!hitMailbox(p,u))return false;const c=a.context();assert.ok(port.release("mailbox",c));owner="mailbox";motionAt=c.clock.t;modalActions++;a.stateChanged();return true;},needsFrame:()=>false,flush(){},notePointer(){},resize(){},afterSubmit(frame){submits++;assert.ok(frame.rooms["player-room"]&&frame.rooms.library);},park(){},dispose(){}};},
 readView:()=>({unit:1,skyScale:1,projection:[1,1,0,0],rects:[[0,0,1344,756]]}),projectPointer:e=>({point:[e.clientX,e.clientY],unit:1}),request(fn){const id=++serial;pending.set(id,fn);return id;},cancel:id=>pending.delete(id),now:()=>time,wallNow:()=>1700000000000+time,debugTrace:true,onError:e=>errors.push(String(e?.stack??e))});
 function tick(n=1){for(let i=0;i<n&&pending.size;i++){assert.equal(pending.size,1);time+=1000/60+.001;const [id,fn]=pending.entries().next().value;pending.delete(id);fn(time);assert.deepEqual(errors,[]);}}
 const evt=(type,p)=>({type,clientX:p[0],clientY:p[1],isTrusted:true,isPrimary:type!=="click",button:0,pointerId:1,pointerType:"mouse",timeStamp:time});
 function send(type,p){assert.ok(rt.handlePointer(evt(type,p)));}
 function drain(){for(let i=0;i<4&&rt.snapshot().queuedInput;i++)tick();assert.equal(rt.snapshot().queuedInput,0);}
 function click(p){for(const type of ["pointermove","pointerdown","pointerup","click"])send(type,p);drain();}
 function move(p){send("pointermove",p);drain();}
 const ready=rt.start();for(let i=0;i<100&&rt.snapshot().status!=="first-frame"&&rt.snapshot().status!=="failed";i++)await new Promise(r=>setImmediate(r));assert.equal(rt.snapshot().status,"first-frame",rt.snapshot().failure);tick();await ready;
 const lib=()=>obs.get("library").state,player=()=>obs.get("player-room").state,trace=()=>rt.snapshot().trace;
 assert.equal(trace().length,40);assert.equal(lib().events,0);assert.equal(lib().journalActive,false);
 const tr=trace();assert.ok(tr.findIndex(r=>r.key==="effect:observatory-library")<tr.findIndex(r=>r.key==="effect:library-east"));assert.ok(tr.findIndex(r=>r.key==="effect:library-east")<tr.findIndex(r=>r.key==="effect:open-journal"));assert.ok(tr.findIndex(r=>r.key==="effect:open-journal")<tr.findIndex(r=>r.key==="hook:avatar/front"));
 if(!reduced){
  tick(70);assert.ok(lib().journalActive);assert.ok(lib().journalAge>1.65);
  move(west);tick(10);assert.deepEqual(lib().pointer,west);assert.ok(lib().liveShelves.includes("observatory-library"));
  click(journal);assert.equal(lib().target,"open-journal");assert.ok(lib().journalAge<.1);tick(35);assert.ok(lib().journalActive);assert.ok(trace().find(r=>r.key==="effect:open-journal").count>0);
  click(west);tick(25);assert.equal(lib().events,2);assert.ok(lib().shelfState.every(s=>s.down));assert.ok(lib().shelfState.some(s=>s.rows.some(r=>r.angles.some(a=>a>0))));
  click(east);tick(175);assert.equal(lib().events,3);assert.ok(lib().shelfState.every(s=>!s.down));assert.ok(lib().shelfState.every(s=>s.rows.every(r=>r.angles.every(a=>Math.abs(a)<1e-8))));
 }else{
  for(const p of [journal,west,east]){click(p);tick(3);assert.equal(lib().events,0);assert.equal(lib().journalActive,false);assert.deepEqual(lib().liveShelves,[]);assert.ok(lib().shelfState.every(s=>!s.down));}
 }
 click(scope);assert.equal(lib().events,reduced?0:3);
 move(rear);tick(3);assert.equal(player().riders,1);assert.ok(player().depthIds.includes("lectern"));assert.equal(player().band,"front");const depthAt=lastCommands.findIndex(c=>c.kind==="avatar-depth");assert.ok(depthAt>=0);const frontSlot=trace().find(r=>r.key==="hook:avatar/front");assert.ok(depthAt>=frontSlot.first&&depthAt<frontSlot.first+frontSlot.count);depthWitnesses++;
 move(front);tick(3);assert.equal(player().riders,1);assert.ok(!player().depthIds.includes("lectern"));assert.ok(!lastCommands.some(c=>c.kind==="avatar-depth"));depthWitnesses++;
 move(west);tick(3);assert.deepEqual(lib().pointer,west);send("pointerleave",west);drain();assert.deepEqual(lib().pointer,[-1,-1]);
 move(west);click(mail);tick(4);assert.equal(owner,"mailbox");assert.equal(lib().pointer[0],-1);assert.equal(lib().pointer[1],-1);assert.equal(player().overlay,"mailbox");assert.equal(modalActions,1);
 assert.ok(uiArgs.pointer.uiPort.close("mailbox",uiArgs.context()));owner=null;uiArgs.stateChanged();tick(3);
 assert.equal(rt.snapshot().hitActions,(reduced?0:3)+1);assert.equal(mounts,1);assert.equal(uploads,1);assert.equal(submits,draws);assert.deepEqual(errors,[]);assert.equal(depthWitnesses,2);rt.dispose();assert.equal(pending.size,0);
 return {reduced,sourceFrames,sourceBatches,foregroundScopes,maxRows,maxCommands,draws,depthWitnesses,actions:reduced?0:3,modalActions,ownerCount:Object.keys(assembly.owners).length};
}
const normal=await cohort(false),still=await cohort(true);
console.log(JSON.stringify({sourceOnly:true,slots:40,excluded:20,normal,still,strictVisualHeld:true,physicalPerformanceMeasured:false}));
