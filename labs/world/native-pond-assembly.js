// Optional native pond/fish/waterfall extension; no second player, clock,
// scheduler or visible canvas. Frog/turtle active art remains held.
import {SHORE_CAP,SHORE_KEYS,shoreRasterCommand,validateShoreMap} from "./native-shore-raster.js";
import {createPondNativeProvider,POND_NATIVE_SURFACE_REQUIREMENTS} from "./pond-native-provider.js";
import {createWaterfallGpuActor,WATER_FLOW_BOX} from "./waterfall-gpu.js";
import {waterfallCrestCommands} from "./waterfall-crest-gpu.js";
import {nativeStrokeUnionCommand} from "./gpu-scoped-command-pass.js";
import {packCompoundClip} from "./gpu-native-stencil-scopes.js";
import {validateNativeShadowGroup,NATIVE_SHADOW_CAP} from "./gpu-native-sprite-shadow.js";
import {createNativeScenePlan} from "./native-scene-order.js";
import {PROVIDER_ASSETS} from "./native-asset-contract.js";
import {NATIVE_ROUTE_ASSETS} from "./native-world-contract.js";
const freeze=Object.freeze,eq=(a,b)=>JSON.stringify(a)===JSON.stringify(b),capStencil="native-ordered-compound-stencil",capStroke="native-round-segment-stroke-union";
export const POND_ACTUAL_CAPS=freeze(["sprite","shape","mesh",capStencil,capStroke,NATIVE_SHADOW_CAP]);
const POND_SLOTS=freeze(["effect:pond-surface","effect:pond-flight","hook:waterfall","effect:water-crest"]);
export const POND_HELD_ANIMALS=freeze(["effect:frog","effect:frog-flight","effect:frog-splash","effect:turtle"]);
const yes=(x,m)=>{if(!x)throw Error(m);};
const row=(commands,inactive)=>commands.length?{commands}:{commands:[],inactive};
const point=([a,b,c,d,e,f],x,y)=>[a*x+c*y+e,b*x+d*y+f];
function quad(matrix,[x,y,w,h]){return [[x,y],[x+w,y],[x,y+h],[x+w,y+h]].flatMap(([u,v])=>point(matrix,u,v));}
function shape(c,rect,color,stroke){
 const [x,y,w,h]=rect,margin=stroke/2+1,m=c.matrix,padded=[x-margin,y-margin,w+2*margin,h+2*margin];
 return {kind:"shape",shape:c.kind==="native-ellipse"?"ellipse":"rect",rect,matrix:m.slice(),quad:quad(m,padded),radius:0,stroke,color,alpha:c.style.alpha,gradient:null,clip:null};
}
function surfaceShape(c){
 const out=[];
 if(c.kind==="native-ellipse"){
  const b=[c.x-c.rx,c.y-c.ry,2*c.rx,2*c.ry];
  if(c.style.fill)out.push(shape(c,b,c.style.fill,0));if(c.style.stroke)out.push(shape(c,b,c.style.stroke,c.style.width));
 }else if(c.kind==="native-rect")out.push(shape(c,c.rect,c.style.fill,0));
 else throw Error("Unexpected original pond shape "+c.kind);
 return out;
}
const sourceSprite=c=>({kind:"sprite",key:c.key,source:c.source.slice(),quad:c.quad.slice(),alpha:c.alpha,parentLocal:c.parentLocal??null});
function exactWaterScope(c){
 yes(c&&c.intersection?.length===1&&c.subtract?.length===1,"Unexpected original pond water clip");
 const s={rect:c.rect,paths:[{op:"intersect",rule:"nonzero",loops:c.intersection},{op:"subtract",rule:"evenodd",loops:c.subtract}]};
 packCompoundClip(s);return s;
}
export function compileNativePondSurface(descriptors){
 yes(Array.isArray(descriptors)&&descriptors.length>0,"Missing exact c75 surface descriptors");
 const clip=descriptors[0].clip,out=[{kind:"clip-push",scope:exactWaterScope(clip)}];let fish=0;
 for(let i=0;i<descriptors.length;i++){
  const c=descriptors[i];yes(eq(c.clip,clip),"Changed pond painter clip within source pass");
  if(c.kind==="native-stroke-group")out.push(nativeStrokeUnionCommand(c));
  else if(c.kind==="native-sprite-shadow"){
   const b=descriptors[++i];yes(b?.kind==="clipped-sprite"&&c.sourceSpriteFollows===true&&eq(sourceSprite(c),sourceSprite(b))&&eq(b.clip,clip),"Native shadow must group exact following original fish body");
   const g={kind:"native-sprite-shadow-group",key:c.key==="orangeAtlas"?"pond-koi-orange":"pond-koi-blue",body:sourceSprite(b),shadow:{...c.shadow,offset:[...c.shadow.offset]}};
   validateNativeShadowGroup(g);fish++;out.push(g);
  }else if(c.kind==="clipped-sprite"){yes(c.key==="lilies","Unpaired original fish body");out.push(sourceSprite(c));}
  else out.push(...surfaceShape(c));
 }
 yes(fish===2&&out.at(-1).key==="lilies","Exact two original fish groups before rings/food/lilies");
 out.push({kind:"clip-pop"});return out;
}
export function compileNativeWaterCrest(descriptors,box){
 yes(Array.isArray(descriptors)&&descriptors.length>0,"Unexpected empty native water crest");
 const scope={rect:box},out=[{kind:"clip-push",scope}];packCompoundClip(scope);
 for(const c of descriptors){
  yes(c.kind==="native-polyline"&&c.points.length===6&&eq(c.clip.rect,box)&&c.style.lineCap==="round"&&c.style.lineJoin==="round","Unexpected original crest path");
  out.push(nativeStrokeUnionCommand({kind:"native-stroke-group",matrix:c.matrix,segments:[c.points.slice(0,4),c.points.slice(2,6)],style:{...c.style,union:"one-native-path"}}));
 }
 out.push({kind:"clip-pop"});return out;
}
function waterfallMeshes(commands){
 return commands.map(c=>{const key=c.key==="waterfall-veil"?"waterfallVeil":c.key==="waterfall-streaks"?"waterfallStreaks":null;yes(key,"Unexpected original waterfall tile");return {...c,key};});
}
function nativePondRoom({map,assets,slotKeys},expectedCaps,observe,includeShore=false){
 if(includeShore)validateShoreMap(map);
 yes(POND_ACTUAL_CAPS.every(k=>expectedCaps.includes(k)),"Missing optional pond actual renderer capabilities");
 const meta=assets.json("pondMap"),mask=assets.bytes("pondWaterHit");
 yes(meta.mask?.size===49392&&mask instanceof Uint8Array&&mask.length===49392,"Missing exact original water hit data");
 const pond=createPondNativeProvider(map,mask,meta.mask.bankBox),fall=createWaterfallGpuActor(WATER_FLOW_BOX);
 const crest=map.boxes["water-crest"];yes(eq(crest,[35.1875,536,191.984375,111.984375]),"Unexpected original crest box");
 let revision=-1,latest=null,sourceFrame=null,fallFrame=null,sourceClock=null,events=0,lastActionAt=null;
 function hit(route,p){
  // Existing runtime already resolves all earlier supported owners and
  // the original modal arbiter. Keep unsupported frog/turtle hits blocked,
  // never reinterpret them as fish food or synthesize animal actions.
  if(!p)return null;
  if(includeShore&&route==="frog-turtle"){const owner=pond.ownerAt(p.point);return owner==="frog"||owner==="turtle"?owner:null;}
  if(route!=="pond")return null;
  return pond.ownerAt(p.point)==="pond"?"pond":null;
 }
 function activate(route,target,p,ctx){
  if(target!==hit(route,p,ctx))return false;
  const c=ctx.clock,ok=pond.activateOwned(target,p.point,c.t,{trusted:true,primary:true,visible:true,reduced:c.reduced}); // central runtime already checked trusted down/up/click ownership
  if(ok){events++;lastActionAt=c.t;}return ok;
 }
 function advance(ctx){
  const c=ctx.clock;yes(c.revision>revision,"Duplicate original pond tick");revision=c.revision;
  // Keep every fish/food and waterfall controller step. Command lowering,
  // source snapshot and mesh construction are presentation work, performed
  // only when this exact updated source revision is actually captured.
  sourceFrame=pond.advanceState({time:c.t,visible:true,reduced:c.reduced});
  fallFrame=fall.update({time:c.t,visible:true,reduced:c.reduced});sourceClock=c;latest=null;
 }
 function snapshot(ctx){
  yes(sourceFrame&&fallFrame&&sourceClock?.revision===ctx.clock.revision,"Pond current source revision");
  if(!latest){
   const c=sourceClock,current=pond.captureCurrent();yes(current&&current.time===sourceFrame.time&&current.poses===sourceFrame.poses,"Pond exact current presentation state");
   const shore=includeShore?Object.fromEntries(SHORE_KEYS.map(id=>{const command=shoreRasterCommand(id,c,current.actors);return ["effect:"+id,row(command?[command]:[], "original frog phase inactive")]})):{};
   const slots=pond.orderedSlots({capabilities:new Set(POND_NATIVE_SURFACE_REQUIREMENTS),compileSurface:compileNativePondSurface});
   latest=freeze({slots:freeze({"effect:pond-surface":row(slots["pond-surface"],"original surface inactive"),"effect:pond-flight":row(slots["pond-flight"],"no original airborne pellets"),"hook:waterfall":row(waterfallMeshes(fallFrame),"original waterfall inactive"),"effect:water-crest":row(compileNativeWaterCrest(waterfallCrestCommands(crest,c.t,c.reduced),crest),"original crest inactive"),...shore}),state:freeze({...pond.snapshot(c.t),events,lastActionAt,sourcePoses:sourceFrame.poses,time:c.t,reduced:c.reduced,strictRasterQualified:false,heldAnimals:includeShore?[]:POND_HELD_ANIMALS.slice()})});
  }
  yes(eq(Object.keys(latest.slots).sort(),slotKeys.pond.slice().sort()),"Pond painter scope mismatch");if(observe)observe("pond",structuredClone(latest),ctx.clock);return latest;
 }
 return {initialize:advance,advance,snapshot,hit,activate,wantsFrame:frame=>!frame.reduced};
}
const binding=(id,requires,maxCommands,extra=[])=>freeze({owner:"pond",requires:freeze(requires),maxCommands,assetKeys:freeze([...new Set([...(PROVIDER_ASSETS[id]??["worldMap"]),...extra])])});
// Extend exactly one existing explicit assembly. No change to earlier owners,
// shared player, shared pointer, toolbar or routes outside the pond.
export function extendNativePondAssembly(base,map,{observe=null,includeShore=false}={}){
 yes(base?.fixture&&base.pointerOwner==="player-room"&&base.owners["player-room"]&&!base.owners.pond&&!base.routes.pond&&base.fixture.routes.includes("mailbox"),"Pond extension needs one existing shared player and original UI region");
 const full=createNativeScenePlan(map),slots=new Set([...base.fixture.slotKeys,...POND_SLOTS,...(includeShore?POND_HELD_ANIMALS:[])]);
 yes(POND_SLOTS.every(k=>base.fixture.excludedSlotKeys.includes(k))&&POND_HELD_ANIMALS.every(k=>base.fixture.excludedSlotKeys.includes(k)),"Pond extension cannot replace another source owner or expose held animals");
 const selected=full.filter(s=>slots.has(s.key)),excluded=full.filter(s=>!slots.has(s.key));
 const effects=freeze({...base.effects,"pond-surface":binding("pond-surface",["sprite","shape",capStencil,capStroke,NATIVE_SHADOW_CAP],192),"pond-flight":binding("pond-flight",["shape"],64),"water-crest":binding("water-crest",[capStencil,capStroke],42),...(includeShore?Object.fromEntries(SHORE_KEYS.map(id=>[id,binding(id,[SHORE_CAP],1)])):{})});
 const hooks=freeze({...base.hooks,waterfall:binding("waterfall",["mesh"],12)});
 const routes=freeze({...base.routes,...(includeShore?{"frog-turtle":freeze({owner:"pond",assetKeys:NATIVE_ROUTE_ASSETS["frog-turtle"]})}:{}),pond:freeze({owner:"pond",assetKeys:NATIVE_ROUTE_ASSETS.pond})});
 const capabilities=freeze([...new Set([...base.capabilities,...POND_ACTUAL_CAPS,...(includeShore?[SHORE_CAP]:[])])]);
 const inputKeys=freeze([...new Set([...base.fixture.inputKeys,...Object.values(effects).flatMap(b=>b.assetKeys),...Object.values(hooks).flatMap(b=>b.assetKeys),...routes.pond.assetKeys])]);
 const fixture=freeze({...base.fixture,id:base.fixture.id+"-native-pond"+(includeShore?"-shore-animals":""),effects:freeze(Object.keys(effects)),hooks:freeze(Object.keys(hooks)),routes:freeze(Object.keys(routes)),inputKeys,slotKeys:freeze(selected.map(s=>s.key)),excludedSlotKeys:freeze(excluded.map(s=>s.key))});
 return freeze({...base,fixture,effects,hooks,routes,capabilities,maxCommands:base.maxCommands+310+4*Number(includeShore),owners:freeze({...base.owners,pond:freeze({create:setup=>nativePondRoom(setup,capabilities,observe,includeShore)})})});
}
