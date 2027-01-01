// Continuous original vector paint, owned by the native pond frame.
// No Canvas2D raster bridge or independent clock.
import {drawPondFrogFlight} from "../../src/rooms/pond/frog.js";
import {worldPaintHelpers} from "./paint-helpers.js";
import {createNativePath,createNativeVectorRecorder} from "./native-vector-recorder.js";
import {parseNativeClipPath} from "./native-shelf-clip.js";
import {packCompoundClip} from "./gpu-native-stencil-scopes.js";
import {validateScopedCommands} from "./gpu-scoped-command-pass.js";
const F=Object.freeze,need=(x,m)=>{if(!x)throw Error("HOLD frog source: "+m);};
const eq=(a,b)=>JSON.stringify(a)===JSON.stringify(b),finite=a=>Array.isArray(a)&&a.every(Number.isFinite);
export const FROG_BOX=F([349,526,110,85]);
export const FROG_SOURCE_CAP='native-frog-vector-trial';
export const FROG_SOURCE_SLOTS=F(['effect:frog','effect:frog-flight','effect:frog-splash']);
const point=(m,[x,y])=>[m[0]*x+m[2]*y+m[4],m[1]*x+m[3]*y+m[5]];
const outlineEdges=p=>p.map((v,i)=>({kind:"line",from:v,to:p[(i+1)%p.length]}));
function bounds(p){const xs=p.map(q=>q[0]),ys=p.map(q=>q[1]);const l=Math.min(...xs),t=Math.min(...ys);return [l,t,Math.max(...xs)-l,Math.max(...ys)-t];}
function quad(m,[x,y,w,h]){return [[x,y],[x+w,y],[x,y+h],[x+w,y+h]].flatMap(p=>point(m,p));}
// The sole original frog polyline has the default Canvas butt cap and
// miter join (world.js explicitly sets round for turtle, not frog).
// Same local stroke outline before its anisotropic/rotated affine.
export function frogButtMiterOutline(points,width){
 need(points.length===3&&points.every(p=>finite(p)&&p.length===2)&&Number.isFinite(width)&&width>0,"invalid line stroke");
 const normal=(a,b)=>{const dx=b[0]-a[0],dy=b[1]-a[1],len=Math.hypot(dx,dy);need(len>0,"zero stroke segment");return [-dy/len,dx/len];};
 const [a,b,c]=points,n=normal(a,b),q=normal(b,c),den=1+n[0]*q[0]+n[1]*q[1];
 need(den>0&&Math.hypot(n[0]+q[0],n[1]+q[1])/den<=10,"miter limit requires different join");
 const r=width/2,z=[(n[0]+q[0])/den,(n[1]+q[1])/den],off=(p,v,sign)=>[p[0]+sign*r*v[0],p[1]+sign*r*v[1]];
 return [off(a,n,1),off(b,z,1),off(c,q,1),off(c,q,-1),off(b,z,-1),off(a,n,-1)];
}
function polygon(c){
 let p;
 if(c.paint==="fill"){
  need(c.svg&&c.rule==="nonzero","unsupported original frog fill");
  const loops=parseNativeClipPath(c.svg);need(loops.length===1&&loops[0].length>=3&&loops[0].every(e=>e.kind==="line"),"curve, open or compound fill");
  p=loops[0].map(e=>e.from);
 }else{
  need(c.paint==="stroke"&&!c.svg&&c.lineCap==="butt"&&c.lineJoin==="miter"&&c.lineWidth===.6&&!c.gradient&&c.ops.length===3&&c.ops.every((q,i)=>q.kind===(i===0?"moveTo":"lineTo")),"unqualified original line style");
  p=frogButtMiterOutline(c.ops.map(q=>q.args),c.lineWidth);
 }
 need(finite(c.matrix)&&c.matrix.length===6&&Number.isFinite(c.alpha)&&c.alpha>=0&&c.alpha<=1,"invalid paint transform");
 const rect=bounds(p),[x,y,w,h]=rect;need(w>0&&h>0,"empty polygon");
 const scope={paths:[{op:"intersect",rule:"nonzero",segments:[outlineEdges(p.map(v=>point(c.matrix,v)))]}]};packCompoundClip(scope);
 const g=c.gradient;need(!g||g.type==="linear"&&[2,3].includes(g.stops.length)&&g.stops[0][0]===0&&g.stops.at(-1)[0]===1&&finite(g.start)&&finite(g.end),"unsupported original gradient");
 const cmd={kind:"shape",shape:g?"linear":"rect",rect,radius:0,matrix:c.matrix.slice(),quad:quad(c.matrix,[x-1,y-1,w+2,h+2]),color:g?null:c.color,stroke:0,alpha:c.alpha,gradient:g?{start:g.start.slice(),end:g.end.slice(),stops:g.stops.map(v=>v.slice())}:null,clip:null};
 return [{kind:"clip-push",scope},cmd,{kind:"clip-pop"}];
}
function deep(x){if(x&&typeof x==="object"&&!Object.isFrozen(x)){for(const v of Object.values(x))deep(v);F(x);}return x;}
export function recordFrogFlight(phase,box=FROG_BOX,local=false){
 need(Number.isFinite(phase)&&phase>=0&&phase<=1.28&&eq(box,FROG_BOX),"unknown phase/box");
 const g=createNativeVectorRecorder();g.lineCap="butt";g.lineJoin="miter";
 // The original paintInBox establishes the same world clip and affine;
 // capture its rectangular clip separately because recorder only admits SVG clips.
 g.save();if(local)g.scale(2,2);else g.translate(box[0],box[1]);
 try{drawPondFrogFlight(g,phase,{...worldPaintHelpers(g),Path:createNativePath});}finally{g.restore();}
 return deep(g.finish());
}
export function compileFrogFlightSource(phase,box=FROG_BOX,local=false){
 const original=recordFrogFlight(phase,box,local);if(!original.length)return deep({original,commands:[]});
 const commands=[{kind:"clip-push",scope:{rect:local?[0,0,220,170]:box.slice()}}];
 for(const c of original){
  if(c.kind==="native-vector-path")commands.push(...polygon(c));
  else {need(c.kind==="shape"&&["rect","ellipse"].includes(c.shape)&&finite(c.quad)&&finite(c.matrix),"unsupported frog source primitive");commands.push(c);}
 }
 commands.push({kind:"clip-pop"});need(commands.length<=40&&commands.filter(c=>c.kind==='clip-push'&&c.scope.paths).length<=7,'frog command/path cap');validateScopedCommands(commands,{maxDepth:2});return deep({original,commands});
}
// The opt-in pond owner supplies the already advanced actor.
export function frogSourceSlots(map,actors){
 need(eq(map.boxes["frog-flight"],FROG_BOX)&&eq(map.boxes["frog-splash"],FROG_BOX),"changed original frog boxes");
 const table=map.painterBands.table,house=map.painterBands.house,at=(rows,k)=>rows.findIndex(x=>x.effect===k);
 need(at(table,"frog")>=0&&at(table,"frog-flight")===at(table,"frog")+1&&at(house,"frog-splash")===at(house,"water-crest")+1,"changed original frog painter order");
 const f=actors?.frog;need(f&&["perched","jumping","water"].includes(f.state),"invalid original frog state");
 const active=f.active===true;need(active?Number.isFinite(f.phase)&&f.phase>=0&&f.phase<1.28&&f.state===(f.phase<.7?"jumping":"water"):f.phase===null&&f.state!=="jumping","inconsistent source phase");
 const local=active?compileFrogFlightSource(f.phase,FROG_BOX,true).commands:[];
 // Same 2x logical source as the original DOM plane. No pixels cross the CPU.
 const commands=local.length?[{kind:"native-target-group",key:"frog-vector",size:[220,170],
   revision:f.phase,commands:local,source:[0,0,220,170],alpha:1,
   quad:[349,526,459,526,349,611,459,611]}]:[],high=active&&f.phase<.7;
 return deep({frog:f.state==="perched"?"frogPerched":"frogRock",flight:high?commands:[],splash:active&&!high?commands:[],rasterQualified:false});
}
