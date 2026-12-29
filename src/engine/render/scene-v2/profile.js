// One scene renderer, different device-independent work budgets. The
// lower budgets never change authored animation clocks or mouse cadence.
const sharp=Object.freeze({backend:'gpu',hz:60,scope:'full',sharpGpu:true,nativeFlow:true,maxPixels:2500000});
const sharpLab=Object.freeze({...sharp,allowSoftwareGpu:true});
const composite=Object.freeze({...sharp,directComposites:true,snapNativeGeometry:true,preferCanvasKitchen:true,splitSharpSetup:true,trustInitialGeometry:true,clipImmutableAlpha:true,cropImmutableAlpha:true});
const compositeLab=Object.freeze({...composite,allowSoftwareGpu:true});
const croppedLab=compositeLab;
const profiles=Object.freeze({
 // These opt-in profiles share exactly one renderer and scene. Lab
 // variants permit software GL for reproducible correctness experiments;
 // none changes the native production default or uses OS-specific logic.
 'scene-v2-sharp-gpu':sharp,
 'scene-v2-sharp-gpu-lab':sharpLab,
 'scene-v2-sharp-gpu-composite':composite,
 'scene-v2-sharp-gpu-composite-lab':compositeLab,
 'scene-v2-sharp-gpu-static-candidate':{...composite,reuseGpuResize:true,monitorPatches:true,staticCandidate:true},
 'scene-v2-sharp-gpu-static-aligned':{...composite,reuseGpuResize:true,monitorPatches:true,staticCandidate:true,staticPixelAligned:true},
 'scene-v2-sharp-gpu-static-release':{...composite,reuseGpuResize:true,monitorPatches:true,staticCandidate:true,staticPixelAligned:true,platformSafeStatic:true,gpuPrimeBudget:true,gpuShadowCrop:true},
 'scene-v2-sharp-gpu-static-release-lab':{...compositeLab,reuseGpuResize:true,monitorPatches:true,staticCandidate:true,staticPixelAligned:true,platformSafeStatic:true,gpuPrimeBudget:true,gpuShadowCrop:true},
 // Intentional static native route: same artwork, hit targets and clocks,
 // no WebGL probe, source-registry traversal, or second scene texture atlas.
 'scene-v2-static-native':{...composite,backend:'native',nativeStatic:true,staticPixelAligned:true},
 // Opt-in shared decoded-body atlas views: no startup bitmap crop burst.
 'scene-v2-static-native-atlas-view':{...composite,backend:'native',nativeStatic:true,staticPixelAligned:true,nativeAtlasViews:true,verifiedStaticSampling:true},
 // Experiment: isolate expensive pointer-depth sampling without pausing ambient animation.
 'scene-v2-static-native-depth-budget':{...composite,backend:'native',nativeStatic:true,staticPixelAligned:true,nativeAtlasViews:true,verifiedStaticSampling:true,adaptiveDepthBudget:true},
 'scene-v2-sharp-gpu-static-balanced':{...composite,reuseGpuResize:true,monitorPatches:true,staticPixelAligned:true,gpuPrimeBudget:true,gpuShadowCrop:true},
 'scene-v2-sharp-gpu-static-balanced-lab':{...compositeLab,reuseGpuResize:true,monitorPatches:true,staticPixelAligned:true,gpuPrimeBudget:true,gpuShadowCrop:true},
 'scene-v2-sharp-gpu-static-world':{...composite,reuseGpuResize:true,monitorPatches:true,staticPixelAligned:true,gpuPrimeBudget:true,gpuShadowCrop:true,gpuLiveStaticWorld:true,retainedGatewayIvy:true},
 'scene-v2-sharp-gpu-static-world-lab':{...compositeLab,reuseGpuResize:true,monitorPatches:true,staticPixelAligned:true,gpuPrimeBudget:true,gpuShadowCrop:true,gpuLiveStaticWorld:true,retainedGatewayIvy:true},
 'scene-v2-sharp-gpu-live-world':{...composite,reuseGpuResize:true,monitorPatches:true,staticPixelAligned:true,gpuPrimeBudget:true,gpuShadowCrop:true,gpuLiveStaticWorld:true},
 'scene-v2-sharp-gpu-live-world-lab':{...compositeLab,reuseGpuResize:true,monitorPatches:true,staticPixelAligned:true,gpuPrimeBudget:true,gpuShadowCrop:true,gpuLiveStaticWorld:true},
 'scene-v2-sharp-gpu-crop-lab':croppedLab,
 'scene-v2-sharp-gpu-snap-lab':{...sharpLab,snapNativeGeometry:true},
 'scene-v2-sharp-gpu-native-snap-lab':{...sharpLab,maxPixels:8000000,maxEdge:4096,snapNativeGeometry:true},
 'scene-v2-sharp-gpu-native-lab':{...sharpLab,maxPixels:8000000,maxEdge:4096},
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
 'scene-v2-full-responsive-2d':{width:800,backend:'2d',hz:15,roomHz:15,ambientFactor:4,kitchenHz:8,scope:'full',priority:true,holdMs:1500,maxAmbient:2,freezeAmbientOnMove:true,nativeFlow:true,fastDepth:true,progressiveStartup:true,ambientContinuity:true}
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

// Use actual device density up to a pixel-area budget, without making a
// portrait viewport unnecessarily blurry or requesting a 4K world texture.
export function sharpWorldRaster(cssWidth,cssHeight,dpr,maxPixels=2500000,maxEdge=3072){
 const vw=Math.max(1,Math.floor(cssWidth)),vh=Math.max(1,Math.floor(cssHeight));
 const density=Math.min(Math.max(1,Number(dpr)||1),Math.sqrt(maxPixels/(vw*vh)),maxEdge/vw,maxEdge/vh);
 const width=Math.max(1,Math.floor(vw*density)),height=Math.max(1,Math.floor(vh*density));
 return {width,height};
}

// An intentional native presentation is not a failed accelerated renderer.
// A temporary GPU resize/editor restore must not install native plates.
export const permanentNativePresentation=(mode,failure)=>mode==='native-static'||mode==='native-fallback'&&!!failure;
export const permanentNativeStage=stage=>permanentNativePresentation(stage.dataset.sceneV2,stage.sceneV2Stats?.().failure);

// The tested cross-engine pixel gate failed in Firefox and WebKit. Do not
// infer engine or physical-device performance from OS or hardware. Only
// enable immutable plates with positive evidence of the validated engine;
// unknown/privacy-restricted environments retain the original native art.
// No high-entropy client hints, user-agent parsing or second world engine.
export function isValidatedStaticSamplingEngine(brands){
 return Array.isArray(brands)&&brands.some(b=>b?.brand==='Chromium');
}
