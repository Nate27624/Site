// Source-only same-band and media lifetime witness. No actual GPU/CRT
// qualification, no active coherent-world Wii route, no timing claim.
import assert from "node:assert/strict";import fs from "node:fs";import crypto from "node:crypto";
import {createSharedPlayerRoom,SHARED_PLAYER_MASKS} from "../labs/world/native-shared-player-room.js";
import {createNativeScenePlan,compileScopedNativeScene} from "../labs/world/native-scene-order.js";
import {createWiiSourceBandAdapter,WII_SOURCE_BAND_CAP} from "../labs/world/native-wii-source-band.js";
import {createNativeLoungeMediaProvider} from "../labs/world/native-lounge-media-provider.js";
import {createProjectedWiiAdapter} from "../labs/world/native-projected-wii.js";
import {createLoungeMediaControls} from "../src/player/interactions/lounge-media.js";
import {createNativePath,createNativeVectorRecorder,nativeVectorRequirements} from "../labs/world/native-vector-recorder.js";
import {createSpriteRecorder,spriteTokens} from "../labs/world/gpu-command-stream.js";
import {drawHeading} from "../labs/world/player-atlas.js";
import {createSceneGeometry} from "../src/engine/scene/placement-data.js";
import {frontGap} from "../src/engine/core/scene-space.js";
import {spriteHit} from "../labs/world/sprite-hit.js";
import {NATIVE_ASSET_ALIASES} from "../labs/world/native-asset-contract.js";
import {createMultiRegionAssembly} from "../labs/world/native-multi-region.js";
import {extendNativePondAssembly} from "../labs/world/native-pond-assembly.js";
import {extendNativeOriginalAmbientAssembly} from "../labs/world/native-original-ambient.js";
import {paintWiiProps} from "../labs/world/wii-props.js";
import {wiiTiming} from "../labs/world/wii-motion.js";
const manifest=JSON.parse(fs.readFileSync("labs/world/art/frozen-c75/full-world-manifest.json")),rows=new Map(manifest.files.map(r=>[r.destination,r])),gr="labs/world/art/native-mailbox-glyphs/";
const hash=b=>crypto.createHash("sha256").update(b).digest("hex");
const glyphRaw=fs.readFileSync(gr+"manifest.json");assert.equal(hash(glyphRaw),"6a76ce7f3eb0621ff5360c94af88c9aa3f3e4ceae7a63502fe7edb0ace33615d");const glyphs=JSON.parse(glyphRaw).glyphs;assert.equal(Object.keys(glyphs).length,12);
for(const [k,r] of Object.entries(glyphs)){const b=fs.readFileSync(gr+k+".png");assert.equal(b.length,r.bytes);assert.equal(hash(b),r.sha256);}
function bytes(k){const r=rows.get(NATIVE_ASSET_ALIASES[k].path);assert.ok(r,k);const b=fs.readFileSync(r.source);assert.equal(b.length,r.bytes);assert.equal(hash(b),r.sha256);return new Uint8Array(b);}

