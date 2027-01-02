// Original modern kitchen stew source variant. Separate guarded slot on
// existing kitchen input owner; preserves pan/fridge precedence and retired chef.
import {createNativeScenePlan} from "./native-scene-order.js";
import {STEW_HIT,createStewClock} from "./native-kitchen-stew-motion.js";
const F=Object.freeze,need=(v,m)=>{if(!v)throw Error("Original kitchen stew: "+m)},eq=(a,b)=>JSON.stringify(a)===JSON.stringify(b);
export const STEW_CAP="native-original-kitchen-stew",STEW_ID="kitchen-stew",STEW_SLOT="effect:"+STEW_ID,STEW_SUFFIX="-kitchen-stew";
export const STEW_SELECTED=F({destination:"test/stew-variant/base-consolidated-0.webp",bytes:2168262,sha256:"2eb1f62581b178890314211f68ae3e0f6e07f2de190c40355da35caa4a33ada9",dimensions:F([1997,1240])});
export const STEW_IMAGE_ROWS=F([{destination:"test/stew-variant/stew-pot-raw.png",bytes:2962,sha256:"d1a275cd39a6acf86b5244c9fee9f8d41c29bbc03f3d8cb9530ddee06fabb790",dimensions:F([51,35])},{destination:"test/stew-variant/post.png",bytes:4493,sha256:"ca26f6943de14ee9892babb22df09c9f229f72e21ff22eea7f7daaadd66e3c86",dimensions:F([95,115])}].map(F));
export const STEW_POT_WORLD=F([290.953125,237.46875,37.9375,24.984375]),STEW_SIMMER_WORLD=F([280.53125,196.78125,57.28125,70.671875]),STEW_WORLD=F([277+1/3,193+2/3,63+1/3,76+2/3]);
const STEW_PREDECESSOR="aef1f7d3c17f9ee72d7b25748dde2f808e661f6b25db85d38a9d4c7109dcef05";
const admitted=new WeakSet();
export function ownsStew(c,rev,t,reduced){return admitted.has(c)&&c.revision===rev&&c.state.t===t&&c.state.reduced===reduced&&Object.isFrozen(c.state);}
export function makeStewMap(base){
 need(base.observatoryRoofMotion&&base.sakuraMotion?.cleanPlateSha256===STEW_PREDECESSOR&&!base.kitchenStewMotion&&!base.boxes[STEW_ID],"exact roof/Sakura predecessor");
 const map=structuredClone(base),slots=map.painterBands.base,i=slots.findIndex(s=>s.effect==="kitchen-fridge");need(i>=0&&slots[i+1]?.effect==="stool-0","original kitchen painter order");
 map.kitchenStewMotion={native:"465a3e0416a4e32a55339a77a1b290f27d6ffcc1",sourceCapture:53265916760,compositionRun:53266913294,cleanPlateRect:[397,348,492,463],sakuraOverlap:0,selectedPlateSha256:STEW_SELECTED.sha256,potSHA256:STEW_IMAGE_ROWS[0].sha256,postSHA256:STEW_IMAGE_ROWS[1].sha256};
 map.boxes[STEW_ID]=[...STEW_WORLD];slots.splice(i+1,0,{effect:STEW_ID});return F(map);
}
export function reverseStewMap(map){
 need(map.kitchenStewMotion?.selectedPlateSha256===STEW_SELECTED.sha256,"exact original stew map");
 const old=structuredClone(map),slots=old.painterBands.base,i=slots.findIndex(s=>s.effect===STEW_ID);need(i>0&&slots[i-1].effect==="kitchen-fridge"&&slots[i+1].effect==="stool-0","exact source order");
 delete old.kitchenStewMotion;delete old.boxes[STEW_ID];slots.splice(i,1);need(eq(makeStewMap(old),map),"exact map reversal");return old;
}
export function extendStewAssembly(base,map){
 need(base.fixture?.id.endsWith("-observatory-roof-motion")&&base.owners.kitchen&&base.routes.kitchen?.owner==="kitchen"&&!base.effects[STEW_ID],"original kitchen scope");
 reverseStewMap(map);
 const selected=new Set([...base.fixture.slotKeys,STEW_SLOT]),keys=createNativeScenePlan(map).filter(s=>selected.has(s.key)).map(s=>s.key),i=keys.indexOf(STEW_SLOT);
 need(eq(keys.slice(i-1,i+2),["effect:kitchen-fridge",STEW_SLOT,"effect:stool-0"]),"exact ordered native slot");
 const owner=F({create(o){
  need(o.slotKeys.kitchen.includes(STEW_SLOT),"exact kitchen ownership");
  const old=base.owners.kitchen.create({...o,slotKeys:{...o.slotKeys,kitchen:o.slotKeys.kitchen.filter(k=>k!==STEW_SLOT)}}),controller=createStewClock();
  let phase=null,last=-1,source=null;
  function advance(ctx){old.advance(ctx);const c=ctx.clock;need(c.revision>last&&c.visible,"shared clock");last=c.revision;phase=controller.pose(c.t,c.reduced);const slot=c.reduced?"still:"+phase.age:Math.floor(c.t*30+.5);if(!source||source.slot!==slot||source.serial!==phase.serial)source=F({slot,time:phase.time,age:phase.age,serial:phase.serial});}
  function soupHit(p){const [l,v,w,h]=map.kitchenActors.projection,[x,y]=p.point,ax=42+(x-l)*488/w,ay=118+(y-v)*388/h;return ax>=STEW_HIT[0]&&ay>=STEW_HIT[1]&&ax<=STEW_HIT[2]&&ay<=STEW_HIT[3];}
  function hit(route,p,ctx){return old.hit(route,p,ctx)||(route==="kitchen"&&p?.point&&soupHit(p)?STEW_ID:null);}
  function activate(route,target,p,ctx){if(target!==STEW_ID)return old.activate(route,target,p,ctx);if(hit(route,p,ctx)!==STEW_ID)return false;controller.click(ctx.clock.t,ctx.clock.reduced);return true;}
  function snapshot(ctx){const q=old.snapshot(ctx),c=ctx.clock;need(last===c.revision&&phase&&source,"exact snapshot");const state=F({t:c.t,reduced:c.reduced,time:source.time,age:source.age,angle:phase.angle,serial:phase.serial});const cmd=F({kind:STEW_CAP,key:STEW_ID,revision:c.revision,state});admitted.add(cmd);return F({...q,state:F({...q.state,stew:state}),slots:F({...q.slots,[STEW_SLOT]:F({commands:F([cmd])})})});}
  return F({...old,initialize(ctx){advance(ctx)},advance,hit,activate,snapshot});
 }});
 return F({...base,fixture:F({...base.fixture,id:base.fixture.id+STEW_SUFFIX,effects:F([...base.fixture.effects,STEW_ID]),slotKeys:F(keys),excludedSlotKeys:F(base.fixture.excludedSlotKeys.filter(k=>k!==STEW_SLOT))}),owners:F({...base.owners,kitchen:owner}),effects:F({...base.effects,[STEW_ID]:F({owner:"kitchen",requires:F([STEW_CAP]),maxCommands:1,assetKeys:F(["worldMap"])})}),capabilities:F([...base.capabilities,STEW_CAP]),maxCommands:base.maxCommands+1});
}
