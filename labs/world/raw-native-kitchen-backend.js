// Diagnostic-only raw WebGL2 comparison arm for exact mixed Pixi witness.
// The caller is the same entry and shares source state, commands, fixed crop,
// clock, input and visual mask. Default Pixi arm not touched.
import {createOrderedGpuBackend} from "./gpu-packed-backend.js";
export function preflightRawKitchen(canvas,{correctnessOnly=false,identify}={}){
 if(typeof identify!=="function")throw Error("Shared GPU identification required");
 // Exactly the context options used by the existing Pixi witness.
 const gl=canvas.getContext("webgl2",{alpha:false,antialias:false,depth:false,stencil:true,preserveDrawingBuffer:false,failIfMajorPerformanceCaveat:!correctnessOnly});
 let witness;
 try{witness={...identify(gl),physicalCandidate:true};}
 catch(e){if(!correctnessOnly||!gl)throw e;witness={physicalCandidate:false,correctnessOnly:true,reason:String(e)};}
 return Object.freeze({ok:true,gl,witness});
}
export function createRawKitchenArm(canvas,images,sizes,{preflight,width,height,project,hidden=()=>document.hidden,make=createOrderedGpuBackend,wheelEdgeAA=false}){
 if(!preflight?.ok||!Number.isInteger(width)||!Number.isInteger(height)||width!==255||height!==273)throw Error("Raw arm requires exact mixed fixture crop");
 if(!Array.isArray(project)||project.length!==4||!project.every(Number.isFinite)||project[0]<=0||project[1]<=0)throw Error("Invalid fixture projection");
 canvas.width=width;canvas.height=height;
 const backend=make(canvas,images,sizes,{preflight:()=>preflight,hidden,maxCommands:48,wheelEdgeAA});
 if(!backend?.ok)throw Error(backend?.reason??"Raw backend unavailable");
 // Both arms render the same entire bounding crop. Shared CSS clip controls
 // display; identical disjoint verify ROI controls strict pixel comparison.
 const rects=[[0,0,width,height]];
 return Object.freeze({draw(commands){if(!backend.draw(commands,project,rects))throw Error("Raw draw rejected");},snapshot:()=>backend.snapshot(),dispose:()=>backend.dispose(true),
 witness:Object.freeze({...preflight.witness,backend:"raw-native",version:"scene-v2-mixed",fullCrop:[width,height],performanceMeasured:false,wheelEdgeAA})});
}