const map=JSON.parse(new TextDecoder().decode(bytes("worldMap")));
const assembly=extendNativeOriginalAmbientAssembly(extendNativePondAssembly(createMultiRegionAssembly(map,{includeUi:true,includeProjectedCat:true,includeProjectedMug:true,includeCombinedProjectedLounge:true,includeLibrary:true,includeDecorativeAmbient:true,includeOriginalAtlas:true,includeOrdinaryWorldPointer:true,includeStaticTreeLocator:true}),map),map);
assert.equal(assembly.fixture.slotKeys.length,51);assert(assembly.fixture.excludedSlotKeys.includes("effect:mountain-screen"));
assert(!assembly.capabilities.includes(WII_SOURCE_BAND_CAP),"Coherent candidate must remain held");
const textureSizes=Object.fromEntries(assembly.fixture.inputKeys.filter(k=>NATIVE_ASSET_ALIASES[k].kind==="texture").map(k=>[k,NATIVE_ASSET_ALIASES[k].supplemental?glyphs[k].size:rows.get(NATIVE_ASSET_ALIASES[k].path).dimensions]));
const assets={textureSizes,bytes,json:()=>map};
const caps=[...assembly.capabilities,WII_SOURCE_BAND_CAP],scope=createNativeScenePlan(map).filter(s=>s.id==="avatar"||s.key==="effect:beanbag");
const provider=(id,extra)=>({requires:["sprite","projected-authored-target",...extra],maxCommands:id==="avatar"?64:3,emit:(f,s)=>f.slots[s.key]});
const compile=compileScopedNativeScene(map,{scopePlan:scope,textureSizes,capabilities:caps,hooks:{avatar:provider("avatar",[WII_SOURCE_BAND_CAP])},effects:{beanbag:provider("beanbag",[WII_SOURCE_BAND_CAP])}});
const originalTokens=spriteTokens(textureSizes),sprites={headings:{atlas:originalTokens.playerCompact,compactEntries:map.playerCompact.entries.headings},seated:{atlas:originalTokens.playerCompact,compactEntries:map.playerCompact.entries.seated}};
const {depthGroups,railPaths}=createSceneGeometry(false);
function behind([x,y]){for(const [id,box,band] of [["blossom-tree",map.boxes["blossom-sway"],"tree"],["sofa",map.boxes.sofa,"sofa"],["coffee-table",map.boxes["coffee-table"],"table"]]){const [l,t,w,h]=box;if(x<l-18||x>l+w+18||y<t||y>t+h+30)continue;if(frontGap(box,depthGroups.find(g=>g.ids[0]===id).front,x,y)>0)return band;}for(const {id,paths} of railPaths){if(!id.startsWith("stair-rail"))continue;for(const path of paths)for(let i=1;i<path.length;i++){const [a,b]=path[i-1],[c,d]=path[i],u=Math.max(0,Math.min(1,(x-a)/(c-a||1))),gap=b+(d-b)*u-y;if(Math.abs(a+(c-a)*u-x)<17&&gap>0&&gap<60)return "rails";}}return "front";}
function find(box,pred){const [x,y,w,h]=box;let best=null,e=Infinity;for(let b=y+.5;b<y+h;b++)for(let a=x+.5;a<x+w;a++){const p=[a,b],d=(a-x-w/2)**2+(b-y-h/2)**2;if(d<e&&pred(p)){best=p;e=d;}}assert(best);return best;}
const mugsUnused=null,catBox=map.boxes.cat,catMask=bytes("catHit"),mediaMasks=Object.fromEntries(["mountain-screen","lounge-wii-console","media-console"].map(id=>[id,bytes(id+"Hit")]));
const wiiHit=find(map.mediaMasks["lounge-wii-console"].box,p=>spriteHit(mediaMasks["lounge-wii-console"],map.mediaMasks["lounge-wii-console"].size,map.mediaMasks["lounge-wii-console"].box,p,1));
const tvHit=find(map.boxes["mountain-screen"],p=>p[0]>=227&&p[0]<=293&&p[1]>=381&&p[1]<=440&&spriteHit(mediaMasks["mountain-screen"],[55,50],map.boxes["mountain-screen"],p,1));
const left=find([catBox[0],catBox[1],catBox[2]/2,catBox[3]],p=>spriteHit(catMask,map.catSprite.size,catBox,p,1));
const right=find([catBox[0]+catBox[2]/2,catBox[1],catBox[2]/2,catBox[3]],p=>spriteHit(catMask,map.catSprite.size,catBox,p,1));
const sofaBox=map.mediaMasks.sofa.box,sofaHit=find([sofaBox[0],sofaBox[1],100,sofaBox[3]],p=>spriteHit(bytes("sofaHit"),map.mediaMasks.sofa.size,sofaBox,p,1)&&!spriteHit(bytes("coffee-tableHit"),map.mediaMasks["coffee-table"].size,map.mediaMasks["coffee-table"].box,p,1)&&!spriteHit(bytes("lounge-booksHit"),map.mediaMasks["lounge-books"].size,map.mediaMasks["lounge-books"].box,p,1)&&!spriteHit(catMask,map.catSprite.size,catBox,p,1));
globalThis.Path2D=createNativePath;
class Doc extends EventTarget{hidden=false;listeners=new Set();addEventListener(k,v){if(k==="visibilitychange")this.listeners.add(v);super.addEventListener(k,v);}removeEventListener(k,v){if(k==="visibilitychange")this.listeners.delete(v);super.removeEventListener(k,v);}}
const reports=[];let totalFrames=0,allBands=new Set(),requirements=new Set(),badRouteChecks=0;
for(const reduced of [false,true])for(const [origin,route,anchor] of [["cat-left","cat",left],["cat-right","cat",right],["sofa","lounge-seats",sofaHit],["ordinary",null,[310,320]]]){
 const doc=new Doc();globalThis.document=doc;
 let closeAudio=0,resumeAudio=null;globalThis.window={AudioContext:class{resume(){return new Promise(r=>resumeAudio=r)}close(){closeAudio++;return Promise.resolve();}}};
 let persisted="off",writes=0;globalThis.localStorage={getItem:()=>persisted,setItem:(k,v)=>{assert.equal(k,"personalRealm.loungeTvPower");persisted=v;writes++;}};
 const stage=new EventTarget();stage.dataset={};stage.classList={contains:()=>false};
 const buttons=[];let media=null,room=null;
 const controls=createLoungeMediaControls({stage,lookup:()=>null,focusTarget(label,box,activate){buttons.push({label,box,activate});return {setAttribute(){}};},onHidden:()=>media?.park()});
 assert.equal(doc.listeners.size,1);assert.equal(stage.dataset.loungeTv,"off");assert.equal(buttons.length,3);
 const lounge={wiiState(time){assert(room?.state&&room.state.t===time,"Media must sample exact shared revision");return room.state.wii;}};
 media=createNativeLoungeMediaProvider({map,masks:mediaMasks,stage,controls,lounge,reduce:{matches:reduced},screenMode:"bounded-crt",shotRandom:()=>.27});
 const projected=createProjectedWiiAdapter({media,capabilities:caps,diagnostic:true}),bandAdapter=createWiiSourceBandAdapter({map,textureSizes,capabilities:caps,projected});
 room=createSharedPlayerRoom({map,assets,capabilities:caps,wakeWii:()=>{if(stage.dataset.loungeTv==="off")controls.setLoungeTv(true);},wiiProps:bandAdapter.props,renderSpecial:bandAdapter.renderSpecial});
 let revision=0,t=10;const ctx=()=>({clock:{revision,t,reduced,visible:!doc.hidden},view:{unit:1,projection:[1,1,0,0],rects:[[0,0,1344,756]]}});
 const tick=(delta=1/60)=>{t+=delta;revision++;room.advance(ctx());};room.initialize(ctx());
 const frame=()=>room.state;
 function click(route,p,expected){const before=room.captureBefore(ctx());assert(room.pointer({type:"pointerdown"},{point:p,unit:1},ctx()));assert.equal(room.hit(route,{point:p,unit:1},ctx()),expected);assert(room.activate(route,expected,{point:p,unit:1},{...ctx(),pointerBefore:before}));}
 function crt(){const f=frame(),q=projected.screen(f);assert(q.complete&&q.key==="effect:mountain-screen");const s=q.commands[0].state,g=createNativeVectorRecorder();projected.specs["wii-crt"].paint(g,s);const commands=g.finish();assert(commands.length);for(const r of nativeVectorRequirements(commands))requirements.add(r);return {q,s,commands};}
 const off=crt();assert(off.commands.some(c=>c.kind==="clip-push"));assert.equal(stage.dataset.loungeTv,"off");
 if(route){click(route,anchor,route==="cat"?"cat":"sofa");for(let i=0;i<120;i++)tick();}
 else{assert(room.pointer({type:"pointermove"},{point:anchor,unit:1},ctx()));tick();}
 const prior=frame().visiblePlayer?.slice();click("lounge-seats",wiiHit,"wii");assert.equal(stage.dataset.loungeTv,"on");assert.equal(writes,0,"Wii wake must not overwrite saved TV power");
 assert.equal(persisted,"off");
 assert.equal(media.activate({x:wiiHit[0],y:wiiHit[1],unit:1,owner:"lounge-wii-console",heading:0,time:t,visible:true,trusted:true,primary:true}),false,"Media cannot start another shared Wii action");
 const order={},phases=new Set();let oldBand=null,checked=0,sample=null;
 for(let i=0;i<(reduced?4:320);i++){
  tick();const f=frame(),p=f.petPose;if(!p?.wii)assert.fail("Original Wii pose absent");
  const expect=p.seated?"effect:beanbag":"hook:avatar/"+behind(p.point);
  assert.equal(f.band,behind(p.point));assert.equal(f.riders,1);assert.equal(f.bagLayer,!!p.seated);
  const body=createSpriteRecorder(originalTokens);body.translate(...p.point);body.scale(...p.scale);body.translate(-p.point[0],-p.point[1]);drawHeading(body,sprites.seated,p.point,p.heading,t,!reduced);const bodyCmd=body.finish()[0];
  const visibleProps=p.wii.phase==="approach"||p.wii.phase==="insert"||p.seated;
  const actual=f.slots[expect].commands,wanted=expect==="effect:beanbag"?["beanbag","playerCompact",...(visibleProps?["wii-props"]:[])]:["playerCompact",...(visibleProps?["wii-props"]:[])];
  assert.deepEqual(actual.map(c=>c.key),wanted);assert.deepEqual(actual.find(c=>c.key==="playerCompact"),bodyCmd);
  const compiled=compile.compose(f,{skyScale:1});const players=compiled.commands.filter(c=>c.key==="playerCompact"),props=compiled.commands.filter(c=>c.key==="wii-props");assert.equal(players.length,1);assert.equal(props.length,visibleProps?1:0);
  if(visibleProps){
   const c=props[0];assert.equal(c.painterBand,p.seated?"beanbag":behind(p.point));assert.equal(compiled.commands.indexOf(c),compiled.commands.indexOf(players[0])+1);
   const original=createNativeVectorRecorder();original.save();original.translate(...p.point);original.scale(...p.scale);original.translate(-p.point[0],-p.point[1]);paintWiiProps(original,p,t,reduced,createNativePath);original.restore();
   const projectedRecord=createNativeVectorRecorder();projected.specs["wii-props"].paint(projectedRecord,c.state);assert.deepEqual(projectedRecord.finish(),original.finish());
   if(!sample&&c.painterBand==="sofa")sample={commands:actual,frame:f};
  }
  phases.add(p.wii.phase);order[expect]=(order[expect]??0)+1;allBands.add(expect);checked++;totalFrames++;
  if(i===0||oldBand!==p.wii.phase||i%80===0){crt();oldBand=p.wii.phase;}
 }
 assert(phases.has("bowling"));if(!reduced)assert(phases.has("approach")&&phases.has("insert")&&phases.has("boot"));
 if(sample){
  // Previous front-only compiler bypass would place sofa props after the
  // entire world. Moving the exact immutable source pass must fail.
  const altered={...sample.frame,slots:{...sample.frame.slots,"hook:avatar/sofa":{commands:[],inactive:"test moved"}, "hook:avatar/front":{commands:sample.commands}}};
  assert.throws(()=>compile.compose(altered,{skyScale:1}),/same-band Wii/);badRouteChecks++;
 }
 const beforeExit=frame().petPose;assert(room.pointer({type:"pointermove"},{point:[700,320],unit:1},ctx()));tick();assert(!frame().wii,"Original Wii ends when leaving anchor; no phantom TV session");
 for(let i=0;i<90;i++)tick();assert(!frame().petPose?.wii);assert.equal(frame().riders,1);
 const fire=crt();assert(fire.commands.some(c=>c.kind==="native-vector-path"&&c.path?.ops?.some(o=>o.kind==="bezierCurveTo")||c.kind==="native-vector-path"&&c.ops?.some(o=>o.kind==="bezierCurveTo")||c.kind==="native-vector-path"));
 assert(media.activate({x:tvHit[0],y:tvHit[1],unit:1,owner:"tv-power",heading:0,time:t,visible:true,trusted:true,primary:true}));assert.equal(stage.dataset.loungeTv,"off");assert.equal(writes,1);
 const poweredOff=crt();controls.playGuitarRiff();assert(resumeAudio,"Audio startup must only occur after user action");
 doc.hidden=true;doc.dispatchEvent(new Event("visibilitychange"));assert.equal(doc.listeners.size,1);assert.throws(()=>projected.specs["wii-crt"].paint(createNativeVectorRecorder(),poweredOff.s),/Stale/);
 doc.hidden=false;const next=crt();assert(next.s!==poweredOff.s,"Fresh visible CRT source after park");
 media.dispose();media.dispose();assert.equal(doc.listeners.size,0);assert.equal(closeAudio,1);resumeAudio();await Promise.resolve();await Promise.resolve();assert(!stage.dataset.loungeRiff,"Pending audio cannot resurrect after disposal");assert.throws(()=>projected.specs["wii-crt"].paint(createNativeVectorRecorder(),next.s),/Stale/);
 assert.throws(()=>media.update({time:t}),/Disposed/);
 reports.push({reduced,origin,prior,checked,order,phases:[...phases],wiiHit,tvHit,exitKind:beforeExit.kind,visibilityListenersAfter:doc.listeners.size,powerWrites:writes});
}
assert(totalFrames>1200);assert(allBands.has("hook:avatar/sofa")&&allBands.has("effect:beanbag")&&allBands.has("hook:avatar/front"));assert(badRouteChecks>0);
assert(requirements.has("native-authored-text")&&[...requirements].some(x=>x.startsWith("native-gradient-path-")),"Original unsupported CRT source requirements must remain explicit");
console.log(JSON.stringify({sourceOnly:true,qualified:false,opaqueCrtQualified:false,pairedVisualQualified:false,normalScopeStill51:true,totalFrames,badRouteChecks,bands:[...allBands],crtRequirements:[...requirements],reports}));
