// Native source bridge for the three c75 authored monitor screens.
// Original author source: src/rooms/study/monitor-motion.js 39a1aa9b...
// Frozen c75 derivative monitor-motion.js 6b745545...; exact source draw law,
// original 514x191 backing and three disconnected support crops.
// No runtime Canvas, image decode, texture upload, raster approximation, RAF,
// or static fallback. Actual target/linear/stencil/color parity still HOLD.
import {monitorBox,monitorRegions,monitorHit} from "./monitor-motion.js";
import {rectQuad} from "./gpu-command-stream.js";
export const MONITOR_TARGET="desk-monitors-target";
export const MONITOR_SIZE=Object.freeze([514,191]);
export const MONITOR_SOURCE_SIZE=Object.freeze([771,287]);
export const MONITOR_SOURCE_SHA="37bb7fcfc6e94d6186592321972b5a2440eab5ae8fb34829a6590c00b2ecea82";
export const MONITOR_SLOT="effect:desk-monitors";
export const MONITOR_CAPABILITIES=Object.freeze(["sprite","shape","native-target-group","native-target-reuse-multiple-outputs","native-target-local-stencil","native-linear-gradient"]);
export const MONITOR_RASTER_CAPABILITIES=Object.freeze(["sprite","native-target-group","native-target-reuse-multiple-outputs","native-monitor-raster"]);
export const MONITOR_ASSETS=Object.freeze(["worldMap","deskMonitors"]);
export const MONITOR_MAX_TARGET_COMMANDS=128;
const freeze=Object.freeze;
const smooth=x=>{const p=Math.max(0,Math.min(1,x));return p*p*(3-2*p)};
const cyan="#52efff",ice="#d5faff",pink="#ff819d";
const identity=freeze([514/771,0,0,191/287,0,0]);
const chartMatrix=freeze([identity[0],-.31*identity[3],0,identity[3],78*identity[0],212*identity[3]]);
const addTranslation=(m,x,y)=>[m[0],m[1],m[2],m[3],m[4]+m[0]*x+m[2]*y,m[5]+m[1]*x+m[3]*y];
function quad(m,b){return freeze(rectQuad(b).map((v,i,q)=>i%2===0?m[0]*v+m[2]*q[i+1]+m[4]:m[1]*q[i-1]+m[3]*v+m[5]));}
function rect(out,m,x,y,w,h,color,alpha=1){
 const box=freeze([x,y,w,h]);
 const grad=typeof color==="object"?color:null;
 out.push(freeze({kind:"shape",shape:grad?"linear":"rect",rect:box,radius:0,stroke:0,matrix:freeze(m),quad:quad(m,[x-1,y-1,w+2,h+2]),color:grad?null:color,alpha,gradient:grad,clip:null}));
}
function clipRect(out,m,box){
 const q=quad(m,box);
 const corners=freeze([[q[0],q[1]],[q[2],q[3]],[q[6],q[7]],[q[4],q[5]]].map(freeze));
 out.push(freeze({kind:"clip-push",scope:freeze({intersection:freeze([corners])})}));
}
const pop=out=>out.push(freeze({kind:"clip-pop"}));
const gradient=(a,b,c,d)=>freeze({start:freeze([0,a]),end:freeze([0,b]),stops:freeze([freeze([0,c]),freeze([1,d])])});
const chartBG=gradient(-94,0,"#314d79","#23608a"),chartFill=gradient(-85,0,"#65fcff","#26bfe7");
function chart(out,t,response){
 const m=chartMatrix;
 clipRect(out,m,[0,-94,112,97]);
 rect(out,m,0,-94,112,97,chartBG);
 for(let y=-80;y<0;y+=20)rect(out,m,0,y,112,1,"#85edff35");
 for(let i=0;i<12;i++){
  const h=44+19*Math.sin(1.65*t-i*.76)+12*Math.sin(2.7*t+i*2.3)+8*Math.cos(t+i)+response*(7+3*Math.cos(i));
  rect(out,m,3+i*9,-h-1,9,h+1,"#3bdaff36");
  rect(out,m,4+i*9,-h,7,h,chartFill);rect(out,m,4+i*9,-h,7,3,cyan);
 }
 pop(out);
}
const lines=[[0,18,46],[8,27,14,25],[8,10,38],[16,18,29,14],[8,9],[0,32,12],[8,16,48],[16,23,16,11],[16,35],[8,7],[0,13,61],[0,24,11,24]];
function terminal(out,t,response){
 const m=identity;
 clipRect(out,m,[311,39,122,120]);
 rect(out,m,311,39,122,120,"#304d76");
 const step=t/1.34,line=Math.floor(step),fraction=step-line,shift=9*smooth((fraction-.72)/.28);
 for(let row=0;row<12;row++){
  const n=line+row,[indent,...parts]=lines[n%lines.length];
  let x=315+indent,y=46+row*9-shift;
  let budget=row===11?Math.floor(smooth(fraction/.70)*parts.reduce((a,b)=>a+b,0)):Infinity;
  for(let j=0;j<parts.length;j++){
   const w=Math.min(parts[j],budget);if(w<=0)break;
   rect(out,m,x,y,w,4,[cyan,ice,"#99bddf",pink,ice][(n+2*j)%5]);x+=w+4;budget-=w;
  }
  if(row===11&&(response>.08||Math.floor(t*2.5)%2===0))rect(out,m,x,y-2,5,8,ice,1-.5*smooth((fraction-.72)/.28));
 }
 if(response>.06)rect(out,m,312,40,120,2,cyan,response*.33);
 pop(out);
}
function mascot(out,t,activation){
 const m=identity,dy=3.2*Math.sin(t*2.1),animated=freeze(addTranslation(m,0,dy)),spriteBox=freeze([562,64,121,113]);
 clipRect(out,m,[562,57,121,126]);rect(out,m,562,57,121,126,"#304b73");
 out.push(freeze({key:"deskMonitors",source:spriteBox,quad:quad(animated,spriteBox),alpha:1,parentLocal:null}));
 if(t%4.9<.17||t%7.3<.12){
  for(const [x,y] of [[596,116],[632,122]]){
   rect(out,animated,x-8,y-10,17,20,"#e2f7ff");rect(out,animated,x-7,y+2,14,4,"#153c5b");
  }
 }
 const elapsed=t-activation,p=elapsed<1?elapsed*.40:(t%5.4)/5.4;
 if(p<.42){
  const heart=freeze(addTranslation(m,666,91-p*82)),a=Math.min(1,p*20,(.42-p)*12);
  rect(out,heart,0,0,6,4,pink,a);rect(out,heart,10,0,6,4,pink,a);rect(out,heart,0,4,16,5,pink,a);
  rect(out,heart,3,9,10,3,pink,a);rect(out,heart,6,12,4,3,pink,a);
 }
 pop(out);
}
export function monitorTargetCommands(t,activation=-10){
 if(!Number.isFinite(t)||t<0||!Number.isFinite(activation)||activation>t)throw Error("Invalid native monitor pose");
 const age=Math.max(0,t-activation),response=age<1.4?smooth(age/.16)*(1-smooth((age-.16)/1.24)):0;
 const out=[];chart(out,t,response);terminal(out,t,response);mascot(out,t,activation);
 if(out.length>MONITOR_MAX_TARGET_COMMANDS)throw Error("Native monitor target command capacity");
 return freeze(out);
}
const outputBoxes=freeze(monitorRegions.map(([x,y,w,h])=>freeze([monitorBox[0]+x*monitorBox[2]/MONITOR_SIZE[0],monitorBox[1]+y*monitorBox[3]/MONITOR_SIZE[1],w*monitorBox[2]/MONITOR_SIZE[0],h*monitorBox[3]/MONITOR_SIZE[1]])));
function targetOutputs(commands,revision,rasterPose=null){
 return freeze(monitorRegions.map((source,i)=>freeze({
  kind:"native-target-group",key:MONITOR_TARGET,revision,size:MONITOR_SIZE,width:MONITOR_SIZE[0],height:MONITOR_SIZE[1],stencil:!rasterPose,commands,...(rasterPose?{rasterPose}:{}),
  source,quad:freeze(rectQuad(outputBoxes[i])),alpha:1,parentLocal:null,painterSlot:MONITOR_SLOT
 })));
}
// Original c75 controller cadence: force first/activation/reduced transition,
// then sample changed floor(t*15) at actual shared time (not rounded phase).
export function createMonitorNativeController(map,{capabilities,textureSizes,raster=false}={}){
 if(!map?.monitorMotion||JSON.stringify(textureSizes?.deskMonitors)!==JSON.stringify(MONITOR_SOURCE_SIZE))throw Error("Missing exact c75 monitor texture/map");
 const caps=new Set(capabilities);for(const k of raster?MONITOR_RASTER_CAPABILITIES:MONITOR_CAPABILITIES)if(!caps.has(k))throw Error("HOLD missing monitor native capability "+k);
 let activation=-10,revision=0,lastStill=null,lastKey=null,force=true,latest=null,lastTime=null;
 function update(clock){
  if(clock.visible!==true)throw Error("Hidden native monitor update");
  const t=clock.t,still=clock.reduced;if(!Number.isFinite(t)||t<0||lastTime!==null&&t<lastTime)throw Error("Invalid native monitor clock");
  lastTime=t;const key=Math.floor(t*15),changed=force||lastStill!==still||(!still&&lastKey!==key);
  if(!changed)return latest;
  lastStill=still;lastKey=key;force=false;
  if(still){latest=freeze({commands:freeze([]),inactive:"original-reduced-monitor-static"});return latest;}
  latest=freeze({commands:raster?targetOutputs(freeze([]),++revision,freeze({t,activation})):targetOutputs(monitorTargetCommands(t,activation),++revision)});return latest;
 }
 function activate(t,still){if(still)return false;if(!Number.isFinite(t)||lastTime!==null&&t<lastTime)throw Error("Invalid monitor activation clock");activation=t;force=true;return true;}
 return {update,activate,hit:(x,y)=>monitorHit(x,y),snapshot:()=>freeze({revision,activation,still:lastStill,latest})};
}
// Plug into native-world-runtime: all author work occurs in initialize/advance,
// never draw. Registry owns the exact verified source texture; target owner
// must render once/revision and sample three crops, no per-crop redraw.
export function nativeMonitorBindings(owner="desk-monitor",{raster=false}={}){
 return freeze({effect:freeze({owner,requires:raster?MONITOR_RASTER_CAPABILITIES:MONITOR_CAPABILITIES,assetKeys:MONITOR_ASSETS,maxCommands:raster?3:MONITOR_MAX_TARGET_COMMANDS+3}),route:freeze({owner,assetKeys:freeze(["worldMap"])})});
}
// Scoped diagnostic authority: only the literal original room producer can
// publish its current exact row. The observer wrapper preserves advance
// identity; a copied descriptor or a different room's row isn't authority.
const currentMonitorRooms=new WeakMap();
export function currentOriginalMonitorRow(room,row,revision){
 const r=currentMonitorRooms.get(room?.advance);
 return !!r&&r.row===row&&r.revision===revision;
}
export function createMonitorRoomOwner({map,assets,capabilities,raster=false,privateActorFrameSourceOnly=false}){
 const actor=createMonitorNativeController(map,{capabilities,textureSizes:assets.textureSizes,raster});
 let latest=null,reduced=false;
 const advance=({clock})=>{if(privateActorFrameSourceOnly)currentMonitorRooms.delete(advance);latest=actor.update(clock);reduced=clock.reduced;if(privateActorFrameSourceOnly)currentMonitorRooms.set(advance,{row:latest,revision:clock.revision});};
 return {initialize:advance,advance,wantsFrame:()=>!reduced,
  snapshot:()=>{const {revision,activation,still}=actor.snapshot();return freeze({slots:freeze({[MONITOR_SLOT]:latest}),revision,activation,still});},
  hit:(route,p)=>route==="monitor"&&actor.hit(...p.point)?"desk-monitors":null,
  activate:(route,target,p,{clock})=>{const acted=route==="monitor"&&target==="desk-monitors"&&actor.activate(clock.t,clock.reduced);if(acted&&privateActorFrameSourceOnly)currentMonitorRooms.delete(advance);return acted;},...(privateActorFrameSourceOnly?{dispose(){currentMonitorRooms.delete(advance);}}:{})
 };
}
