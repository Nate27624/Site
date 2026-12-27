import {paintPreparedGpuFixed} from './prepared-gpu-art.js';
import {skipEarlyFixedBody} from './early-static-source.js';
import {runtimeOptions} from '../../app/runtime-options.js';
import {retainedRoomMotionFor} from './scene-v2/direct-motion.js';
import {notifyVisualPaint,notifyVisualCompositeTransform} from './visual-paint-signal.js';

// Reviewed unsplit draws from the coherent atlas intervals. The native
// painter can restore the current authored pixels synchronously when an
// in-place foreground correction is suspended. Do not capture unrelated
// callback state or use old raster snapshots.
const directRestoreIds=new Set(['library-ivy','library-vine','garden-lamps','reading-chair','garden-blooms','cabinet-drawer-0','cabinet-drawer-1','lab-ivy']);
 // A visual's source owns its pixels. The frame driver advances its state;
// this adapter handles exactly one paint and publishes the completed source.
export function createRoomVisualPainter({setContext,revealVisual,overridePaints=new Map(),profiling,costs}){
 return function paint(o,time,age,forceNative=false){
  const {id,c,w}=o;
  if(!forceNative&&skipEarlyFixedBody(c)){revealVisual(o);return;}
  if(!forceNative){const prepared=paintPreparedGpuFixed(c,()=>paint(o,time,age,true));if(prepared.handled){revealVisual(o);if(prepared.painted)notifyVisualPaint(c);return;}}
  const motion=o.retainedMotion??retainedRoomMotionFor(c);
  if(motion){
   motion.update(time,age);motion.restore??=()=>paint(o,motion.time,motion.age,true);
   if(motion.active&&!forceNative){motion.markDirect();revealVisual(o);notifyVisualCompositeTransform(c);return;}
  }
  const override=overridePaints.get(id);
  if(override){override(time,age);revealVisual(o);notifyVisualPaint(c);return;}
  const g=o.ctx;setContext(g);
  // A split visual can explicitly retain its primary source while its
  // secondary surfaces publish their own changed pixels. Do not mark
  // its immutable primary texture dirty merely because a child animated.
  const preservePrimary=!o.hostCrop&&!!o.preservePrimary?.(o);
  if(o.hostCrop){
   g.resetTransform();g.clearRect(0,0,c.width,c.height);
   g.setTransform(o.density,0,0,o.density,-o.hostCrop[0]*o.density,-o.hostCrop[1]*o.density);
  }else{
   g.setTransform(o.density,0,0,o.density,0,0);
   if(!preservePrimary)g.clearRect(0,0,w,c.height/o.density);
  }
  g.save();g.lineJoin='round';g.lineCap='round';const started=profiling?performance.now():0;
  o.draw(time,age);g.restore();motion?.markNative();revealVisual(o);
  if(['static-atlas-direct','static-atlas-direct-pair','static-atlas-early','static-atlas-early-world'].includes(runtimeOptions.measure)&&directRestoreIds.has(id))c.restoreStaticEffectSource=()=>paint(o,time,age,true);
  if(!preservePrimary)notifyVisualPaint(c,o.paintDirtyRegions?.(time,age)??o.paintDirtyRect);
  if(!profiling)return;
  const elapsed=performance.now()-started;
  const p=costs[id]||(costs[id]={ms:0,max:0,n:0,pixels:c.width*c.height});
  p.ms=p.n?p.ms*.9+elapsed*.1:elapsed;p.max=Math.max(p.max,elapsed);p.n++;p.totalMs=(p.totalMs||0)+elapsed;p.pixels=c.width*c.height;
 };
}
