// SOURCE-ONLY room adapter. No actual backend supports this held capability.
import {createNativePuppySource,createPuppyClickArm,PUPPY_SOURCE_CAP} from "./native-puppy-source.js";
import {prepareDepthOcclusion} from "./depth-occlusion.js";
import {isHeldRuntimeAcceptedPointer} from "./native-world-runtime.js";
import {createNativeScenePlan,compileScopedNativeScene} from "./native-scene-order.js";
const F=Object.freeze,need=(ok,m)=>{if(!ok)throw Error("HOLD puppy runtime room: "+m);};
const rooms=new WeakSet();
export const isHeldPuppyRoom=room=>rooms.has(room);
const slot="effect:lab-puppy",id="lab-puppy-room";
export function createHeldPuppyRoom({map,assets,doc,slotKeys},{factory,observe}={}){
 need(doc&&slotKeys[id]?.length===1&&slotKeys[id][0]===slot,"exact source room slot");
 const owner=createNativePuppySource({map,depth:prepareDepthOcclusion(map.depthOcclusion,assets.bytes("depthBytes")),hidden:()=>doc.hidden,...(factory?{factory}:{})});
 const arm=createPuppyClickArm(owner,{hidden:()=>doc.hidden});let latest=null,advances=0;
 function advance({clock}){need(clock.visible&&(!latest||clock.revision>latest.revision),"current shared clock only");const effect=owner.advance(clock);latest=F({revision:clock.revision,t:clock.t,reduced:clock.reduced,slots:F({[slot]:F({commands:F([effect])})})});advances++;observe?.(latest,owner.snapshot());}
 function snapshot(){need(latest&&latest.slots[slot].commands[0]===owner.frameEffect(),"current exact source frame");return latest;}
 function input(action,e,p,{clock}){need(isHeldRuntimeAcceptedPointer(e)&&clock.visible&&latest&&clock.revision===latest.revision+1,"live accepted ingress/current simulation step");
  const n=F({...e,accepted:true,primaryAccepted:e.type==="pointerdown"||e.type==="pointerup"});
  if(action==="down")return arm.down(n,p.point);
  if(action==="move"){arm.move(n);return false;}
  if(action==="up"){arm.up(n);return false;}
  if(action==="click")return arm.click(n,p.point,clock.t,clock.reduced);
  if(action==="leave"){if(n.pointerType==="mouse")arm.clear();else arm.leave(n);return false;}
  if(action==="cancel"){arm.clear();return false;}throw Error("Unknown held puppy ingress");
 }
 const room=F({rasterPort:owner.rasterPort,initialize:advance,advance,snapshot,wantsFrame:()=>!!latest&&!latest.reduced,
  hit(){return null;},activate(){return false;}, // never generic anchor/rehit route
  bind(l){owner.bind(l);if(latest)owner.refreshFrameWitness();},
  park(){arm.clear();owner.park();},refresh(){if(latest)owner.refreshFrameWitness();},clear:arm.clear,armed:arm.armed,input,
  dispose(){arm.dispose();owner.dispose();},evidence:()=>F({advances,armed:arm.armed(),owner:owner.snapshot()})});
 rooms.add(room);return room;
}
// Explicit source test extension only. Normal entry never imports this.
export function extendHeldPuppyRoomAssembly(base,map,{factory,observe}={}){
 need(base.fixture&&base.independentMonitorClick&&base.persistentScreenRaster&&base.typedLoungeGestures&&!base.effects["lab-puppy"]&&!base.routes.puppy,"exact existing integrated source fixture");
 const slotKeys=createNativeScenePlan(map).filter(s=>base.fixture.slotKeys.includes(s.key)||s.key===slot).map(s=>s.key);
 const inputKeys=[...new Set([...base.fixture.inputKeys,"puppy","puppyAlpha","depthBytes"])];
 const cap=PUPPY_SOURCE_CAP,effect=F({owner:id,requires:F([cap]),maxCommands:1,assetKeys:F(["worldMap","puppy","puppyAlpha"])});
 return F({...base,heldPuppyRuntime:true,heldPuppyIngressWitness:true,fixture:F({...base.fixture,id:base.fixture.id+"-puppy-source-held",inputKeys:F(inputKeys),slotKeys:F(slotKeys),excludedSlotKeys:F(base.fixture.excludedSlotKeys.filter(k=>k!==slot)),effects:F([...base.fixture.effects,"lab-puppy"]),routes:F(["puppy",...base.fixture.routes]),compile:(map,o)=>compileScopedNativeScene(map,{...o,heldPuppyEffectSource:true})}),
  owners:F({...base.owners,[id]:F({create:setup=>createHeldPuppyRoom(setup,{factory,observe})})}),
  effects:F({...base.effects,"lab-puppy":effect}),routes:F({puppy:F({owner:id,assetKeys:F(["worldMap","puppyAlpha"])}),...base.routes}),capabilities:F([...base.capabilities,cap]),maxCommands:base.maxCommands+1});
}
