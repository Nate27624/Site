// Private source-only capture of all actual original53 providers plus rack.
// No normal entry, runtime ready, GPU owner, viewport generation, input
// admission or compositor submission. The single controlled source callback
// uses the actual scheduler's onCallback timestamp, not modulo/wall-time.
import {consumePrivateRackSourceLease} from "./native-asset-registry.js";
import {createServerRackSourceOwner,RACK_ID,RACK_SLOT,RACK_COMMANDS} from "./native-server-rack-source.js";
import {createNativeScenePlan,compileScopedNativeScene} from "./native-scene-order.js";
import {createNativeFrameScheduler} from "./native-frame-lifecycle.js";
import {measurePrivateBootView} from "./native-static-projected-boot.js";
import {createNativeMailboxHit,MAIL_MASKS} from "./native-mailbox-provider.js";
const F=Object.freeze,need=(ok,m)=>{if(!ok)throw Error("HOLD rack source frame: "+m);};
const eq=(a,b)=>JSON.stringify(a)===JSON.stringify(b);
function freezePlain(v){
 if(v===null||typeof v==="undefined"||typeof v==="string"||typeof v==="boolean")return v;
 if(typeof v==="number"){need(Number.isFinite(v),"nonfinite room source snapshot");return v;}
 need(v&&typeof v==="object"&&(Array.isArray(v)||[null,Object.prototype].includes(Object.getPrototypeOf(v))),"nonplain room source snapshot");
 for(const x of Object.values(v))freezePlain(x);return F(v);
}
// This is a pure controlled source diagnostic, not a native browser RAF
// measurement. The source-only lease is consumed at most once and all room
// controllers are disposed before it retires. The closed UI state is a
// deterministic source fixture; no actual focus, modal owner or input test.
export function compilePrivateRackSourceFrame(token,{doc,measurement,controlledSchedulerTimestamp,wallMs,reduced=false}={}){
 return consumePrivateRackSourceLease(token,({map,assembly,effects,hooks,assets,rackMask,planWitness,sourceScope,assertActive})=>{
  need(doc===globalThis.document&&!doc.hidden&&Number.isFinite(controlledSchedulerTimestamp)&&controlledSchedulerTimestamp>=0&&Number.isFinite(wallMs)&&typeof reduced==="boolean","visible controlled source fixture required");
  assertActive();
  const view=measurePrivateBootView(measurement).view;
  const baseKeys=assembly.fixture.slotKeys,full=createNativeScenePlan(map),plan=full.filter(s=>baseKeys.includes(s.key)||s.key===RACK_SLOT);
  need(baseKeys.length===53&&plan.length===54&&eq(plan.filter(s=>s.key!==RACK_SLOT).map(s=>s.key),baseKeys),"wrong exact prospective54 painter order");
  const i=plan.findIndex(s=>s.key===RACK_SLOT);
  // Puppy is held, not silently inserted in the selected scope. It is the
  // next source band in the full canonical plan; selected after rack is
  // whichever next original currently supported slot.
  const fullI=full.findIndex(s=>s.key===RACK_SLOT);
  need(full[fullI-1].key==="plate:table-consolidated-2"&&full[fullI+1].key==="effect:lab-puppy","wrong full canonical rack neighbor");
  need(plan[i-1].key==="plate:table-consolidated-2","wrong selected rack neighbor");
  const slotKeys={};
  for(const s of plan){
   if(s.kind==="plate"||s.id==="sky"||s.key===RACK_SLOT)continue;
   const binding=(s.kind==="effect"?assembly.effects:assembly.hooks)[s.id];need(binding,"missing actual original room binding "+s.key);
   (slotKeys[binding.owner]??=[]).push(s.key);
  }
  const setup=F({map,assets,doc,slotKeys:F(Object.fromEntries(Object.entries(slotKeys).map(([id,keys])=>[id,F(keys)])))});
  const rooms={},sourceRack=createServerRackSourceOwner({map,mask:rackMask});
  let scheduler=null,pending=null,witness=null,result=null,requested=0,canceled=0,initializations=0,clock=null;
  function gate(){assertActive();need(!doc.hidden,"visibility revoked");}
  try{
   for(const [id,f] of Object.entries(assembly.owners)){gate();rooms[id]=f.create(setup);need(rooms[id]&&typeof rooms[id].initialize==="function"&&typeof rooms[id].snapshot==="function","actual original room absent "+id);}
   const rackBinding=F({owner:RACK_ID,requires:F(["shape"]),maxCommands:RACK_COMMANDS,assetKeys:F(["worldMap"]),emit(frame,slot){const row=frame.rooms[RACK_ID]?.slots?.[slot.key];need(row?.commands?.length===RACK_COMMANDS,"rack source omitted");return row;}});
   const compiled=compileScopedNativeScene(map,{scopePlan:plan,textureSizes:assets.textureSizes,effects:F({...effects,[RACK_ID]:rackBinding}),hooks,capabilities:assembly.capabilities,maxCommands:assembly.maxCommands});
   need(compiled.plan.length===54&&compiled.declaredCapacity<=assembly.maxCommands&&assembly.maxCommands===1505,"source command budget/cap changed");
   const masks=Object.fromEntries(Object.keys(MAIL_MASKS).map(id=>[id,assets.bytes(id+"Hit")])),hitMailbox=createNativeMailboxHit(map,masks);
   const uiState=F({mailbox:F({open:false,motionAt:null})});
   function composeOnly(){
    gate();need(witness!==null&&result===null&&clock===null,"missing/reused scheduler timestamp");
    // Same initial fixed-step source clock architecture as native runtime:
    // revision 0, t=revision/(60), one shared revision for all rooms.
    clock=F({revision:0,t:0,wallMs,reduced,visible:true});
    const ctx=F({clock,view,frame:null,worldMap:map,ui:F({state:uiState,hitMailbox,activateMailbox(){throw Error("Source-only input forbidden");}})});
    for(const r of Object.values(rooms)){gate();r.initialize(ctx);initializations++;}
    need(sourceRack.initialize({clock,paintMs:witness})===true,"rack initial visible source sample absent");
    initializations++;
    const snapshots={};
    for(const [id,r] of Object.entries(rooms)){
     gate();const snap=r.snapshot(ctx),keys=slotKeys[id]??[];
     need(eq(Object.keys(snap.slots).slice().sort(),keys.slice().sort()),"actual room painter scope mismatch "+id);
     snapshots[id]=freezePlain(snap);
    }
    snapshots[RACK_ID]=freezePlain(sourceRack.snapshot());
    const frame=F({revision:clock.revision,t:clock.t,wallMs:clock.wallMs,reduced:clock.reduced,rooms:F(snapshots)});
    const trace=[],out=compiled.compose(frame,view,{trace});
    need(trace.length===54&&eq(trace.map(r=>r.key),plan.map(s=>s.key)),"incomplete original source composition");
    const rackRow=trace[i],q=out.commands.slice(rackRow.first,rackRow.first+rackRow.count);
    need(rackRow.key===RACK_SLOT&&rackRow.count===12&&q.every(z=>z.kind==="shape"&&z.shape==="radial"),"rack radial draw source mismatch");
    need(trace[i-1].key==="plate:table-consolidated-2"&&trace[i-1].count===1&&out.commands[trace[i-1].first].key==="table-consolidated-2","replacement plate not directly before rack");
    // No raw scene command array returned to caller. Only detached source
    // descriptor and rack proof rows; not a backend/commit/ready handle.
    result=F({sourceOnly:true,normalRuntimeReady:false,inputQualified:false,gpuSubmitted:false,physicalDeviceVerified:false,releaseGatePass:false,strictRasterQualified:false,nativeRegistryPhaseQualified:false,mailTransientOverlapQualified:false,
     revision:clock.revision,sourceClock:clock,controlledSchedulerTimestamp:witness,sourceScope,planWitness,
     declaredCapacity:compiled.declaredCapacity,commandCap:assembly.maxCommands,commandCount:out.commandCount,
     initializations,originalRooms:Object.keys(rooms).length,trace:freezePlain(trace),rackRows:freezePlain(q)});
    return false; // Actual scheduler must report zero successful submissions.
   }
   scheduler=createNativeFrameScheduler({hidden:()=>doc.hidden,request(cb){need(pending===null,"duplicate source callback");pending=cb;requested++;return requested;},
    cancel(){pending=null;canceled++;},advance(){throw Error("Source-only first callback cannot advance separate clock");},
    draw:composeOnly,canAdvance:()=>false,onCallback(ts){gate();need(witness===null&&Number.isFinite(ts)&&ts>=0,"invalid source callback witness");witness=ts;},
    onError(e){throw e;}});
   scheduler.dirty();need(typeof pending==="function"&&requested===1,"source scheduler did not request");
   const callback=pending;pending=null;callback(controlledSchedulerTimestamp);gate();
   const s=scheduler.snapshot();
   need(result&&requested===1&&!pending&&s.callbacks===1&&s.simulated===0&&s.submitted===0&&s.pending===false&&s.hiddenCallbacks===0,"wrong source-only callback/submission scope");
   return F({...result,scheduler:s,requested,canceled,descriptorOnly:true,rawPackedSkyQualification:false,closedUiSourceFixture:true});
  }finally{
   scheduler?.park();sourceRack.park();for(const r of Object.values(rooms))r.dispose?.();
  }
 });
}
