// Explicit opt-in exact source variant: clean baked rack plate, twelve
// original radial commands, one shared source clock and trusted input router.
import {createServerRackSourceOwner,RACK_ID,RACK_SLOT,RACK_COMMANDS,RACK_SOURCE_ROUTE_ORDER} from "./native-server-rack-source.js";
import {createNativeScenePlan} from "./native-scene-order.js";
const F=Object.freeze,need=(v,m)=>{if(!v)throw Error("Server rack: "+m);};
export const RACK_CAP="native-original-server-rack",RACK_INPUTS=F(["worldMap","serverRackHit"]);
export function extendNativeServerRackAssembly(base,map){
 need(base.fixture&&base.typedLoungeGestures&&map.serverRackMotion&&!base.effects[RACK_ID]&&!base.routes[RACK_ID],"exact source variant");
 const keys=createNativeScenePlan(map).filter(s=>base.fixture.slotKeys.includes(s.key)||s.key===RACK_SLOT).map(s=>s.key),i=keys.indexOf(RACK_SLOT);
 need(keys[i-1]==="plate:table-consolidated-2"&&keys[i+1]==="effect:lab-puppy","exact authored slot");
 const routes=RACK_SOURCE_ROUTE_ORDER.filter(k=>base.fixture.routes.includes(k)||k===RACK_ID);
 const owner=F({create({assets,slotKeys}){need(slotKeys[RACK_ID]?.length===1&&slotKeys[RACK_ID][0]===RACK_SLOT,"exact declared rack slot");
  const rack=createServerRackSourceOwner({map,mask:assets.bytes("serverRackHit")});let pending=null,last=-1,initialized=false;
  function advance(ctx){need(ctx.clock.visible&&ctx.clock.revision>last,"shared source clock");last=ctx.clock.revision;
   if(!initialized&&ctx.paintMs==null){pending=ctx;return;}
   if(pending){rack.initialize({clock:pending.clock,paintMs:ctx.paintMs});pending=null;initialized=true;}
   rack.advance({clock:ctx.clock,paintMs:ctx.paintMs});initialized=true;
  }
  function snapshot(ctx){if(pending){rack.initialize({clock:pending.clock,paintMs:ctx.paintMs??ctx.clock.t*1000});pending=null;initialized=true;}return rack.snapshot();}
  function mail(ctx){const m=ctx?.ui?.state?.mailbox;return {mailOpen:!!m?.open,mailAnimating:Number.isFinite(m?.motionAt)&&ctx.clock.t-m.motionAt<2};}
  function hit(route,p,ctx){return route===RACK_ID&&!mail(ctx).mailOpen&&rack.hit(p.point,mail(ctx).mailAnimating)?RACK_ID:null;}
  function activate(route,target,p,ctx){return route===RACK_ID&&rack.activate(target,p.point,ctx.clock,mail(ctx));}
  return F({initialize:advance,advance,snapshot,hit,activate,wantsFrame:f=>!f?.reduced,parkTransientEffects:rack.park,dispose:rack.park});
 }});
 const fixture=F({...base.fixture,id:base.fixture.id+"-rack-variant",effects:F([...base.fixture.effects,RACK_ID]),routes:F(routes),inputKeys:F([...new Set([...base.fixture.inputKeys,...RACK_INPUTS])]),slotKeys:F(keys),excludedSlotKeys:F(base.fixture.excludedSlotKeys.filter(k=>k!==RACK_SLOT))});
 return F({...base,fixture,effects:F({...base.effects,[RACK_ID]:F({owner:RACK_ID,requires:F(["shape",RACK_CAP]),maxCommands:RACK_COMMANDS,assetKeys:RACK_INPUTS})}),routes:F({...base.routes,[RACK_ID]:F({owner:RACK_ID,assetKeys:RACK_INPUTS})}),owners:F({...base.owners,[RACK_ID]:owner}),capabilities:F([...base.capabilities,RACK_CAP]),maxCommands:base.maxCommands+RACK_COMMANDS});
}
