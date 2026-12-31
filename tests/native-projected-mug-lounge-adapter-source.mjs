// Actual original source shared mug controller, placement, painter & bounded local pass proof.
// No browser, hardware, visual or performance claim.
import assert from "node:assert/strict";
import fs from "node:fs";
import crypto from "node:crypto";
import {createProjectedMugLoungeAdapter,PROJECTED_MUG_LOUNGE_CAPS,PROJECTED_MUG_LOUNGE_TEXTURES} from "../labs/world/native-projected-mug-lounge-adapter.js";
import {createProjectedMugSpecs,projectedMugPass} from "../labs/world/native-projected-mug.js";
import {createNativeSharedLoungePainter} from "../labs/world/native-shared-lounge-painter.js";
import {createSharedPlayerRoom,SHARED_PLAYER_MASKS} from "../labs/world/native-shared-player-room.js";
import {NATIVE_ASSET_ALIASES} from "../labs/world/native-asset-contract.js";
import {createWorldMugs} from "../labs/world/mugs.js";
import {mugs,mugPose} from "../labs/world/mug-motion.js";
import {createNativeVectorRecorder,createNativePath} from "../labs/world/native-vector-recorder.js";
import {planProjectedTarget,PROJECTED_TARGET_LIMITS} from "../labs/world/native-projected-actor-owner.js";
import {spriteHit} from "../labs/world/sprite-hit.js";
const manifest=JSON.parse(fs.readFileSync("labs/world/art/frozen-c75/full-world-manifest.json")),rows=new Map(manifest.files.map(r=>[r.destination,r]));
function bytes(k){const r=rows.get(NATIVE_ASSET_ALIASES[k].path),b=fs.readFileSync(r.source);assert.equal(b.length,r.bytes);assert.equal(crypto.createHash("sha256").update(b).digest("hex"),r.sha256);return new Uint8Array(b);}
const map=JSON.parse(Buffer.from(bytes("worldMap")).toString("utf8")),tex=Object.fromEntries(Object.entries(NATIVE_ASSET_ALIASES).filter(([,a])=>rows.get(a.path)?.dimensions).map(([k,a])=>[k,rows.get(a.path).dimensions]));
for(const k of PROJECTED_MUG_LOUNGE_TEXTURES)bytes(k);
const sizes=Object.fromEntries(PROJECTED_MUG_LOUNGE_TEXTURES.map(k=>[k,tex[k]])),caps=[...PROJECTED_MUG_LOUNGE_CAPS,"avatar-depth"];
const adapter=createProjectedMugLoungeAdapter({map,textureSizes:sizes,capabilities:caps}),painter=createNativeSharedLoungePainter({map,textureSizes:sizes,capabilities:caps}),specs=createProjectedMugSpecs();
globalThis.Path2D=createNativePath;globalThis.document={createElement:()=>({setAttribute(){},style:{}}),body:{append(){}}};
const mask=bytes("coffee-tableHit");for(const k of SHARED_PLAYER_MASKS)bytes(k+"Hit");
const keys=["effect:coffee-table","effect:cat","effect:beanbag","effect:cat-dreams","hook:avatar-locator/table"];
const freeze=x=>{if(x&&typeof x==="object"){for(const v of Object.values(x))freeze(v);Object.freeze(x);}return x;};
const sourcePaths=(spec,state)=>{const g=createNativeVectorRecorder();g.lineCap="butt";g.lineJoin="miter";spec.paint(g,state);return g.finish();};
let sourceFrames=0,poseFrames=0,projected=0,normalContact=0,reducedContact=0,heldCup=0,finished=0,cancelled=0,jitter=0,maskChecks=0,points=0,boundChecks=0;
const distances={left:[Infinity,-Infinity],right:[Infinity,-Infinity]},boundsMax={arm:[0,0],glove:[0,0]},pixels=[0,0,0],signatures=new Map();
function checkPlacement(p){
 const [l,t,w,h]=map.boxes["coffee-table"],[sw,sh]=map.mediaMasks["coffee-table"].size,rear=map.mugs[p.name].rear;
 const lo=Math.max(0,Math.floor((p.left-l-1)*sw/w)),hi=Math.min(sw-1,Math.ceil((p.left+36-l)*sw/w));
 let edge=sh;for(let k=lo;k<=hi;k++)edge=Math.min(edge,rear[k]);
 // Original avatar's body rectangle stays above minimum table rear-alpha top.
 assert(p.top+35+2.25<=t+edge*h/sh+1e-10,"Original table rear clearance");
 assert(Math.abs(p.clearance-(t+edge*h/sh-35-p.top))<1e-9);
 assert(p.clearance>=2.25-1e-10);
 points++;distances[p.name][0]=Math.min(distances[p.name][0],p.distance);distances[p.name][1]=Math.max(distances[p.name][1],p.distance);
 if(p.contact>.999999){
  const [x,y,W,H,a]=p.cup,side=p.name==="left"?1:-1,rimX=-side*W*.13,rimY=-H*.4;
  assert(Math.abs(x+rimX*Math.cos(a)-rimY*Math.sin(a)-(15.4+side*2.4))<1e-7);
  assert(Math.abs(y+rimX*Math.sin(a)+rimY*Math.cos(a)-17.6)<1e-7);
 }
 if(!p.reach)return;
 let total=[0,0,0];
 for(const [i,key] of ["mug-sip-arm","mug-sip-glove"].entries()){
  const spec=specs[key],b=spec.bounds(p),w=b[2]-b[0],h=b[3]-b[1],max=boundsMax[i?"glove":"arm"];
  assert(w<=spec.maxWorldWidth&&h<=spec.maxWorldHeight);
  max[0]=Math.max(max[0],w);max[1]=Math.max(max[1],h);
  for(const [j,q] of [[1.252900232,1.252900232,118.051044,66.403712],[.556547619,.556547619,16,633.625],[1.8,1.8,.137,.391]].entries()){
   const plan=planProjectedTarget(b,q,spec);total[j]+=plan.pixels;boundChecks++;
  }
 }
 for(let j=0;j<total.length;j++){assert(total[j]<=PROJECTED_TARGET_LIMITS.maxResidentPixels&&total[j]*4<=PROJECTED_TARGET_LIMITS.maxUploadBytesPerFrame);pixels[j]=Math.max(pixels[j],total[j]);}
}
function compare(f){
 const out=adapter.paint(f,keys);assert.deepEqual(Object.keys(out),keys.slice(0,3));
 assert.deepEqual(out["effect:cat"].commands,painter.describe(f,"effect:cat").commands);
 assert.deepEqual(out["effect:beanbag"].commands,painter.describe(f,"effect:beanbag").commands);
 const d=painter.describe(f,"effect:coffee-table"),expected=[];
 for(const p of d.passes){
  if(p.kind==="native"){expected.push(...p.commands);continue;}
  assert(["sip-arm","sip-glove"].includes(p.name));
  if(p.source.some(c=>c.alpha>0)){
   const c=projectedMugPass(p.name,f);expected.push(c);const spec=specs[c.key],source=sourcePaths(spec,c.state);
   assert.deepEqual(source,p.source);assert.equal(c.state,f.sipPose);
   const sig=c.key+JSON.stringify(spec.signature(c.state)),prior=signatures.get(sig);
   if(prior)assert.deepEqual(prior,source,"Equal projected revision cannot change original paint");else signatures.set(sig,source);
   projected++;
  }
 }
 assert.deepEqual(out["effect:coffee-table"].commands,expected);
 for(const k of keys.slice(0,3))assert.deepEqual(f.slots[k].commands,out[k].commands);
 assert(f.riders<=1);
 if(f.sipPose){
  assert.equal(f.riders,1);assert(!f.ordinary&&!f.petPose&&!f.deskPose);
  assert(f.visiblePlayer[0]===f.sipPose.point[0]&&f.visiblePlayer[1]===f.sipPose.point[1]);
  assert(Object.entries(f.slots).filter(([k])=>k.startsWith("hook:avatar/")).every(([,v])=>!v.commands?.length));
  if(f.sipPose.holding)heldCup++;
  if(f.sipPose.contact>.999999){if(f.reduced)reducedContact++;else normalContact++;}
  checkPlacement(f.sipPose);poseFrames++;
 }
 sourceFrames++;
}
for(const still of [false,true])for(const mug of mugs){
 // Independent real original controller and shared player route, not a second runtime player.
 let t=0,rev=-1,prev=null,sourcePlayer=null,current=null,unit=1,finishedPoint=null;
 const ctx=()=>({clock:{t,wallMs:0,revision:rev,visible:true,reduced:still},view:{unit}});
 const native=createSharedPlayerRoom({map,assets:{textureSizes:tex,bytes},capabilities:caps,renderSpecial:adapter.paint});
 const src=createWorldMugs(null,map,{},mask,{matches:still},{fixed:false,clock:()=>t,begin(){},finish(p){sourcePlayer=[...p];finishedPoint=sourcePlayer;}});
 const ptr=(type,p)=>{native.pointer({type},p?{point:p,unit}:null,ctx());if(p&&!(type==="pointermove"&&src.keepsPointer(...p,unit))){src.stop();sourcePlayer=[...p];}};
 const tick=(dt=1/60)=>{t+=dt;rev++;const expected=src.update(t);current=native.advance(ctx());assert.deepEqual(current.sipPose,expected);if(expected===null&&sourcePlayer)assert.deepEqual(current.player,sourcePlayer);compare(current);return current;};
 tick(0);
 // Exact left/right mug mask point valid at compact and desktop projections.
 const target="mug-"+mug.name;let point=null;
 for(let y=mug.box[1]+.5;y<mug.box[3]&&!point;y++)for(let x=mug.box[0]+.5;x<mug.box[2];x++){const q=[x,y];
  if([.27,1,1.3].every(u=>native.hit("mugs",{point:q,unit:u},ctx())===target&&spriteHit(mask,map.mediaMasks["coffee-table"].size,map.boxes["coffee-table"],q,u))){point=q;break;}
 }
 assert(point,"Actual original mug mask hit");maskChecks+=3;
 // Start from nearby legal stand-off, then exact pre-down pointer origin.
 const at=mugPose(mug,map.boxes["coffee-table"],map.mediaMasks["coffee-table"].size,map.mugs[mug.name].rear,.265,false,null);
 const startAt=()=>{ptr("pointermove",at.point);tick();prev=native.captureBefore(ctx());assert.deepEqual(prev.player,sourcePlayer);
  ptr("pointerdown",point);assert.equal(native.hit("mugs",{point,unit},ctx()),target);
  assert(src.action(...point,unit,prev.player));assert(native.activate("mugs",target,{point,unit},{...ctx(),pointerBefore:prev}));};
 startAt();let saw=false;
 for(let i=0;i<(still?60:135);i++){
  if(i===8){ptr("pointermove",mug.center);jitter++;}
  let f=tick();saw ||= !!f.sipPose;
 }
 assert(saw&&finishedPoint&&current.sipPose===null&&current.ordinary);assert.deepEqual(current.player,finishedPoint);finished++;
 startAt();for(let i=0;i<12;i++)tick();assert(current.sipPose);
 ptr("pointermove",[355,304]);let f=tick();assert(f.sipPose===null&&f.ordinary);assert.deepEqual(f.player,[355,304]);cancelled++;
}
 // Conservative actual original support sweep for legally adjacent prior pointer origins.
