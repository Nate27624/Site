import {createMonitorMotion,monitorHit} from "./monitor-motion.js";
import {createRocketMotion,createPuppyMotion} from "./native-small-motion.js";
import {createDepthPainter,prepareDepthOcclusion,depthScratchRect} from "./depth-occlusion.js";
import {createAvatarRetention} from "./retained-avatar.js";
import {createKitchenActors,kitchenActorIds,kitchenPanIds,panMotionBounds,paintKitchenActor} from "./kitchen-actors.js";
import {drawTrimmed} from "./trimmed-atlas.js";
import {plateSubrects,dirtyIntersects} from "./plate-subrect.js";
import {petalDamage} from "./petal-damage.js";
import {createViewportPlateCache} from "./viewport-plate-cache.js";
import {deskCell,deskFrame,deskCompactDraw} from "./desk-atlas.js";
import {createDeskMotion} from "./desk-motion.js";
import {SHELF_IDS,SHELF_SOURCE,shelfCell} from "./shelf-atlas.js";
import {journalActive,journalCell} from "./journal-atlas.js";
import { registerLibrary } from "../../src/rooms/library/library.js";
import { paintRadialHalo } from "../../src/engine/render/radial-light.js";
import { branchBounds } from "../../src/rooms/pond/blossom-composite.js";
import { petalPose, pondPetalPose } from "../../src/rooms/pond/petal-motion.js";
import { frontGap } from "../../src/engine/core/scene-space.js";
import { createSceneGeometry } from "../../src/engine/scene/placement-data.js";
import { createPlayerHeading, drawHeading, playerBounds } from "./player-atlas.js";
import {createWorldDrive,driveDamage,createFloorClip,paintDriveShadow,paintDriveAvatar,avatarMaskOverlap,drivePaintKey} from "./player-drive.js";
import {paintCitadelAtlas,paintWindmillAtlas,windmillMotionBounds} from "./exterior-atlas.js";
import {paintScopeAtlas,scopeMotionBounds} from "./telescope-atlas.js";
import {createOrreryController,paintOrreryAtlas,orreryPlanetHit,orreryMotionBounds} from "./orrery-atlas.js";
import {clockHands,paintClockHands} from "./wall-clock.js";
import {stoolCell} from "./stool-atlas.js";
import { waitUntilVisible } from "./tab-lifecycle.js";
import { painterSlots, migratedEffectBounds, paintInBox } from "./painter-slots.js";
import { paintWaterfallCrest } from "../../src/rooms/pond/waterfall-visual.js";
import {paintWiiProps} from "./wii-props.js";
import {createWorldMailbox} from "./mailbox.js";
import {createLoungeSeatTargets,paintCushionContact} from "./lounge-seats.js";
import {createWorldMugs} from "./mugs.js";
import {createWorldPrinter} from "./printer.js";
import {createWorldLoungeMedia} from "./lounge-media.js";
import {spriteHit} from "./sprite-hit.js";
import { createLoungeCat, petGeometry, paintPetArm, paintPetGlove } from "./lounge-cat.js";
import { drawCatSleepMarks, sleepBreath } from "../../src/rooms/lounge/cat-sleep.js";
import { createWorldFrameQueue } from "./frame-queue.js";
import { mountWorldDailyDive } from "./daily-dive.js";
import { createPondAnimals } from "./pond-animals.js";
import { worldPaintHelpers } from "./paint-helpers.js";
import { drawPondFrogFlight } from "../../src/rooms/pond/frog.js";
import { drawPondTurtle } from "../../src/rooms/pond/turtle.js";
import { createWorldPond } from "./pond-simulation.js";
import { createWorldPondPainter } from "./pond-painter.js";
import { pondFlightBounds } from "../../src/rooms/pond/pond-surface-motion.js";
import { createRoomClock } from "../../src/engine/animation/room-clock.js";
import { mountWorldProfiler } from "./performance-profile.js";
const PURE_EFFECTS=new Set(["rocket-thruster","lab-puppy","sky-city","windmill","brass-scope","orrery","wall-clock","desk-chair-model"]);
const pureEffect=id=>PURE_EFFECTS.has(id)||id.startsWith("stool-");
const canvas = document.querySelector("canvas"),
  params = new URLSearchParams(location.search);
const profiler = mountWorldProfiler({enabled:params.get("measure")==="1",canvas});
canvas.dataset.boot = document.hidden ? "deferred" : "loading";
await waitUntilVisible(document);
profiler?.mark("visibleBootStartMs");
canvas.dataset.boot = "loading";
const ctx = canvas.getContext("2d", { alpha: false });
// Explicit experimental opt-in, not the default hidden-memory policy.
const parkedPlateMode=params.get("retain-parked-plates");
const parkedPlateBudget=parkedPlateMode==="3m"||parkedPlateMode==="cost3m"||parkedPlateMode==="cost3m-hold"?3000000:0;
const parkedProbe=params.get("parked-cache-probe")==="1"&&!!profiler;
const parkedCacheBuildRecords=(parkedPlateBudget||parkedProbe)&&profiler?[]:null;
const parkedReturnFrames=parkedProbe?[]:null;
let parkedProbeArmed=false;
const viewportPlates=createViewportPlateCache({enabled:!params.has("no-cache-plates"),costAwarePark:parkedPlateMode==="cost3m"||parkedPlateMode==="cost3m-hold",holdEvictedOnRestore:parkedPlateMode==="cost3m-hold",profileBuild:profiler?(ms,image,pixels)=>{
  profiler.cacheBuild(ms);
  if(parkedCacheBuildRecords){
    if(parkedCacheBuildRecords.length===128)parkedCacheBuildRecords.shift();
    parkedCacheBuildRecords.push({name:(image.src??image.url??"").split("/").at(-1),pixels,ms,atMs:performance.now()});
  }
}:null});
const json = async (url) => { const response = await fetch(url); if (response.ok === false) throw Error("Missing world asset: " + url); return response.json(); };
const asset = "../assets/layered/"; // Relative to the staged /test/ entry, including repository subpaths.
const [map, branches] = await Promise.all([
  json("world.json"),
  json(asset + "blossom-motion.json"),
]);
profiler?.mark("sceneManifestReadyMs");
const painter = painterSlots(map);
// The staged manifest/boxes are immutable in authored world coordinates.
// Resolve the recurring effects once, not on every animation frame.
const changedPrinter=params.has("printer-changed-damage");
const recurringDamage = migratedEffectBounds(map,{changedPrinter});
const depthAssets=map.depthOcclusion&&!params.has("no-extra-depth")?
 fetch("world-depth-alpha.bin").then(async response=>{
  if(!response.ok)throw Error("Missing authored depth alpha");
  return new Uint8Array(await response.arrayBuffer());
 }):null;
const sprites = {},
  rects = {};
