// Shared native world paint ordering. This is a compiler, not an actor simulator.
// All actor state is computed by the room clock before calling compose().
// Missing actors or renderer capabilities are hard failures, never an empty art substitute.
import {validateNativeShadowGroup,NATIVE_SHADOW_CAP} from "./gpu-native-sprite-shadow.js";
import {ownsHeldPuppyEffect} from "./native-puppy-source.js";
import {painterSlots} from "./painter-slots.js";
const freeze=Object.freeze;
const heldCompiledFrames=new WeakMap(),heldCompiledSequences=new WeakMap();
function freezeHeldSequence(commands){
 const seen=new WeakSet(),active=new WeakSet();
 const seal=v=>{if(!v||typeof v!=="object")return v;if(active.has(v))throw Error("HOLD cyclic source command");if(seen.has(v))return v;
  if(!Array.isArray(v)&&Object.getPrototypeOf(v)!==Object.prototype&&Object.getPrototypeOf(v)!==null)throw Error("HOLD non-plain source command");
  active.add(v);for(const child of Object.values(v))seal(child);active.delete(v);seen.add(v);return freeze(v);};
 return freeze(commands.map(seal));
}
function currentCompiled(out,state){const w=heldCompiledFrames.get(out);return w&&w.current()&&w.state===state&&out.commands===w.commands&&Object.isFrozen(out)&&Object.isFrozen(w.commands)&&heldCompiledSequences.get(w.commands)===w?w:null;}
export function ownsHeldCompiledAvatar(out,state,group,band){const w=currentCompiled(out,state),a=w?.avatar;return !!a&&a.command===group&&a.band===band&&a.key==="hook:avatar/"+band&&w.commands[a.index]===group;}
export function ownsHeldCompiledPuppySequence(commands,state,effect){const w=heldCompiledSequences.get(commands),p=w?.puppy;return !!p&&w.current()&&w.state===state&&w.commands===commands&&Object.isFrozen(commands)&&p.key==="effect:lab-puppy"&&p.band==="table"&&p.command===effect&&commands[p.index]===effect&&state.rooms?.["lab-puppy-room"]?.slots?.[p.key]?.commands[0]===effect&&ownsHeldPuppyEffect(effect,state.revision,state.t,state.reduced);}
export function ownsHeldCompiledProjection(out,state,p){const w=currentCompiled(out,state);return !!w&&w.projection?.length===4&&w.projection.every((v,i)=>v===[p.scaleX,p.scaleY,p.offsetX,p.offsetY][i])&&w.unit===p.unit;}
export function ownsHeldCompiledPair(out,state,group,band,effect){const w=currentCompiled(out,state);return !!w&&ownsHeldCompiledAvatar(out,state,group,band)&&ownsHeldCompiledPuppySequence(w.commands,state,effect)&&w.avatar.ordinal!==w.puppy.ordinal&&Math.sign(w.avatar.index-w.puppy.index)===Math.sign(w.avatar.ordinal-w.puppy.ordinal);}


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
 const layer=(name,band)=>{push("plate",name,band);if(name==="base-consolidated-0"&&map.monitorMotion)effect("desk-monitors",band);};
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
export function compileNativeScene(map,options={}){if(options.heldPuppyFrameWitness||options.heldPuppyEffectSource)throw Error("Held puppy source witness is fixture-only");return compilePlan(map,createNativeScenePlan(map),options);}
// Separate explicit fixture compiler. Full compile never accepts a scope override.
export function compileScopedNativeScene(map,{scopePlan,...options}={}){
 const full=createNativeScenePlan(map);
 if(!Array.isArray(scopePlan)||!scopePlan.length||new Set(scopePlan.map(s=>s.key)).size!==scopePlan.length)throw Error("Explicit unique fixture painter scope required");
 const keys=new Set(scopePlan.map(s=>s.key)),plan=freeze(full.filter(s=>keys.has(s.key)));
 if(plan.length!==scopePlan.length||plan.some((s,i)=>s.key!==scopePlan[i].key||s.kind!==scopePlan[i].kind||s.id!==scopePlan[i].id||s.band!==scopePlan[i].band))throw Error("Noncanonical fixture painter scope");
 return compilePlan(map,plan,options);
}
function compilePlan(map,plan,{textureSizes,effects={},hooks={},capabilities=["sprite"],maxCommands=1024,heldPuppyFrameWitness=false,heldPuppyEffectSource=false}={}){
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
   return [{key:"sky",source:[0,0,w,h],quad:boxQuad([672-672*scale,378-378*scale,1344*scale,756*scale]),alpha:1,parentLocal:null}];
  }});}
  const p=validated(s.id,s.kind==="effect"?effects[s.id]:hooks[s.id]);return freeze({...s,capacity:p.maxCommands,requires:freeze([...p.requires]),emit:p.emit});
 });
 const declaredCapacity=executable.reduce((n,m)=>n+m.capacity,0);
 if(declaredCapacity>maxCommands)throw Error("Native world command budget exceeded: "+declaredCapacity+"/"+maxCommands);
 function parentClip(z,s){
  if((z.kind===undefined||z.kind==="sprite")&&z.parentLocal!=null&&(!caps.has("sprite-parent-clip")||!s.requires?.includes("sprite-parent-clip")))throw Error("Undeclared native sprite parent clip capability at "+s.key);
 }
 // Caller may reuse a command array; no sorting or independent scene loops.
 let lastHeldOutput=null;
 function compose(state,view,{commands=[],trace=null}={}){
  if(!state||typeof state!=="object"||!view||!Array.isArray(commands))throw Error("Missing native frame state or output");
  commands.length=0;if(trace)trace.length=0;let expanded=0,avatarGroups=0,heldAvatar=null,heldPuppy=null;const sealed=heldPuppyFrameWitness||heldPuppyEffectSource,heldRows=[];if(sealed)lastHeldOutput=null;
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
    if(c.kind==="native-owned-puppy-raster"){
     const row=state.rooms?.["lab-puppy-room"]?.slots?.[s.key],cap="native-owned-puppy-raster-source";
     if(!heldPuppyEffectSource||s.key!=="effect:lab-puppy"||s.band!=="table"||!caps.has(cap)||!s.requires?.includes(cap)||row?.commands?.length!==1||row.commands[0]!==c||!ownsHeldPuppyEffect(c,state.revision,state.t,state.reduced))throw Error("HOLD exact current puppy source effect");
     if(heldPuppy)throw Error("HOLD repeated puppy source effect");heldPuppy=freeze({command:c,index:first+sourceIndex,key:s.key,band:s.band,ordinal:s.ordinal});
    }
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
    if(c.kind==="avatar-depth"){
     if(s.kind!=="hook"||s.id!=="avatar"||!caps.has("avatar-depth")||!s.requires?.includes("avatar-depth"))throw Error("Undeclared native avatar-depth capability at "+s.key);
     if(++avatarGroups>1||!Array.isArray(c.commands)||!c.commands.length||c.commands.some(z=>!z||typeof z!=="object"||z.kind==="avatar-depth"||z.kind==="shape"&&z.shape==="radial"))throw Error("Invalid native avatar-depth group");
     for(const child of c.commands){
      const cap=child.kind==="shape"?"shape":child.kind==="textured-mesh"||child.kind==="repeat-sprite"?"mesh":child.kind===undefined||child.kind==="sprite"?"sprite":null;
      if(!cap||!caps.has(cap)||!s.requires.includes(cap))throw Error("Undeclared native avatar child capability "+cap+" at "+s.key);
      parentClip(child,s);
     }
     if(sealed)heldAvatar=freeze({command:c,index:first+sourceIndex,key:s.key,band:s.band,ordinal:s.ordinal});
     count+=c.commands.length;
    }else count++;
   }
   if(count>s.capacity)throw Error("Native provider capacity exceeded at "+s.key);
   for(const c of emitted)commands.push(c);
   expanded+=count;
   if(sealed)heldRows.push(freeze({key:s.key,band:s.band,ordinal:s.ordinal,first,count:emitted.length}));
   if(trace)trace.push({key:s.key,first,count:emitted.length,inactive:emitted.length?null:result.inactive});
  }
  if(expanded>maxCommands)throw Error("Native frame command budget exceeded");
  const finalCommands=sealed?freezeHeldSequence(commands):commands;
  const out={clearColor:BG,commands:finalCommands,commandCount:finalCommands.length,...(avatarGroups?{expandedCommandCount:expanded}:null)};
  if(sealed){freeze(out);lastHeldOutput=out;const record=freeze({state,commands:finalCommands,rows:freeze(heldRows),avatar:heldAvatar,puppy:heldPuppy,projection:Array.isArray(view.projection)?freeze([...view.projection]):null,unit:view.unit,current:()=>lastHeldOutput===out});heldCompiledFrames.set(out,record);heldCompiledSequences.set(finalCommands,record);}return out;
 }
 return freeze({plan,needed,declaredCapacity,compose});
}
