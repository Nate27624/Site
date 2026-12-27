// In-process paint notifications: no DOM mutation or per-frame layout reads.
// Consumers subscribe to source surfaces rather than polling unchanged art.
const registered=new WeakSet(),listeners=new Set();
export function registerVisualSurface(canvas){registered.add(canvas);}
export function isRegisteredVisual(canvas){return registered.has(canvas);}
export function onVisualPaint(listener){
 listeners.add(listener);
 return ()=>listeners.delete(listener);
}
export function notifyVisualPaint(canvas,dirty=null){
 if(!registered.has(canvas))return;
 for(const listener of listeners)listener(canvas,dirty);
}

// An authored visual may expose a static retained mesh instead of a full
// animated canvas upload. Providers are optional, never required by native
// presentation or the existing hit/depth source.
const retainedComposites=new WeakMap();
export function registerVisualComposite(canvas,provider){retainedComposites.set(canvas,provider);}
export function visualComposite(canvas){return retainedComposites.get(canvas)??null;}

const compositeTransformListeners=new Set();
export function onVisualCompositeTransform(listener){compositeTransformListeners.add(listener);return ()=>compositeTransformListeners.delete(listener);}
export function notifyVisualCompositeTransform(canvas){if(!retainedComposites.has(canvas))return;for(const listener of compositeTransformListeners)listener(canvas);}