for(const mug of mugs){
 const table=map.boxes["coffee-table"],size=map.mediaMasks["coffee-table"].size,rear=map.mugs[mug.name].rear,at=mugPose(mug,table,size,rear,.265,false,null);
 for(let dx=-8;dx<=8;dx+=2)for(let dy=-16;dy<=16;dy+=4)for(const still of [false,true]){
  for(let i=0;i<=120;i++){const p=mugPose(mug,table,size,rear,i/60,still,[at.point[0]+dx,at.point[1]+dy]);if(!p.done)checkPlacement(p);}
 }
}
assert(finished===4&&cancelled===4&&jitter===4&&maskChecks===12&&normalContact>0&&reducedContact>0&&heldCup>0&&projected>0);
assert.throws(()=>createProjectedMugLoungeAdapter({map,textureSizes:sizes,capabilities:["sprite","shape","sprite-parent-clip"]}),/capability/);
assert.throws(()=>adapter.paint(freeze({t:0,catLayer:true}),keys),/HOLD other lounge/);
assert.throws(()=>adapter.paint(freeze({t:0,sipPose:{},menuOpen:true}),keys),/HOLD conflicting/);
assert.throws(()=>projectedMugPass("sip-arm",Object.freeze({sipPose:{}})),/immutable/);
console.log(JSON.stringify({sourceFrames,poseFrames,projected,normalContact,reducedContact,heldCup,finished,cancelled,jitter,maskChecks,points,boundChecks,distances,boundsMax,pixels,sourceOnly:true,fullMugQualified:false}));
