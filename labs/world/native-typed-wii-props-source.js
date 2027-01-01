// Exact original f0ba900 held Wii prop callbacks, no TV/controller/catalog.
import {paintWiiProps} from "./wii-props.js";
import {remoteSwing,wiiTiming} from "./wii-motion.js";
const valid=(v,n)=>Array.isArray(v)&&v.length===n&&v.every(Number.isFinite);
const frozen=v=>Object.freeze(v);
function assert(ok,msg){if(!ok)throw Error("HOLD projected Wii: "+msg)}
export function visibleOriginalWiiProps(p){return !!p?.wii&&(p.wii.phase==="approach"||p.wii.phase==="insert"||p.seated)}
export function originalWiiPropState(p,t,reduced){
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
export function originalWiiPropsSignature(s){const p=s.pose,w=p.wii;return [...p.point,...p.scale,p.seated,
 ["approach","insert","boot","bowling"].indexOf(w.phase),w.slide,w.show,w.pulse,remoteSwing(s.time-w.start-wiiTiming.ready,s.reduced),s.reduced]}
