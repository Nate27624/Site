import {createStaticBatches} from './static-batches.js';
import {createStaticSnapshots} from './static-snapshots.js';
import {createLiveBatches} from './live-batches.js';
import {createDomBatches} from './dom-batches.js';

const nothing=()=>{};
const native=Object.freeze({beforeHide:nothing,beforePaint:nothing,update:nothing});

// Choose one presentation backend. Source paint/state remains in the
// canonical compositor, so diagnostic backends never stack or hide each
// other's surfaces. The normal route allocates no presentation caches.
export function presentationMode(batch,surface){
 if(batch==='live'||batch==='live-dirty'||batch==='live-screen'||batch==='gpu-screen'||batch==='gpu-snap'||batch==='dom')return batch;
 if(batch==='1'||batch==='2')return 'static';
 if(surface==='image'||surface==='bitmap')return surface;
 return 'native';
}
export function createSurfacePresentation({stage,objects,compactRaster,staticIds,retainedIds,batch,surface}){
 const mode=presentationMode(batch,surface);
 if(mode==='static')return createStaticBatches({stage,objects,compactRaster,staticIds,mode:batch});
 if(mode==='image'||mode==='bitmap'){
  const eligibleIds=new Set([...staticIds,...retainedIds]);
  // The bag compresses via Web Animations (not source canvas paint).
  eligibleIds.delete('lounge-beanbag');
  return createStaticSnapshots({stage,objects,eligibleIds,enabled:true,mode});
 }
 if(mode==='live'||mode==='live-dirty'||mode==='live-screen')return {beforePaint:nothing,...createLiveBatches({stage,objects,compactRaster,enabled:true,sparse:mode==='live-dirty',screenSpace:mode==='live-screen'})};
 if((mode==='gpu-screen'||mode==='gpu-snap')&&compactRaster)return {beforePaint:nothing,...createLiveBatches({stage,objects,compactRaster,enabled:true,sparse:true,screenSpace:true,gpu:true,gpuSnap:mode==='gpu-snap'})};
 if(mode==='dom'&&compactRaster)return createDomBatches({stage,objects,enabled:true});
 return native;
}
