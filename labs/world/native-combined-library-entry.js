// Diagnostic only: original shelf/journal integrated in shared native world.
// Detached direct-source Canvas oracle is only for correctness, never performance.
import {createMultiRegionAssembly,MULTI_REGION_BOXES,MULTI_UI_REGION_BOXES} from "./native-multi-region.js";
import {createNativeUiRuntimePort} from "./native-ui-runtime-port.js";
import {createNativeEntryBootClock,mountNativeProfileExport} from "./native-entry-profile.js";
import {createProjectedCatSpecs} from "./native-projected-cat.js";
import {PROJECTED_TARGET_LIMITS} from "./native-projected-actor-owner.js";
import {paintPetArm,paintPetGlove} from "./lounge-cat.js";
import {paintCushionContact} from "./lounge-seats.js";
import {sleepBreath} from "../../src/rooms/lounge/cat-sleep.js";
import {createNativeMailboxHit,MAIL_IDS,MAIL_MASKS} from "./native-mailbox-provider.js";
import {registerMailbox} from "../../src/rooms/mailbox/mailbox.js";
import {worldPaintHelpers} from "./paint-helpers.js";
import {deskFrame,deskCompactDraw} from "./desk-atlas.js";
import {createSharedBandResolver,createSharedSeatResolver,SHARED_PLAYER_MASKS} from "./native-shared-player-room.js";
import {runVisiblePreflight} from "./native-visible-preflight.js";
import {createNativeWorldRuntime} from "./native-world-runtime.js";
import {createNativeAssetRegistry} from "./native-asset-registry.js";
import {createOrderedGpuBackend} from "./gpu-packed-backend.js";
import {prepareDepthOcclusion,createDepthPainter,activeDepth,depthScratchRect,fillDepthImage} from "./depth-occlusion.js";
import {createNativeScenePlan} from "./native-scene-order.js";
import {NATIVE_ASSET_ALIASES} from "./native-asset-contract.js";
import {createKitchenActors,kitchenActorIds,paintKitchenActor} from "./kitchen-actors.js";
import {drawTrimmed} from "./trimmed-atlas.js";
import {stoolCell} from "./stool-atlas.js";
import {drawHeading} from "./player-atlas.js";
import {createWorldDrive,createFloorClip,paintDriveShadow,paintDriveAvatar,avatarMaskOverlap} from "./player-drive.js";
import {createSceneGeometry} from "../../src/engine/scene/placement-data.js";
import {frontGap} from "../../src/engine/core/scene-space.js";
import {paintWindmillAtlas} from "./exterior-atlas.js";
import {paintOrreryAtlas} from "./orrery-atlas.js";
import {spriteHit} from "./sprite-hit.js";
import {createLibraryShapeGpuProgram,LIBRARY_IDS} from "./gpu-library-provider.js";
import {registerLibrary} from "../../src/rooms/library/library.js";
import {paintRadialHalo} from "../../src/engine/render/radial-light.js";
import {SHELF_IDS,SHELF_SOURCE,shelfCell} from "./shelf-atlas.js";
import {journalCell,journalActive} from "./journal-atlas.js";
import {SHELF_HIT_PATHS} from "./gpu-atlas-actors.js";
const MAP="2e0d8ef969e028270e086a205462d98bf7541941ad2d9bb51c793958a4786aa0",MANIFEST="2662c414a513a902d4f039a6708715f03e03b0d529cc1c98e5c50bca37e64630";
const qp=new URLSearchParams(location.search),manual=false,realUi=true,diagnostic=qp.get("libraryFixture")==="1",lifecycle=qp.get("combinedLifecycle")==="1",includeUi=true,loopback=["127.0.0.1","localhost","::1","[::1]"].includes(location.hostname),soft=(diagnostic||lifecycle)&&loopback&&qp.get("softwareCorrectness")==="1";
if(!loopback||!diagnostic||lifecycle)throw Error("Exclusive combined library fixture only on loopback");
const profileEnabled=!diagnostic&&!lifecycle&&qp.get("profile")==="1",stream=!diagnostic&&qp.get("bootDiagnostic")==="1"&&qp.get("decodeStrategy")==="stream";
const entryBoot=profileEnabled?createNativeEntryBootClock(document):null;let disposeProfileExport=null;
const canvas=document.querySelector("canvas"),status=document.querySelector("#status"),scopeText=document.querySelector("#scope"),shots=Object.create(null);
let runtime,view,ctxGL,backend,ready=false,witness=null,latest=null,manualTime=0,rafId=0,callbacks=new Map(),captureNext=false,raw=null,oracle=null,targets=null,captureResolve=null,captureReject=null,retainedFrame=null;
const libraryHistory=[];let libraryReplay={replayed:0,sourceRevision:null,foregroundPaths:0,originalStateMatches:false};
const stageRoot=new URL("../",location.href),manifestURL=new URL("frozen-art-manifest.json",stageRoot);
const by=(p)=>new URL(p,stageRoot);
const sha=async b=>Array.from(new Uint8Array(await crypto.subtle.digest("SHA-256",b)),x=>x.toString(16).padStart(2,"0")).join("");
async function verified(url,hash,signal){const r=await fetch(url,{cache:"force-cache",credentials:"same-origin",redirect:"error",signal});if(!r.ok)throw Error("Asset "+r.status+" "+url);const b=await r.arrayBuffer();if(await sha(b)!==hash)throw Error("Unpinned "+url);return b;}
function size(){
 const w=innerWidth,h=innerHeight,density=Math.min(devicePixelRatio,Math.sqrt(2100000/Math.max(1,w*h))),width=Math.max(1,Math.floor(w*density)),height=Math.max(1,Math.floor(h*density)),unit=Math.min((w-2*Math.min(26,Math.max(8,w*.012)))/1344,h/862),left=(w-1344*unit)/2,top=(h-756*unit)/2;
 if(canvas.width!==width||canvas.height!==height){canvas.width=width;canvas.height=height;}
 view={w,h,width,height,unit,left,top,skyScale:Math.max(w/1344,h/756)/unit,projection:[width/w*unit,height/h*unit,width/w*left,height/h*top],rects:[[0,0,width,height]]};return view;
}
function identity(){
 const gl=canvas.getContext("webgl2",{alpha:false,antialias:false,depth:false,stencil:true,preserveDrawingBuffer:false,failIfMajorPerformanceCaveat:!soft});ctxGL=gl;
 let why=null,renderer=null,vendor=null;
 if(!gl||gl.isContextLost())why="no live WebGL2 context";
 else{const e=gl.getExtension("WEBGL_debug_renderer_info");if(!e)why="GPU identity unavailable";else{
  renderer=String(gl.getParameter(e.UNMASKED_RENDERER_WEBGL));vendor=String(gl.getParameter(e.UNMASKED_VENDOR_WEBGL));const s=renderer+" "+vendor;
  if(/(^|\W)(warp|swiftshader|llvmpipe|softpipe|software|basic render driver|virtualbox|svga3d|virgl)(\W|$)/i.test(s))why="software or virtual renderer: "+renderer;
  else if(!/(intel|nvidia|amd|radeon|apple|adreno|mali|powervr|tegra|qualcomm|arc|geforce)/i.test(s))why="unrecognized GPU: "+renderer;
 }}
 if(why&&(!soft||!gl))throw Error("HOLD: "+why);
 witness={physicalCandidate:!why,correctnessOnly:!!why,renderer,vendor,reason:why};
 return {ok:true,gl,renderer:renderer??"unknown"};
}
function rawPNG(){
 const w=canvas.width,h=canvas.height,a=new Uint8Array(w*h*4);ctxGL.readPixels(0,0,w,h,ctxGL.RGBA,ctxGL.UNSIGNED_BYTE,a);
 const c=document.createElement("canvas");c.width=w;c.height=h;const g=c.getContext("2d"),img=g.createImageData(w,h);
 for(let y=0;y<h;y++)img.data.set(a.subarray((h-1-y)*w*4,(h-y)*w*4),y*w*4);
 g.putImageData(img,0,0);return c.toDataURL("image/png");
}
function tick(count=1){
 if(!manual||!Number.isInteger(count)||count<1||count>600)throw Error("Fixture step range");
 for(let n=0;n<count;n++){if(callbacks.size!==1)break;const [id,fn]=callbacks.entries().next().value;callbacks.delete(id);manualTime+=1000/60+.001;fn(manualTime);}return runtime.snapshot();
}
function findPoint(box,predicate){const [x,y,w,h]=box;let best=null,error=Infinity;for(let v=y+.5;v<y+h;v++)for(let u=x+.5;u<x+w;u++){const e=(u-x-w/2)**2+(v-y-h/2)**2;if(e<error&&predicate([u,v])){best=[u,v];error=e;}}if(best)return best;throw Error("No original fixture hit "+box);}
function makeTargets(map,assets,includeUi){
 const actor=createKitchenActors(map.kitchenActors),a={};
 for(const id of kitchenActorIds)a[id]=findPoint(map.boxes[id],p=>actor.hit(...p,0,false)===id);
 for(const z of map.stools){const id="stool-"+z.i,m=map.mediaMasks[id],mask=assets.bytes(id+"Hit"),[l,t,r,b]=z.seat.area;a[id]=findPoint([l,t,r-l,b-t],p=>[.27,1,1.3].every(u=>spriteHit(mask,m.size,m.box,p,u)));}
 const o=assets.bytes("orreryHit"),q=assets.bytes("scopeHit");
 a.orrery=findPoint(map.boxes.orrery,p=>[.27,1,1.3].every(u=>spriteHit(o,[339,344],map.boxes.orrery,p,u)&&!spriteHit(q,[158,203],map.boxes["brass-scope"],p,u)));
 if(includeUi){const masks=Object.fromEntries(Object.keys(MAIL_MASKS).map(k=>[k,assets.bytes(k+"Hit")]));const hit=createNativeMailboxHit(map,masks);a.mailbox=findPoint(map.boxes.mailbox,p=>[.27,1,1.3].every(u=>hit(p,u)));}
 const desk=assets.bytes("deskHit");a.desk=findPoint(map.boxes["desk-chair-model"],p=>[.27,1,1.3].every(u=>spriteHit(desk,[159,161],map.boxes["desk-chair-model"],p,u)));
 const B=map.boxes.cat,cat=assets.bytes("catHit"),half=B[2]/2;for(const [side,l] of [["left",B[0]],["right",B[0]+half]])a["cat-"+side]=findPoint([l,B[1],half,B[3]],p=>[.27,1,1.3].every(u=>spriteHit(cat,map.catSprite.size,B,p,u)));
 const seat=createSharedSeatResolver(map,Object.fromEntries(SHARED_PLAYER_MASKS.map(k=>[k,assets.bytes(k+"Hit")])));a["cat-leave"]=[355,304];
 // These are diagnostic source queries only, never another runtime drive
 // owner. Select real wheel contact and nonzero original depth mask support
 // at this exact CSS/backing projection, not a hardcoded visual pose.
 const probe=createWorldDrive(map),band=createSharedBandResolver(map),depth=prepareDepthOcclusion(map.depthOcclusion,assets.bytes("depthBytes"));
 const projection={scaleX:view.projection[0],scaleY:view.projection[1],offsetX:view.projection[2],offsetY:view.projection[3],unit:view.unit};
 a["journal"]=[590.5,292.5];a["west"]=[565.5,266.5];a["east"]=[605.5,257.5];a["library-rear"]=[587.5,271.5];a["library-front"]=[590.5,352.5];a["scope-blocker"]=[638.5,228.5];
 a["sofa-seat"]=findPoint(map.boxes.sofa,p=>[.27,1,1.3].every(u=>{const q=seat.seat(p,u);return !seat.hit("cat",p,u)&&q?.id==="sofa"&&(q.place.x<406||q.place.x>507)&&!activeDepth(depth,p,u).length;}));
 outer:for(const [l,t,r,b] of MULTI_REGION_BOXES.slice(0,2))for(let y=t+1;y<b;y+=2)for(let x=l+1;x<r;x+=2){
  const p=[x,y];if(band(p)!=="front")continue;probe.reset();const d=probe.update(p,0,view.unit,true);if(d.extension!==1)continue;
  const active=activeDepth(depth,p,view.unit);if(!active.length&&!a.rolling)a.rolling=p;
  if(active.length&&!a.faded){const [ox,oy,w,h]=depthScratchRect(p,projection);if(w*h*2<=65536){
   const data=new Uint8ClampedArray(w*h*4),f=fillDepthImage({data,width:w,height:h},active,p,{...projection,originX:ox,originY:oy});
   if(f.maskedPixels>0)a.faded=p;
  }}
  if(a.rolling&&a.faded)break outer;
 }
 if(!a.rolling||!a.faded)throw Error("Actual rolling and static fade support targets required");
 return a;
}
async function buildOracle(map,assembly,manifest){
 // Detached source-only Canvas oracle. It uses original author painters,
 // not the native command replay or a second world state/scheduler.
 const c=document.createElement("canvas"),g=c.getContext("2d",{alpha:false}),rows=new Map(manifest.files.map(r=>[r.destination,r])),im={},data={};
 for(const key of assembly.fixture.inputKeys){
  const a=NATIVE_ASSET_ALIASES[key];if(a.kind==="json"||a.supplemental)continue; // mailbox reference paints actual source vectors, not glyph textures
  const r=rows.get(a.path),b=await verified(by(a.path),r.sha256);
  if(a.kind==="bytes"){data[key]=new Uint8Array(b);continue;}
  if(a.kind!=="texture")throw Error("Unexpected fixture oracle asset "+key);
  const url=URL.createObjectURL(new Blob([b],{type:a.path.endsWith(".png")?"image/png":"image/webp"})),i=new Image();
  try{i.src=url;await i.decode();if(i.naturalWidth!==r.dimensions[0]||i.naturalHeight!==r.dimensions[1])throw Error("Oracle texture size "+key);im[key]=i;}finally{URL.revokeObjectURL(url);}
 }
 const sprites={...im,headings:{atlas:im.playerCompact,compactEntries:map.playerCompact.entries.headings},seated:{atlas:im.playerCompact,compactEntries:map.playerCompact.entries.seated}};
 const sourceDrive=createWorldDrive(map),floor=createFloorClip(sourceDrive.surfaces),depth=createDepthPainter(prepareDepthOcclusion(map.depthOcclusion,data.depthBytes));
 const geom=createSceneGeometry(false).depthGroups,slots=createNativeScenePlan(map).filter(s=>assembly.fixture.slotKeys.includes(s.key));
 const plateRects=Object.fromEntries(map.layers.map(([n,l,t,r,b])=>[n,[l/1.5-28,t/1.5-53,(r-l)/1.5,(b-t)/1.5]]));
 function inBox(id,sw,sh,fn){const [x,y,w,h]=map.boxes[id];g.save();g.beginPath();g.rect(x,y,w,h);g.clip();g.translate(x,y);g.scale(w/sw,h/sh);fn();g.restore();}
 const mailStage=new EventTarget(),mailPainters=new Map(),shapes=new Map();let authorTime=-100,mailAt=null,reduced=false;
 if(assembly.fixture.effects.some(id=>MAIL_IDS.includes(id))){
  registerMailbox({
   registerSprite(id,label,box,draw){mailPainters.set(id,{draw,source:false});},
   registerNook(id,label,box,source,path,draw){if(id==="mailbox"||id==="mail-door")mailPainters.set(id,{draw,source:true});},
   getContext:()=>g,getTime:()=>authorTime,stage:mailStage,motion:{checked:true},reduce:{get matches(){return reduced;}},
   chestShape(d,fill,stroke="#361d30"){let shape=shapes.get(d);if(!shape){shape=new Path2D(d);shapes.set(d,shape);}g.fillStyle=fill;g.fill(shape);g.strokeStyle=stroke;g.lineWidth=1.15;g.stroke(shape);},
   contact(){},pivot(x,y,a,draw){g.save();g.translate(x,y);g.rotate(a);g.translate(-x,-y);draw();g.restore();},
   star(x,y,r,c){g.save();g.translate(x,y);g.fillStyle=c;g.beginPath();for(let j=0;j<8;j++){const d=j%2?r*.23:r;g.lineTo(d*Math.cos(j*Math.PI/4),d*Math.sin(j*Math.PI/4)*1.38);}g.fill();g.restore();},gold:"#ffe58a",...worldPaintHelpers(g)
  });
 }
 function mailPaint(id,t){
  const a=mailPainters.get(id);if(!a)throw Error("Unbound original mailbox painter "+id);
  inBox(id,a.source?120:99,a.source?120:99,()=>{g.lineJoin=g.lineCap="round";if(a.source)a.draw(t,Infinity,()=>g.drawImage(im[id],0,0,120,120));else a.draw(t,Infinity);});
 }
 // Direct original source library registration. Previous revisions are replayed
 // into a 1x1 detached reference only at capture time, advancing the
 // source-authored shelf spring/hover state exactly once per real revision.
 // The final revision is painted at its true world/backing projection.
 let libraryTime=0,libraryStill=false,libraryJournalAt=-100,libraryEvent=0,libraryRevision=-1,libraryLive=null,libraryJournalLive=false,journal=null;
 const libraryStage=new EventTarget(),shelves=new Map(),foreground=[],sourcePaths=new Map(),noop=()=>{},reduceLib={get matches(){return libraryStill;}};
 const library=registerLibrary({
  registerSprite:noop,getContext:()=>g,getAccents:noop,getTime:()=>libraryTime,stage:libraryStage,motion:{checked:true},reduce:reduceLib,gold:"#ffe58a",cyan:"#a5fbff",bakedGroundLight:noop,contact:noop,
  halo:(...p)=>paintRadialHalo(g,...p),...worldPaintHelpers(g),
  star(x,y,r,color){g.save();g.translate(x,y);g.fillStyle=color;g.beginPath();for(let i=0;i<8;i++){const d=i%2?r*.23:r;g.lineTo(d*Math.cos(i*Math.PI/4),d*Math.sin(i*Math.PI/4)*1.38);}g.fill();g.restore();},
  cut(d){let p=sourcePaths.get(d);if(!p){p=new Path2D(d);sourcePaths.set(d,p);}g.save();g.clip(p);g.drawImage(im.shelfSource,SHELF_SOURCE[0],SHELF_SOURCE[1]);g.restore();},
  journalAtlas:key=>({image:im.journalAtlas,rect:journalCell(key),trim:map.journalCompact.entries[key-1]}),
  registerArt(id,label,box,source,draw){if(SHELF_IDS.includes(id))shelves.set(id,{source,path:SHELF_HIT_PATHS[id],paint:draw.authoredSplit.effect});},
  registerNook(id,label,box,source,path,draw){if(id==="lectern"||id==="open-journal"){const [x,y,w,h]=box,[a,b,c,d]=source,p=new Path2D();p.addPath(new Path2D("M-1000 -1000H2000V2000H-1000Z "+path),new DOMMatrix([w/c,0,0,h/d,x-a*w/c,y-b*h/d]));foreground.push(p);}if(id==="open-journal")journal={source,path,paint:draw.authoredSplit.effect};}
 });
 if(shelves.size!==2||foreground.length!==2||!journal)throw Error("Original library source registration unavailable");
 const hitCanvas=document.createElement("canvas"),hitCtx=hitCanvas.getContext("2d");
 const originalHit=(p)=>{for(const [id,a] of [["open-journal",journal],...shelves]){const [x,y,w,h]=map.boxes[id],[l,t,sw,sh]=a.source;if(hitCtx.isPointInPath(new Path2D(a.path),l+(p[0]-x)*sw/w,t+(p[1]-y)*sh/h))return id;}return null;};
 for(const [p,id] of [[[590.5,292.5],"open-journal"],[[565.5,266.5],"observatory-library"],[[605.5,257.5],"library-east"]])if(originalHit(p)!==id)throw Error("Original Path2D fixture hit changed "+id);
 function prepareLibrary({state,clock}){
  if(clock.revision!==libraryRevision+1)throw Error("Original reference library missing revision "+clock.revision);
  libraryRevision=clock.revision;libraryTime=clock.t;libraryStill=clock.reduced;library.setBookPointer(...state.pointer);
  if(state.events!==libraryEvent){if(state.events!==libraryEvent+1||libraryStill)throw Error("Original library action replay mismatch");
   if(state.target==="open-journal")libraryJournalAt=state.actionAt;else if(SHELF_IDS.includes(state.target))for(const id of SHELF_IDS)library.toggleShelf(id,state.actionAt);else throw Error("Unexpected source library action");libraryEvent=state.events;}
  libraryLive=new Set(libraryStill?[]:SHELF_IDS.filter(id=>!library.shelfAtRest(id)));libraryJournalLive=journalActive(libraryTime,libraryTime-libraryJournalAt,libraryStill);
  if(JSON.stringify([...libraryLive])!==JSON.stringify(state.liveShelves)||libraryJournalLive!==state.journalActive)throw Error("Original library phase mismatch");
 }
 function libraryPaint(id){
  if(shelves.has(id)){const a=shelves.get(id);g.save();for(const p of foreground)g.clip(p,"evenodd");if(libraryLive.has(id)){const [x,y,w,h]=a.source;inBox(id,w,h,()=>{g.translate(-x,-y);g.lineCap=g.lineJoin="round";a.paint(libraryTime,Infinity);});}else g.drawImage(im.shelfAtlas,...shelfCell(id,library.shelves.get(id).down),...map.boxes[id]);g.restore();}
  else if(id==="open-journal"&&libraryJournalLive){const [x,y,w,h]=journal.source;inBox(id,w,h,()=>{g.translate(-x,-y);journal.paint(libraryTime,libraryTime-libraryJournalAt);});}
 }
 function verifyLibrary({state,clock}){
  const shelfState=SHELF_IDS.map(id=>({id,down:library.shelves.get(id).down,rows:library.shelves.get(id).rows.map(r=>({angles:r.angles.slice(),lifts:r.lifts.slice()}))}));
  if(JSON.stringify(shelfState)!==JSON.stringify(state.shelfState))throw Error("Original library direct state differs, rev "+clock.revision);
  libraryReplay={replayed:libraryReplay.replayed+1,sourceRevision:clock.revision,foregroundPaths:foreground.length,originalStateMatches:true,actions:libraryEvent,journalLive:libraryJournalLive};
 }
 function rider(p,t,still){g.save();g.translate(...p.point);g.scale(...p.scale);g.translate(-p.point[0],-p.point[1]);drawHeading(g,p.seated||p.wii?sprites.seated:sprites.headings,p.point,p.heading,t,!still);g.restore();}
 function chair(side,P){const d=deskCompactDraw(map.deskCompact.entries[side][deskFrame(P.deskAngle)],map.boxes["desk-chair-model"]);g.drawImage(im.deskCompact,...d.source,...d.dest);}
 return function render(v,rooms){
  const k=rooms.kitchen,e=rooms["exterior-orrery"],p=rooms["player-room"],m=rooms["mailbox-ui"];
  const t=p.clock.t,still=p.clock.reduced,K=k.state.kitchen,E=e.state,P=p.state,point=P.visiblePlayer;let masked=false;
  const libraryFrame=rooms.library;if(!libraryFrame||libraryFrame.clock.revision!==p.clock.revision||libraryHistory.at(-1)?.clock.revision!==p.clock.revision)throw Error("Shared library/player revision mismatch");
  while(libraryHistory.length>1){const prior=libraryHistory.shift();c.width=c.height=1;g.resetTransform();prepareLibrary(prior);for(const id of LIBRARY_IDS)libraryPaint(id);verifyLibrary(prior);}
  const libraryFinal=libraryHistory.shift();prepareLibrary(libraryFinal);
  if(m){reduced=still;const next=m.state.mailbox.motionAt;if(next!==mailAt){authorTime=next??-100;mailStage.dispatchEvent(new Event("open-mailbox"));mailAt=next;}authorTime=t;}
  c.width=v.width;c.height=v.height;g.fillStyle="#101829";g.fillRect(0,0,c.width,c.height);g.setTransform(v.projection[0],0,0,v.projection[1],v.projection[2],v.projection[3]);
  for(const s of slots){
   const id=s.id;
   if(id==="sky"){const z=v.skyScale;g.drawImage(im.sky,672-672*z,378-378*z,1344*z,756*z);continue;}
   if(s.kind==="plate"){g.drawImage(im[id],...plateRects[id]);continue;}
   if(s.kind==="effect"){
    if(kitchenActorIds.includes(id))paintKitchenActor(g,sprites,map.kitchenActors,id,K,map.boxes[id]);
    else if(id.startsWith("stool-")){const i=Number(id.slice(6));drawTrimmed(g,sprites[id],map.stoolCompact[i].entries[P.stools[i]+18],stoolCell(P.stools[i],map.stools[i].rasterCell),map.boxes[id]);}
    else if(id==="desk-chair-model"){chair("rear",P);if(!P.deskPose?.occlude)chair("front",P);}
    else if(id==="windmill")inBox(id,110,144,()=>paintWindmillAtlas(g,im.exteriorAtlas,map.exterior.tiles,still?0:Math.floor(t*30)/30));
    else if(id==="orrery")inBox(id,226,229,()=>paintOrreryAtlas(g,im.orreryAtlas,map.orrery.parts,E.frame));
    else if(id==="coffee-table"){if(P.sipPose)throw Error("Mug action outside projected cat fixture");g.drawImage(im["coffee-table"],...map.boxes["coffee-table"]);}
    else if(id==="beanbag"){if(P.bagLayer)throw Error("Beanbag action outside projected cat fixture");const [x,y,w,h]=map.boxes.beanbag;g.save();g.translate(x+w*.54,y+h*.86);g.scale(...P.bagScale);g.translate(-x-w*.54,-y-h*.86);g.drawImage(im.beanbag,x,y,w,h);g.restore();}
    else if(id==="cat"){const pose=P.petPose;paintCushionContact(g,pose,still);const right=P.catLayer&&pose.side==="right"&&!P.menuOpen,left=P.catLayer&&!right&&!P.menuOpen;if(right){rider(pose,t,still);paintPetArm(g,P.hand);}inBox(id,58,30,()=>{const breath=still?0:sleepBreath(t),purr=pose?.kind==="petting"&&!still?.012*(1+Math.sin(t*7)):0;g.translate(29,25.8);g.scale(1+.008*breath,1+.034*breath+purr);g.translate(-29,-25.8);g.drawImage(im.cat,0,0,58,30);});if(left){rider(pose,t,still);paintPetArm(g,P.hand);}if(right||left)paintPetGlove(g,P.hand);}
    else if(MAIL_IDS.includes(id))mailPaint(id,t);
    else if(LIBRARY_IDS.includes(id))libraryPaint(id);
    else throw Error("Unexpected oracle slot "+id);
    continue;
   }
   if(id==="occluded-desk-front"){
    if(P.deskPose?.occlude){if(!P.menuOpen)rider(P.deskPose,t,still);chair("front",P);}continue;
   }
   if(!point||s.band!==P.band||P.menuOpen)continue;
   if(id==="avatar"){
    if(P.deskPose){if(!P.deskPose.occlude)rider(P.deskPose,t,still);}
    else if(P.petPose&&!P.catLayer&&!P.bagLayer)rider(P.petPose,t,still);
    else if(P.ordinary){
     if(P.drive?.shadow)paintDriveShadow(g,P.drive.shadow,floor);
     const paint=q=>paintDriveAvatar(q,sprites,P.player,P.heading,t,!still,P.drive);
     masked=depth.draw(g,P.player,{scaleX:v.projection[0],scaleY:v.projection[1],offsetX:v.projection[2],offsetY:v.projection[3],unit:v.unit,skipDesk:P.skipDesk,skipBag:P.skipBag},paint,P.drive?.extension>.001);
     if(!masked)paint(g);
    }
   }else if(id==="avatar-locator"&&P.ordinary&&P.drive&&!masked){
    const key=s.band==="tree"?"blossom-tree":s.band==="sofa"?"sofa":s.band==="table"?"coffee-table":null;
    if(key&&(key==="blossom-tree"?sourceDrive.onTreeFoot(point):avatarMaskOverlap(data[key+"Hit"],map.mediaMasks[key],point))){
     const b=map.boxes[key==="blossom-tree"?"blossom-sway":key],f=geom.find(v=>v.ids[0]===key),gap=frontGap(b,f.front,...point);
     if(gap>0){g.save();g.globalAlpha=1-.62*Math.min(1,gap*v.unit/8);paintDriveAvatar(g,sprites,point,P.heading,t,!still,P.drive);g.restore();}
    }
   }
  }
  verifyLibrary(libraryFinal);return c.toDataURL("image/png");
 };
}
function evidence(){return {ready,scope:scopeText.textContent,witness,runtime:runtime?.snapshot(),backend:backend?.snapshot(),view,targets,rooms:shots,performanceMeasured:false,fullWorld:false,releaseGatePass:false,oracleEnabled:diagnostic,streamRequested:stream,projectedSourceLimits:PROJECTED_TARGET_LIMITS,libraryReplay,softwareCpuBudgetBypass:witness?.correctnessOnly===true};}
const preflightLifetime=new AbortController();
window.addEventListener("pagehide",()=>{preflightLifetime.abort();entryBoot?.dispose();disposeProfileExport?.();},{once:true});
async function main(){
 const {map,manifest}=await runVisiblePreflight(document,async({signal,gate})=>{
  gate();size();identity(); // strict hardware HOLD before art allocation; software loopback correctness only
  gate();const map=JSON.parse(new TextDecoder().decode(await verified(by("test/world.json"),MAP,signal)));
  gate();const manifest=JSON.parse(new TextDecoder().decode(await verified(manifestURL,MANIFEST,signal)));
  gate();return {map,manifest};
 },{signal:preflightLifetime.signal});
 const assembly=createMultiRegionAssembly(map,{includeUi,includeProjectedCat:true,includeLibrary:true,observe:(diagnostic||lifecycle)?(id,s,c)=>{shots[id]={...s,clock:c};if(id==="library"){if(libraryHistory.length>=3000)throw Error("Bounded source replay history exhausted");libraryHistory.push({state:s.state,clock:c});}}:null});
 scopeText.textContent=assembly.fixture.effects.join(", ")+"; excluded "+assembly.fixture.excludedSlotKeys.join(", ");
 if(diagnostic)oracle=await buildOracle(map,assembly,manifest);
 runtime=createNativeWorldRuntime({...assembly,registryFactory:o=>createNativeAssetRegistry({...o,stageRoot:stageRoot.href,manifestURL:manifestURL.href,...(stream?{decodeStrategy:"stream",measureBoot:true}:{}),...(includeUi?{mailboxRoot:new URL("test/mail-glyphs/",stageRoot).href}:{})}),
  backendFactory({images,sizes,map,assets,hidden,onLost,deferTextureUploads=false}){
   if(diagnostic||lifecycle)targets=makeTargets(map,assets,includeUi);
   const gpu=createOrderedGpuBackend(canvas,images,sizes,{preflight:()=>identity(),hidden,onLost,deferTextureUploads,maxCommands:assembly.maxCommands,maxPixels:19_000_000,shapeFactory:createLibraryShapeGpuProgram,enableStencilScopes:true,projectedTargets:createProjectedCatSpecs(),projectedTargetLimits:witness.correctnessOnly?{maxPaintMsPerFrame:1000,maxPaintMsTotal60:30000,maxUploadCallMsPerFrame:1000,maxTotalCpuMsPerFrame:2000,maxPrepareMsPerFrame:3000}:PROJECTED_TARGET_LIMITS,depthData:prepareDepthOcclusion(map.depthOcclusion,assets.bytes("depthBytes"))});backend=gpu;
   if(!gpu.ok)return gpu;
   return {...gpu,draw(commands,projection,rects){const ok=gpu.draw(commands,projection,rects);if(ok&&diagnostic&&captureNext){raw=rawPNG();captureNext=false;if(captureResolve){const resolve=captureResolve,reject=captureReject;captureResolve=captureReject=null;queueMicrotask(()=>{try{const reference=oracle(view,shots);resolve({raw,reference,evidence:evidence()});}catch(error){reject(error);}});}}return ok;}};
  },
  readView:size,projectPointer:(e,v)=>({point:[(e.clientX-v.left)/v.unit,(e.clientY-v.top)/v.unit],unit:v.unit}),
  reduced:()=>matchMedia("(prefers-reduced-motion: reduce)").matches,
  uiFactory:opts=>createNativeUiRuntimePort({...opts,resolveAsset:n=>new URL("assets/"+n,stageRoot).href}),debugTrace:diagnostic||lifecycle,profile:profileEnabled,
  ...(manual?{request(fn){const id=++rafId;callbacks.set(id,fn);return id;},cancel:id=>callbacks.delete(id),now:()=>manualTime,wallNow:()=>1700000000000+manualTime}:{}),
  onError:e=>{status.textContent=String(e);window.__MULTI_ERROR=String(e);}
 });
 for(const type of ["pointermove","pointerdown","pointerup","pointercancel","pointerleave","click"])canvas.addEventListener(type,e=>runtime.handlePointer(e));
 window.addEventListener("resize",()=>runtime.invalidateView());canvas.addEventListener("webglcontextrestored",e=>runtime.restoreContext(e));window.addEventListener("pagehide",()=>runtime.dispose(),{once:true});
 const start=runtime.start();
 if(manual){
  for(let i=0;i<800&&runtime.snapshot().status!=="first-frame"&&runtime.snapshot().status!=="failed";i++)await new Promise(r=>setTimeout(r,20));
  if(runtime.snapshot().status==="first-frame")tick();
 }
 await start;ready=true;status.textContent="Scoped native original library and cat/UI — 20 slots explicitly excluded; strict visual HOLD."; if(profileEnabled){
  const first=runtime.snapshot().profiler;entryBoot.submitted(first.firstSubmissionAtMs);
  const readProfile=()=>{
   const r=runtime.snapshot(),b=backend.snapshot(),v=view;
   return {schema:"realm-native-profile-v2",scope:"Scoped native normal route, JavaScript/CPU successful submissions only; no physical scanout or GPU duration",
    sourceSeal:{worldMapSHA256:MAP,artManifestSHA256:MANIFEST,scope:scopeText.textContent},fullWorld:r.fullWorld,releaseQualified:false,
    device:{userAgent:navigator.userAgent,gpuWitness:witness,devicePixelRatio:devicePixelRatio,visibility:document.visibilityState},
    entryBoot:entryBoot.snapshot(),profiler:r.profiler,scheduler:r.scheduler,
    actions:{hitActions:r.hitActions,rejectedInput:r.rejectedInput,queuedInput:r.queuedInput,revision:r.revision},
    viewport:{cssWidth:v.w,cssHeight:v.h,backingWidth:v.width,backingHeight:v.height,unit:v.unit,projection:v.projection},
    sourceCounters:{frames:b.frames,uploads:b.uploads,uploadedPixels:b.uploadedPixels,allocatedPixels:b.allocatedPixels,pages:b.pages,calls:b.calls,geometryBytes:b.geometryBytes,bootCount:r.bootCount,recoveryCount:r.recoveryCount,nativeTargets:b.nativeTargets??null,projectedTargets:b.projectedTargets??null},
    memoryEstimate:{scope:"nominal allocated source textures and RGBA drawing buffer; not measured VRAM, physical RAM, or total browser footprint",rgbaAtlasBytes:b.allocatedPixels*4,rgbaDrawingBufferBytes:v.width*v.height*4,depthAlphaPixels:b.depth?.allocatedAlphaPixels??null,avatarScratchPixels:b.depth?.avatarScratchPixels??null}};
  };
  Object.defineProperty(window,"__nativeWorldProfile",{value:readProfile});
  disposeProfileExport=mountNativeProfileExport(document,readProfile);
 }

 if(lifecycle)window.__MULTI=Object.freeze({evidence});
 if(diagnostic)window.__MULTI=Object.freeze({tick,evidence,capture(){if(document.hidden||captureNext)throw Error("Cannot capture hidden or busy frame");captureNext=true;if(!runtime.invalidateView()){captureNext=false;throw Error("Native capture scheduling rejected");}if(manual){for(let i=0;i<3&&captureNext;i++)tick();if(captureNext||!raw)throw Error("No native frame captured");return {raw,reference:oracle(view,shots),evidence:evidence()};}return new Promise((resolve,reject)=>{const timer=setTimeout(()=>{captureNext=false;captureResolve=captureReject=null;reject(Error("No native library frame captured"));},10000);captureResolve=x=>{clearTimeout(timer);resolve(x);};captureReject=e=>{clearTimeout(timer);reject(e);};});}});
 window.__MULTI_READY=true;
}
main().catch(e=>{entryBoot?.dispose();status.textContent=String(e);window.__MULTI_ERROR=String(e);console.error(e);});
