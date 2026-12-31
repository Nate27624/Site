// Exact renderer-neutral source vector operations. Not a Canvas raster bridge.
// Unknown shape/path/gradient/text capabilities fail closed at the GPU backend.
import {parseNativeClipPath} from "./native-shelf-clip.js";
const ID=[1,0,0,1,0,0],finite=a=>Array.isArray(a)&&a.every(Number.isFinite);
const project=(m,[x,y])=>[m[0]*x+m[2]*y+m[4],m[1]*x+m[3]*y+m[5]];
const quad=([x,y,w,h])=>[x,y,x+w,y,x,y+h,x+w,y+h];
export function createNativePath(d){
 const ops=[];
 if(d!==undefined){if(typeof d!=="string"||!d)throw Error("Invalid original SVG path");return Object.freeze({svg:d})}
 function emit(kind,a,n){if(a.length!==n||!finite(a))throw Error("Invalid native path operation "+kind);ops.push({kind,args:a})}
 return {ops,moveTo(...a){emit("moveTo",a,2)},lineTo(...a){emit("lineTo",a,2)},quadraticCurveTo(...a){emit("quadraticCurveTo",a,4)},bezierCurveTo(...a){emit("bezierCurveTo",a,6)},closePath(){emit("closePath",[],0)},rect(...a){emit("rect",a,4)}};
}
function snapshotPath(p){if(p?.svg)return {svg:p.svg};if(p?.ops?.length)return {ops:p.ops.map(q=>({kind:q.kind,args:q.args.slice()})),implicit:!!p.implicit};throw Error("Empty original authored path")}
function clipSegments(p,m){
 if(!p.svg)throw Error("HOLD dynamic native clip path not supported");
 return parseNativeClipPath(p.svg).map(loop=>loop.map(q=>({kind:q.kind,from:project(m,q.from),to:project(m,q.to),...(q.control?{control:project(m,q.control)}:{})})));
}
export function createNativeVectorRecorder({origin=[0,0]}={}){
 if(!finite(origin)||origin.length!==2)throw Error("Invalid vector origin");
 let state,stack,path,out;
 const reset=()=>{state={m:[1,0,0,1,-origin[0],-origin[1]],alpha:1,fillStyle:"#000000",strokeStyle:"#000000",lineWidth:1,lineCap:"round",lineJoin:"round",font:"10px sans-serif",textAlign:"start",textBaseline:"alphabetic",clipDepth:0};stack=[];path=null;out=[]};
 reset();
 const m=()=>state.m;
 const mul=([a,b,c,d,e,f])=>{const[A,B,C,D,E,F]=m();state.m=[A*a+C*b,B*a+D*b,A*c+C*d,B*c+D*d,A*e+C*f+E,B*e+D*f+F]};
 const gradient=(type,data)=>({type,...data,stops:[],addColorStop(at,color){if(!Number.isFinite(at)||at<0||at>1||typeof color!=="string")throw Error("Invalid native gradient stop");this.stops.push([at,color])}});
 function snapshotGradient(c){const {addColorStop,...g}=c;return {...g,stops:c.stops.map(x=>x.slice())}}
 function paint(p,stroke=false){
  if(!p)throw Error("Empty native vector path");
  const c=stroke?state.strokeStyle:state.fillStyle,w=stroke?state.lineWidth:0,alpha=state.alpha,
   style={alpha,lineWidth:w,lineCap:state.lineCap,lineJoin:state.lineJoin},matrix=m().slice(),grad=typeof c==="object"?snapshotGradient(c):null;
  if(p.shape==="ellipse"||p.shape==="rect"){
   const [x,y,a,b]=p.rect,margin=w/2+1,q=quad([x-margin,y-margin,a+2*margin,b+2*margin]),dst=[];
   for(let i=0;i<8;i+=2)dst.push(...project(m(),q.slice(i,i+2)));
   if(grad)out.push({kind:"native-gradient-shape",shape:p.shape,rect:p.rect.slice(),matrix,quad:dst,gradient:grad,stroke:w,alpha});
   else out.push({kind:"shape",shape:p.shape,rect:p.rect.slice(),radius:0,matrix,quad:dst,color:c,stroke:w,alpha,gradient:null,clip:null});
  }else{
   const native=snapshotPath(p);
   // Preserve literal curves and font-independent vector paths. No guessed
   // triangulation or replacing cubic flames with unrelated rectangles.
   out.push({kind:"native-vector-path",matrix,...native,paint:stroke?"stroke":"fill",rule:"nonzero",color:grad?null:c,gradient:grad,...style});
  }
 }
 const implicitPath=()=>Object.assign(createNativePath(),{implicit:true});
 const g={save(){stack.push({...state,m:m().slice()})},restore(){if(!stack.length)throw Error("Unbalanced vector restore");const prior=stack.pop();while(state.clipDepth>prior.clipDepth){out.push({kind:"clip-pop"});state.clipDepth--}state=prior},
  translate(x,y){mul([1,0,0,1,x,y])},scale(x,y){mul([x,0,0,y,0,0])},rotate(a){mul([Math.cos(a),Math.sin(a),-Math.sin(a),Math.cos(a),0,0])},
  transform(...a){if(a.length!==6||!finite(a))throw Error("Invalid affine");mul(a)},
  beginPath(){path=implicitPath()},moveTo(...a){path??=implicitPath();path.moveTo(...a)},lineTo(...a){path??=implicitPath();if(!path.ops.length)path.moveTo(...a);else path.lineTo(...a)},quadraticCurveTo(...a){path??=implicitPath();path.quadraticCurveTo(...a)},bezierCurveTo(...a){path??=implicitPath();path.bezierCurveTo(...a)},closePath(){path?.closePath()},
  ellipse(x,y,rx,ry,a,s,e){if(path?.ops?.length||a!==0||s!==0||Math.abs(e-Math.PI*2)>1e-9||rx<=0||ry<=0)throw Error("Unexpected original ellipse");path={shape:"ellipse",rect:[x-rx,y-ry,rx*2,ry*2]}},
  rect(x,y,w,h){if(path?.ops?.length||w<=0||h<=0)throw Error("Unexpected original rect");path={shape:"rect",rect:[x,y,w,h]}},
  fill(p=path){paint(p)},stroke(p=path){paint(p,true)},fillRect(x,y,w,h){if(!finite([x,y,w,h])||w<0||h<0)throw Error("Invalid native rect");if(w&&h)paint({shape:"rect",rect:[x,y,w,h]})},
  clip(p=path){const s=snapshotPath(p);out.push({kind:"clip-push",scope:{paths:[{op:"intersect",rule:"nonzero",segments:clipSegments(s,m())}]},sourceClip:{...s,matrix:m().slice()}});state.clipDepth++},
  createLinearGradient(x,y,u,v){return gradient("linear",{start:[x,y],end:[u,v]})},
  createRadialGradient(x,y,r0,u,v,r){if(x!==u||y!==v||r0!==0||r<=0)throw Error("Unsupported native radial domain");return gradient("radial",{x,y,r})},
  fillText(text,x,y){if(typeof text!=="string"||!finite([x,y])||typeof state.fillStyle!=="string")throw Error("Unexpected native text");out.push({kind:"native-text",text,x,y,matrix:m().slice(),font:state.font,textAlign:state.textAlign,textBaseline:state.textBaseline,color:state.fillStyle,alpha:state.alpha})},
  finish(){if(stack.length||state.clipDepth)throw Error("Unbalanced vector source scope");const a=out;reset();return a}
 };
 for(const k of ["fillStyle","strokeStyle","lineWidth","lineCap","lineJoin","font","textAlign","textBaseline"])Object.defineProperty(g,k,{get:()=>state[k],set:v=>{state[k]=v}});
 Object.defineProperty(g,"globalAlpha",{get:()=>state.alpha,set:v=>{if(!Number.isFinite(v)||v<0||v>1)throw Error("Invalid source alpha");state.alpha=v}});
 return g;
}
export function nativeVectorRequirements(commands){
 const r=new Set();
 for(const c of commands){
  if(c.kind==="shape")r.add("shape");
  else if(c.kind==="clip-push"||c.kind==="clip-pop")r.add("native-ordered-compound-stencil");
  else if(c.kind==="native-text")r.add("native-authored-text");
  else if(c.kind==="native-gradient-shape")r.add("native-"+c.gradient.type+"-"+c.shape+"-"+c.gradient.stops.length+"-stop");
  else if(c.kind==="native-vector-path"){r.add(c.svg?"native-svg-path-"+c.paint:"native-dynamic-path-"+c.paint);if(c.gradient)r.add("native-gradient-path-"+c.gradient.stops.length+"-stop")}
  else throw Error("Unexpected native vector command");
 }return [...r];
}
