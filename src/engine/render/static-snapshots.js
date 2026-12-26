import {onVisualPaint} from './visual-paint-signal.js';
import {isControlSurface} from './presentation-safety.js';
// Opt-in compositor experiment: settled authored canvases remain the source
// of pixels, geometry, hit tests and depth masks. Only the display surface
// changes to an immutable decoded image or bitmap view. Source canvases are never resized or erased.
export function createStaticSnapshots({stage,objects,eligibleIds,enabled,mode='image'}) {
 const noop={beforePaint(){},beforeHide(){},update(){}};
 if(!enabled)return noop;
 const active=new Map(),failed=new WeakMap(),revisions=new WeakMap(),lastPaint=new WeakMap(),byCanvas=new Map(objects.filter(o=>eligibleIds.has(o.id)).map(o=>[o.c,o]));
 const revision=o=>revisions.get(o)||0;
 let epoch=0,working=false,firstReady=null;
 const count=()=>{stage.dataset.staticSnapshots=String(active.size)};
 function remove(o){
  const item=active.get(o);if(!item)return;
  active.delete(o);item.view.remove();
  if(item.visibility)o.c.style.visibility=item.visibility;
  else o.c.style.removeProperty('visibility');
  if(item.url)URL.revokeObjectURL(item.url);
  if(item.view instanceof HTMLCanvasElement)item.view.width=item.view.height=0;count();
 }
 function reset(){epoch++;for(const o of [...active.keys()])remove(o);firstReady=null;}
 function eligible(o){
  if(!eligibleIds.has(o.id)||o.parent||isControlSurface(o.c)||o.c.hidden||!o.settled||
     !Number.isFinite(o.painted)||performance.now()-(lastPaint.get(o)||0)<350||failed.get(o)===revision(o)||
     stage.classList.contains('layout-editing')||stage.dataset.foundation!=='raw')return false;
  const style=getComputedStyle(o.c);
  return style.visibility==='visible'&&style.display!=='none'&&style.opacity==='1'&&
   style.filter==='none'&&style.mixBlendMode==='normal'&&style.animationName==='none'&&
   style.clipPath==='none'&&style.maskImage==='none'&&
   ['left','top','width','height'].every(k=>/^[-.0-9]+%$/.test(o.c.style[k]));
 }
 async function snapshot(o){
  const serial=revision(o),generation=epoch,geometry=o.c.style.cssText;
  working=true;let url=null,bitmap=null,view=null,installed=false;
  const unchanged=()=>generation===epoch&&revision(o)===serial&&eligible(o)&&geometry===o.c.style.cssText;
  try{
   if(mode==='bitmap'){
    // Unlike a PNG snapshot this avoids runtime encoding/decoding. The
    // display canvas is immutable; the original remains the alpha source.
    if(!globalThis.createImageBitmap)throw Error('Bitmap snapshots unavailable');
    bitmap=await globalThis.createImageBitmap(o.c);
    if(!unchanged())return;
    view=document.createElement('canvas');view.width=o.c.width;view.height=o.c.height;
    const receiver=view.getContext('bitmaprenderer');
    if(!receiver)throw Error('Bitmap renderer unavailable');
    receiver.transferFromImageBitmap(bitmap);bitmap=null;
   }else{
    const blob=await new Promise(resolve=>o.c.toBlob(resolve,'image/png'));
    if(!blob||!unchanged())return;
    url=URL.createObjectURL(blob);
    view=new Image();view.decoding='async';view.draggable=false;
    view.src=url;await view.decode();
   }
   if(!unchanged())return;
   const style=getComputedStyle(o.c);
   view.dataset.staticSnapshot=o.id;view.dataset.snapshotMode=mode;view.setAttribute('aria-hidden','true');
   view.style.cssText=geometry;
   Object.assign(view.style,{right:'auto',bottom:'auto',objectFit:'fill',zIndex:style.zIndex,
     visibility:'visible',opacity:'1',display:'block'});
   // Insert immediately before the original; identical z-index and DOM order.
   o.c.before(view);active.set(o,{view,url,visibility:o.c.style.visibility});
   o.c.style.visibility='hidden';installed=true;url=null;count();
  }catch{failed.set(o,serial);}
  finally{
   bitmap?.close();if(url)URL.revokeObjectURL(url);
   if(!installed&&view instanceof HTMLCanvasElement)view.width=view.height=0;
   working=false;
  }
 }
 // Some interactions (frog, turtle, fabric) paint outside the room scheduler.
 onVisualPaint(canvas=>{const o=byCanvas.get(canvas);if(!o)return;revisions.set(o,revision(o)+1);lastPaint.set(o,performance.now());remove(o);});
 stage.addEventListener('layered-layout-change',reset);
 document.addEventListener('input',reset);
 let edit=stage.classList.contains('layout-editing'),foundation=stage.dataset.foundation;
 new MutationObserver(()=>{const next=stage.classList.contains('layout-editing'),raw=stage.dataset.foundation;if(next!==edit||raw!==foundation){edit=next;foundation=raw;reset();}}).observe(stage,{attributes:true,attributeFilter:['class','data-foundation']});
 count();
 return {
  beforePaint(o){remove(o);},beforeHide(o){remove(o);},
  update(ms){
   if(document.hidden||!stage.hasAttribute('data-room-painted'))return;
   if(firstReady===null){if(stage.dataset.furnitureReady!=='true'||!stage.querySelector('#arched-kitchen'))return;firstReady=ms;}
   if(working||ms-firstReady<600)return;
   // Snapshot at most one stable source at a time. All animation and
   // interaction paints continue on their original independent canvases.
   const o=objects.find(o=>!active.has(o)&&eligible(o));
   if(o)snapshot(o);
  }
 };
}
