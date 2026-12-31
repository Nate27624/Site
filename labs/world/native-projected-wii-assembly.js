// Scoped shared-player Wii diagnostic assembly. No independent player,
// scheduler, or TV state reducer; original shared owner remains authoritative.
import {createNativeScenePlan,compileScopedNativeScene} from "./native-scene-order.js";
import {NATIVE_PLATES,PROVIDER_ASSETS} from "./native-asset-contract.js";
import {NATIVE_ROUTE_ASSETS} from "./native-world-contract.js";
import {createSharedPlayerRoom,createSharedBandResolver,SHARED_PLAYER_MASKS} from "./native-shared-player-room.js";
import {createNativeSharedLoungePainter} from "./native-shared-lounge-painter.js";
import {createNativeLoungeMediaProvider} from "./native-lounge-media-provider.js";
import {createProjectedWiiAdapter} from "./native-projected-wii.js";
import {createLoungeMediaControls} from "../../src/player/interactions/lounge-media.js";
import {spriteHit} from "./sprite-hit.js";
const check=(v,m)=>{if(!v)throw Error("HOLD isolated Wii: "+m)},freeze=Object.freeze;
const caps=freeze(["sprite","shape","avatar-depth","sprite-parent-clip","projected-authored-target"]);
const owner="player-room",effectsIds=["beanbag","mountain-screen"],hooksIds=["avatar","avatar-locator"];
const sharedAssets=["worldMap","depthBytes","playerCompact","deskCompact","stool-0","stool-1","stool-2",...SHARED_PLAYER_MASKS.map(k=>k+"Hit"),...["beanbag","cat","coffee-table","table-clean-left","table-clean-right","cup-left","cup-right"]];
const union=(...a)=>freeze([...new Set(a.flat())]);
const bind=(id,requires,maxCommands,extra=[])=>freeze({owner,requires:freeze(requires),maxCommands,assetKeys:union(PROVIDER_ASSETS[id]??["worldMap"],extra)});
const effects=freeze({beanbag:bind("beanbag",caps,8,sharedAssets),"mountain-screen":bind("mountain-screen",["projected-authored-target"],1,["mountain-screenHit","media-consoleHit"])});
const hooks=freeze({avatar:bind("avatar",caps,64,sharedAssets),"avatar-locator":bind("avatar-locator",["sprite"],1)});
const routes=freeze({"lounge-seats":freeze({owner,assetKeys:union(NATIVE_ROUTE_ASSETS["lounge-seats"],sharedAssets)}),media:freeze({owner,assetKeys:union(NATIVE_ROUTE_ASSETS.media)})});
export function createProjectedWiiAssembly(map,{observe,withTargets,makeStage=()=>document.createElement("div"),shotRandom=Math.random}={}){
 const full=createNativeScenePlan(map),selected=full.filter(s=>s.kind==="plate"||s.id==="sky"||s.kind==="effect"&&effectsIds.includes(s.id)||s.kind==="hook"&&hooksIds.includes(s.id)),keys=freeze(selected.map(s=>s.key)),excluded=freeze(full.filter(s=>!keys.includes(s.key)).map(s=>s.key));
 const fixture=freeze({id:"c75-isolated-projected-wii",effects:freeze(effectsIds),hooks:freeze(hooksIds),routes:freeze(Object.keys(routes)),inputKeys:union(["worldMap","sky",...NATIVE_PLATES],...Object.values(effects).map(x=>x.assetKeys),...Object.values(hooks).map(x=>x.assetKeys),...Object.values(routes).map(x=>x.assetKeys)),slotKeys:keys,excludedSlotKeys:excluded,compile:(map,options)=>compileScopedNativeScene(map,{...options,projectedWiiAvatar:true})});
 function create({assets,slotKeys}){
  const stage=makeStage(),reduce={matches:false},controls=createLoungeMediaControls({stage,lookup:()=>null,focusTarget:()=>({setAttribute(){}})});
  let current=null,screen=null;
  // Actual shared controller calls wakeWii exactly once; media paint reads its
  // immutable source frame. Wii activation through media provider is forbidden.
  const proxy={startWii(){throw Error("Duplicate Wii controller forbidden")},wiiState:t=>{check(current?.t===t,"not actual shared frame");return current.wii}};
  const masks=Object.fromEntries(["mountain-screen","media-console","lounge-wii-console"].map(k=>[k,assets.bytes(k+"Hit")]));
  const media=createNativeLoungeMediaProvider({map,masks,stage,controls,lounge:proxy,reduce,shotRandom,screenMode:"bounded-crt"});
  const adapter=createProjectedWiiAdapter({media,capabilities:caps,diagnostic:true}),painter=createNativeSharedLoungePainter({map,textureSizes:assets.textureSizes,capabilities:caps,wiiProps:adapter.props});
  withTargets(adapter.specs); // fixture wires this exact catalog once, before first draw
  function renderSpecial(f,held){
   current=f;reduce.matches=f.reduced;screen=adapter.screen(f);
   const out=painter.paint(f,held.filter(k=>k==="effect:beanbag"||k===("hook:avatar/"+f.band)&&f.petPose?.wii));
   for(const k of held)if(k.startsWith("hook:avatar-locator/")){
    // Original locator can exist only tree/sofa/table. Restrict ordinary
    // pointer to source front band; no guessed locator or second rider.
    if(f.ordinary&&["tree","sofa","table"].includes(f.band))continue;
    out[k]={commands:[],inactive:"original locator not applicable"};
   }
   return out;
  }
  const band=createSharedBandResolver(map);
  const shared=createSharedPlayerRoom({map,assets,bandForPoint:band,capabilities:caps,wakeWii:()=>{if(stage.dataset.loungeTv==="off")controls.setLoungeTv(true)},renderSpecial});
  const allowed=p=>p&&p.point[0]>=180&&p.point[0]<=310&&p.point[1]>=365&&p.point[1]<=515&&!["tree","sofa","table"].includes(band(p.point));
  const inside=(b,p)=>p[0]>=b[0]&&p[0]<=b[2]&&p[1]>=b[1]&&p[1]<=b[3];
  const maskHit=(k,p)=>spriteHit(masks[k],map.mediaMasks[k].size,map.mediaMasks[k].box,p.point,p.unit);
  function hit(route,p,ctx){if(!allowed(p))return null;if(route==="lounge-seats")return shared.hit(route,p,ctx)==="wii"?"wii":null;
    if(route==="media"&&inside(controls.tvBox,p.point)&&(maskHit("mountain-screen",p)||maskHit("media-console",p)))return "tv-power";return null}
  function activate(route,target,p,ctx){if(target!==hit(route,p,ctx))return false;
   if(route==="lounge-seats")return shared.activate(route,target,p,ctx);
   return adapter.activate({x:p.point[0],y:p.point[1],unit:p.unit,owner:target,heading:current?.heading??0,time:ctx.clock.t,visible:ctx.clock.visible,trusted:true,primary:true});
  }
  function snapshot(ctx){
   const s=shared.runtimeSnapshot(slotKeys[owner].filter(k=>k!=="effect:mountain-screen")),{slots,...state}=s;
   check(screen?.complete,"missing original CRT");const allSlots={...slots,"effect:mountain-screen":{commands:screen.commands}};
   const row={slots:allSlots,avatarPresented:s.avatarPresented,state:{...state,media:adapter.snapshot()}};observe?.(row,ctx.clock);return row;
  }
  return {initialize:shared.initialize,advance:shared.advance,pointer:(e,p,ctx)=>allowed(p)?shared.pointer(e,p,ctx):false,captureBefore:shared.captureBefore,hit,activate,snapshot,wantsFrame:frame=>!frame.reduced||shared.wantsFrame()};
 }
 return freeze({fixture,owners:freeze({[owner]:freeze({create})}),effects,hooks,routes,pointerOwner:owner,capabilities:caps,maxCommands:512});
}