const paths = {
  sky: asset + "sky.webp",
  branches: asset + "blossom-branches.png",
  veil: asset + "prepared-waterfall/waterfall-veil.png",
  streaks: asset + "prepared-waterfall/waterfall-streaks.png",
  headings: "player-headings.webp",
};
const loadHit=(name,size)=>fetch(name+"-hit.bin").then(async r=>{if(!r.ok)throw Error(name+" hit missing");const a=new Uint8Array(await r.arrayBuffer());if(a.length!==size[0]*size[1])throw Error(name+" hit size");return a;});
if(map.puppyMotion)paths.puppy="puppy.png";
const cityMask=map.exterior?loadHit("city",[333,165]):null;
const scopeMask=map.telescope?loadHit("scope",[158,203]):null;
const orreryMask=map.orrery?fetch("orrery-hit.bin").then(async r=>{if(!r.ok)throw Error("Orrery hit missing");const a=new Uint8Array(await r.arrayBuffer());if(a.length!==339*344)throw Error("Orrery mask");return a;}):null;
const deskMask=map.desk?fetch("desk-hit.bin").then(async r=>{if(!r.ok)throw Error("Desk hit mask unavailable");const a=new Uint8Array(await r.arrayBuffer());if(a.length!==159*161)throw Error("Desk mask length");return a;}):null;
const printerMask=map.printer?fetch("printer-hit.bin").then(async r=>{if(!r.ok)throw Error("Printer hit mask unavailable");const a=new Uint8Array(await r.arrayBuffer());if(a.length!==map.printerMask.size[0]*map.printerMask.size[1])throw Error("Printer hit mask size");return a;}):null;
const mailMask=map.mailbox?Promise.all(Object.entries(map.mailMasks).map(async([n,m])=>{
 const r=await fetch(n+"-hit.bin");if(!r.ok)throw Error("Mailbox mask unavailable");
 const a=new Uint8Array(await r.arrayBuffer());if(a.length!==m.size[0]*m.size[1])throw Error("Mailbox mask size");return [n,a];
})):null;
const mediaMask=map.media?Promise.all(Object.entries(map.mediaMasks).map(async([n,m])=>{
 const r=await fetch(n+"-hit.bin");if(!r.ok)throw Error("Media mask unavailable");
 const a=new Uint8Array(await r.arrayBuffer());if(a.length!==m.size[0]*m.size[1])throw Error("Media mask size");return [n,a];
})):null;
const catMask=map.cat?fetch("cat-hit.bin").then(r=>{if(!r.ok)throw new Error("Cat alpha mask unavailable");return r.arrayBuffer();}):null;
const pondAssets=map.pond?Promise.all([
  json("pond/pond.json"),
  fetch("pond/water-hit.bin").then(r=>{if(!r.ok)throw new Error("Pond hit mask unavailable");return r.arrayBuffer();}),
]):null;
if(map.cat)Object.assign(paths,{cat:"cat.png",seated:"player-seated.webp"});
if(map.playerCompact){delete paths.headings;delete paths.seated;paths.playerCompact="player-compact.webp";}
if(map.exterior)paths.exteriorAtlas="exterior-atlas.png";
if(map.telescope)paths.scopeAtlas="scope-atlas.png";
if(map.orrery)paths.orreryAtlas="orrery-atlas.png";
if(map.clock)paths.clockFace="clock-face.png";
if(map.kitchenActors){paths.kitchenFridge="fridge-atlas.png";for(const [i,id] of kitchenPanIds.entries())paths[id]="pan-"+i+".png";}
if(map.stools)for(const s of map.stools)paths["stool-"+s.i]="stool-"+s.i+".png";
if(map.loungeSeats)paths.beanbag="beanbag.png";
if(map.mugs)for(const n of ["coffee-table","table-clean-left","table-clean-right","cup-left","cup-right"])paths[n]=n+".png";
if(map.deskCompact)paths.deskCompact="desk-compact.png";
else if(map.desk)Object.assign(paths,{deskRear:"desk-rear.png",deskFront:"desk-front.png"});
if(map.monitorMotion)paths.monitorOriginal="desk-monitors.webp";
if(map.shelves)Object.assign(paths,{shelfSource:"shelf-source.png",shelfAtlas:"shelf-atlas.png"});
if(map.journal)paths.journalAtlas="journal-atlas.png";
if(map.mailbox)Object.assign(paths,{mailbox:"mailbox.png","mail-door":"mail-door.png"});
if(map.animals)Object.assign(paths,{frogRock:"frog-rock.png",frogPerched:"frog-perched.png",turtleBank:"turtle-bank.png",turtlePosed:"turtle-posed.png"});
if(map.pond){
  paths.lilies="pond/lilies.png";
  if(map.koiAtlas&&!params.has("strip-koi"))Object.assign(paths,{orangeAtlas:"pond/orange-atlas.png",blueAtlas:"pond/blue-atlas.png"});
  else Object.assign(paths,{orange:"pond/orange.png",blue:"pond/blue.png"});
}
for (const [name, l, t, r, b] of map.layers) {
  paths[name] = name + ".webp";
  rects[name] = [l / 1.5 - 28, t / 1.5 - 53, (r - l) / 1.5, (b - t) / 1.5];
}
// Preserve unconstrained foreground decode throughput measured on the existing
// baseline. If hidden before requests are admitted, wait for foreground.
async function bootVisible() {
  while (document.hidden) {
    canvas.dataset.boot = "deferred";
    await waitUntilVisible(document);
  }
  canvas.dataset.boot = "loading";
}
const decodeImages = async () => {
  await bootVisible();
  return Promise.all(Object.entries(paths).map(async ([name, url]) => {
    const image = new Image();
    image.src = url;
    await image.decode();
    sprites[name] = image;
  }));
};
await Promise.all([
  cityMask, scopeMask, orreryMask, deskMask, printerMask, mailMask,
  mediaMask, catMask, pondAssets, depthAssets, decodeImages(),
]);
await bootVisible();
profiler?.mark("imageDecodeCompleteMs");
if(map.playerCompact){for(const k of ["headings","seated"])sprites[k]={atlas:sprites.playerCompact,compactEntries:map.playerCompact.entries[k]};}
const rocketMotion=map.rocketMotion?createRocketMotion(map.boxes["rocket-thruster"]):null;
const puppyMotion=map.puppyMotion?createPuppyMotion(map.boxes["lab-puppy"],sprites.puppy,map.puppyMotion.sprite.alphaBounds):null;
const depthPainter=depthAssets?createDepthPainter(prepareDepthOcclusion(map.depthOcclusion,await depthAssets)):null;
let pond=null,pondPainter=null,pondPoses=null,flightDirty=null,priorFlightDirty=null;
if(pondAssets){
  const [meta,mask]=await pondAssets;
  pond=createWorldPond(new Uint8Array(mask),meta.mask.bankBox);
  pondPainter=createWorldPondPainter({...sprites,koiCompact:map.koiCompact});
}
const animals=map.animals?createPondAnimals():null;
const actorPaint=map.animals?worldPaintHelpers(ctx):null;
let actorState=animals?.update(0),animalFlight=null,priorAnimalFlight=null,actorDamage=[];
const cat=map.cat?createLoungeCat(map.boxes.cat):null;
const catHit=cat?new Uint8Array(await catMask):null;
if(cat&&catHit.length!==map.catSprite.size[0]*map.catSprite.size[1])throw new Error("Invalid cat hit mask");
let petPose=null,previousPet=null;
const { depthGroups, railPaths } = createSceneGeometry(false);
const tree = map.boxes["blossom-sway"],
  flow = map.boxes["water-flow"];
const clock = createRoomClock(),
  keys = new Set();
const stats = (window.world = {
  frames: 0,
  hits: 0,
  moves: 0,
  suspends: 0,
  draws: 0,
  time: 0,
  depth: "front",
  parked: false,
  backingPixels: canvas.width*canvas.height,
  pixels: [...new Set(Object.values(sprites).map(i=>i.atlas??i))].reduce((n,i)=>n+i.width*i.height,0),
});
if(parkedPlateBudget){stats.parkedPlateLimit=parkedPlateBudget;stats.parkedPlateCache=null;}
if(parkedCacheBuildRecords)stats.parkedCacheBuilds=()=>parkedCacheBuildRecords.slice();
if(parkedProbe){stats.parkedReturnFrames=()=>parkedReturnFrames.slice();stats.parkedProfileSnapshot=()=>profiler.report();}
if(depthPainter)stats.depthOcclusion=depthPainter.snapshot;
if(rocketMotion)stats.rocketState=rocketMotion.snapshot;
if(puppyMotion)stats.puppyState=puppyMotion.snapshot;

const depthProbeCounters=params.has("depth-probe-profile")?{frames:0,maskedFrames:0,rollingMaskedFrames:0,retainedFrames:0,retainedMaskedFrames:0}:null;
if(depthProbeCounters)stats.depthProbe=depthProbeCounters;
const depthCompositeCache=!params.has("no-depth-composite-cache");
// Opt in until masked and unmasked visual/presentation qualification passes.
// The shared direct renderer keeps final pixels, not a second avatar surface.
const avatarRetention=params.has("retain-avatar-damage")?createAvatarRetention():null;
if(avatarRetention)stats.avatarRetainedFrames=0;
if(pond)stats.pondState=()=>pond.snapshot(stats.time);
if(animals)stats.animalState=()=>structuredClone(actorState);
if(cat)stats.catState=()=>structuredClone(petPose);
const noop = () => {};
const reducedMotion = matchMedia("(prefers-reduced-motion: reduce)");
let lamp,journal,journalAt=-100,previousJournal=false,journalButton=null,lit=-100;
const shelfPaint=new Map(),shelfPaths=new Map(),shelfButtons=[],shelfForeground=[];
let priorShelves=new Set();
const orrery=map.orrery?createOrreryController():null,orreryHit=orreryMask?await orreryMask:null;
let orreryState=null,orreryButton=null;
const cityHit=cityMask?await cityMask:null,scopeHit=scopeMask?await scopeMask:null;
let cityAt=-100,scopeAt=-100,priorCity=-1,priorWind=-1,priorScope=-1,priorScopeAge=100,cityButton=null,scopeButton=null;
const bumpCity=()=>{if(!reducedMotion.matches)cityAt=clock.time;};
const focusScope=()=>{if(!reducedMotion.matches)scopeAt=clock.time;};

