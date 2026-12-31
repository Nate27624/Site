// Optional native pond extension, exact original fish source state/paint and trusted shared runtime, mock GPU sink
// and GPU sink. Exact original mailbox hit/motion provider, not DOM/browser proof.
import assert from "node:assert/strict";import fs from "node:fs";import crypto from "node:crypto";
import {createMultiRegionAssembly,MULTI_PROJECTED_CAT_CAPS} from "../labs/world/native-multi-region.js";
import {extendNativePondAssembly,POND_HELD_ANIMALS} from "../labs/world/native-pond-assembly.js";
import {createWorldPond} from "../labs/world/pond-simulation.js";
import {planNativeShadow,createNativeSpriteShadowOwner} from "../labs/world/gpu-native-sprite-shadow.js";
import {nativeStencilSupport,nativeStrokeSupport} from "../labs/world/gpu-native-stencil-scopes.js";
import {validateScopedCommands} from "../labs/world/gpu-scoped-command-pass.js";
import {createNativeWorldRuntime,validateNativeWorldAssembly} from "../labs/world/native-world-runtime.js";
import {createNativeScenePlan} from "../labs/world/native-scene-order.js";
import {NATIVE_ASSET_ALIASES} from "../labs/world/native-asset-contract.js";
import {createNativeMailboxHit,MAIL_MASKS} from "../labs/world/native-mailbox-provider.js";
import {spriteHit} from "../labs/world/sprite-hit.js";
const manifest=JSON.parse(fs.readFileSync("labs/world/art/frozen-c75/full-world-manifest.json")),rows=new Map(manifest.files.map(r=>[r.destination,r])),gr="labs/world/art/native-mailbox-glyphs/";
const hash=b=>crypto.createHash("sha256").update(b).digest("hex");
const glyphRaw=fs.readFileSync(gr+"manifest.json");assert.equal(hash(glyphRaw),"6a76ce7f3eb0621ff5360c94af88c9aa3f3e4ceae7a63502fe7edb0ace33615d");const glyphs=JSON.parse(glyphRaw).glyphs;assert.equal(Object.keys(glyphs).length,12);
for(const [k,r] of Object.entries(glyphs)){const b=fs.readFileSync(gr+k+".png");assert.equal(b.length,r.bytes);assert.equal(hash(b),r.sha256);}
function bytes(k){const r=rows.get(NATIVE_ASSET_ALIASES[k].path);assert.ok(r,k);const b=fs.readFileSync(r.source);assert.equal(hash(b),r.sha256);return new Uint8Array(b);}
const map=JSON.parse(new TextDecoder().decode(bytes("worldMap"))),obs=new Map(),base=createMultiRegionAssembly(map,{includeUi:true,includeProjectedCat:true,observe:(id,s,c)=>obs.set(id,{...s,clock:c})}),assembly=extendNativePondAssembly(base,map,{observe:(id,s,c)=>obs.set(id,{...s,clock:c})}),validation=validateNativeWorldAssembly(assembly);
assert.equal(base.fixture.slotKeys.length,37);assert.equal(base.fixture.excludedSlotKeys.length,23);assert.equal(base.capabilities,MULTI_PROJECTED_CAT_CAPS);assert.equal(assembly.pointerOwner,"player-room");assert.equal(assembly.owners["player-room"],base.owners["player-room"]);assert.deepEqual(Object.keys(assembly.owners).sort(),["exterior-orrery","kitchen","mailbox-ui","player-room","pond"]);assert.equal(assembly.fixture.slotKeys.length,41);assert.equal(assembly.fixture.excludedSlotKeys.length,19);assert.deepEqual(validation.routes,["desk","mailbox","cat","lounge-seats","kitchen","pond","orrery"]);assert.ok(POND_HELD_ANIMALS.every(k=>assembly.fixture.excludedSlotKeys.includes(k)));
assert.deepEqual(createNativeScenePlan(map).filter(s=>assembly.fixture.slotKeys.includes(s.key)).map(s=>s.key),assembly.fixture.slotKeys);
const textureSizes=Object.fromEntries(assembly.fixture.inputKeys.filter(k=>NATIVE_ASSET_ALIASES[k].kind==="texture").map(k=>[k,NATIVE_ASSET_ALIASES[k].supplemental?glyphs[k].size:rows.get(NATIVE_ASSET_ALIASES[k].path).dimensions]));
const hitMailbox=createNativeMailboxHit(map,Object.fromEntries(Object.keys(MAIL_MASKS).map(k=>[k,bytes(k+"Hit")])));
class Doc extends EventTarget{hidden=false;}const doc=new Doc(),pending=new Map(),draws=[],errors=[];let serial=0,time=0,mounts=0,uploads=0,owner=null,motionAt=null,openedAt=null,uiArgs=null,submits=0,modalActions=0;
const assets={plan:{fullWorld:false},textureSizes,json:k=>k==="pondMap"?JSON.parse(new TextDecoder().decode(bytes(k))):map,bytes,glyphManifest:k=>{assert.equal(k,"mailGlyphManifest");return glyphs;},upload:make=>{uploads++;return make({images:{},sizes:textureSizes,hidden:()=>doc.hidden});}};
const rt=createNativeWorldRuntime({...assembly,doc,registryFactory:()=>({async load(){return assets;},dispose(){}}),backendFactory:()=>({capabilities:assembly.capabilities,draw(cmds){const last=structuredClone(cmds);let scopes=last.filter(c=>c.kind!=="avatar-depth");validateScopedCommands(scopes,{allowProjectedTargets:true,allowShadowGroups:true});assert.equal(last.filter(c=>c.kind==="native-sprite-shadow-group").length,2);assert.ok(last.filter(c=>c.kind==="repeat-sprite").length>=6);draws.push(last);return true;},dispose(){}}),
 uiFactory(a){mounts++;uiArgs=a;const port=a.pointer.uiPort;assert.ok(port);return {blocked:()=>!!owner,state:()=>({owner,mailbox:{open:owner==="mailbox",motionAt,openedAt}}),hitMailbox:(p,u)=>!owner&&hitMailbox(p,u),activateMailbox(p,u,timestamp){if(owner||!hitMailbox(p,u))return false;assert.ok(Number.isFinite(timestamp));const c=a.context();assert.ok(port.release("mailbox",c));owner="mailbox";motionAt=openedAt=c.clock.t;modalActions++;a.stateChanged();return true;},needsFrame:()=>false,flush(){},notePointer(){},resize(){},afterSubmit(frame){submits++;assert.ok(frame.rooms["player-room"]&&frame.rooms["mailbox-ui"]&&frame.rooms.pond);},park(){},dispose(){}};},
 readView:()=>({unit:1,skyScale:1,projection:[1,1,0,0],rects:[[0,0,1344,756]]}),projectPointer:e=>({point:[e.clientX,e.clientY],unit:1}),request(fn){const id=++serial;pending.set(id,fn);return id;},cancel:id=>pending.delete(id),now:()=>time,wallNow:()=>1700000000000+time,debugTrace:true,onError:e=>errors.push(String(e))});
