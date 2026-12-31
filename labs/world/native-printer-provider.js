// Original printer source commands into a retained GPU-local target. No pixel
// raster at runtime. Explicit unsupported path/gradient descriptors HOLD until
// common native vector capabilities or exact authored immutable atlas exist.
import {registerWorkshopPrinter} from "../../src/rooms/workshop/workshop-printer-view.js";
import {worldPaintHelpers} from "./paint-helpers.js";
import {paintRadialHalo} from "../../src/engine/render/radial-light.js";
import {spriteHit} from "./sprite-hit.js";
import {parseNativeClipPath} from "./native-shelf-clip.js";
export const PRINTER_LAYER_COUNTS=Object.freeze([32,36,25,33,35,35]);
export const PRINTER_LAYER_ATLAS_SPEC=Object.freeze({key:"printer-layer-atlas",width:504,height:448,cell:Object.freeze([36,32]),count:196,columns:14});
export function printerLayerCell(index,layer){
 if(!Number.isInteger(index)||index<0||index>=PRINTER_LAYER_COUNTS.length||!Number.isInteger(layer)||layer<1||layer>PRINTER_LAYER_COUNTS[index])throw Error("Invalid original printer discrete layer");
 const n=PRINTER_LAYER_COUNTS.slice(0,index).reduce((a,b)=>a+b,0)+layer-1;
 return [n%14*36,Math.floor(n/14)*32,36,32];
}
const SOURCE=[340,69,106,148],BOX=[974.984375,577,81,105],NATIVE_MASK=[81,105];
const same=(a,b)=>JSON.stringify(a)===JSON.stringify(b);
export const PRINTER_TARGET_SPEC=Object.freeze({width:106,height:148,stencil:true});
const quad=([x,y,w,h])=>[x,y,x+w,y,x,y+h,x+w,y+h];
const project=(m,[x,y])=>[m[0]*x+m[2]*y+m[4],m[1]*x+m[3]*y+m[5]];
export const sourcePathFactory=d=>Object.freeze({d,segments:parseNativeClipPath(d)});
function mapSegments(segments,m){return segments.map(loop=>loop.map(q=>({kind:q.kind,from:project(m,q.from),to:project(m,q.to),...(q.control?{control:project(m,q.control)}:{})})))}
function sourceRectPath([x,y,w,h]){
 return [[{kind:"line",from:[x,y],to:[x+w,y]},{kind:"line",from:[x+w,y],to:[x+w,y+h]},{kind:"line",from:[x+w,y+h],to:[x,y+h]},{kind:"line",from:[x,y+h],to:[x,y]}]];
}
export function createPrinterVectorRecorder(){
 let state,stack,path,out;
 const reset=()=>{state={m:[1,0,0,1,-SOURCE[0],-SOURCE[1]],alpha:1,fillStyle:"#000000",strokeStyle:"#000000",lineWidth:1,lineCap:"round",lineJoin:"round",clipDepth:0};stack=[];path=null;out=[]};
 reset();
 const m=()=>state.m;
 const mul=([a,b,c,d,e,f])=>{const[A,B,C,D,E,F]=m();state.m=[A*a+C*b,B*a+D*b,A*c+C*d,B*c+D*d,A*e+C*f+E,B*e+D*f+F]};
 const gradient=(type,data)=>({type,...data,stops:[],addColorStop(at,color){this.stops.push([at,color])}});
 function paint(path,stroke=false){
  if(!path)throw Error("Missing native printer path");
  const color=stroke?state.strokeStyle:state.fillStyle,strokeWidth=stroke?state.lineWidth:0,alpha=state.alpha,
    style={alpha,lineWidth:strokeWidth,lineCap:state.lineCap,lineJoin:state.lineJoin};
  if(path.kind==="ellipse"||path.kind==="rect"){
   const [x,y,w,h]=path.rect,margin=strokeWidth/2+1;
   const q=quad([x-margin,y-margin,w+2*margin,h+2*margin]),dst=[];
   for(let i=0;i<8;i+=2)dst.push(...project(m(),q.slice(i,i+2)));
   if(typeof color==="string")out.push({kind:"shape",shape:path.kind,rect:path.rect.slice(),radius:0,matrix:m().slice(),quad:dst,color,stroke:strokeWidth,alpha,gradient:null,clip:null});
   else{
    const g={...color,stops:color.stops.map(x=>x.slice())};delete g.addColorStop;
    // Preserve exact gradient domain and authored ellipse/rectangle. Existing
    // shared radial uses only 3-stop rectangle; do not coerce 2-stop or ellipse.
    out.push({kind:"native-gradient-shape",shape:path.kind,rect:path.rect.slice(),matrix:m().slice(),quad:dst,gradient:g,stroke:strokeWidth,alpha});
   }
  }else if(path.kind==="polyline"){
   if(!stroke||typeof color!=="string")throw Error("Unsupported native open printer path");
   out.push({kind:"native-polyline",matrix:m().slice(),points:path.points.flat(),style:{stroke:color,width:strokeWidth,alpha,lineCap:state.lineCap,lineJoin:state.lineJoin}});
  }else if(path.d){
   if(typeof color!=="string")throw Error("Unexpected printer SVG gradient");
   out.push({kind:"native-vector-path",matrix:m().slice(),svg:path.d,segments:path.segments,paint:stroke?"stroke":"fill",rule:"nonzero",color,...style});
  }else throw Error("Unknown native printer path");
 }
 const g={
  save(){stack.push({...state,m:m().slice()})},
  restore(){if(!stack.length)throw Error("Unbalanced printer restore");const prior=stack.pop();while(state.clipDepth>prior.clipDepth){out.push({kind:"clip-pop"});state.clipDepth--}state=prior},
  translate(x,y){mul([1,0,0,1,x,y])},scale(x,y){mul([x,0,0,y,0,0])},rotate(a){mul([Math.cos(a),Math.sin(a),-Math.sin(a),Math.cos(a),0,0])},
  beginPath(){path=null},ellipse(x,y,rx,ry,a,s,e){if(path||a!==0||s!==0||Math.abs(e-Math.PI*2)>1e-9||rx<=0||ry<=0)throw Error("Unexpected native printer ellipse");path={kind:"ellipse",rect:[x-rx,y-ry,rx*2,ry*2]}},
  lineTo(x,y){if(!path)path={kind:"polyline",points:[]};if(path.kind!=="polyline")throw Error("Unexpected printer line");path.points.push([x,y])},
  rect(x,y,w,h){if(path||w<=0||h<=0)throw Error("Unexpected printer rect");path={kind:"rect",rect:[x,y,w,h]}},
  fill(p){paint(p??path)},stroke(p){paint(p??path,true)},fillRect(x,y,w,h){paint({kind:"rect",rect:[x,y,w,h]})},
  clip(p=path){const segments=p?.segments??(p?.kind==="rect"?sourceRectPath(p.rect):null);if(!segments)throw Error("Unexpected native printer clip");out.push({kind:"clip-push",scope:{paths:[{op:"intersect",rule:"nonzero",segments:mapSegments(segments,m())}]},sourceClip:{matrix:m().slice(),...(p.d?{svg:p.d}:{rect:p.rect.slice()})}});state.clipDepth++},
  createLinearGradient(x,y,u,v){return gradient("linear",{start:[x,y],end:[u,v]})},
  createRadialGradient(x,y,r0,u,v,r){if(x!==u||y!==v||r0!==0||r<=0)throw Error("Unsupported native printer radial domain");return gradient("radial",{x,y,r})},
  appendPreclippedModelLayer(index,layer){
   if(state.clipDepth)throw Error("Preclipped model must not be clipped twice");
   const q=quad([361,118,36,32]),dst=[];for(let i=0;i<8;i+=2)dst.push(...project(m(),q.slice(i,i+2)));
   out.push({kind:"sprite",key:PRINTER_LAYER_ATLAS_SPEC.key,source:printerLayerCell(index,layer),quad:dst,alpha:state.alpha,parentLocal:null});
  },
  finish(){if(stack.length||state.clipDepth)throw Error("Unbalanced native printer commands");const a=out;reset();return a}
 };
 for(const k of ["fillStyle","strokeStyle","lineWidth","lineCap","lineJoin"])Object.defineProperty(g,k,{get:()=>state[k],set:v=>{state[k]=v}});
 Object.defineProperty(g,"globalAlpha",{get:()=>state.alpha,set:v=>{if(!Number.isFinite(v)||v<0||v>1)throw Error("Invalid printer alpha");state.alpha=v}});
 return g;
}
export function printerRequirements(commands){
 const need=new Set(["native-target-group","native-target-local-stencil","native-ordered-compound-stencil"]);
 for(const c of commands){if(c.kind==="native-vector-path")need.add("native-svg-path-"+c.paint);
  else if(c.kind==="native-polyline")need.add("native-round-polyline");
  else if(c.kind==="native-gradient-shape")need.add("native-"+c.gradient.type+"-"+c.shape+"-"+c.gradient.stops.length+"-stop");
  else if(c.kind==="shape")need.add("shape");
  else if(c.kind==="sprite")need.add("sprite");
  else if(!["clip-push","clip-pop"].includes(c.kind))throw Error("Unexpected native printer descriptor");
 }return [...need];
}
// Same original control, job, storage and UI behavior; no new job on tab wake
// or an animation cycle. Owner must use exact c75 frontmost hit dispatch.
export function createNativePrinterProvider({map,mask,control,reduce,motion={checked:true},requestRepaint=()=>{},jobStorage=null,jobClock=null,layerAtlas=null}){
 if(!same(map?.boxes?.printer,BOX)||!same(map?.printerMask?.size,NATIVE_MASK)||map?.printerMask?.sha256!=="f46cdd05700f6f5652e62dc0fa3ec4ce49492e2477d8bea98027e9f9feba611a"||mask?.length!==81*105||!control)throw Error("Unpinned c75 printer");
 if(layerAtlas&&(!/^[0-9a-f]{64}$/.test(layerAtlas.sha256??"")||layerAtlas.width!==504||layerAtlas.height!==448||layerAtlas.sourceQualified!==true))throw Error("HOLD independently qualified immutable printer layers required");
 const recorder=createPrinterVectorRecorder();let effect=null,last=null,frame=null;
 const {togglePrinterStatus,readPrinterFrame,updatePrinterStatus,describePrinterFrame,dispose}=registerWorkshopPrinter({
  labPart(id,label,box,rect,outline,anim){if(id!=="lab-core"||!same(box,[975,577,81,105])||!same(rect,SOURCE)||!anim?.effect)throw Error("Wrong original printer registration");effect=anim.effect},
  getContext:()=>recorder,lookup:()=>control,motion,reduce,requestRepaint,halo:(...args)=>paintRadialHalo(recorder,...args),
  pathFactory:sourcePathFactory,jobStorage,jobClock,...(layerAtlas?{preclippedModelPainter:({index,layer})=>recorder.appendPreclippedModelLayer(index,layer)}:{}),...worldPaintHelpers(recorder)
 });
 if(!effect)throw Error("Missing authored printer source");
 function update({time,visible=true}){
  if(!visible){last=null;return null}
  if(!Number.isFinite(time)||time<0)throw Error("Invalid printer animation clock");
  frame=readPrinterFrame();updatePrinterStatus(frame);
  // Original source uses full visible scene time (not an invented speed) in
  // moving head. Reduced motion and completed model suppress head travel.
  const {done,layer}=describePrinterFrame(frame),still=reduce.matches||!motion.checked;
  const phase=done||still?"static":time;
  const revision=[frame.index,layer,done,still,phase].join(":");
  if(last?.revision===revision)return last;
  effect(time,Infinity,()=>{},{frame,updateUI:false});
  const commands=recorder.finish(),requirements=printerRequirements(commands);
  last=Object.freeze({kind:"native-target-group",key:"workshop-printer-target",size:[106,148],revision,commands,source:[0,0,106,148],quad:quad(BOX),alpha:1,parentLocal:null,painterSlot:"table:printer",requirements,rasterQualified:false});
  return last;
 }
 function activate({x,y,unit,owner,visible,trusted,primary}={}){
  if(!visible||owner!=="printer"||!trusted||!primary||!Number.isFinite(x)||!Number.isFinite(y)||!Number.isFinite(unit)||unit<=0)return false;
  if(!spriteHit(mask,NATIVE_MASK,BOX,[x,y],unit))return false;
  togglePrinterStatus();return true;
 }
 return {update,activate,dispose(){last=null;dispose()},snapshot:()=>({frame:frame&&{...frame},...control.dataset,expanded:control.getAttribute("aria-expanded")==="true"}),qualified:false};
}