const turnOrrery=()=>orrery?.activate(clock.time,reducedMotion.matches);
const turnJournal=()=>{if(map.journal&&!reducedMotion.matches)journalAt=clock.time;};
const library=registerLibrary({
  stage: new EventTarget(),
  registerSprite: noop,
  registerArt(id,label,box,source,draw){
    if(map.shelves&&SHELF_IDS.includes(id)){
      const shape=id==="library-east"?"M674.2 248L730.5 234V339.4L679 353.7L674.2 352.3Z":"M673 246.3L731.5 233.7V339.1L679 353.8L673 352Z";
      shelfPaint.set(id,{source,path:new Path2D(shape),paint:draw.authoredSplit.effect});
    }
  },
  getContext:()=>ctx,
  getAccents: noop,getTime:()=>stats.time,
  ...worldPaintHelpers(ctx),cyan:"#a5fbff",
  cut(d){let p=shelfPaths.get(d);if(!p){p=new Path2D(d);shelfPaths.set(d,p);}
    ctx.save();ctx.clip(p);ctx.drawImage(sprites.shelfSource,SHELF_SOURCE[0],SHELF_SOURCE[1]);ctx.restore();},
  motion:{checked:true},reduce:reducedMotion,gold:"#ffe58a",
  journalAtlas:map.journal?key=>({image:sprites.journalAtlas,rect:journalCell(key),trim:map.journalCompact?.entries[key-1]}):null,
  star(x,y,r,c){ctx.save();ctx.translate(x,y);ctx.fillStyle=c;ctx.beginPath();
    for(let j=0;j<8;j++){const d=j%2?r*.23:r;ctx.lineTo(d*Math.cos(j*Math.PI/4),d*Math.sin(j*Math.PI/4)*1.38);}ctx.fill();ctx.restore();},
  bakedGroundLight: noop,
  halo: (...a) => paintRadialHalo(ctx, ...a),
  registerNook(id, label, box, source, path, draw) {
    // The stock journal and lectern are baked BEFORE the independently drawn
    // shelf rows. Preserve their authored foreground silhouettes in both
    // the resting atlas and the live shelf painter, not just the page effect.
    if(map.journal&&map.shelves&&(id==="lectern"||id==="open-journal")){
      const [x,y,w,h]=box,[a,b,c,d]=source;
      const pathInWorld=new Path2D();
      pathInWorld.addPath(new Path2D("M-1000 -1000H2000V2000H-1000Z "+path),new DOMMatrix([w/c,0,0,h/d,x-a*w/c,y-b*h/d]));
      shelfForeground.push(pathInWorld);
    }
    if (id === "reading-lamp")
      lamp = {
        source,
        path: new Path2D(path),
        paint: draw.authoredSplit.effect,
      };
    if(id==="open-journal"&&map.journal)journal={source,path:new Path2D(path),paint:draw.authoredSplit.effect};
  },
});
const turnShelves=()=>{if(map.shelves&&!reducedMotion.matches)for(const id of SHELF_IDS)library.toggleShelf(id,clock.time);};
function lantern(t) {
  const [x, y, w, h] = map.boxes["reading-lamp"],
    [u, v, b, d] = lamp.source;
  ctx.save();
  ctx.beginPath();
  ctx.rect(x, y, w, h);
  ctx.clip();
  ctx.translate(x, y);
  ctx.scale(w / b, h / d);
  ctx.translate(-u, -v);
  lamp.paint(t, t - lit);
  ctx.restore();
}
let player = null,
  previous = null,
  burst = -100,
  full = true,
  raf = 0,
  unit,
  left,
  top;
