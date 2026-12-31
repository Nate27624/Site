// Portable native-vector command witness. No Canvas in recording. Sprite
// commands still come from the exact shared GPU sprite recorder. These extra
// opcodes require GPU tessellation/stencil or an equivalent vector backend;
// no software-raster upload fallback is permitted in interactive rendering.
import {createSpriteRecorder} from "./gpu-command-stream.js";
const ident=()=>[1,0,0,1,0,0];
const mul=([A,B,C,D,E,F],[a,b,c,d,e,f])=>[A*a+C*b,B*a+D*b,A*c+C*d,B*c+D*d,A*e+C*f+E,B*e+D*f+F]; // exact affine, including shear
const clone=x=>JSON.parse(JSON.stringify(x));
const eq=(a,b)=>a.every((v,i)=>v===b[i]);
export class NativePath {
 constructor(svg=""){if(typeof svg!=="string")throw Error("Unsupported path inheritance");this.svg=svg;this.ops=[];}
}
export function createNativeVectorRecorder(tokens){
 const sprite=createSpriteRecorder(tokens),commands=[],stack=[],stateEvents=[];let gradientSeq=0;
 let m=ident(),alpha=1,fillStyle="#000000",strokeStyle="#000000",lineWidth=1,lineCap="butt",lineJoin="miter",clips=[],current=null;
 const op=(name,p)=>{if(!current)current={matrix:m.slice(),ops:[]};if(!eq(current.matrix,m))throw Error("Mixed-transform path not ported");current.ops.push([name,...p]);};
 const path=p=>{if(p===undefined){if(!current)throw Error("Empty path");return clone(current);}if(!(p instanceof NativePath))throw Error("Opaque native Path2D; inject NativePath in library source");return {matrix:m.slice(),svg:p.svg,ops:clone(p.ops)};};
 const color=x=>typeof x==="string"?x:clone(x);
 const emit=(kind,p,style)=>commands.push({kind:"nativeVector",op:kind,path:p,paint:color(style),matrix:m.slice(),alpha,lineWidth,lineCap,lineJoin,clips:clone(clips)});
 const gradient=(kind,coords)=>({kind,coords,stops:[],createdMatrix:m.slice(),addColorStop(at,clr){this.stops.push([at,clr]);}});
 const api={
  save(){stack.push({m:m.slice(),alpha,fillStyle,strokeStyle,lineWidth,lineCap,lineJoin,clips:clips.slice()});},
  restore(){if(!stack.length)throw Error("Unbalanced native restore");({m,alpha,fillStyle,strokeStyle,lineWidth,lineCap,lineJoin,clips}=stack.pop());},
  translate(x,y){m=mul(m,[1,0,0,1,x,y]);},scale(x,y){m=mul(m,[x,0,0,y,0,0]);},rotate(a){m=mul(m,[Math.cos(a),Math.sin(a),-Math.sin(a),Math.cos(a),0,0]);},transform(...p){m=mul(m,p);},
  get globalAlpha(){return alpha;},set globalAlpha(v){if(Number.isFinite(v)&&v>=0&&v<=1)alpha=v;},
  get fillStyle(){return fillStyle;},set fillStyle(v){fillStyle=v;},get strokeStyle(){return strokeStyle;},set strokeStyle(v){strokeStyle=v;},
  get lineWidth(){return lineWidth;},set lineWidth(v){if(Number.isFinite(v)&&v>0)lineWidth=v;},
  get lineCap(){return lineCap;},set lineCap(v){lineCap=v;},get lineJoin(){return lineJoin;},set lineJoin(v){lineJoin=v;},
  beginPath(){current={matrix:m.slice(),ops:[]};},moveTo(...p){op("moveTo",p);},lineTo(...p){op("lineTo",p);},closePath(){op("closePath",[]);},rect(...p){op("rect",p);},ellipse(...p){op("ellipse",p);},arc(...p){op("arc",p);},roundRect(...p){op("roundRect",p);},
  fill(p){emit("fill",path(p),fillStyle);},stroke(p){emit("stroke",path(p),strokeStyle);},
  clip(p,rule="nonzero"){if(typeof p==="string"){rule=p;p=undefined;}clips=[...clips,{...path(p),rule}];},
  fillRect(...p){emit("fillRect",{matrix:m.slice(),ops:[["rect",...p]]},fillStyle);},
  createLinearGradient(...p){return gradient("linear",p);},createRadialGradient(...p){return gradient("radial",p);},
  drawImage(im,...p){
   sprite.save();sprite.transform(...m);sprite.globalAlpha=alpha;sprite.drawImage(im,...p);sprite.restore();
   const [command]=sprite.finish();commands.push({...command,nativeAffine:m.slice(),nativeArgs:p.slice(),nativeClips:clone(clips)});
  },
  finish(){if(stack.length)throw Error("Unbalanced native state");const r=commands.splice(0);m=ident();alpha=1;clips=[];return r;}
 };
 // Ordered state stream preserves the original save/clip scopes exactly.
 // GPU may flatten only after parity proves intersecting edge coverage.
 const encode=v=>v instanceof NativePath?{nativePath:v.svg,ops:clone(v.ops)}:v?.key&&tokens[v.key]===v?{texture:v.key}:v?.gradientId!==undefined?{gradient:v.gradientId}:v;
 return new Proxy(api,{
  get(target,key){
   const f=target[key];if(typeof f!=="function")return f;
   if(key==="finish")return ()=>{const out=f();out.stateEvents=stateEvents.splice(0);return out;};
   if(key==="createLinearGradient"||key==="createRadialGradient")return (...args)=>{
    const grad=f(...args),id=gradientSeq++;grad.gradientId=id;stateEvents.push(["gradient",id,key,...args]);const add=grad.addColorStop.bind(grad);
    grad.addColorStop=(...p)=>{stateEvents.push(["stop",id,...p]);add(...p);};return grad;
   };
   return (...args)=>{stateEvents.push(["call",key,...args.map(encode)]);return f(...args);};
  },
  set(target,key,value){if(!(key in target))throw Error("Unsupported native state "+String(key));stateEvents.push(["set",key,encode(value)]);target[key]=value;return true;}
 });
}
export const NATIVE_VECTOR_OPS=Object.freeze(["stroke-polyline","polygon-fill","radial-gradient","round-stroke-polyline","source-path-fill","source-path-clip","linear-gradient"]);
