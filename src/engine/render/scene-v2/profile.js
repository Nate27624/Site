// One scene renderer, different device-independent work budgets. The
// lower budgets never change authored animation clocks or mouse cadence.
const profiles=Object.freeze({
 'scene-v2':{width:960,backend:'auto',hz:30},
 'scene-v2-gpu':{width:960,backend:'gpu',hz:30},
 'scene-v2-2d':{width:960,backend:'2d',hz:30},
 'scene-v2-hd':{width:1280,backend:'auto',hz:30},
 'scene-v2-fast':{width:960,backend:'auto',hz:60},
 'scene-v2-lean':{width:800,backend:'auto',hz:20,roomHz:20,ambientFactor:2,kitchenHz:15},
 'scene-v2-lean-2d':{width:800,backend:'2d',hz:20,roomHz:20,ambientFactor:2,kitchenHz:15},
 'scene-v2-ceiling':{width:960,backend:'2d',hz:10,roomHz:15,ambientFactor:4,kitchenHz:10,ceiling:true},
 'scene-v2-full':{width:960,backend:'auto',hz:30,roomHz:30,kitchenHz:20,scope:'full'},
 'scene-v2-full-gpu':{width:960,backend:'gpu',hz:30,roomHz:30,kitchenHz:20,scope:'full'},
 'scene-v2-full-2d':{width:960,backend:'2d',hz:30,roomHz:30,kitchenHz:20,scope:'full'},
 'scene-v2-full-lean':{width:800,backend:'auto',hz:20,roomHz:20,ambientFactor:2,kitchenHz:15,scope:'full'},
 'scene-v2-full-lean-2d':{width:800,backend:'2d',hz:20,roomHz:20,ambientFactor:2,kitchenHz:15,scope:'full'},
 'scene-v2-priority-2d':{width:800,backend:'2d',hz:20,roomHz:20,ambientFactor:3,kitchenHz:15,priority:true},
 'scene-v2-full-priority':{width:800,backend:'auto',hz:20,roomHz:20,ambientFactor:3,kitchenHz:15,scope:'full',priority:true},
 'scene-v2-full-priority-2d':{width:800,backend:'2d',hz:20,roomHz:20,ambientFactor:3,kitchenHz:15,scope:'full',priority:true},
 'scene-v2-responsive-2d':{width:800,backend:'2d',hz:15,roomHz:15,ambientFactor:4,kitchenHz:8,priority:true,holdMs:1500,maxAmbient:2,freezeAmbientOnMove:true,fastDepth:true},
 'scene-v2-full-responsive':{width:800,backend:'auto',hz:15,roomHz:15,ambientFactor:4,kitchenHz:8,scope:'full',priority:true,holdMs:1500,maxAmbient:2,freezeAmbientOnMove:true,nativeFlow:true,fastDepth:true},
 'scene-v2-full-responsive-2d':{width:800,backend:'2d',hz:15,roomHz:15,ambientFactor:4,kitchenHz:8,scope:'full',priority:true,holdMs:1500,maxAmbient:2,freezeAmbientOnMove:true,nativeFlow:true,fastDepth:true,progressiveStartup:true,ambientContinuity:true,opaqueSky:true}
});
export const isSceneV2=mode=>Object.hasOwn(profiles,mode);
export const sceneV2Profile=mode=>isSceneV2(mode)?profiles[mode]:null;


// Bound the actual world raster by both viewport width and area. A tall
// viewport must not receive a larger backing surface than desktop merely
// because its aspect ratio is tall; CSS still presents the full viewport.
export function boundedWorldRaster(preferredWidth,cssWidth,cssHeight,maxPixels=360000){
 const vw=Math.max(1,Math.floor(cssWidth)),vh=Math.max(1,Math.floor(cssHeight));
 const ratio=vh/vw;
 let width=Math.max(1,Math.min(preferredWidth,vw,Math.floor(Math.sqrt(maxPixels/ratio))));
 let height=Math.max(1,Math.round(width*ratio));
 while(width>1&&width*height>maxPixels){width--;height=Math.max(1,Math.round(width*ratio));}
 return {width,height:Math.min(height,maxPixels)};
}