const fixed = params.has("pose");
const legacyFlight = params.has("static-player");
const nativeMediaMasks=mediaMask?Object.fromEntries(await mediaMask):null;
const media=nativeMediaMasks?createWorldLoungeMedia(ctx,map,nativeMediaMasks,reducedMotion,{fixed}):null;
if(media)stats.mediaState=media.snapshot;
const printer=printerMask?createWorldPrinter(ctx,map,await printerMask,reducedMotion,{fixed}):null;
if(printer)stats.printerState=printer.snapshot;
const heading = createPlayerHeading();
const drive=createWorldDrive(map),driveFloorClip=createFloorClip(drive.surfaces);
const playerDriveEnabled=!!sprites.seated&&!params.has("no-player-drive");
let priorDriveShadow=null;
const monitors=map.monitorMotion?createMonitorMotion(sprites.monitorOriginal):null;
if(monitors)stats.monitorState=monitors.snapshot;
const desk=map.desk?createDeskMotion():null,deskHit=deskMask?await deskMask:null;
let deskPose=null,priorDeskPose=null,deskButton=null,priorDeskActive=false,lastDeskTravel=-100;
const sitDesk=(point,anchor=point)=>{
 if(!desk)return false;
 if(!desk.start(point,heading.angle,clock.time,clock.time-lastDeskTravel<.14?heading.travel:[0,0],reducedMotion.matches,anchor))return false;
 cat?.leave();mugs?.stop();return true;
};
const playWii=point=>{
 desk?.detach(clock.time);
 if(cat.startWii(point,heading.angle,clock.time,reducedMotion.matches))media.wakeWii();
};
const loungeSeats=map.loungeSeats&&!fixed?createLoungeSeatTargets(map,nativeMediaMasks,(place,point,before)=>{desk?.detach(clock.time);return cat.sitAt(place,point,heading.angle,clock.time,reducedMotion.matches,false,before??point);},playWii):null;
if(map.loungeSeats)stats.wiiState=()=>({state:cat.wiiState(stats.time),shot:media.wiiShot()});
if(map.loungeSeats)stats.seatState=()=>({pose:structuredClone(petPose),bagScale:cat.bagScale(stats.time)});
let prevBag=[1,1],previousClock=-1,prevStools=[0,0,0],priorPetalFrame=null;
const kitchenActors=map.kitchenActors?createKitchenActors(map.kitchenActors):null,kitchenButtons=[];
let kitchenState=kitchenActors?.update(0,reducedMotion.matches),previousKitchen=kitchenState;
if(kitchenActors)stats.kitchenActors=()=>structuredClone(kitchenState);
if(map.stools)stats.stoolState=()=>({pose:structuredClone(petPose),pressure:cat.stoolPressure(stats.time,reducedMotion.matches)});
let sipPose=null,previousSip=null;
const mugs=map.mugs?createWorldMugs(ctx,map,sprites,nativeMediaMasks["coffee-table"],reducedMotion,{
 fixed,clock:()=>clock.time,begin:()=>{desk?.detach(clock.time);cat?.leave();keys.clear();},finish:(point,a)=>{player=point;heading.set(a);}
}):null;
if(mugs)stats.mugState=mugs.snapshot;
const frameQueue=createWorldFrameQueue();
let ui=null,menuOpen=false,lastMouse=null,catButton=null,priorMailActive=false;
const mailbox=mailMask?createWorldMailbox(ctx,map,sprites,Object.fromEntries(await mailMask),reducedMotion,{fixed,clock:()=>clock.time,onOpenRequest:profiler?(name,timestamp,mode)=>profiler.openRequest(name,timestamp,mode):undefined,open:()=>{desk?.detach(clock.time);library.setBookPointer(-1,-1);mugs?.stop();cat?.leave();keys.clear();profiler?.opened("mailbox");}}):null;
if(mailbox)stats.mailboxState=mailbox.snapshot;
let layoutKey;
function viewportGeometry() {
  const density = Math.min(devicePixelRatio,
    Math.sqrt(2100000 / Math.max(1, innerWidth * innerHeight)));
  const width = Math.max(1, Math.floor(innerWidth * density));
  const height = Math.max(1, Math.floor(innerHeight * density));
  const key = [innerWidth, innerHeight, width, height].join("/");
  return {width,height,key};
}
function clearParkedPlates(){
  viewportPlates.reset();
  stats.cachedPlates=viewportPlates.snapshot();
  if(parkedPlateBudget)stats.parkedPlateCache=null;
}
function resize() {
  if (document.hidden) return false;
  const {width,height,key}=viewportGeometry();
  if (layoutKey === key && canvas.width === width && canvas.height === height) return false;
  layoutKey = key;
  avatarRetention?.reset();
  if(parkedPlateBudget)viewportPlates.restore(key);
  else viewportPlates.reset();
  if(parkedPlateBudget)stats.parkedPlateCache=null;
  if (canvas.width !== width) canvas.width = width;
  if (canvas.height !== height) canvas.height = height;
  stats.backingPixels = width * height;
  unit = Math.min(
    (innerWidth - 2 * Math.min(26, Math.max(8, innerWidth * 0.012))) / 1344,
    innerHeight / 862,
  );
  left = (innerWidth - 1344 * unit) / 2;
  top = (innerHeight - 756 * unit) / 2;
  full = true;
  for(const [id,b] of [...shelfButtons,...kitchenButtons]){const [x,y,w,h]=map.boxes[id];Object.assign(b.style,{left:left+x*unit+"px",top:top+y*unit+"px",width:w*unit+"px",height:h*unit+"px"});}
  for(const [button,id] of [[cityButton,"sky-city"],[scopeButton,"brass-scope"]])if(button){const [x,y,w,h]=map.boxes[id];Object.assign(button.style,{left:left+x*unit+"px",top:top+y*unit+"px",width:w*unit+"px",height:h*unit+"px"});}
  if(orreryButton){const [x,y,w,h]=map.boxes.orrery;Object.assign(orreryButton.style,{left:left+x*unit+"px",top:top+y*unit+"px",width:w*unit+"px",height:h*unit+"px"});}
  if(deskButton){const [x,y,w,h]=map.boxes["desk-chair-model"];Object.assign(deskButton.style,{left:left+x*unit+"px",top:top+y*unit+"px",width:w*unit+"px",height:h*unit+"px"});}
  if(journalButton){const [x,y,w,h]=map.boxes["open-journal"];Object.assign(journalButton.style,{left:left+x*unit+"px",top:top+y*unit+"px",width:w*unit+"px",height:h*unit+"px"});}
  ui?.resize();
  media?.resize(left,top,unit);
  loungeSeats?.resize(left,top,unit);
  printer?.resize(left,top,unit);
  mugs?.resize(left,top,unit);
  mailbox?.resize(left,top,unit);
  if(catButton){
    const [x,y,w,h]=map.boxes.cat;
    Object.assign(catButton.style,{left:(left+x*unit)+"px",top:(top+y*unit)+"px",width:w*unit+"px",height:h*unit+"px"});
  }
  return true;
}
function pointer(e) {
  if(menuOpen||mailbox?.isOpen())return;
  if(map.ui){lastMouse={x:e.clientX,y:e.clientY};if(e.pointerType==="mouse")document.documentElement.classList.add("realm-mouse");}
  const next = [(e.clientX - left) / unit, (e.clientY - top) / unit];
  if(e.isTrusted)stats.moves++;
  // Native sipping tolerates small cursor jitter; a deliberate new click
  // still routes to its action and movement farther away ends the sip.
  if(e.type==="pointermove"&&mugs?.keepsPointer(next[0],next[1],unit))return;
  mugs?.stop();
  if(player){heading.steer(next[0]-player[0],next[1]-player[1]);if(Math.hypot(next[0]-player[0],next[1]-player[1])>0)lastDeskTravel=clock.time;}
  player=next;
  if(map.shelves)library.setBookPointer(...next);
  cat?.move(next,clock.time,reducedMotion.matches,unit);
  desk?.move(next,clock.time,reducedMotion.matches);
}
canvas.onpointermove = pointer;
canvas.onpointerleave = (e) => {
  library.setBookPointer(-1,-1);
  if(!menuOpen&&!mailbox?.isOpen()&&!ui?.contains(e?.relatedTarget)){if(!sipPose)player = null;}
};
// Read-only replay diagnostic; no GPU readback or per-frame allocations.
stats.treePetalState=()=>Array.from({length:20},(_,i)=>petalPose(i,stats.time,stats.time-burst));
function scatter() {
  burst = clock.time;
  stats.hits++;
}
let puppyPointerCandidate=false;
canvas.addEventListener("pointercancel",()=>{puppyPointerCandidate=false;});
canvas.onclick=e=>{
 const armed=puppyPointerCandidate;puppyPointerCandidate=false;
 if(!armed||!puppyMotion||!e.isTrusted||e.button!==0||menuOpen||mailbox?.isOpen())return;
 puppyMotion.click([(e.clientX-left)/unit,(e.clientY-top)/unit],clock.time,reducedMotion.matches);
};
canvas.onpointerdown = (e) => {
  puppyPointerCandidate=false;
  if(menuOpen||mailbox?.isOpen())return;
  const before=deskPose?.point??sipPose?.point??petPose?.point??player;
  pointer(e);
  const [x, y] = player;
  // In native room ordering the dog sits above the lab bench/tools. No
  // action on mere pointerdown; commit only a subsequent trusted click.
  if(puppyMotion&&e.isTrusted&&e.isPrimary!==false&&e.button===0&&puppyMotion.hit([x,y])){puppyPointerCandidate=true;return;}
  if(desk&&spriteHit(deskHit,[159,161],map.boxes["desk-chair-model"],[x,y],unit)){sitDesk(before??player,player);return;}
  if(media?.action(x,y,unit)||printer?.action(x,y,unit)||mailbox?.action(x,y,unit,e.timeStamp)||mugs?.action(x,y,unit,before))return;
  if(cat){
    if(spriteHit(catHit,map.catSprite.size,map.boxes.cat,[x,y],unit)){
      desk?.detach(clock.time);cat.sit(player,heading.angle,clock.time,reducedMotion.matches);return;
    }
  }
  if(loungeSeats?.action(x,y,unit,before)){desk?.detach(clock.time);return;}
  if(kitchenActors?.action(x,y,clock.time,reducedMotion.matches))return;
  if(animals){
    const contains=([l,t,w,h])=>x>=l&&x<=l+w&&y>=t&&y<=t+h;
    if(contains(map.boxes["frog-hit"])){animals.jump(clock.time,reducedMotion.matches);return;}
    if(contains(map.boxes["turtle-hit"])){animals.toggle(clock.time,reducedMotion.matches);return;}
  }
  if(pond){
    const [px,py,pw,ph]=map.boxes["pond-flight"];
    const sx=15+(x-px)*560/pw,sy=605+(y-py)*340/ph;
    if(pond.feed(sx,sy,clock.time,{still:reducedMotion.matches}))return;
  }
  if(scopeHit&&spriteHit(scopeHit,[158,203],map.boxes["brass-scope"],[x,y],unit)){focusScope();return;}
  if(cityHit&&spriteHit(cityHit,[333,165],map.boxes["sky-city"],[x,y],unit)){bumpCity();return;}
  if(orrery&&orreryState){
    const [l,v,w,h]=map.boxes.orrery;
    if(spriteHit(orreryHit,[339,344],map.boxes.orrery,[x,y],unit)||orreryPlanetHit(orreryState.frame,(x-l)*226/w,(y-v)*229/h)){turnOrrery();return;}
  }
  if(journal){
    const [l,v,w,h]=map.boxes["open-journal"],[a,b,c,d]=journal.source;
    if(ctx.isPointInPath(journal.path,a+(x-l)*c/w,b+(y-v)*d/h)){turnJournal();return;}
  }
  for(const [id,s] of shelfPaint){
    const [l,v,w,h]=map.boxes[id],[a,b,c,d]=s.source;
    if(ctx.isPointInPath(s.path,a+(x-l)*c/w,b+(y-v)*d/h)){turnShelves();return;}
  }
  const [l, v, w, h] = map.boxes["reading-lamp"],
    [a, b, c, d] = lamp.source;
  if (
    ctx.isPointInPath(lamp.path, a + ((x - l) * c) / w, b + ((y - v) * d) / h)
  ) {
    lit = clock.time;
    stats.lights = (stats.lights || 0) + 1;
  }
  if (
    x >= tree[0] &&
    x <= tree[0] + tree[2] &&
    y >= tree[1] &&
    y <= tree[1] + tree[3]
  )
    scatter();
};
if(monitors&&!fixed)canvas.addEventListener("click",e=>{
  if(e.button!==0||menuOpen||mailbox?.isOpen()||reducedMotion.matches)return;
  const [x,y]=[(e.clientX-left)/unit,(e.clientY-top)/unit];
  if(monitorHit(x,y))monitors.activate(clock.time);
});
onkeydown = (e) => {
  if(menuOpen||mailbox?.isOpen())return;
  mugs?.stop();
  if (e.code === "Space" && !e.repeat) scatter();
  if(e.key==="Escape"){desk?.detach(clock.time);cat?.leave();return;}
  if (e.key.startsWith("Arrow")) {
    desk?.detach(clock.time);cat?.leave();
    keys.add(e.key);
    player ??= [672, 378];
  }
};
onkeyup = (e) => keys.delete(e.key);
onblur = () => keys.clear();
function behind([x, y]) {
  for (const [id, box, band] of [
    ["blossom-tree", tree, "tree"],
    ["sofa", map.boxes.sofa, "sofa"],
    ["coffee-table", map.boxes["coffee-table"], "table"],
  ]) {
    const [l, t, w, h] = box;
    if (x < l - 18 || x > l + w + 18 || y < t || y > t + h + 30) continue;
    if (frontGap(box, depthGroups.find((g) => g.ids[0] === id).front, x, y) > 0)
      return band;
  }
  for (const { id, paths } of railPaths) {
    if (!id.startsWith("stair-rail")) continue;
    for (const path of paths)
      for (let i = 1; i < path.length; i++) {
        const [a, b] = path[i - 1],
          [c, d] = path[i],
          u = Math.max(0, Math.min(1, (x - a) / (c - a || 1)));
        const gap = b + (d - b) * u - y;
        if (Math.abs(a + (c - a) * u - x) < 17 && gap > 0 && gap < 60)
          return "rails";
      }
  }
  return "front";
}
function paintTree(t) {
  const [x, y, w, h] = tree;
  ctx.save();
  ctx.translate(x, y);
  ctx.scale(w / 260, h / 241);
  ctx.beginPath();
  ctx.rect(0, 0, 260, 241);
  ctx.clip();
  for (let i = 0; i < 20; i++) {
    const p = petalPose(i, t, t - burst);
    if (!p.visible) break;
    ctx.globalAlpha = p.alpha;
    ctx.fillStyle = "#ffd4ec";
    ctx.beginPath();
    ctx.ellipse(p.x, p.y, 3, 1.5, p.angle, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.globalAlpha = 1;
  drawTrimmed(ctx,sprites.branches,map.blossomCompact?.entries[0],[0,0,260,241],[0,0,260,241]);
  const step = (map.step + Math.floor(t * 15)) % 108;
  stats.step = step;
  branches.forEach(([px, py, angles], i) => {
    const [l, v, b, d] = branchBounds[i];
    ctx.save();
    ctx.translate(px, py);
    ctx.rotate(angles[step]);
    drawTrimmed(ctx,sprites.branches,map.blossomCompact?.entries[i+1],
      [((i+1)%4)*260+l,Math.floor((i+1)/4)*241+v,b,d],[l-px,v-py,b,d]);
    ctx.restore();
  });
  stats.draws += 13;
  ctx.restore();
}
function waterfall(t) {
  const [x, y, w, h] = flow;
  ctx.save();
  ctx.translate(x, y);
  ctx.scale(w / 225, w / 225);
  ctx.beginPath();
  ctx.moveTo(6, 80);
  for (const [a, b] of [
    [56, 98],
    [112.5, 119],
    [169, 140],
    [218, 160],
    [216, (225 * h) / w],
    [6, (225 * h) / w],
  ])
    ctx.lineTo(a, b);
  ctx.closePath();
  ctx.clip();
  for (const [image, period, delay, alpha] of [
    [sprites.veil, 2.84, 0, 0.72],
    [sprites.streaks, 1.64, 0.546, 0.86],
  ]) {
    ctx.globalAlpha = alpha;
    for (
      let v = ((((t + delay) / period) % 1) - 1) * image.height;
      v < (225 * h) / w;
      v += image.height
    ) {
      ctx.drawImage(image, 0, v);
      stats.draws++;
    }
  }
  ctx.restore();
}
function pondPetals(t) {
  ctx.save();
  ctx.translate(152, 393);
  ctx.lineWidth = 0.45;
  for (let i = 0; i < 5; i++) {
    const p = pondPetalPose(i, t);
    if (p.wet > 0) {
      ctx.globalAlpha = 0.54 * Math.sin(Math.PI * p.wet) * (1 - 0.22 * p.wet);
      ctx.beginPath();
      ctx.ellipse(p.x, p.y, p.radius, p.radius * 0.37, 0, 0, Math.PI * 2);
      ctx.strokeStyle = "#fff0ff";
      ctx.stroke();
    }
    ctx.globalAlpha = p.opacity * (1 - 0.35 * p.wet);
    ctx.beginPath();
    ctx.ellipse(p.petalX, p.petalY, 2.6, 1.1, p.angle, 0, Math.PI * 2);
    ctx.fillStyle = "#ffb9d8";
    ctx.strokeStyle = "#cf5795";
    ctx.fill();
    ctx.stroke();
  }
  ctx.restore();
}
function render(t, dt) {
  if (player && keys.size) {
    const before=player;
    player = [
      Math.max(
        0,
        Math.min(
          1344,
          player[0] +
            dt * 300 * (keys.has("ArrowRight") - keys.has("ArrowLeft")),
        ),
      ),
      Math.max(
        0,
        Math.min(
          756,
          player[1] + dt * 300 * (keys.has("ArrowDown") - keys.has("ArrowUp")),
        ),
      ),
    ];
    heading.steer(player[0]-before[0],player[1]-before[1]);
  }
  if(!menuOpen)heading.step(dt,!reducedMotion.matches);
  stats.heading=heading.angle;
  stats.draws = 0;
  stats.time = t;
  petPose=cat?.update(t)??null;
  sipPose=mugs?.update(t)??null;
  deskPose=desk?.update(t)??null;
  if(desk)stats.desk=desk.snapshot();
  media?.updateWii(cat?.wiiState(t),t);
  const catLayer=petPose&&petPose.seatKind==="sofa"&&(petPose.kind==="petting"||petPose.kind==="seated"||petPose.kind==="landing"&&petPose.seated);
  const bagLayer=map.loungeSeats&&petPose?.seatKind==="beanbag"&&petPose.seated;
  const priorOrreryFrame=orreryState?.frame;
  if(orrery){orreryState=orrery.update(t,reducedMotion.matches);stats.orrery={...orreryState.frame,active:orreryState.active,serial:orreryState.serial};}
  const monitorDamage=monitors?.update(t,reducedMotion.matches)??[];
  const smallStill=reducedMotion.matches;
  const rocketState=rocketMotion?.update(t,smallStill),puppyState=puppyMotion?.update(t,smallStill);
  if(profiler&&(rocketMotion||puppyMotion))stats.smallMotionDrawMs={rocket:0,puppy:0};
  const rest=reducedMotion.matches,cityAge=rest?100:t-cityAt,scopeAge=rest?100:t-scopeAt;
  const cityTime=rest?0:cityAge<3?t:Math.floor(t*30)/30,windTime=rest?0:Math.floor(t*30)/30,scopeTime=rest?0:scopeAge<3.3?t:Math.floor(t*20)/20;
  if(map.exterior)stats.exterior={cityTime,windTime,cityAge};if(map.telescope)stats.telescope={time:scopeTime,age:scopeAge};
  const clockStep=reducedMotion.matches?1000:50;
  const wallTime=map.clock?Math.floor(Date.now()/clockStep)*clockStep:0;
  const clockDate=map.clock?new Date(wallTime):null;
  if(map.clock)stats.wallClock={time:wallTime,hands:clockHands(clockDate)};
  const stoolValues=map.stools?cat.stoolPressure(t,reducedMotion.matches):prevStools;
  const stoolDamage=map.stools?map.stools.filter(s=>stoolValues[s.i]!==prevStools[s.i]).map(s=>map.boxes["stool-"+s.i]):[];
  const kitchenDamage=[];
  if(kitchenActors){
    kitchenState=kitchenActors.update(t,reducedMotion.matches);
    if(kitchenState.cell!==previousKitchen.cell)kitchenDamage.push(map.boxes["kitchen-fridge"]);
    for(const [i,id] of kitchenPanIds.entries())if(kitchenState.angles[i]!==previousKitchen.angles[i])
      kitchenDamage.push(panMotionBounds(map.boxes[id],map.kitchenActors.pans[i].entries[0].pivot,previousKitchen.angles[i],kitchenState.angles[i]));
  }
  const bagScale=map.loungeSeats?cat.bagScale(t):[1,1];
  const mailActive=mailbox?.active(t)??false;
  const liveJournal=!!journal&&journalActive(t,t-journalAt,reducedMotion.matches);
  if(journal)stats.journal={active:liveJournal,age:t-journalAt};
  const liveShelves=new Set(map.shelves&&!reducedMotion.matches?SHELF_IDS.filter(id=>!library.shelfAtRest(id)):[]);
  if(map.shelves)stats.shelves={live:[...liveShelves],down:SHELF_IDS.map(id=>library.shelves.get(id).down),
    angles:SHELF_IDS.map(id=>library.shelves.get(id).rows.map(row=>row.angles.slice()))};
  const bagDamage=map.loungeSeats&&(bagScale.some(v=>v!==1)||prevBag.some(v=>v!==1))?map.boxes.beanbag:null;
  const visiblePlayer=deskPose?.point??sipPose?.point??petPose?.point??player;
  if(deskPose||sipPose||petPose||menuOpen||!player||legacyFlight)depthPainter?.reset();
  stats.depth = visiblePlayer ? behind(visiblePlayer) : "front";
  const drivePose=drive.update(playerDriveEnabled&&!deskPose&&!sipPose&&!petPose&&!menuOpen&&!legacyFlight?player:null,t,unit,!reducedMotion.matches);
  const driveShadow=drivePose?.shadow??null;
  stats.drive=drivePose;stats.playerLocator=null;
  const hand=petGeometry(petPose,map.boxes.cat,reducedMotion.matches);
  if(animals){
    const next=animals.update(t);
    actorDamage=[];
    if(next.frog.state!==actorState.frog.state)actorDamage.push(map.boxes.frog);
    if(next.turtle.pose!==actorState.turtle.pose)actorDamage.push(map.boxes.turtle);
    actorState=next;
    animalFlight=actorState.frog.active?map.boxes["frog-flight"]:null;
  }
  if(pond){
    pondPoses=pond.update(t,{still:reducedMotion.matches});
    const r=pondFlightBounds(pond.paintState.pellets,t);
    const [x,y,w,h]=map.boxes["pond-flight"];
    flightDirty=r?[x+r[0]*w/560,y+r[1]*h/340,r[2]*w/560,r[3]*h/340]:null;
  }
  const sx = canvas.width / innerWidth,
    sy = canvas.height / innerHeight;
  // Use exactly the same authored alpha mask/paint inputs as the actual draw.
  // Free flight/rolling only: seats, props, hidden pointer/menu, legacy sprite
  // and special animation ownership always take the original drawing path.
  const ordinaryAvatar=!!player&&!deskPose&&!sipPose&&!petPose&&!menuOpen&&!legacyFlight;
  const skipDesk=!!desk?.active,skipBag=ordinaryAvatar&&!!(depthPainter||avatarRetention)&&bagScale.some(v=>v!==1);
  const projection=ordinaryAvatar&&(depthPainter||avatarRetention)?{scaleX:sx*unit,scaleY:sy*unit,offsetX:sx*left,offsetY:sy*top,unit,skipDesk,skipBag,
    puppyDepth:puppyMotion?{box:map.boxes["lab-puppy"],key:puppyState.key,prepare:puppyMotion.depthSampler}:null}:null;
  const ordinaryPaintKey=ordinaryAvatar&&(avatarRetention||depthPainter&&depthCompositeCache)?
    drivePaintKey(heading.angle,t,!reducedMotion.matches,drivePose):undefined;
  const avatarVisual=avatarRetention&&ordinaryAvatar?{
   point:player,paintKey:ordinaryPaintKey,band:stats.depth,shadow:driveShadow,
   view:{left,top,unit,sx,sy},depthEnabled:!!depthPainter,depthEpoch:depthPainter?.epoch??0,skipDesk,skipBag
  }:null;
  let dirtyWorld=null,keepAvatarPixels=false;
  const petalFrame={time:t,burst,step:(map.step+Math.floor(t*15))%108};
  const flowerDamage=params.has("wide-petals")?[tree,[152,393,123,186]]:petalDamage(tree,priorPetalFrame,petalFrame);
  stats.petalDamageArea=flowerDamage.reduce((n,r)=>n+r[2]*r[3],0);
  ctx.save();
  if (!full && !params.has("full")) {
    dirtyWorld=[];
    ctx.beginPath();
    const damage=[
      // Native painters are clipped to these exact authored supports.
      ...flowerDamage,flow,map.boxes["reading-lamp"],
      ...recurringDamage,
      ...[rocketState?.damage,puppyState?.damage].filter(Boolean),
      ...(map.exterior&&cityTime!==priorCity?[map.boxes["sky-city"]]:[]),
      ...(map.exterior&&windTime!==priorWind?[windmillMotionBounds(priorWind<0?windTime:priorWind,windTime,map.boxes.windmill)]:[]),
      ...(map.telescope&&scopeTime!==priorScope?[scopeMotionBounds([priorScope<0?scopeTime:priorScope,priorScopeAge],[scopeTime,scopeAge],map.boxes["brass-scope"])]:[]),
      ...(orreryState?.changed?[orreryMotionBounds(priorOrreryFrame,orreryState.frame,map.boxes.orrery)]:[]),
      // The lamp overlaps the clock edge: repaint the entire tiny clock
      // support to avoid fractional damage clips through its alpha pixels.
      ...(map.clock?[map.boxes["wall-clock"]]:[]),
      ...stoolDamage,...kitchenDamage,...monitorDamage,
      ...(sipPose||previousSip?[[420,365,170,160]]:[]),
      ...actorDamage,
      ...(mailActive||priorMailActive?[map.mailDamage]:[]),
      ...(liveJournal||previousJournal?[map.boxes["open-journal"]]:[]),
      ...(desk&&(desk.active||priorDeskActive)?[map.boxes["desk-chair-model"]]:[]),
      ...[deskPose?.point,priorDeskPose?.point].filter(Boolean).map(playerBounds),
      ...[...new Set([...liveShelves,...priorShelves])].map(id=>map.boxes[id]),
      ...(bagDamage?[[bagDamage[0]-9,bagDamage[1]-6,bagDamage[2]+18,bagDamage[3]+12]]:[]),
      ...[previousPet?.wii&&previousPet.point,petPose?.wii&&petPose.point].filter(Boolean).map(([x,y])=>[x-45,y-50,90,80]),
      ...[previousPet?.seatPoint,petPose?.seatPoint].filter(Boolean).map(([x,y])=>[x-34,y-25,68,42]),
      ...[priorFlightDirty,flightDirty,priorAnimalFlight,animalFlight].filter(Boolean),
      ...(hand||previousPet?.kind==="petting"?[[395,337,118,98]]:[]),
    ];
    // Keep the original rectangle ordering on every normal frame. Only
    // omit the exact free-avatar support on a proven unchanged, disjoint
    // frame. Prior/current actor effects remain in the background list.
    if(avatarRetention?.matches(avatarVisual)){
      const avatarDamage=[driveDamage(priorDriveShadow),driveDamage(driveShadow)].filter(Boolean);
      if(previous)avatarDamage.push(playerBounds(previous));
      if(player)avatarDamage.push(playerBounds(player));
      const petDamage=[previousPet?.point,petPose?.point].filter(Boolean).map(playerBounds);
      const scratch=depthPainter?depthScratchRect(player,projection):null;
      keepAvatarPixels=avatarRetention.canKeep(avatarVisual,[...damage,...petDamage],avatarDamage,scratch);
      if(!keepAvatarPixels)damage.push(...avatarDamage);
      damage.push(...petDamage);
    }else{
      damage.push(...[driveDamage(priorDriveShadow),driveDamage(driveShadow)].filter(Boolean),
        ...[previous,player,previousPet?.point,petPose?.point].filter(Boolean).map(playerBounds));
    }
    for (const [x,y,w,h] of damage) {
      const px=Math.floor((left+x*unit)*sx),py=Math.floor((top+y*unit)*sy),pw=Math.ceil(w*unit*sx)+2,ph=Math.ceil(h*unit*sy)+2;
      ctx.rect(px,py,pw,ph);
      dirtyWorld.push([((px-1)/sx-left)/unit,((py-1)/sy-top)/unit,(pw+2)/(sx*unit),(ph+2)/(sy*unit)]);
    }
    ctx.clip();
  }
  ctx.setTransform(sx * unit, 0, 0, sy * unit, sx * left, sy * top);
  let avatarMasked=false,ordinaryPainted=false;
  if(keepAvatarPixels){
    const last=avatarRetention.previousResult();
    avatarMasked=last.masked;stats.playerLocator=last.locator;
    stats.avatarRetainedFrames++;
  }
  const drawPlayer=()=>{
    if(!visiblePlayer||menuOpen||keepAvatarPixels)return;
    if(deskPose){
      const [x,y]=deskPose.point;ctx.save();ctx.translate(x,y);ctx.scale(...deskPose.scale);ctx.translate(-x,-y);
      drawHeading(ctx,deskPose.seated?sprites.seated:sprites.headings,deskPose.point,deskPose.heading,t,!reducedMotion.matches);ctx.restore();
    }else if(sipPose){mugs.paintPlayer(sipPose,t);}
    else if(petPose){
      const [x,y]=petPose.point;
      ctx.save();ctx.translate(x,y);ctx.scale(...petPose.scale);ctx.translate(-x,-y);
      drawHeading(ctx,petPose.seated||petPose.wii?sprites.seated:sprites.headings,visiblePlayer,petPose.heading,t,!reducedMotion.matches);
      paintWiiProps(ctx,petPose,t,reducedMotion.matches);
      ctx.restore();
    }else if(legacyFlight)ctx.drawImage(sprites.player, player[0] - 17, player[1] - 36, 38, 44.667);
    else {
      if(driveShadow)paintDriveShadow(ctx,driveShadow,driveFloorClip);
      const paint=g=>paintDriveAvatar(g,sprites,player,heading.angle,t,!reducedMotion.matches,drivePose);
      if(depthPainter?.draw(ctx,player,projection,paint,drivePose?.extension>.001,depthCompositeCache?ordinaryPaintKey:undefined)){avatarMasked=true;stats.draws++;}
      else paint(ctx);
      ordinaryPainted=true;
    }
    stats.draws++;
  };
  const avatar = (band) => {
    if(!deskPose?.occlude&&!sipPose&&!catLayer&&!bagLayer&&stats.depth===band)drawPlayer();
  };
  // Existing painter bands keep original art on top. Restore the native
  // dim avatar locator after these particular object bands, not after rails.
  // This is a bounded fallback until independent native alpha data qualifies.
  const avatarLocator=(band)=>{
    if(!drivePose||avatarMasked||keepAvatarPixels||stats.depth!==band)return;
    const id=band==="tree"?"blossom-tree":band==="sofa"?"sofa":band==="table"?"coffee-table":null;
    if(!id)return;
    // Use the already-loaded authentic binary art hit mask for sofa/table.
    // Tree alpha is dynamic: only use its registered trunk contact; do not
    // guess overlap from the entire canopy box.
    if(id==="blossom-tree"?!drive.onTreeFoot(player):!avatarMaskOverlap(nativeMediaMasks?.[id],map.mediaMasks?.[id],player))return;
    const box=id==="blossom-tree"?tree:map.boxes[id];
    const group=depthGroups.find(g=>g.ids[0]===id);
    if(!box||!group)return;
    const gap=frontGap(box,group.front,...player);
    if(gap<=0)return;
    stats.playerLocator=id;
    ctx.save();ctx.globalAlpha=1-.62*Math.min(1,gap*unit/8);
    paintDriveAvatar(ctx,sprites,player,heading.angle,t,!reducedMotion.matches,drivePose);ctx.restore();stats.draws++;
  };
  stats.plateSourcePixels=0;stats.plateFullPixels=0;stats.plateDraws=0;stats.skippedPureEffects=0;stats.cacheDraws=0;stats.cacheSourcePixels=0;stats.sparsePlates=0;
  const cropped=dirtyWorld&&!params.has("no-crop");
  let cacheTouched=false;
  const plate=(image,rect,support)=>{
    const w=image.naturalWidth,h=image.naturalHeight;stats.plateFullPixels+=w*h;
    const cached=viewportPlates.draw(ctx,image,rect,[sx*unit,sy*unit,sx*left,sy*top],[canvas.width,canvas.height],cropped?dirtyWorld:null,support);
    if(cached){if(cached.sparse)stats.sparsePlates++;stats.cacheDraws+=cached.draws;stats.cacheSourcePixels+=cached.sourcePixels;stats.plateDraws+=cached.draws;stats.draws+=cached.draws;cacheTouched=true;return;}
    const crops=plateSubrects(rect,w,h,cropped?dirtyWorld:null);
    for(const crop of crops){
      if(crop.full)ctx.drawImage(image,...rect);else ctx.drawImage(image,...crop.source,...crop.dest);
      stats.plateSourcePixels+=crop.source[2]*crop.source[3];stats.plateDraws++;stats.draws++;
    }
  };
  const layer = (name) => plate(sprites[name],rects[name],params.has('no-sparse')?undefined:map.alphaSupport?.[name]);
  const paintDesk=(side)=>{
    const box=map.boxes["desk-chair-model"];
    if(map.deskCompact){const d=deskCompactDraw(map.deskCompact.entries[side][deskFrame(desk.angle)],box);ctx.drawImage(sprites.deskCompact,...d.source,...d.dest);}
    else ctx.drawImage(side==="rear"?sprites.deskRear:sprites.deskFront,...deskCell(desk.angle),...box);
    stats.draws++;
  };
  const paintBand = (name) => {
    for(const slot of painter[name]){
      if(slot.plate){layer(slot.plate);if(slot.plate==="base-consolidated-0"&&monitors)stats.draws+=monitors.paint(ctx,dirtyWorld);}
      // These painters consume already-updated state only. Skipping them
      // outside the authoritative clip cannot stall their motion or inputs.
      else if(cropped&&pureEffect(slot.effect)&&!dirtyIntersects(map.boxes[slot.effect],dirtyWorld)){stats.skippedPureEffects++;continue;}
      else if(slot.effect==="rocket-thruster"){
        const a=profiler?performance.now():0;stats.draws+=rocketMotion.paint(ctx);
        if(profiler)stats.smallMotionDrawMs.rocket+=performance.now()-a;
      }else if(slot.effect==="lab-puppy"){
        const a=profiler?performance.now():0;stats.draws+=puppyMotion.paint(ctx);
        if(profiler)stats.smallMotionDrawMs.puppy+=performance.now()-a;
      }else if(slot.effect==="water-crest"){
        paintInBox(ctx,map.boxes[slot.effect],240,140,()=>paintWaterfallCrest(ctx,reducedMotion.matches?0:t));
      }else if(slot.effect==="coffee-table"){
        if(sipPose&&!menuOpen)mugs.paintPlayer(sipPose,t);
        mugs.paintTable(sipPose);
        if(sipPose&&!menuOpen)mugs.paintProps(sipPose);
      }else if(slot.effect==="sky-city"){
        paintInBox(ctx,map.boxes[slot.effect],296,154,()=>paintCitadelAtlas(ctx,sprites.exteriorAtlas,map.exterior.tiles,cityTime,cityAge));stats.draws+=9;
      }else if(slot.effect==="windmill"){
        paintInBox(ctx,map.boxes[slot.effect],110,144,()=>paintWindmillAtlas(ctx,sprites.exteriorAtlas,map.exterior.tiles,windTime));stats.draws+=3;
      }else if(slot.effect==="brass-scope"){
        paintInBox(ctx,map.boxes[slot.effect],148,178,()=>paintScopeAtlas(ctx,sprites.scopeAtlas,map.telescope.tiles,scopeTime,scopeAge));stats.draws+=2;
      }else if(slot.effect==="orrery"){
        paintInBox(ctx,map.boxes.orrery,226,229,()=>{stats.draws+=paintOrreryAtlas(ctx,sprites.orreryAtlas,map.orrery.parts,orreryState.frame)});
      }else if(slot.effect==="wall-clock"){
        paintInBox(ctx,map.boxes[slot.effect],34,46,()=>{ctx.drawImage(sprites.clockFace,0,0);paintClockHands(ctx,clockDate);});stats.draws++;
      }else if(kitchenActorIds.includes(slot.effect)){
        stats.draws+=paintKitchenActor(ctx,sprites,map.kitchenActors,slot.effect,kitchenState,map.boxes[slot.effect]);
      }else if(slot.effect.startsWith("stool-")){
        const i=Number(slot.effect.slice(6));drawTrimmed(ctx,sprites[slot.effect],map.stoolCompact?.[i]?.entries[stoolValues[i]+18],stoolCell(stoolValues[i],map.stools[i].rasterCell),map.boxes[slot.effect]);stats.draws++;
      }else if(slot.effect==="desk-chair-model"){
        paintDesk("rear");
        if(!deskPose?.occlude)paintDesk("front");
      }else if(shelfPaint.has(slot.effect)){
        const id=slot.effect,box=map.boxes[id],s=shelfPaint.get(id);
        ctx.save();
        for(const foreground of shelfForeground)ctx.clip(foreground,"evenodd");
        if(liveShelves.has(id)){const [a,b,c,d]=s.source;
          paintInBox(ctx,box,c,d,()=>{ctx.translate(-a,-b);ctx.lineCap=ctx.lineJoin="round";s.paint(t,Infinity);});}
        else ctx.drawImage(sprites.shelfAtlas,...shelfCell(id,library.shelves.get(id).down),...box);
        ctx.restore();
      }else if(slot.effect==="open-journal"){
        if(liveJournal){const [x,y,w,h]=map.boxes[slot.effect],[a,b,c,d]=journal.source;
          paintInBox(ctx,[x,y,w,h],c,d,()=>{ctx.translate(-a,-b);journal.paint(t,t-journalAt);});}
      }else if(slot.effect==="printer"){
        printer.paint(t);
      }else if(["mailbox","mail-door","mail-flag","mail-letter"].includes(slot.effect)){
        mailbox.paint(slot.effect,t);
      }else if(slot.effect==="mountain-screen"){
        media.paint(t);
      }else if(slot.effect==="beanbag"){
        const [x,y,w,h]=map.boxes.beanbag;
        ctx.save();ctx.translate(x+w*.54,y+h*.86);ctx.scale(...bagScale);ctx.translate(-x-w*.54,-y-h*.86);
        ctx.drawImage(sprites.beanbag,x,y,w,h);ctx.restore();
        if(bagLayer)drawPlayer();
      }else if(slot.effect==="cat"){
        if(map.loungeSeats)paintCushionContact(ctx,petPose,reducedMotion.matches);
        const right=catLayer&&petPose.side==="right"&&!menuOpen;
        const left=catLayer&&!right&&!menuOpen;
        // On the right, the whole cat silhouette occludes the sitter and
        // reaching arm. Only the glove that touches fur is painted over it.
        if(right){drawPlayer();paintPetArm(ctx,hand);}
        const petting=petPose?.kind==="petting";
        paintInBox(ctx,map.boxes.cat,58,30,()=>{
          const still=reducedMotion.matches,breath=still?0:sleepBreath(t),purr=petting&&!still?.012*(1+Math.sin(t*7)):0;
          ctx.translate(29,25.8);ctx.scale(1+.008*breath,1+.034*breath+purr);ctx.translate(-29,-25.8);
          ctx.drawImage(sprites.cat,0,0,58,30);
        });
        if(left){drawPlayer();paintPetArm(ctx,hand);}
        if(right||left)paintPetGlove(ctx,hand);
      }else if(slot.effect==="cat-dreams"){
        paintInBox(ctx,map.boxes[slot.effect],48,55,()=>drawCatSleepMarks(ctx,t,{still:reducedMotion.matches,petting:petPose?.kind==="petting"}));
      }else if(slot.effect==="pond-surface"){
        paintInBox(ctx,map.boxes[slot.effect],470,130,()=>pondPainter.surface(ctx,t,pondPoses,pond.paintState,reducedMotion.matches));
      }else if(slot.effect==="pond-flight"&&flightDirty){
        paintInBox(ctx,map.boxes[slot.effect],560,340,()=>pondPainter.flight(ctx,t,pond.paintState));
      }else if(slot.effect==="frog"){
        ctx.drawImage(actorState.frog.state==="perched"?sprites.frogPerched:sprites.frogRock,...map.boxes.frog);
      }else if(slot.effect==="turtle"){
        if(!actorState.turtle.active)
          ctx.drawImage(actorState.turtle.target?sprites.turtlePosed:sprites.turtleBank,...map.boxes.turtle);
        else paintInBox(ctx,map.boxes.turtle,40,29,()=>{
          ctx.lineJoin="round";ctx.lineCap="round";
          drawPondTurtle(ctx,actorState.turtle.pose,actorPaint);
        });
      }else if((slot.effect==="frog-flight"||slot.effect==="frog-splash")&&actorState.frog.active){
        const high=actorState.frog.phase<.7;
        if((slot.effect==="frog-flight")===high)
          paintInBox(ctx,map.boxes[slot.effect],110,85,()=>drawPondFrogFlight(ctx,actorState.frog.phase,actorPaint));
      }
    }
  };
  const skyScale = Math.max(innerWidth / 1344, innerHeight / 756) / unit;
  ctx.fillStyle = "#101829";
  ctx.fillRect(
    -left / unit,
    -top / unit,
    innerWidth / unit,
    innerHeight / unit,
  );
  plate(sprites.sky,[672-672*skyScale,378-378*skyScale,1344*skyScale,756*skyScale]);
  paintBand("base");
  avatar("tree");
  paintTree(t);
  avatarLocator("tree");
  paintBand("pond");
  waterfall(t);
  paintBand("house");
  lantern(t);
  avatar("sofa");
  paintBand("sofa");
  avatarLocator("sofa");
  avatar("table");
  paintBand("table");
  avatarLocator("table");
  pondPetals(t);
  avatar("rails");
  paintBand("rails");
  avatar("front");
  if(deskPose?.occlude){drawPlayer();paintDesk("front");}
  ctx.restore();
  // A frame is synchronous; one final cache snapshot is identical to the
  // last per-plate snapshot without allocating intermediate diagnostic objects.
  if(cacheTouched)stats.cachedPlates=viewportPlates.snapshot();
  priorPetalFrame=petalFrame;
  previous = player;
  priorDriveShadow=driveShadow;
  avatarRetention?.remember(avatarVisual,(ordinaryPainted||keepAvatarPixels)?{masked:avatarMasked,locator:stats.playerLocator}:null);
  previousPet=petPose?{point:petPose.point,kind:petPose.kind,seatPoint:petPose.seatPoint,wii:!!petPose.wii}:null;
  priorCity=cityTime;priorWind=windTime;priorScope=scopeTime;priorScopeAge=scopeAge;prevBag=bagScale;previousClock=wallTime;prevStools=stoolValues;
  previousKitchen=kitchenState;
  previousSip=sipPose;
  priorMailActive=mailActive;
  previousJournal=liveJournal;
  priorDeskPose=deskPose;priorDeskActive=desk?.active??false;
  priorShelves=liveShelves;
  priorFlightDirty=flightDirty;
  priorAnimalFlight=animalFlight;
  if(depthProbeCounters){
    depthProbeCounters.frames++;
    if(avatarMasked){depthProbeCounters.maskedFrames++;if(drivePose?.extension>.001)depthProbeCounters.rollingMaskedFrames++;}
    if(keepAvatarPixels){depthProbeCounters.retainedFrames++;if(avatarMasked)depthProbeCounters.retainedMaskedFrames++;}
  }
  stats.frames++;
  full = false;
}
let drawingFailed = false;
function unready(state) {
  delete canvas.dataset.ready;
  canvas.dataset.boot = state;
}
function drawingError(error) {
  drawingFailed = true;
  rocketMotion?.release();puppyMotion?.release();
  cancelAnimationFrame(raf);
  if(parkedPlateBudget)clearParkedPlates();
  unready("failed");
  canvas.dispatchEvent(new CustomEvent("world-failure", {detail: error}));
}
function present(t, dt) {
  render(t, dt);
  if (!document.hidden && !ctx.isContextLost?.() && canvas.dataset.boot !== "ready") {
    canvas.dataset.boot = "ready";
    canvas.dataset.ready = "";
  }
}
function tick(ms) {
  if (document.hidden || drawingFailed || ctx.isContextLost?.()) return;
  try {
    const profileStart=profiler ? performance.now() : 0;
    profiler?.beginFrame();
    const prev = clock.time, t = clock.advance(ms, false);
    const queueStart=profiler?performance.now():0;
    frameQueue.flush(ms);
    const queueEnd=profiler?performance.now():0;
    present(t, t - prev);
    if(profiler){
      const end=performance.now();profiler.frame(ms,profileStart,end,{queue:queueEnd-queueStart,render:end-queueEnd});
      if(parkedProbeArmed){
        parkedReturnFrames.push({frame:stats.frames,rafMs:ms,workMs:end-profileStart});
        if(parkedReturnFrames.length===8)parkedProbeArmed=false;
      }
    }
    raf = requestAnimationFrame(tick);
  } catch (error) {
    drawingError(error);
  }
}
function start() {
  if (drawingFailed) return;
  cancelAnimationFrame(raf);
  if (document.hidden) {
    if (stats.parked) return;
    stats.suspends++;
    stats.parked = true;
    rocketMotion?.release();puppyMotion?.release();
    puppyPointerCandidate=false;
    unready("parked");
    parkedProbeArmed=false;
    if(parkedPlateBudget)stats.parkedPlateCache=viewportPlates.park(layoutKey,parkedPlateBudget);
    else viewportPlates.reset();
    monitors?.release();
    stats.cachedPlates = viewportPlates.snapshot();
    depthPainter?.release();
    drive.reset();priorDriveShadow=null;avatarRetention?.reset();
    if (canvas.width !== 1) canvas.width = 1;
    if (canvas.height !== 1) canvas.height = 1;
    layoutKey = null;
    stats.backingPixels = 1;
    keys.clear();
    return;
  }
  try {
    if(parkedProbe&&stats.parked){parkedReturnFrames.length=0;parkedProbeArmed=true;}
    stats.parked = false;
    resize();
    unready("rendering");
    clock.resetLast(performance.now());
    full = true;
    if (fixed) present(0, 0);
    else raf = requestAnimationFrame(tick);
  } catch (error) {
    drawingError(error);
  }
}
addEventListener("resize", () => {
  if (drawingFailed) return;
  if(document.hidden){
    if(parkedPlateBudget&&viewportPlates.invalidateParked(viewportGeometry().key)){
      stats.cachedPlates=viewportPlates.snapshot();stats.parkedPlateCache=null;
    }
    return;
  }
  try {
    if (resize()) start();
  } catch (error) {
    drawingError(error);
  }
});
document.addEventListener("visibilitychange", start);
canvas.addEventListener("contextlost", () => {
  rocketMotion?.release();puppyMotion?.release();
  avatarRetention?.reset();
  if(parkedPlateBudget){clearParkedPlates();layoutKey=null;}
  if (drawingFailed || stats.parked) return;
  cancelAnimationFrame(raf);
  unready("restoring");
});
canvas.addEventListener("contextrestored", start);
if(parkedPlateBudget){
  addEventListener("pagehide",()=>{clearParkedPlates();layoutKey=null;});
  addEventListener("pageshow",event=>{if(event.persisted&&!document.hidden)start();});
}
if (fixed)
  stats.pose = (point, t = 0, angle = -Math.PI*.75) => {
    player = point;
    drive.reset();
    heading.set(angle);
    full = true;
    render(t, 0);
  };
if(cat&&!fixed){
  catButton=document.createElement("button");
  catButton.type="button";catButton.className="world-cat-action";
  catButton.setAttribute("aria-label","Sit beside and pet the cat");
  catButton.addEventListener("click",()=>{
    const [x,y,w,h]=map.boxes.cat;
    desk?.detach(clock.time);cat.sit([x+w*.22,y+h*.5],heading.angle,clock.time,reducedMotion.matches);
  });
  document.body.append(catButton);
}
if(desk&&!fixed){deskButton=document.createElement("button");deskButton.type="button";deskButton.className="world-cat-action";
 deskButton.setAttribute("aria-label","Sit and swivel at the desk");deskButton.addEventListener("click",()=>sitDesk([991,427]));document.body.append(deskButton);}
if(map.shelves&&!fixed)for(const id of SHELF_IDS){
 const b=document.createElement("button");b.type="button";b.className="world-cat-action";b.setAttribute("aria-label","Tip books on the "+(id==="library-east"?"east":"west")+" shelf");
 b.addEventListener("click",turnShelves);document.body.append(b);shelfButtons.push([id,b]);
}
if(!fixed){
 const add=(label,fn)=>{const b=document.createElement("button");b.type="button";b.className="world-cat-action";b.setAttribute("aria-label",label);b.addEventListener("click",fn);document.body.append(b);return b;};
 if(kitchenActors){kitchenButtons.push(["kitchen-fridge",add("Open or close the refrigerator",()=>kitchenActors.toggle(clock.time,reducedMotion.matches))]);
  for(const [i,id]of kitchenPanIds.entries())kitchenButtons.push([id,add("Swing hanging pan "+(i+1),()=>kitchenActors.swing(i,clock.time))]);}
 if(cityHit)cityButton=add("Nudge the floating citadel",bumpCity);if(scopeHit)scopeButton=add("Focus the brass telescope",focusScope);
}
if(orrery&&!fixed){
  orreryButton=document.createElement("button");orreryButton.type="button";orreryButton.className="world-cat-action";orreryButton.setAttribute("aria-label","Turn the celestial orrery");orreryButton.addEventListener("click",turnOrrery);document.body.append(orreryButton);
}
if(journal&&!fixed){journalButton=document.createElement("button");journalButton.type="button";journalButton.className="world-cat-action";
 journalButton.setAttribute("aria-label","Turn the journal pages");journalButton.addEventListener("click",turnJournal);document.body.append(journalButton);}
resize();
if(map.ui&&!fixed){
  ui=mountWorldDailyDive({
    heading,frameQueue,location:()=>lastMouse,move:pointer,
    resume(x,y){lastMouse={x,y};player=[(x-left)/unit,(y-top)/unit];},
    geometry:()=>({left,top,unit}),reduce:reducedMotion,
    resolveAsset:name=>new URL("../assets/"+name,location.href).href,
    onOpenRequest:profiler?(name,timestamp,mode)=>profiler.openRequest(name,timestamp,mode):undefined,
    onOpen(){desk?.detach(clock.time);library.setBookPointer(-1,-1);mugs?.stop();cat?.leave();menuOpen=true;stats.menuOpen=true;keys.clear();profiler?.opened("dailyDive");},
    onClose(){menuOpen=false;stats.menuOpen=false;if(lastMouse)document.documentElement.classList.add("realm-mouse");
      if(!document.hidden)render(clock.time,0);
    },
  });
  stats.menuOpen=false;
}
start();