function tick(n=1){for(let i=0;i<n&&pending.size;i++){assert.equal(pending.size,1);time+=1000/60+.001;const [id,fn]=pending.entries().next().value;pending.delete(id);fn(time);assert.deepEqual(errors,[]);}}
const evt=(type,p)=>({type,clientX:p[0],clientY:p[1],isTrusted:true,isPrimary:type!=="click",button:0,pointerId:1,pointerType:"mouse",timeStamp:time});
function click(p){for(const type of ["pointermove","pointerdown","pointerup","click"])assert.ok(rt.handlePointer(evt(type,p)));for(let i=0;i<3&&rt.snapshot().queuedInput;i++)tick();assert.equal(rt.snapshot().queuedInput,0);}
function find(box,pred){const [x,y,w,h]=box;let best=null,e=Infinity;for(let v=y+.5;v<y+h;v++)for(let u=x+.5;u<x+w;u++){const a=(u-x-w/2)**2+(v-y-h/2)**2;if(a<e&&pred([u,v])){e=a;best=[u,v];}}assert.ok(best);return best;}
const B=map.boxes.cat,catMask=bytes("catHit"),left=find([B[0],B[1],B[2]/2,B[3]],p=>spriteHit(catMask,map.catSprite.size,B,p,1)),right=find([B[0]+B[2]/2,B[1],B[2]/2,B[3]],p=>spriteHit(catMask,map.catSprite.size,B,p,1)),mail=find(map.boxes.mailbox,p=>hitMailbox(p,1));
const meta=assets.json("pondMap"),mask=bytes("pondWaterHit"),original=createWorldPond(mask,meta.mask.bankBox),flight=map.boxes["pond-flight"],toSource=p=>[15+(p[0]-flight[0])*560/flight[2],605+(p[1]-flight[1])*340/flight[3]];
const food=find(map.boxes["pond-surface"],p=>original.canFeed(...toSource(p))&&!([map.boxes["frog-hit"],map.boxes["turtle-hit"]].some(([x,y,w,h])=>p[0]>=x&&p[0]<=x+w&&p[1]>=y&&p[1]<=y+h)));
const ready=rt.start();for(let i=0;i<100&&rt.snapshot().status!=="first-frame"&&rt.snapshot().status!=="failed";i++)await new Promise(r=>setImmediate(r));assert.equal(rt.snapshot().status,"first-frame",rt.snapshot().failure);tick();await ready;assert.equal(mounts,1);assert.equal(uploads,1);assert.equal(rt.snapshot().trace.length,41);
const player=()=>obs.get("player-room").state,groups=()=>draws.at(-1).filter(q=>q.kind==="projected-authored-target");
click(food);tick(40);assert.equal(obs.get("pond").state.pond.feeds,1);assert.equal(rt.snapshot().hitActions,1);
click(left);tick(80);assert.equal(player().petPose.kind,"petting");assert.equal(player().riders,1);assert.equal(groups().length,2);
click(mail);tick(45);assert.equal(owner,"mailbox");assert.equal(modalActions,1);assert.equal(player().overlay,"mailbox");assert.equal(groups().length,0);
assert.ok(uiArgs.pointer.uiPort.close("mailbox",uiArgs.context()));owner=null;uiArgs.stateChanged();tick(3);assert.equal(player().overlay,null);
click(food);tick(60);assert.equal(obs.get("pond").state.pond.feeds,2);assert.equal(rt.snapshot().hitActions,4);
assert.equal(mounts,1);assert.equal(uploads,1);assert.equal(submits,draws.length);assert.deepEqual(errors,[]);rt.dispose();assert.equal(pending.size,0);
const runtimeProof={sourceOnly:true,slots:41,excluded:19,owners:Object.keys(assembly.owners),actions:4,modalActions,mounts,uploads,draws:draws.length,sharedPondCatMailboxPond:true};
// Independent original source controller vs optional room for 1200 normal ticks
// and another reduced cohort. Verify source state, all fish draw groups and
// exact origin clip, not physical rendering. No duplicate source update.
let frames=0,feeds=0,lingerFrames=0,flightFrames=0,highestPixels=0,highestW=0,highestH=0,lastShadows,stencilSupportPixels=0,stencilFullPixels=0;
for(const reduced of [false,true]){
 const direct=createWorldPond(mask,meta.mask.bankBox),room=assembly.owners.pond.create({map,assets,slotKeys:{pond:["effect:pond-surface","effect:pond-flight","hook:waterfall","effect:water-crest"]}});
 const context=(n)=>({clock:{revision:n,t:n/60,reduced},view:{unit:1}});
 const door=[map.boxes["frog-hit"],map.boxes["turtle-hit"]];
 for(const [x,y,w,h] of door)assert.equal(room.hit("pond",{point:[x+w/2,y+h/2],unit:1}),null);
 for(let n=0;n<1200;n++){
  const c=context(n);if(n===4||n===600){
   assert.equal(room.hit("pond",{point:food,unit:1},c),"pond");const want=direct.feed(...toSource(food),c.clock.t,{still:reduced});
   assert.equal(room.activate("pond","pond",{point:food,unit:1},c),want);assert.ok(want);feeds++;
  }
  const poses=direct.update(c.clock.t,{still:reduced});if(n===0)room.initialize(c);else room.advance(c);
  const s=room.snapshot(c);assert.deepEqual(s.state.pond,direct.snapshot(c.clock.t));assert.deepEqual(s.state.sourcePoses,poses);
  const cs=s.slots["effect:pond-surface"].commands,sh=cs.filter(v=>v.kind==="native-sprite-shadow-group");assert.equal(sh.length,2);assert.equal(cs[0].kind,"clip-push");assert.equal(cs.at(-1).kind,"clip-pop");assert.equal(cs.at(-2).key,"lilies");assert.equal(cs[0].scope.paths[1].rule,"evenodd");assert.ok(validateScopedCommands(cs,{allowShadowGroups:true}));assert.throws(()=>validateScopedCommands(cs),/shadow/);
  assert.equal(s.slots["hook:waterfall"].commands.every(v=>v.kind==="repeat-sprite"),true);assert.ok(validateScopedCommands(s.slots["effect:water-crest"].commands));
  const dirty=[0,0,1344,756],proj=[1,1,0,0],area=b=>b?(b[2]-b[0])*(b[3]-b[1]):0;
  for(const v of [...cs,...s.slots["effect:water-crest"].commands]){
   if(v.kind==="clip-push"){const b=nativeStencilSupport(v.scope.rect,proj,dirty);assert.ok(b&&area(b)>0);stencilSupportPixels+=area(b);stencilFullPixels+=1344*756;}
   if(v.kind==="native-stroke-union"){
    const b=nativeStrokeSupport(v.segments,v.width,proj,v.sourceToWorld,dirty);stencilSupportPixels+=2*area(b);stencilFullPixels+=2*1344*756;
    const [a,d,x,y]=v.sourceToWorld,r=v.width/2;
    for(const [l,t,u,w] of v.segments)for(const [px,py] of [[l-r,t-r],[l+r,t+r],[u-r,w-r],[u+r,w+r]]){
     const xx=a*px+x,yy=d*py+y;if(xx>=dirty[0]&&xx<dirty[2]&&yy>=dirty[1]&&yy<dirty[3])assert.ok(b&&xx>=b[0]&&xx<b[2]&&yy>=b[1]&&yy<b[3],"Conservative source stroke support");
    }
   }
  }
  if(s.state.pond.fish.some(f=>f.mode==="linger"))lingerFrames++;
  if(s.slots["effect:pond-flight"].commands.length)flightFrames++;
  for(const proj of [[.3,.3,21,7],[1,1,0,0],[1.35,1.35,19.3,-12.1]]){
   for(const v of sh){const p=planNativeShadow(v,proj);highestPixels=Math.max(highestPixels,p.pixels);highestW=Math.max(highestW,p.rect[2]);highestH=Math.max(highestH,p.rect[3]);}
  }
  frames++;lastShadows=sh;
 }
}
assert.ok(lingerFrames>0&&flightFrames>0&&feeds===4);
// Mock actual lifecycle of bounded two GPU scratch groups. No CPU pixel
// uploads, one body + one horizontal blur + one ordered composite each.
let glid=100,hidden=false,bodyDraws=0;const calls={};const enums=new Map();const method=(name,...args)=>{calls[name]=(calls[name]??0)+1;if(name==="createTexture"||name==="createFramebuffer"||name==="createVertexArray")return {id:++glid};return undefined;};
const gl=new Proxy({getParameter:()=>4096,getUniformLocation:(_,k)=>k,checkFramebufferStatus:()=>gl.FRAMEBUFFER_COMPLETE},{get(o,k){if(k in o)return o[k];if(typeof k==="string"&&k.toUpperCase()===k){if(!enums.has(k))enums.set(k,++glid);return enums.get(k);}return (...a)=>method(k,...a);}});
const gpu=createNativeSpriteShadowOwner(gl,{hidden:()=>hidden,makeProgram:()=>({id:++glid})});
const hooks={renderBody(){bodyDraws++;},restoreParent(){}};assert.ok(gpu.prepare(lastShadows,[1,1,0,0],hooks));for(const c of lastShadows)gpu.sample(c,1344,756);assert.equal(gpu.snapshot().targetCount,2);assert.equal(gpu.snapshot().residentBytes,262144);assert.equal(calls.texStorage2D,4);assert.equal(bodyDraws,2);
assert.ok(gpu.prepare(lastShadows,[1,1,0,0],hooks));assert.equal(calls.texStorage2D,4);assert.equal(bodyDraws,4);assert.throws(()=>gpu.prepare([lastShadows[0],lastShadows[0]],[1,1,0,0],hooks),/Duplicate/);hidden=true;assert.equal(gpu.prepare(lastShadows,[1,1,0,0],hooks),false);assert.equal(gpu.snapshot().targetCount,0);assert.equal(gpu.snapshot().releases,2);hidden=false;assert.ok(gpu.prepare(lastShadows,[1,1,0,0],hooks));assert.equal(calls.texStorage2D,8);assert.equal(calls.texSubImage2D??0,0);assert.equal(calls.readPixels??0,0);assert.equal(gpu.snapshot().cpuPixelUploads,0);gpu.dispose();assert.equal(gpu.snapshot().targetCount,0);
console.log(JSON.stringify({...runtimeProof,frames,feeds,lingerFrames,flightFrames,highestPixels,highestW,highestH,stencilSupportPixels,stencilFullPixels,shadowSourceOnly:true,strictRasterQualified:false,fullWorld:false,performanceMeasured:false}));
