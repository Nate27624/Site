import {GLASS_CAP,ownsGlass,isGlassMap} from "./native-greenhouse-glass.js";
import {ownsIvyCel,IVY_CAP,isIvyMap} from "./native-workshop-ivy.js";
import {ownsCabinetCel,CABINET_CAP,isCabinetDrawerMap} from "./native-cabinet-drawers.js";
import {GEAR_CAP,ownsGearCel} from "./native-original-lab-gear.js";
// Shared native world paint ordering. This is a compiler, not an actor simulator.
// All actor state is computed by the room clock before calling compose().
// Missing actors or renderer capabilities are hard failures, never an empty art substitute.
import {validateNativeShadowGroup,NATIVE_SHADOW_CAP} from "./gpu-native-sprite-shadow.js";
import {ownsHeldPuppyEffect,PUPPY_SOURCE_CAP} from "./native-puppy-source.js";
import {ownsPrinterRaster,PRINTER_RASTER_CAP} from "./native-printer-raster.js";
import {ownsTableConstellation,TABLE_CONSTELLATION_CAP} from "./native-coffee-table-light.js";
import {ownsShoreRaster,SHORE_CAP,SHORE_KEYS} from "./native-shore-raster.js";
import {ownsCatDreamRaster,CAT_DREAM_RASTER_CAP} from "./native-cat-dream-raster.js";
import {ownsRoof,ROOF_CAP} from "./native-observatory-roof-motion.js";
import {ownsStarDial,DIAL_CAP} from "./native-star-dial-room.js";
import {ownsSakura,SAKURA_CAP,SAKURA_KEYS} from "./native-sakura-isle-room.js";
import {ownsOuter,OUTER_CAP,OUTER_IDS} from "./native-original-west-isle.js";
import {ownsStarProjector,PROJECTOR_CAP,PROJECTOR_IDS} from "./native-star-projector-room.js";
import {ownsStarBeam,BEAM_CAP} from "./native-star-beam-room.js";
import {ownsStudyVault,VAULT_CAP} from "./native-study-vault-room.js";
import {ownsDishCel,DISH_CAP,isOriginalDishMap} from "./native-original-dish-cels.js";
import {ownsStudyBooks,STUDY_CAP} from "./native-study-books-room.js";
import {ownsWorkshopDisplayScope} from "./native-workshop-display-scope-room.js";
import {WORKSHOP_CAP} from "./native-workshop-display-scope-gpu.js";
import {painterSlots} from "./painter-slots.js";
const freeze=Object.freeze;
const packedSkyRoots=new WeakMap();
const skyViewKey=v=>JSON.stringify([v.width,v.height,v.skyScale,v.projection]);
// Admission is only the real original compiler-issued root object and exact view.
export function isCanonicalPackedSkyRoot(c,v){const r=packedSkyRoots.get(c);return !!r&&r.key===skyViewKey(v)&&r.source===c.source&&r.quad===c.quad&&Object.isFrozen(c)&&Object.isFrozen(c.source)&&Object.isFrozen(c.quad)&&c.key==="sky"&&c.alpha===1&&c.parentLocal===null;}
const point=(values)=>Array.isArray(values)&&values.every(Number.isFinite);
const boxQuad=([x,y,w,h])=>[x,y,x+w,y,x,y+h,x+w,y+h];
const BG=freeze([16/255,24/255,41/255,1]);
const orderNames=freeze(["base","pond","house","sofa","table","rails"]);
export function createNativeScenePlan(map){
 const bands=painterSlots(map),out=[],used=new Set();
 const push=(kind,id,band=null)=>{const key=kind==="hook"&&band?kind+":"+id+"/"+band:kind+":"+id;out.push(freeze({kind,id,band,key,ordinal:out.length}));};
 const hook=(id,band=null)=>push("hook",id,band);
 const avatar=band=>hook("avatar",band),locator=band=>hook("avatar-locator",band);
 const effect=(id,band)=>{if(used.has(id))throw Error("Duplicate native effect "+id);used.add(id);push("effect",id,band);};
 const layer=(name,band)=>{push("plate",name,band);if(name==="base-consolidated-0"&&isOriginalDishMap(map))effect("satellite-dish",band);if(name==="base-consolidated-0"&&map.monitorMotion)effect("desk-monitors",band);if(name==="table-consolidated-2"&&isGlassMap(map))effect("garden-glass",band);if(name==="table-consolidated-2"&&isCabinetDrawerMap(map))effect("cabinet-drawers",band);if(name==="table-consolidated-2"&&isIvyMap(map))effect("lab-ivy",band);};
 const band=name=>{if(!orderNames.includes(name))throw Error("Unknown painter band "+name);for(const s of bands[name]){
  if(s.plate)layer(s.plate,name);else effect(s.effect,name);
 }};
 // Exact c75 world.js presentation order, including hooks outside painterBands.
 hook("sky");
 band("base");avatar("tree");hook("blossom-tree");locator("tree");
 band("pond");hook("waterfall");
 band("house");hook("lantern");
 avatar("sofa");band("sofa");locator("sofa");
 avatar("table");band("table");locator("table");hook("pond-petals");
 avatar("rails");band("rails");avatar("front");
 if(map.desk)hook("occluded-desk-front");
 // Hooks implement native pose conditions (menu, cat, sip, desk) using one
 // immutable frame state. Do not infer hit testing or parent clips here.
 return freeze(out);
}
export function nativeSceneRequirements(plan){
 if(!Array.isArray(plan)||!plan.length)throw Error("Required native scene plan");
 const effects=new Set(),hooks=new Set(),plates=new Set();
 for(const s of plan){
  if(s.kind==="plate")plates.add(s.id);
  else if(s.kind==="effect")effects.add(s.id);
  else if(s.kind==="hook"&&s.id!=="sky")hooks.add(s.id);
  else if(s.kind!=="hook")throw Error("Unsupported native slot "+s.kind);
 }
 return freeze({effects:freeze([...effects]),hooks:freeze([...hooks]),plates:freeze([...plates])});
}
function dims(sizes,k){
 const s=sizes[k];if(!Array.isArray(s)||s.length!==2||!s.every(n=>Number.isSafeInteger(n)&&n>0))throw Error("Missing native source dimensions "+k);return s;
}
export function compileNativeScene(map,options={}){return compilePlan(map,createNativeScenePlan(map),options);}
// Separate explicit fixture compiler. Full compile never accepts a scope override.
export function compileScopedNativeScene(map,{scopePlan,...options}={}){
 const full=createNativeScenePlan(map);
 if(!Array.isArray(scopePlan)||!scopePlan.length||new Set(scopePlan.map(s=>s.key)).size!==scopePlan.length)throw Error("Explicit unique fixture painter scope required");
 const keys=new Set(scopePlan.map(s=>s.key)),plan=freeze(full.filter(s=>keys.has(s.key)));
 if(plan.length!==scopePlan.length||plan.some((s,i)=>s.key!==scopePlan[i].key||s.kind!==scopePlan[i].kind||s.id!==scopePlan[i].id||s.band!==scopePlan[i].band))throw Error("Noncanonical fixture painter scope");
 return compilePlan(map,plan,options);
}
function compilePlan(map,plan,{textureSizes,effects={},hooks={},capabilities=["sprite"],maxCommands=1024,packedSkyRootWitness=false}={}){
 if(!textureSizes||!Number.isSafeInteger(maxCommands)||maxCommands<1)throw Error("Invalid native scene options");
 const needed=nativeSceneRequirements(plan),caps=new Set(capabilities);
 const rects=Object.fromEntries(map.layers.map(([id,l,t,r,b])=>{
  const q=[l/1.5-28,t/1.5-53,(r-l)/1.5,(b-t)/1.5];if(!point(q)||q[2]<=0||q[3]<=0)throw Error("Invalid native plate world box "+id);return [id,q];
 }));
 function validated(name,provider){
  if(!provider||typeof provider.emit!=="function")throw Error("Missing required native provider "+name);
  if(!Number.isSafeInteger(provider.maxCommands)||provider.maxCommands<1||!Array.isArray(provider.requires)||!provider.requires.length)throw Error("Unbounded native provider "+name);
  for(const c of provider.requires)if(!caps.has(c))throw Error("Missing native capability "+c+" for "+name);
  return provider;
 }
 if(!caps.has("sprite"))throw Error("Missing native sprite capability");
 for(const id of needed.plates){dims(textureSizes,id);if(!rects[id])throw Error("Missing native plate "+id);}
 for(const id of needed.effects)validated(id,effects[id]);for(const id of needed.hooks)validated(id,hooks[id]);
 if(plan.some(s=>s.kind==="hook"&&s.id==="sky"))dims(textureSizes,"sky");
 const executable=plan.map(s=>{
  if(s.kind==="plate"){const [w,h]=dims(textureSizes,s.id);return freeze({...s,capacity:1,emit:()=>[{
   key:s.id,source:[0,0,w,h],quad:boxQuad(rects[s.id]),alpha:1,parentLocal:null
  }]});}
  if(s.kind==="hook"&&s.id==="sky"){const [w,h]=dims(textureSizes,"sky");return freeze({...s,capacity:1,emit:(state,slot,view)=>{
   const scale=view.skyScale;if(!Number.isFinite(scale)||scale<=0)throw Error("Missing native camera sky scale");
   const root={key:"sky",source:[0,0,w,h],quad:boxQuad([672-672*scale,378-378*scale,1344*scale,756*scale]),alpha:1,parentLocal:null};
   if(packedSkyRootWitness){freeze(root.source);freeze(root.quad);freeze(root);packedSkyRoots.set(root,{source:root.source,quad:root.quad,key:skyViewKey(view)});}return [root];
  }});}
  const p=validated(s.id,s.kind==="effect"?effects[s.id]:hooks[s.id]);return freeze({...s,capacity:p.maxCommands,requires:freeze([...p.requires]),emit:p.emit});
 });
 const declaredCapacity=executable.reduce((n,m)=>n+m.capacity,0);
 if(declaredCapacity>maxCommands)throw Error("Native world command budget exceeded: "+declaredCapacity+"/"+maxCommands);
 function parentClip(z,s){
  if((z.kind===undefined||z.kind==="sprite")&&z.parentLocal!=null&&(!caps.has("sprite-parent-clip")||!s.requires?.includes("sprite-parent-clip")))throw Error("Undeclared native sprite parent clip capability at "+s.key);
 }
 // Caller may reuse a command array; no sorting or independent scene loops.
 function compose(state,view,{commands=[],trace=null}={}){
  if(!state||typeof state!=="object"||!view||!Array.isArray(commands))throw Error("Missing native frame state or output");
  commands.length=0;if(trace)trace.length=0;let expanded=0,avatarGroups=0;
  for(const s of executable){
   const first=commands.length,result=s.emit(state,s,view);
   if(!result||!Array.isArray(result.commands??result))throw Error("Invalid native emission at "+s.key);
   // An empty result must explicitly record inactivity, never unsupported art.
   const emitted=result.commands??result;
   if(!emitted.length&&!(result.commands&&typeof result.inactive==="string"&&result.inactive))throw Error("Unexplained omitted native provider "+s.key);
   let count=0;
   for(const [sourceIndex,c] of emitted.entries()){
    if(!c||typeof c!=="object")throw Error("Invalid native draw at "+s.key);
    parentClip(c,s);
    if(c.kind==="native-sprite-shadow-group"){
     if(s.kind!=="effect"||!caps.has(NATIVE_SHADOW_CAP)||!s.requires?.includes(NATIVE_SHADOW_CAP)||!s.requires.includes("native-ordered-compound-stencil"))throw Error("Undeclared native sprite shadow at "+s.key);
     validateNativeShadowGroup(c);
    }
    if(c.kind==="projected-authored-gesture"){
     const cap="native-owned-typed-lounge-gesture-source",wii=c.gesture==="wii",cat=c.gesture==="cat",mug=c.gesture==="mug";
     const ok=wii?c.part==="props"&&c.lane===0&&(s.kind==="hook"&&s.id==="avatar"&&c.painterBand===s.band||s.kind==="effect"&&s.id==="beanbag"&&c.painterBand==="beanbag")&&sourceIndex>0&&emitted[sourceIndex-1]?.key==="playerCompact":cat?s.kind==="effect"&&s.id==="cat"&&(c.part==="arm"&&c.lane===0||c.part==="glove-heart"&&c.lane===1):mug?s.kind==="effect"&&s.id==="coffee-table"&&(c.part==="arm"&&c.lane===0||c.part==="glove"&&c.lane===1):false;
     if(!ok||!caps.has(cap)||!s.requires?.includes(cap)||c.revision!==state.revision||!Object.isFrozen(c)||!Object.isFrozen(c.state))throw Error("Original typed gesture painter band/owner required at "+s.key);
    }
    if(c.kind==="projected-authored-target"){
     if(caps.has("native-owned-typed-lounge-gesture-source")&&c.key!=="wii-crt")throw Error("Legacy projected gesture catalog not admitted in typed source");
     if(s.kind!=="effect"||!caps.has("projected-authored-target")||!s.requires?.includes("projected-authored-target")||!c.state||!Object.isFrozen(c.state)||typeof c.key!=="string")throw Error("Undeclared or mutable projected authored target at "+s.key);
    }
    if(c.kind===PRINTER_RASTER_CAP&&!(s.kind==="effect"&&s.id==="printer"&&s.band==="table"&&sourceIndex===0&&emitted.length===1&&caps.has(PRINTER_RASTER_CAP)&&s.requires?.includes(PRINTER_RASTER_CAP)&&ownsPrinterRaster(c,state.revision,state.t,state.reduced)))throw Error("Original current printer painter witness");
    if(c.kind===ROOF_CAP&&!(s.kind==="effect"&&s.id==="observatory-roof-motion"&&s.band==="base"&&sourceIndex===0&&emitted.length===1&&caps.has(ROOF_CAP)&&s.requires?.includes(ROOF_CAP)&&ownsRoof(c,state.revision,state.t,state.reduced)))throw Error("Original current roof base painter witness");
    if(c.kind===DIAL_CAP&&!(s.kind==="effect"&&s.id==="star-dial"&&s.band==="house"&&sourceIndex===0&&emitted.length===1&&caps.has(DIAL_CAP)&&s.requires?.includes(DIAL_CAP)&&ownsStarDial(c,state.revision,state.t,state.reduced)))throw Error("Original current star dial painter witness");
    if(c.kind===PROJECTOR_CAP&&!(s.kind==="effect"&&PROJECTOR_IDS.includes(s.id)&&s.band==="house"&&sourceIndex===0&&emitted.length===1&&caps.has(PROJECTOR_CAP)&&s.requires?.includes(PROJECTOR_CAP)&&ownsStarProjector(c,s.id,state.revision,state.t,state.reduced)))throw Error("Original current projector painter witness");
    if(c.kind===SAKURA_CAP&&!(s.kind==="effect"&&s.id==="sakura-isle"&&s.band==="base"&&emitted.length===2&&SAKURA_KEYS[sourceIndex]===c.key&&caps.has(SAKURA_CAP)&&s.requires?.includes(SAKURA_CAP)&&ownsSakura(c,state.revision,state.t,state.reduced)))throw Error("Original current sakura island painter witness");
    if(c.kind===OUTER_CAP&&!(s.kind==="effect"&&OUTER_IDS.includes(s.id)&&s.band==="base"&&(s.id==="east-isle"?emitted.length===1&&c.key==="east-isle-composed":emitted.length===2&&c.key===s.id+(sourceIndex===0?"-body":"-flow"))&&caps.has(OUTER_CAP)&&s.requires?.includes(OUTER_CAP)&&ownsOuter(c,state.revision,state.t,state.reduced)))throw Error("Original current west island painter witness");
    if(c.kind===BEAM_CAP&&!(s.kind==="effect"&&s.id==="star-beam"&&s.band==="house"&&sourceIndex===0&&emitted.length===1&&caps.has(BEAM_CAP)&&s.requires?.includes(BEAM_CAP)&&ownsStarBeam(c,state.revision,state.t,state.reduced)))throw Error("Original current star beam painter witness");
    if(c.kind===GLASS_CAP&&!(s.kind==="effect"&&s.id==="garden-glass"&&s.band==="table"&&sourceIndex===0&&emitted.length===1&&caps.has(GLASS_CAP)&&s.requires?.includes(GLASS_CAP)&&ownsGlass(c,state.revision,state.t,state.reduced)))throw Error("Original current greenhouse glass painter witness");
    if(c.kind===CABINET_CAP&&!(s.kind==="effect"&&s.id==="cabinet-drawers"&&s.band==="table"&&sourceIndex===0&&emitted.length===1&&caps.has(CABINET_CAP)&&s.requires?.includes(CABINET_CAP)&&ownsCabinetCel(c,state.revision,state.t,state.reduced)))throw Error("Original current cabinet painter witness");
    if(c.kind===IVY_CAP&&!(s.kind==="effect"&&s.id==="lab-ivy"&&s.band==="table"&&sourceIndex===0&&emitted.length===1&&caps.has(IVY_CAP)&&s.requires?.includes(IVY_CAP)&&ownsIvyCel(c,state.revision,state.t,state.reduced)))throw Error("Original current ivy painter witness");
    if(c.kind===TABLE_CONSTELLATION_CAP&&!(s.kind==="effect"&&s.id==="coffee-table"&&s.band==="table"&&sourceIndex>0&&["coffee-table","table-clean-left","table-clean-right"].includes(emitted[sourceIndex-1]?.key)&&caps.has(TABLE_CONSTELLATION_CAP)&&s.requires?.includes(TABLE_CONSTELLATION_CAP)&&ownsTableConstellation(c,state.revision,state.reduced)))throw Error("Original current table constellation painter witness");
    if(c.kind===SHORE_CAP&&!(s.kind==="effect"&&SHORE_KEYS.includes(s.id)&&s.band===(s.id==="frog-splash"?"house":"table")&&sourceIndex===0&&emitted.length===1&&caps.has(SHORE_CAP)&&s.requires?.includes(SHORE_CAP)&&ownsShoreRaster(c,s.id,state.revision,state.t,state.reduced)))throw Error("Original current shoreline painter witness");
    if(c.kind===CAT_DREAM_RASTER_CAP&&!(s.kind==="effect"&&s.id==="cat-dreams"&&s.band==="sofa"&&sourceIndex===0&&emitted.length===1&&caps.has(CAT_DREAM_RASTER_CAP)&&s.requires?.includes(CAT_DREAM_RASTER_CAP)&&ownsCatDreamRaster(c,state.revision,state.t,state.reduced)))throw Error("Original current cat dream painter witness");
    if(c.kind===DISH_CAP&&!(s.kind==="effect"&&s.id==="satellite-dish"&&s.band==="base"&&sourceIndex===0&&emitted.length===1&&caps.has(DISH_CAP)&&s.requires?.includes(DISH_CAP)&&ownsDishCel(c,state.revision,state.t,state.reduced)))throw Error("Original current dish cel painter witness");
    if(c.kind===VAULT_CAP&&!(s.kind==="effect"&&s.id==="wall-vault"&&s.band==="base"&&sourceIndex===0&&emitted.length===1&&caps.has(VAULT_CAP)&&s.requires?.includes(VAULT_CAP)&&ownsStudyVault(c,state.revision,state.t,state.reduced)))throw Error("Original current study vault painter witness");
    if(c.kind===STUDY_CAP&&!(s.kind==="effect"&&s.id==="study-books"&&s.band==="table"&&sourceIndex===0&&emitted.length===1&&caps.has(STUDY_CAP)&&s.requires?.includes(STUDY_CAP)&&ownsStudyBooks(c,state.revision,state.t,state.reduced)))throw Error("Original current study bookshelf painter witness");
    if(c.kind===GEAR_CAP&&!(s.kind==="effect"&&s.id==="lab-gear"&&s.band==="table"&&sourceIndex===0&&emitted.length===1&&caps.has(GEAR_CAP)&&s.requires?.includes(GEAR_CAP)&&ownsGearCel(c,state.revision,state.t,state.reduced)))throw Error("Original current gear painter witness");
    if(c.kind===WORKSHOP_CAP&&!(s.kind==="effect"&&["lab-displays","lab-scope"].includes(s.id)&&c.key===s.id&&s.band==="table"&&sourceIndex===0&&emitted.length===1&&caps.has(WORKSHOP_CAP)&&s.requires?.includes(WORKSHOP_CAP)&&ownsWorkshopDisplayScope(c,state.revision,state.t,state.reduced)))throw Error("Original current workshop display/scope painter witness");
    if(c.kind==="native-owned-puppy-raster"){if(s.kind!=="effect"||s.id!=="lab-puppy"||s.band!=="table"||sourceIndex!==0||emitted.length!==1||!caps.has(PUPPY_SOURCE_CAP)||!s.requires?.includes(PUPPY_SOURCE_CAP)||!ownsHeldPuppyEffect(c,state.revision,state.t,state.reduced))throw Error("Original current puppy painter witness");}
    if(c.kind==="avatar-depth"){
     if(c.flags?.labPuppy&&(!caps.has(PUPPY_SOURCE_CAP)||!["front","rails"].includes(s.band)||c.flags.frameRevision!==state.revision))throw Error("Original current puppy depth group witness");
     if(s.kind!=="hook"||s.id!=="avatar"||!caps.has("avatar-depth")||!s.requires?.includes("avatar-depth"))throw Error("Undeclared native avatar-depth capability at "+s.key);
     if(++avatarGroups>1||!Array.isArray(c.commands)||!c.commands.length||c.commands.some(z=>!z||typeof z!=="object"||z.kind==="avatar-depth"||z.kind==="shape"&&z.shape==="radial"))throw Error("Invalid native avatar-depth group");
     for(const child of c.commands){
      const cap=child.kind==="shape"?"shape":child.kind==="textured-mesh"||child.kind==="repeat-sprite"?"mesh":child.kind===undefined||child.kind==="sprite"?"sprite":null;
      if(!cap||!caps.has(cap)||!s.requires.includes(cap))throw Error("Undeclared native avatar child capability "+cap+" at "+s.key);
      parentClip(child,s);
     }
     count+=c.commands.length;
    }else count++;
   }
   if(count>s.capacity)throw Error("Native provider capacity exceeded at "+s.key);
   for(const c of emitted)commands.push(c);
   expanded+=count;
   if(trace)trace.push({key:s.key,first,count:emitted.length,inactive:emitted.length?null:result.inactive});
  }
  if(expanded>maxCommands)throw Error("Native frame command budget exceeded");
  return {clearColor:BG,commands,commandCount:commands.length,...(avatarGroups?{expandedCommandCount:expanded}:null)};
 }
 return freeze({plan,needed,declaredCapacity,compose});
}
