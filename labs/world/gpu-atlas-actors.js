// c75 authored atlas actor adapter. Renderer-neutral state + ordered batch IR.
// No Canvas allocations, readbacks, uploads, timers or independent clocks.
import {createSpriteRecorder,spriteTokens} from "./gpu-command-stream.js";
import {paintCitadelAtlas,paintWindmillAtlas} from "./exterior-atlas.js";
import {paintScopeAtlas} from "./telescope-atlas.js";
import {createOrreryController,paintOrreryAtlas,orreryPlanetHit} from "./orrery-atlas.js";
import {clockHands,paintClockHands} from "./wall-clock.js";
import {SHELF_IDS,SHELF_SOURCE,shelfCell} from "./shelf-atlas.js";
import {journalActive,journalCell} from "./journal-atlas.js";
import {registerLibrary} from "../../src/rooms/library/library.js";
import {paintRadialHalo} from "../../src/engine/render/radial-light.js";
import {spriteHit} from "./sprite-hit.js";
import {worldPaintHelpers} from "./paint-helpers.js";

export const ATLAS_SIZES=Object.freeze({exteriorAtlas:[1024,382],scopeAtlas:[502,358],orreryAtlas:[1024,580],clockFace:[34,46],shelfAtlas:[328,204],shelfSource:[66,131],journalAtlas:[510,1044]});
export const ATLAS_FILES=Object.freeze({exteriorAtlas:"exterior-atlas.png",scopeAtlas:"scope-atlas.png",orreryAtlas:"orrery-atlas.png",clockFace:"clock-face.png",shelfAtlas:"shelf-atlas.png",shelfSource:"shelf-source.png",journalAtlas:"journal-atlas.png"});
export const ATLAS_ACTORS=Object.freeze(["sky-city","windmill","brass-scope","orrery","wall-clock",...SHELF_IDS,"open-journal"]);
export const ACTOR_NEEDS=Object.freeze({
 "sky-city":["bounded-actor","stroke-polyline","polygon-fill"],"windmill":["bounded-actor"],
 "brass-scope":["bounded-actor","radial-gradient","polygon-fill"],"orrery":["bounded-actor"],
 "wall-clock":["bounded-actor","round-stroke-polyline"],"observatory-library":["shelf-foreground-mask"],"library-east":["shelf-foreground-mask"],"open-journal":["bounded-actor"]
});
const activeShelfNeeds=["bounded-actor","shelf-foreground-mask","source-path-fill","source-path-clip","linear-gradient","round-stroke-polyline","radial-gradient","polygon-fill"];
const activeJournalNeeds=["bounded-actor","source-path-fill","source-path-clip","radial-gradient","polygon-fill"];
const noop=()=>{};
const known=new Set(ATLAS_ACTORS);
export const SHELF_HIT_PATHS=Object.freeze({"observatory-library":"M673 246.3L731.5 233.7V339.1L679 353.8L673 352Z","library-east":"M674.2 248L730.5 234V339.4L679 353.7L674.2 352.3Z"});
const star=(g,x,y,r,c)=>{g.save();g.translate(x,y);g.fillStyle=c;g.beginPath();for(let j=0;j<8;j++){const d=j%2?r*.23:r;g.lineTo(d*Math.cos(j*Math.PI/4),d*Math.sin(j*Math.PI/4)*1.38);}g.fill();g.restore();};
const inBox=(g,box,w,h,f)=>{g.save();g.translate(box[0],box[1]);g.scale(box[2]/w,box[3]/h);try{f(g);}finally{g.restore();}};
export function createAtlasActorSystem(map,{capabilities=[],makeRecorder=createSpriteRecorder,Path=globalThis.Path2D,pathHit=null,tokens=spriteTokens(ATLAS_SIZES),hitMasks={},actorIds=ATLAS_ACTORS,onlySelectedControllers=false,deferLibraryPaint=false}={}){
 if(!map.exterior||!map.telescope||!map.orrery||!map.clock||!map.shelves||!map.journal||!map.journalCompact)throw Error("Wrong immutable actor map");
 const selected=new Set(actorIds);if([...selected].some(id=>!known.has(id)))throw Error('Unknown source actor selector');
 const useLibrary=!onlySelectedControllers||SHELF_IDS.some(id=>selected.has(id))||selected.has('open-journal');
 const caps=new Set(capabilities),ore=!onlySelectedControllers||selected.has('orrery')?createOrreryController():null,shelfDraw=new Map(),fg=[],shelfPaths=new Map();
 let time=0,still=false,ctx=null,cityAt=-100,scopeAt=-100,journalAt=-100,frame=null,journal=null,lastRevision=null,pendingPaint=null,recordedPaint=null;
 const motion={checked:true},reduce={get matches(){return still;}};
 const library=useLibrary?registerLibrary({
  Path,stage:new EventTarget(),registerSprite:noop,getContext:()=>ctx,getAccents:noop,getTime:()=>time,
  motion,reduce,gold:"#ffe58a",cyan:"#a5fbff",bakedGroundLight:noop,contact:noop,
  halo:(...p)=>paintRadialHalo(ctx,...p),star:(...p)=>star(ctx,...p),path:(...p)=>worldPaintHelpers(ctx).path(...p),ramp:(...p)=>worldPaintHelpers(ctx).ramp(...p),
  cut(d){if(!Path)throw Error("No source path constructor");let p=shelfPaths.get(d);if(!p){p=new Path(d);shelfPaths.set(d,p);}ctx.save();ctx.clip(p);ctx.drawImage(tokens.shelfSource,SHELF_SOURCE[0],SHELF_SOURCE[1]);ctx.restore();},
  journalAtlas:key=>({image:tokens.journalAtlas,rect:journalCell(key),trim:map.journalCompact.entries[key-1]}),
  registerArt(id,label,box,source,draw){if(SHELF_IDS.includes(id))shelfDraw.set(id,{source,path:SHELF_HIT_PATHS[id],paint:draw.authoredSplit.effect});},
  registerNook(id,label,box,source,path,draw){
   if(id==="lectern"||id==="open-journal")fg.push({path,source:[...source],box:[...box],rule:"evenodd-outside"});
   if(id==="open-journal")journal={source,path,paint:draw.authoredSplit.effect};
  }
 }):null;
 if(deferLibraryPaint&&(!onlySelectedControllers||!useLibrary))throw Error('Exact native library state-only lane');
 if(useLibrary&&(!journal||shelfDraw.size!==2||fg.length!==2))throw Error("Original library registration incomplete");
 const requireCaps=needs=>needs.filter(x=>!caps.has(x));
 function action(id,t,rest=false){if(rest||onlySelectedControllers&&!selected.has(id))return false;if(!Number.isFinite(t))throw Error("Invalid room time");
  if(id==="sky-city")cityAt=t;else if(id==="brass-scope")scopeAt=t;else if(id==="orrery")return ore.activate(t,false);else if(id==="open-journal")journalAt=t;else if(SHELF_IDS.includes(id))for(const shelf of SHELF_IDS)library.toggleShelf(shelf,t);else return false;
  return true;
 }
 function hit(x,y,unit){
  for(const [id,key,size] of [["brass-scope","scope",[158,203]],["sky-city","city",[333,165]],["orrery","orrery",[339,344]]]){
   if(onlySelectedControllers&&!selected.has(id))continue;
   if(hitMasks[key]&&spriteHit(hitMasks[key],size,map.boxes[id],[x,y],unit))return id;
   if(id==="orrery"&&frame){const [l,v,w,h]=map.boxes.orrery;if(orreryPlanetHit(frame.frame,(x-l)*226/w,(y-v)*229/h))return id;}
  }
  if(!useLibrary)return null;
  if(!pathHit)throw Error("Exact path-hit evaluator required for journal/shelves");
  for(const [id,s] of [["open-journal",journal],...shelfDraw]){if(onlySelectedControllers&&!selected.has(id))continue;const [l,v,w,h]=map.boxes[id],[a,b,c,d]=s.source;if(pathHit(s.path,a+(x-l)*c/w,b+(y-v)*d/h))return id;}
  return null;
 }
 function advanceState(revision,t,wallMs,reduced){
  if(revision===lastRevision)throw Error("Actor state advanced twice for same frame");
  if(!Number.isFinite(t)||!Number.isFinite(wallMs))throw Error("Invalid atlas clock");
  lastRevision=revision;time=t;still=!!reduced;frame=ore?.update(t,still)??null;
  const cityAge=still?100:t-cityAt,scopeAge=still?100:t-scopeAt;
  const state={cityAge,scopeAge,cityTime:still?0:cityAge<3?t:Math.floor(t*30)/30,windTime:still?0:Math.floor(t*30)/30,
   scopeTime:still?0:scopeAge<3.3?t:Math.floor(t*20)/20,orrery:frame,
   wallTime:Math.floor(wallMs/(still?1000:50))*(still?1000:50),journalAge:t-journalAt,
   journalActive:useLibrary&&journalActive(t,t-journalAt,still),liveShelves:new Set(still||!useLibrary?[]:SHELF_IDS.filter(id=>!library.shelfAtRest(id)))};
  if(!onlySelectedControllers||selected.has('wall-clock'))state.clockHands=clockHands(new Date(state.wallTime));
  if(deferLibraryPaint)for(const id of state.liveShelves)if(selected.has(id)&&requireCaps(activeShelfNeeds).length===0)library.advanceShelfPose(id,t);
  pendingPaint={revision,t,state};recordedPaint=null;return pendingPaint;
 }
 function recordCurrent(){
  if(!pendingPaint||pendingPaint.revision!==lastRevision)throw Error('Missing current original atlas pose');
  if(recordedPaint)return recordedPaint;
  const {revision,t,state}=pendingPaint;
  // Preserve exact painter slot ordinal; no regroup by texture or actor.
  const batches=[];let ordinal=0;
  for(const [band,slots] of Object.entries(map.painterBands))for(const slot of slots){
   const index=ordinal++,id=slot.effect;if(!known.has(id)||!selected.has(id))continue;
   const box=map.boxes[id],liveShelf=state.liveShelves.has(id),needs=liveShelf?activeShelfNeeds:id==="open-journal"&&state.journalActive?activeJournalNeeds:ACTOR_NEEDS[id];
   if(id==="open-journal"&&!state.journalActive){batches.push({id,band,index,commands:[],status:"idle",needs:[]});continue;}
   const missing=requireCaps(needs);
   // Unsupported shapes/clip are a coverage failure, never static fallback.
   if(missing.length){batches.push({id,band,index,status:"blocked",missing,needs});continue;}
   const m=box.slice(),outer=id==="open-journal"||liveShelf||!SHELF_IDS.includes(id)?m:null;
   const r=makeRecorder(tokens,{id,clipRect:outer,foregroundExclusions:SHELF_IDS.includes(id)?fg:null});
   ctx=r;try{
    if(id==="sky-city")inBox(r,m,296,154,g=>paintCitadelAtlas(g,tokens.exteriorAtlas,map.exterior.tiles,state.cityTime,state.cityAge));
    else if(id==="windmill")inBox(r,m,110,144,g=>paintWindmillAtlas(g,tokens.exteriorAtlas,map.exterior.tiles,state.windTime));
    else if(id==="brass-scope")inBox(r,m,148,178,g=>paintScopeAtlas(g,tokens.scopeAtlas,map.telescope.tiles,state.scopeTime,state.scopeAge));
    else if(id==="orrery")inBox(r,m,226,229,g=>paintOrreryAtlas(g,tokens.orreryAtlas,map.orrery.parts,frame.frame));
    else if(id==="wall-clock")inBox(r,m,34,46,g=>{g.drawImage(tokens.clockFace,0,0);paintClockHands(g,new Date(state.wallTime));});
    else if(SHELF_IDS.includes(id)){
     if(liveShelf){const s=shelfDraw.get(id),[a,b,c,d]=s.source;inBox(r,m,c,d,g=>{g.translate(-a,-b);g.lineCap=g.lineJoin="round";s.paint(t,Infinity,deferLibraryPaint?{poseAlreadyAdvanced:true}:undefined);});}
     else r.drawImage(tokens.shelfAtlas,...shelfCell(id,library.shelves.get(id).down),...m);
    }else if(id==="open-journal"){
     const [a,b,c,d]=journal.source;inBox(r,m,c,d,g=>{g.translate(-a,-b);journal.paint(t,state.journalAge);});
    }
    const commands=r.finish();
    batches.push({id,band,index,status:"recorded",needs,commands,stateEvents:commands.stateEvents??null,clipRect:outer,foregroundExclusions:SHELF_IDS.includes(id)?fg:null});
   }catch(e){throw Error("Native actor recording failed: "+id,{cause:e});}finally{ctx=null;}
  }
  return recordedPaint={revision,state,batches,complete:batches.every(x=>x.status!=="blocked"),shelfState:!useLibrary?[]:SHELF_IDS.map(id=>({id,down:library.shelves.get(id).down,rows:library.shelves.get(id).rows.map(r=>({angles:r.angles.slice(),lifts:r.lifts.slice()}))}))};
 }
 function advance(...args){advanceState(...args);return recordCurrent();}
 // Exterior source has no library paint-driven state. Only that exact
 // configuration may advance the interactive controller without recording
 // an undrawn visual batch. Library continues its original immediate path.
 return {action,hit,advance,...(onlySelectedControllers&&(!useLibrary||deferLibraryPaint)?{advanceState,recordCurrent}:{}),pointer:(x,y)=>library?.setBookPointer(x,y),foreground:fg,...(onlySelectedControllers?{selectedControllers:Object.freeze({orrery:!!ore,library:!!library})}:{})};
}
