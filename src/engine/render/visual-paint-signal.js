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
