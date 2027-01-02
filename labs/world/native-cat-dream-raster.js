// Original sleep-mark owner; same shared clock/petting state and ordered source.
// Direct analytic GPU coverage, no per-frame CPU canvas or texture upload.
import {createOriginalCatDreamAnalyticGpu} from "./native-cat-dream-analytic.js";
import {createNativeScenePlan} from "./native-scene-order.js";
import {PROVIDER_ASSETS} from "./native-asset-contract.js";
const F=Object.freeze,need=(v,m)=>{if(!v)throw Error("Cat dreams: "+m);};
const ID="cat-dreams",KEY="effect:"+ID,BOX=F([461,338,48,55]);
export const CAT_DREAM_RASTER_CAP="native-original-cat-dream-raster";
const eq=(a,b)=>a?.length===b.length&&a.every((x,i)=>x===b[i]);
const admitted=new WeakSet();
export function ownsCatDreamRaster(c,rev,t,reduced){return admitted.has(c)&&c.revision===rev&&c.state.time===t&&c.state.still===reduced;}
export function extendNativeCatDreamRasterAssembly(base,map){
 need(base.fixture&&base.pointerOwner==="player-room"&&base.typedLoungeGestures&&base.fixture.excludedSlotKeys.includes(KEY)&&!base.effects[ID]&&eq(map.boxes[ID],BOX),"exact source scope");
 need(PROVIDER_ASSETS[ID].every(k=>base.fixture.inputKeys.includes(k)),"exact existing asset inventory");
 const selected=new Set([...base.fixture.slotKeys,KEY]),keys=createNativeScenePlan(map).filter(s=>selected.has(s.key)).map(s=>s.key),i=keys.indexOf(KEY);
 need(keys[i-1]==="effect:cat","original cat painter order");
 let playerState=null;const prior=base.owners["player-room"];
 const player=F({create(setup){playerState=null;const original=prior.create(setup);return F({...original,snapshot(ctx){const snap=original.snapshot(ctx);
  need(snap.state?.revision===ctx.clock.revision&&snap.state?.t===ctx.clock.t&&snap.state?.reduced===ctx.clock.reduced,"same player frame");
  playerState=F({revision:ctx.clock.revision,time:ctx.clock.t,still:ctx.clock.reduced,petting:snap.state.petPose?.kind==="petting"});return snap;}});}});
 const dreams=F({create(setup){need(eq(setup.slotKeys[ID],[KEY]),"original slot");let clock=null;
  function advance(ctx){need(ctx.clock.visible&&(!clock||ctx.clock.revision>clock.revision),"visible clock");clock=ctx.clock;}
  function snapshot(ctx){need(clock?.revision===ctx.clock.revision&&playerState?.revision===clock.revision,"source frame order");const c=F({kind:CAT_DREAM_RASTER_CAP,key:ID,revision:clock.revision,state:playerState});admitted.add(c);return F({slots:F({[KEY]:F({commands:F([c])})}),state:playerState});}
  return F({initialize:advance,advance,snapshot,wantsFrame:f=>!f?.reduced});}});
 const fixture=F({...base.fixture,id:base.fixture.id+"-cat-dream-raster",effects:F([...base.fixture.effects,ID]),slotKeys:F(keys),excludedSlotKeys:F(base.fixture.excludedSlotKeys.filter(k=>k!==KEY))});
 return F({...base,fixture,effects:F({...base.effects,[ID]:F({owner:ID,requires:F([CAT_DREAM_RASTER_CAP]),maxCommands:1,assetKeys:PROVIDER_ASSETS[ID]})}),owners:F({...base.owners,"player-room":player,[ID]:dreams}),capabilities:F([...base.capabilities,CAT_DREAM_RASTER_CAP]),maxCommands:base.maxCommands+1});
}
// Existing capability and same strict ordered source witness; the admitted
// descriptor remains the only source of the original exact pose.
export function createCatDreamRasterGpu(gl,{hidden=()=>false}={}){
 const direct=createOriginalCatDreamAnalyticGpu(gl,{samples:4,hidden});let prepared=null,closed=false;
 function prepare(c,projection){
  need(!closed&&!hidden()&&admitted.has(c)&&projection?.length===4&&projection.every(Number.isFinite),"exact visible command");
  const [sx,sy,ox,oy]=projection,[x,y,w,h]=BOX;
  need(sx>0&&sy>0&&sx<=Math.sqrt(2100000/(1344*862))+1e-9&&sy<=Math.sqrt(2100000/(1344*862))+1e-9,"projection cap");
  const l=Math.floor(x*sx+ox)-2,t=Math.floor(y*sy+oy)-2,r=Math.ceil((x+w)*sx+ox)+2,b=Math.ceil((y+h)*sy+oy)+2,nw=r-l,nh=b-t;
  need(nw>0&&nw<=70&&nh>0&&nh<=80,"literal projected support");
  need(direct.prepare(c,projection),"original direct path preparation");prepared=c;return true;
 }
 function sample(c,w,h){need(!closed&&!hidden()&&prepared===c,"current prepared dream");direct.sample(c,w,h);}
 function park(){prepared=null;direct.park();}
 function dispose(){if(closed)return;closed=true;prepared=null;direct.dispose();}
 return F({prepare,sample,park,dispose,snapshot:()=>{const q=direct.snapshot();return F({uploads:0,bytes:0,samples:q.draws,allocatedPixels:0,preparedRevision:prepared?.revision??null,representation:"literal-original-analytic-coverage-4x4",closed});}});
}
