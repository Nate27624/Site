import {createCoherentPresentation} from './coherent-presentation.js';
// Retain a minimal presentation boundary for the canonical room compositor.
// The rejected cache/grouping experiments are reproducible at the recorded
// sprint checkpoint, not shipped as competing runtime backends.
const nothing=()=>{};
const native=Object.freeze({beforeHide:nothing,beforePaint:nothing,update:nothing});

// Compatibility: old comparison links still open the modern house but do
// not silently report an unshipped experimental renderer as active.
const retiredBatch=new Set(['1','2','live','live-dirty','live-screen','gpu-screen','gpu-snap','dom']);
const retiredSurface=new Set(['image','bitmap']);
export function retiredPresentationMode(batch,surface){
 if(retiredBatch.has(batch))return 'batch='+batch;
 if(retiredSurface.has(surface))return 'surface='+surface;
 return null;
}
export function createSurfacePresentation({stage,batch,surface,objects=[]}){
 const modes={
  'shared-bands':{},
  'shared-bands-progressive':{progressive:true},
  'shared-world':{includeWorld:true},
  'shared-world-progressive':{includeWorld:true,progressive:true},
  'shared-world-cache':{includeWorld:true,projected:true},
  'shared-world-phase':{includeWorld:true,phase:true},
  'shared-world-cache-phase':{includeWorld:true,projected:true,phase:true},
  'shared-world-cache-phase-progressive':{includeWorld:true,projected:true,phase:true,progressive:true}
 };
 if(Object.hasOwn(modes,batch)){
  const options=modes[batch];stage.dataset.surfacePresentation=options.includeWorld?'coherent-world':'coherent';
  return createCoherentPresentation({stage,objects,...options});
 }
 stage.dataset.surfacePresentation='native';
 const retired=retiredPresentationMode(batch,surface);
 if(retired)stage.dataset.retiredPresentation=retired;
 else delete stage.dataset.retiredPresentation;
 return native;
}
