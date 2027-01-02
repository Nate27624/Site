// PRIVATE source-only precursor. Workshop twin-server rack, NOT desktop PC/fan.
// No scheduler, DOM, image raster, backend, allocation or normal route selection here.
import {createSpriteRecorder} from "./gpu-command-stream.js";
import {createNativeScenePlan} from "./native-scene-order.js";
import {FULL_NATIVE_INPUT_ORDER} from "./native-world-contract.js";
import {assertComposedTableSeal} from "./native-study-workshop-table.js";
import {nextPaintTime} from "../../src/engine/animation/paint-scheduler.js";
const freeze=Object.freeze,eq=(a,b)=>JSON.stringify(a)===JSON.stringify(b);
const need=(ok,why)=>{if(!ok)throw Error(why);};
export const RACK_ID="server-rack",RACK_SLOT="effect:server-rack";
export const RACK_BOX=freeze([715,541,98,126]),RACK_SOURCE=freeze([19,29,124,168]),RACK_HIT_SIZE=freeze([99,127]);
export const RACK_PERIOD=4000/60,RACK_OFFSET=2000/60,RACK_COMMANDS=12;
export const RACK_NATIVE="465a3e0416a4e32a55339a77a1b290f27d6ffcc1";
export const RACK_OLD_PLATE="7ce457cd2820383513842c34cdf34fd3faf6e18e0c05f60f4d81394563efd425";
export const RACK_NEW_PLATE="2249e092ca03b3de40c211508702c6f277846f5b69393fd2e7d59d6d130fa46c";
export const RACK_MASK_SHA="0ccc8b6fba771a7adb901e7aa16b816aaf575a51580c03861337674a8541f140";
const ROUTES=FULL_NATIVE_INPUT_ORDER.slice(),rackInsert=ROUTES.indexOf("mugs")+1;
need(rackInsert>0&&ROUTES[rackInsert]==="cat"&&ROUTES.slice(rackInsert-4,rackInsert).join()==="media,printer,mailbox,mugs","Original route order changed");
export const RACK_SOURCE_ROUTE_ORDER=freeze([...ROUTES.slice(0,rackInsert),RACK_ID,...ROUTES.slice(rackInsert)]);
const sourceCapture=freeze({id:"layered-server-rack",z:930,order:146,originalBand:"table",capture:"table-3"});
function checkMap(map){
 const r=map.serverRackMotion,g=map.staticMerge?.groups?.find(x=>x.name==="table-consolidated-2");
 need(r?.native===RACK_NATIVE&&eq(r.box,RACK_BOX)&&eq(r.hitSize,RACK_HIT_SIZE)&&eq(r.sourceRect,RACK_SOURCE)&&eq(r.nativeSourceSize,[98,126])&&r.hitSha256===RACK_MASK_SHA&&r.z===930&&r.order===146&&r.period===RACK_PERIOD&&r.offset===RACK_OFFSET&&r.captureArtifact===18297887301&&r.nativeRegistryPhaseQualified===false&&r.mailTransientOverlapQualified===false&&eq(map.boxes[RACK_ID],RACK_BOX),"Exact optional original rack map required");
 const study=!!map.studyBooksMotion,workshop=!!map.workshopDisplayScopeMotion;
 const exactPlate=study&&workshop?assertComposedTableSeal(map):study?map.studyBooksMotion.parentPlateSha256===RACK_NEW_PLATE&&g?.sha256===map.studyBooksMotion.cleanPlateSha256&&g.nativeStudyBooks?.parentSha256===RACK_NEW_PLATE:workshop?g?.sha256==="7f7156fd2b262a6fdb94b1f9ed2ae75976d51c97d783849050c4fba4731e2ba7"&&g.nativeWorkshopDisplayScope?.parentSha256===RACK_NEW_PLATE&&map.workshopDisplayScopeMotion.captureRun===53240370213:g?.sha256===RACK_NEW_PLATE;
 need(eq(map.captureMembers.find(x=>x.id==="layered-server-rack"),sourceCapture)&&exactPlate&&g.nativeServerRack?.parentSha256===RACK_OLD_PLATE&&g.nativeServerRack.captureArtifact===18297887301&&g.nativeServerRack.support?.length===12,"Exact original rack support needed");
 const slots=map.painterBands.table,i=slots.findIndex(x=>x.plate==="table-consolidated-2"),expected=[...(study?[{effect:"study-books"}]:[]),{effect:RACK_ID},...(workshop?[{effect:"lab-displays"},{effect:"lab-scope"}]:[]),{effect:"lab-puppy"}];
 need(i>=0&&eq(slots.slice(i+1,i+1+expected.length),expected),"Wrong original painter placement");
 return r;
}
export function verifyRackMapPair(canonical,variant){
 checkMap(variant);need(!canonical.serverRackMotion&&!canonical.boxes[RACK_ID],"Canonical map has optional rack");
 const copy=structuredClone(variant);delete copy.serverRackMotion;delete copy.boxes[RACK_ID];
 copy.painterBands.table=copy.painterBands.table.filter(x=>x.effect!==RACK_ID);
 need(copy.effectSources.at(-1)?.nativeSmallMotion===RACK_ID,"Unexpected source row");
 copy.effectSources.pop();
 const g=copy.staticMerge.groups.find(x=>x.name==="table-consolidated-2");delete g.nativeServerRack;g.sha256=RACK_OLD_PLATE;
 need(eq(copy,canonical),"Optional map changes unrelated original world source");
 const old=createNativeScenePlan(canonical),next=createNativeScenePlan(variant),i=next.findIndex(x=>x.key===RACK_SLOT);
 need(i>0&&next[i-1].key==="plate:table-consolidated-2"&&next[i+1].key==="effect:lab-puppy"&&eq(next.filter(x=>x.key!==RACK_SLOT).map(x=>x.key),old.map(x=>x.key)),"Original canonical painter ordering changed");
 return freeze({sourceOnly:true,oldSlots:old.length,newSlots:next.length,slot:next[i],routeOrder:RACK_SOURCE_ROUTE_ORDER,physicalDeviceVerified:false,strictRasterQualified:false,nativeRegistryPhaseQualified:false,mailTransientOverlapQualified:false});
}
export function rackFrontHit(mask,point,mailAnimating=false){
 if(!Array.isArray(point)||point.length!==2||!point.every(Number.isFinite))return false;
 const [x,y]=point;if(x<715||x>813||y<541||y>667)return false;
 // Prior source oracle does not qualify transient moving mail flag/letter.
 if(mailAnimating&&x>=687&&x<=786&&y>=632&&y<=731)return false;
 return mask[(Math.floor(y)-541)*99+Math.floor(x)-715]===1;
}
// This is a source-order adapter, not the runtime's trusted ingress. The
// future host supplies original route checks & admitted actual click point.
// Never replace raw Event receipt/authority with a caller-supplied boolean.
export function selectRackSourceHit(originalHit,mask,point,{mailAnimating=false,mailOpen=false}={}){
 need(typeof originalHit==="function","Missing original route hit authority");
 if(mailOpen)return null;
 for(const route of RACK_SOURCE_ROUTE_ORDER){
  // Combined53 has an independent original monitor click owner; it is not
  // a primary route and this precursor must not claim that authority.
  if(route==="monitor")continue;
  const target=route===RACK_ID?(rackFrontHit(mask,point,mailAnimating)?RACK_ID:null):originalHit(route);
  need(target==null||typeof target==="string"&&target.length>0,"Invalid original source route hit");
  if(target!=null)return freeze({route,target});
 }
 return null;
}
export function rackLightCommands(t,age){
 need(Number.isFinite(t)&&t>=0&&Number.isFinite(age)&&age>=0,"Invalid rack source pose");
 const g=createSpriteRecorder({}),[x,y,w,h]=RACK_BOX,[sx,sy,sw,sh]=RACK_SOURCE;
 g.save();g.translate(x,y);g.scale(w/sw,h/sh);g.translate(-sx,-sy);
 for(let i=0;i<12;i++){
  const hx=i%2?67+(i%3)*5:110+(i%3)*6,hy=(i%2?99:70)+Math.floor(i/2)*13-(hx-(i%2?64:106))*.36,r=3.2;
  const a=.11+.11*Math.sin(t*2+i*5)+.25*Math.exp(-age);
  g.save();g.globalAlpha=a;const gradient=g.createRadialGradient(hx,hy,0,hx,hy,r);
  gradient.addColorStop(0,"#68e7df");
  // Exactly endpoint-equivalent same-hue midpoint for existing shader's
  // three premultiplied stops. No added texture, shader or VBO.
  gradient.addColorStop(.5,"rgba(104,231,223,0.5)");gradient.addColorStop(1,"#68e7df00");
  g.fillStyle=gradient;g.fillRect(hx-r,hy-r,r*2,r*2);g.restore();
 }
 g.restore();const commands=g.finish();need(commands.length===RACK_COMMANDS,"Wrong original rack command count");return commands;
}
// Port the previously reviewed bounded rack source clock exactly, without
// old raster. paintMs must be the original scheduler-domain timestamp
// witness supplied by the shared host, never a new performance.now()/timer
// or wall-clock surrogate. Exact full native phase policy is still HELD.
export function createServerRackSourceOwner({map,mask}){
 checkMap(map);
 need(mask instanceof Uint8Array&&mask.length===99*127&&mask.every(n=>n===0||n===1),"Exact rack hit mask byte inventory required");
 const hits=Uint8Array.from(mask); // original small immutable CPU hit data only
 let rawTime=null,animTime=0,at=-100,next=0,reduced=false,force=true,revision=-1,lastPaintMs=null,pose=null,commands=[],paints=0,serial=0,parked=false;
 function sourceClock(c){
  need(c&&Number.isSafeInteger(c.revision)&&c.revision>=0&&Number.isFinite(c.t)&&c.t>=0&&typeof c.reduced==="boolean"&&c.visible===true,"Missing shared visible source clock");
 }
 function activate(target,actualClickPoint,c,{mailAnimating=false,mailOpen=false}={}){
  sourceClock(c);
  if(parked||c.reduced||target!==RACK_ID||mailOpen||!rackFrontHit(hits,actualClickPoint,mailAnimating))return false;
  need(rawTime===null||c.t>=rawTime,"Rack activation source clock reversed");
  at=animTime+(rawTime===null?0:c.t-rawTime);serial++;force=true;return true;
 }
 function advance({clock:c,paintMs}){
  if(c?.visible===false)return false;
  sourceClock(c);
  need(c.revision>revision&&Number.isFinite(paintMs)&&paintMs>=0&&
    (lastPaintMs===null||paintMs>=lastPaintMs)&&(rawTime===null||c.t>=rawTime),"Missing/duplicate/reversed original cadence witness");
  revision=c.revision;lastPaintMs=paintMs;parked=false;
  const oldReduced=reduced;
  if(rawTime===null)animTime=c.reduced?0:c.t;
  else if(!c.reduced&&!oldReduced)animTime+=c.t-rawTime;
  rawTime=c.t;reduced=c.reduced;
  const age=Math.max(0,animTime-at),activating=age<2.6;
  if(!force&&reduced&&oldReduced)return false;
  if(!force&&!reduced&&!oldReduced&&!activating&&paintMs+.4<next)return false;
  if(!force&&pose&&pose.time===animTime&&pose.age===age)return false;
  commands=rackLightCommands(animTime,age);pose=freeze({time:animTime,age});
  next=nextPaintTime(RACK_OFFSET,RACK_PERIOD,paintMs);force=false;paints++;return true;
 }
 function park(){if(parked)return;parked=true;commands=[];force=true;next=0;}
 function snapshot(){need(pose,"Uninitialized original rack source");return freeze({slots:freeze({[RACK_SLOT]:commands.length?{commands}:{commands:[],inactive:"source parked"} }),state:freeze({pose,serial,paints,reduced,parked,revision,nextPaintMs:next,strictRasterQualified:false,nativeRegistryPhaseQualified:false,mailTransientOverlapQualified:false})});}
 return freeze({initialize:advance,advance,activate,park,snapshot,hit:(point,mailAnimating)=>rackFrontHit(hits,point,mailAnimating)});
}
