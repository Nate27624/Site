// Optional projected-original Wii source. This is a diagnostic adapter only;
// it is not a release qualification and does not instantiate another controller.
import {paintWiiProps} from "./wii-props.js";
import {remoteSwing,wiiTiming} from "./wii-motion.js";
const CRT=Object.freeze([239,386,294,436]);
const req=Object.freeze(["projected-authored-target"]);
const valid=(v,n)=>Array.isArray(v)&&v.length===n&&v.every(Number.isFinite);
const hold="Original projected Wii props/opaque CRT and concurrent owner budget not qualified";
const frozen=v=>Object.freeze(v);
function assert(ok,msg){if(!ok)throw Error("HOLD projected Wii: "+msg)}
function visibleProps(p){return !!p?.wii&&(p.wii.phase==="approach"||p.wii.phase==="insert"||p.seated)}
function propState(p,t,reduced){
 assert(valid(p.point,2)&&valid(p.scale,2)&&p.scale[0]===1&&p.scale[1]===1&&Number.isFinite(t),"unexpected original Wii pose");
 const w=p.wii;
 assert(["approach","insert","boot","bowling"].includes(w.phase)&&[w.start,w.slide,w.show,w.pulse].every(Number.isFinite),"source phase");
 return frozen({pose:frozen({point:frozen([...p.point]),scale:frozen([...p.scale]),seated:!!p.seated,
  wii:frozen({phase:w.phase,start:w.start,slide:w.slide,show:w.show,pulse:w.pulse})}),time:t,reduced:!!reduced});
}
function transform([x,y],a,tx=0,ty=0){return [tx+x*Math.cos(a)-y*Math.sin(a),ty+x*Math.sin(a)+y*Math.cos(a)]}
const rect=(l,t,r,b)=>[[l,t],[r,t],[l,b],[r,b]];
export function originalWiiPropsBounds(s){
 const p=s.pose,w=p.wii;let hull;
 if(w.phase==="approach"||w.phase==="insert"){
  // Original quadratic arm control hull; disc and pulse include round strokes.
  const x=w.slide*6,y=17-w.slide*3;
  assert(w.slide>=0&&w.slide<=1&&w.show>=0&&w.show<=1&&w.pulse>=0&&w.pulse<=1,"source insertion values");
  hull=[...rect(2,24,10,26),...rect(x-7,y-4,x+8,y+5),...rect(-1,11,13,17)];
 }else{
  // Exact original remote source control hull incl cord paths and round joins;
  // map through -36 degree remote rotation, then live authored arm rotation.
  const a=remoteSwing(s.time-w.start-wiiTiming.ready,s.reduced);
  const remote=rect(-9,-10,5,16).map(q=>transform(q,-36*Math.PI/180,-4,16));
  hull=[...rect(-3,18,9,26),...remote].map(([x,y])=>transform([x-8,y-24],a,8,24));
 }
 const xs=hull.map(q=>q[0]+p.point[0]-15),ys=hull.map(q=>q[1]+p.point[1]-32);
 return [Math.min(...xs),Math.min(...ys),Math.max(...xs),Math.max(...ys)];
}
export function paintOriginalProjectedWiiProps(g,s){
 const p=s.pose;g.save();g.translate(...p.point);g.scale(...p.scale);g.translate(-p.point[0],-p.point[1]);
 try{paintWiiProps(g,p,s.time,s.reduced)}finally{g.restore()}
}
function sigProps(s){const p=s.pose,w=p.wii;return [...p.point,...p.scale,p.seated,
 ["approach","insert","boot","bowling"].indexOf(w.phase),w.slide,w.show,w.pulse,remoteSwing(s.time-w.start-wiiTiming.ready,s.reduced),s.reduced]}
// Caller constructs the one exact original media provider with screenMode:
// "bounded-crt" only to access its literal native source callback. No fixed
// 55x50 texture is allocated by that provider; here the common owner supplies
// an already world-to-physical transformed transparent ctx. No opaque promise.
export function createProjectedWiiAdapter({media,capabilities,diagnostic=false}){
 assert(media?.update&&media?.activate&&media?.snapshot&&Array.isArray(capabilities),"exact shared media required");
 const enabled=diagnostic===true&&req.every(k=>capabilities.includes(k));let d=null,serial=0,screenState=null;
 const specs=frozen({
  "wii-crt":frozen({bounds:()=>CRT,signature:s=>[s.serial],maxWorldWidth:55,maxWorldHeight:50,apron:2,
   paint(g,s){assert(s?.serial===screenState?.serial&&d?.paint,"stale CRT source");g.save();try{g.translate(CRT[0],CRT[1]);d.paint(g)}finally{g.restore()}}}),
  "wii-props":frozen({bounds:originalWiiPropsBounds,signature:sigProps,paint:paintOriginalProjectedWiiProps,maxWorldWidth:40,maxWorldHeight:40,apron:2})
 });
 function screen(frame){
  assert(Object.isFrozen(frame)&&Number.isFinite(frame.t),"immutable shared frame required");
  const next=media.update({time:frame.t,visible:frame.visible!==false});
  if(!next){d=null;screenState=null;return null}
  assert(next.kind==="native-crt-raster"&&next.painterSlot==="table:mountain-screen"&&next.paint,"wrong literal CRT descriptor");
  if(next!==d){d=next;screenState=frozen({serial:++serial})}
  const command=frozen({kind:"projected-authored-target",key:"wii-crt",state:screenState});
  return {key:"effect:mountain-screen",commands:enabled?[command]:[],source:command,complete:enabled,requires:req,held:enabled?[]:[hold]};
 }
 function props(p,t,reduced){
  if(!visibleProps(p))return {commands:[],complete:true,requires:[]};
  const state=propState(p,t,reduced),command=frozen({kind:"projected-authored-target",key:"wii-props",state});
  return {commands:enabled?[command]:[],source:command,complete:enabled,requires:req,held:enabled?[]:[hold]};
 }
 return frozen({specs,screen,props,activate:media.activate,snapshot:media.snapshot,qualified:false,opaqueQualified:false,concurrentQualified:false});
}
