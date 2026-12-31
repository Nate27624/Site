// Live preview backing density for the same raw WebGL2 command renderer.
// The exact fixture imports the original raw arm, never this live wrapper.
import {createOrderedGpuBackend} from "./gpu-packed-backend.js";
import {preflightRawKitchen} from "./raw-native-kitchen-backend.js";
import {LOGICAL_WIDTH,LOGICAL_HEIGHT,LIVE_MAX_BACKING_SCALE,validPreviewBacking} from "./native-preview-layout.js";
export {preflightRawKitchen};
export function createRawKitchenPreviewArm(canvas,images,sizes,{
 preflight,width,height,project,backingWidth,backingHeight,hidden=()=>document.hidden,make=createOrderedGpuBackend
}){
 if(!preflight?.ok||width!==LOGICAL_WIDTH||height!==LOGICAL_HEIGHT)throw Error("Raw preview requires exact logical crop");
 if(!Array.isArray(project)||project.length!==4||!project.every(Number.isFinite)||project[0]<=0||project[1]<=0)throw Error("Invalid logical projection");
 if(!validPreviewBacking(backingWidth,backingHeight))throw Error("Invalid bounded preview backing");
 if(hidden())throw Error("Cannot initialize a parked preview");
 const gl=preflight.gl,logical=project.slice(),projection=project.slice(),strip=[0,0,backingWidth,backingHeight],rects=[strip];
 let resizes=0,bw=backingWidth,bh=backingHeight;
 function validateBuffer(){
  // Genuine WebGL exposes these; if a requested live backing is refused,
  // report HOLD rather than claim a density the actual drawing buffer lacks.
  if(Number.isFinite(gl.drawingBufferWidth)&&gl.drawingBufferWidth!==canvas.width)throw Error("Native drawing buffer width unavailable");
  if(Number.isFinite(gl.drawingBufferHeight)&&gl.drawingBufferHeight!==canvas.height)throw Error("Native drawing buffer height unavailable");
 }
 function projectFor(w,h){
  const scaleX=w/width,scaleY=h/height;
  projection[0]=logical[0]*scaleX;projection[1]=logical[1]*scaleY;
  projection[2]=logical[2]*scaleX;projection[3]=logical[3]*scaleY;
  strip[2]=w;strip[3]=h;
 }
 // Set actual native backing once before allocating the immutable texture and
 // buffer resources. Later canvas buffer resize preserves renderer identity.
 canvas.width=bw;canvas.height=bh;validateBuffer();projectFor(bw,bh);
 const backend=make(canvas,images,sizes,{preflight:()=>preflight,hidden,maxCommands:48});
 if(!backend?.ok)throw Error(backend?.reason??"Raw preview backend unavailable");
 function resizeBacking(w,h){
  if(!validPreviewBacking(w,h))throw Error("Invalid bounded preview backing");
  if(w===bw&&h===bh)return false;
  if(hidden()||gl.isContextLost())throw Error("Cannot resize a parked or lost preview");
  // No texture, program, geometry allocation or context construction here.
  // Native canvas intrinsic resize changes its drawing buffer. Reassert the
  // blend state consumed by the unchanged backend; viewport set each draw.
  if(canvas.width!==w)canvas.width=w;
  if(canvas.height!==h)canvas.height=h;
  validateBuffer();
  gl.enable(gl.BLEND);gl.blendFunc(gl.ONE,gl.ONE_MINUS_SRC_ALPHA);
  bw=w;bh=h;projectFor(w,h);resizes++;return true;
 }
 return Object.freeze({
  resizeBacking,
  draw(commands){if(!backend.draw(commands,projection,rects))throw Error("Raw preview draw rejected");},
  snapshot:()=>({...backend.snapshot(),backingWidth:canvas.width,backingHeight:canvas.height,
   drawingBufferWidth:gl.drawingBufferWidth,drawingBufferHeight:gl.drawingBufferHeight,backingResizes:resizes}),
  dispose:()=>backend.dispose(true),
  witness:Object.freeze({...preflight.witness,backend:"raw-native",version:"scene-v2-mixed",
   fullCrop:[width,height],initialBacking:[bw,bh],maxLogicalBackingScale:LIVE_MAX_BACKING_SCALE,performanceMeasured:false})
 });
}
