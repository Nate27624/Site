import {IVY_SUFFIX,reverseIvyMap} from "./native-workshop-ivy.js";
// Exact source-scoped original observatory star-dial; no independent loop or click.
import {createNativeScenePlan} from "./native-scene-order.js";
import {reverseRuntimeGearMap,GEAR_SUFFIX} from "./native-original-lab-gear.js";
import {withCabinetDrawerMap,isCabinetDrawerMap,CABINET_SUFFIX} from "./native-cabinet-drawers.js";
import {makeStarProjectorMap,PROJECTOR_SUFFIX,PROJECTOR_IDS} from "./native-star-projector-room.js";
import {assertVaultDishMap,VAULT_DISH_SUFFIX} from "./native-vault-dish-map.js";
import {createStarDialGpuOwner} from "./native-star-dial-gpu.js";
const F=Object.freeze,need=(v,m)=>{if(!v)throw Error("Star dial: "+m);},eq=(a,b)=>JSON.stringify(a)===JSON.stringify(b);
export const DIAL_CAP="native-original-star-dial",DIAL_ID="star-dial",DIAL_SLOT="effect:"+DIAL_ID,DIAL_SUFFIX="-star-dial",DIAL_BOX=F([635,255,238,112]);
export const DIAL_ASSET=F({destination:"test/dial-variant/dial-parts.webp",bytes:37052,sha256:"3c88c7e9036b5001b0848df040b65aaf3ba2625888f6e453a9a963dc65b76088",dimensions:F([512,256])});
export const DIAL_CLEAN=F({destination:"test/dial-variant/house-consolidated-1.webp",bytes:27812,sha256:"5abdae5ac8570e5ee4f9219ef39e3796545012c30c02fb564a852f6f6e8ed8db",dimensions:F([1156,817])});
export const DIAL_PARENT="1d1e04c6f163a50a66638e02435770e0f17653b62ac00737431817693a101ca1";
const parts=[{"id":"plinth","rect":[0,0,238,112],"atlas":[1,1,238,112]},{"id":"lamp-0","rect":[195,60,17,18],"atlas":[241,1,17,18]},{"id":"lamp-1","rect":[182,68,17,17],"atlas":[260,1,17,17]},{"id":"lamp-2","rect":[162,73,18,18],"atlas":[279,1,18,18]},{"id":"lamp-3","rect":[138,77,17,18],"atlas":[299,1,17,18]},{"id":"lamp-4","rect":[110,79,18,17],"atlas":[318,1,18,17]},{"id":"lamp-5","rect":[83,77,17,18],"atlas":[338,1,17,18]},{"id":"lamp-6","rect":[58,73,18,18],"atlas":[357,1,18,18]},{"id":"lamp-7","rect":[39,68,17,17],"atlas":[377,1,17,17]},{"id":"lamp-8","rect":[26,60,17,18],"atlas":[396,1,17,18]},{"id":"wall-shadow","rect":[170,0,39,112],"atlas":[415,1,39,112]}];
export const DIAL_PARTS=F(parts.map(p=>F({id:p.id,rect:F(p.rect),atlas:F(p.atlas)})));
export const DIAL_WAVE=F([63,30,112,34]);
const admission=new WeakSet();
export function ownsStarDial(c,revision,t,reduced){return admission.has(c)&&c.revision===revision&&c.state.time===t&&c.state.reduced===reduced&&Object.isFrozen(c.state);}
const sourceRow=()=>({native:"465a3e0416a4e32a55339a77a1b290f27d6ffcc1",box:[...DIAL_BOX],cleanPlateSha256:DIAL_CLEAN.sha256,parentPlateSha256:DIAL_PARENT,atlasSha256:DIAL_ASSET.sha256,cleanPlateRect:[807,426,1156,600],sourceProofRun:53249291865});
const effectRow=()=>({id:"layered-star-dial",band:"house",z:360,order:81,box:[...DIAL_BOX],visible:true,originallyHidden:false,axisAligned:true,nativeSmallMotion:DIAL_ID});
function assertDialPredecessor(map){if(map.labGearMotion)map=reverseRuntimeGearMap(map);if(map.labIvyMotion)map=reverseIvyMap(map);if(map.cabinetDrawerMotion){need(isCabinetDrawerMap(map),"exact cabinet source marker");const prior=structuredClone(map);delete prior.cabinetDrawerMotion;need(eq(withCabinetDrawerMap(prior),map),"exact original cabinet reverse map");map=prior;}assertVaultDishMap(map);if(map.starProjectorMotion){const prior=structuredClone(map);delete prior.starProjectorMotion;for(const id of PROJECTOR_IDS)delete prior.boxes[id];const slots=prior.painterBands.house;for(const id of PROJECTOR_IDS){const n=slots.findIndex(c=>c.effect===id);need(n>=0,"exact original projector slot");slots.splice(n,1);}need(eq(prior.effectSources.slice(-2).map(r=>r.nativeSmallMotion),PROJECTOR_IDS),"exact projector predecessor rows");prior.effectSources.splice(-2);need(eq(makeStarProjectorMap(prior),map),"exact projector map reversal before dial");}return true;}
const deep=x=>{if(x&&typeof x==="object"&&!Object.isFrozen(x)){for(const v of Object.values(x))deep(v);F(x);}return x;};
export function reverseStarDialMap(map){
 need(eq(map.starDialMotion,sourceRow())&&eq(map.boxes[DIAL_ID],DIAL_BOX),"exact selected original dial metadata");
 const m=structuredClone(map),slots=m.painterBands.house,n=slots.findIndex(c=>c.effect===DIAL_ID);
 need(n>=0&&slots[n+1]?.plate==="house-consolidated-1"&&slots.filter(c=>c.effect===DIAL_ID).length===1&&eq(m.effectSources.at(-1),effectRow()),"exact original painter source order");
 slots.splice(n,1);m.effectSources.pop();delete m.starDialMotion;delete m.boxes[DIAL_ID];assertDialPredecessor(m);return m;
}
export function makeStarDialMap(base){
 assertDialPredecessor(base);need(!base.starDialMotion&&!base.boxes[DIAL_ID]&&eq(base.captureMembers.find(x=>x.id==="layered-star-dial"),{id:"layered-star-dial",z:360,order:81,originalBand:"house",capture:"house-2"}),"exact original frozen registration");
 const m=structuredClone(base),slots=m.painterBands.house,n=slots.findIndex(c=>c.plate==="house-consolidated-1");need(n>=0,"original house group");slots.splice(n,0,{effect:DIAL_ID});m.boxes[DIAL_ID]=[...DIAL_BOX];m.starDialMotion=sourceRow();m.effectSources.push(effectRow());need(eq(reverseStarDialMap(m),base),"only original star dial source edits");return deep(m);
}
export function extendNativeStarDialAssembly(base,map){
 need((base.fixture.id.endsWith(VAULT_DISH_SUFFIX)||base.fixture.id.endsWith(VAULT_DISH_SUFFIX+PROJECTOR_SUFFIX)||base.fixture.id.endsWith(VAULT_DISH_SUFFIX+PROJECTOR_SUFFIX+CABINET_SUFFIX+GEAR_SUFFIX)||base.fixture.id.endsWith(VAULT_DISH_SUFFIX+PROJECTOR_SUFFIX+CABINET_SUFFIX+GEAR_SUFFIX+IVY_SUFFIX))&&!base.effects[DIAL_ID],"exact enhanced67 source");reverseStarDialMap(map);
 const selected=new Set([...base.fixture.slotKeys,DIAL_SLOT]),keys=createNativeScenePlan(map).filter(s=>selected.has(s.key)).map(s=>s.key),n=keys.indexOf(DIAL_SLOT);need(n>=0&&keys[n+1]==="plate:house-consolidated-1","original dial behind merged house");
 const owner=F({create({slotKeys}){need(eq(slotKeys[DIAL_ID],[DIAL_SLOT]),"one owned source slot");let clock=null,time=0,last=null,closed=false;
 function advance({clock:c}){need(!closed&&c.visible&&(!clock||c.revision>clock.revision),"shared current clock");time=c.reduced?0:time+(clock&&!clock.reduced?c.t-clock.t:clock?0:c.t);clock=c;}
 function snapshot(ctx){need(clock?.revision===ctx.clock.revision,"current shared source frame");const state=F({time:clock.t,t:time,reduced:clock.reduced});const c=F({kind:DIAL_CAP,key:DIAL_ID,revision:clock.revision,state});admission.add(c);last=state;return F({slots:F({[DIAL_SLOT]:F({commands:F([c])})}),state});}
 return F({initialize:advance,advance,snapshot,wantsFrame:()=>!clock?.reduced,dispose(){closed=true;last=null;}});
 }});
 const fixture=F({...base.fixture,id:base.fixture.id+DIAL_SUFFIX,effects:F([...base.fixture.effects,DIAL_ID]),inputKeys:F([...base.fixture.inputKeys,"starDialAtlas"]),slotKeys:F(keys),excludedSlotKeys:F(base.fixture.excludedSlotKeys.filter(k=>k!==DIAL_SLOT))});
 return F({...base,fixture,effects:F({...base.effects,[DIAL_ID]:F({owner:DIAL_ID,requires:F([DIAL_CAP]),maxCommands:1,assetKeys:F(["worldMap","starDialAtlas"])})}),owners:F({...base.owners,[DIAL_ID]:owner}),capabilities:F([...base.capabilities,DIAL_CAP]),maxCommands:base.maxCommands+1});
}
export const createStarDialGpu=(gl,atlas,options={})=>createStarDialGpuOwner(gl,atlas,{...options,parts:DIAL_PARTS,box:DIAL_BOX,wave:DIAL_WAVE,admitted:admission});
