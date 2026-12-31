import {visualHitSurface} from '../render/static-effect-hit-surface.js';
// The ordered visible sprite list owns artwork click precedence. Bounds are
// cheap; pixel readback may synchronize the browser's rendering pipeline.
// Test front-to-back, and do not sample hidden lower art after a valid hit.
const excluded=new Set(['library-dust','napping-cat','cat-dreams','portal-return','pond-petals','tree-roots','pond-frog','pond-turtle',
 'dome-crown','dome-harness','deck-underside','lounge-beanbag','lounge-media-bay','lounge-wii-console','lounge-snes-console',
 'cherry-soil','cherry-soil-apron','pond-bank-weathering']);
export function pickRoomVisual(objects,e,canFeed){
 const candidates=[];
 for(const o of objects){
  if(o.c.hidden||excluded.has(o.id))continue;
  const rect=o.c.getBoundingClientRect();
  if(e.clientX<rect.left||e.clientX>rect.right||e.clientY<rect.top||e.clientY>rect.bottom)continue;
  candidates.push({o,rect,z:Number(o.c.style.zIndex)});
 }
 function hit({o,rect:r}){
  if(o.id==='water')return canFeed(e,o);
  if(o.parent)return true;
  const angle=-parseFloat(o.c.style.transform.match(/-?[\d.]+/)?.[0]||0)*Math.PI/180;
  const x=e.clientX-r.left-r.width/2,y=e.clientY-r.top-r.height/2;
  const u=(x*Math.cos(angle)-y*Math.sin(angle))/o.c.offsetWidth+.5,
   v=(x*Math.sin(angle)+y*Math.cos(angle))/o.c.offsetHeight+.5;
  if(o.id==='sky-city'&&(u<.36||u>.81||v<.05||v>.88))return false;
  if(o.id==='star-projector'&&u>.2&&u<.85&&v>.09&&v<.51)return true;
  if(o.id==='study-books'&&u>.07&&u<.8&&v>.26&&v<.91)return true;
  if(u<0||u>1||v<0||v>1)return false;
  const radius=3*o.density,size=radius*2+1;
  const x0=Math.floor(u*o.c.width)-radius,y0=Math.floor(v*o.c.height)-radius;
  const l=Math.max(0,x0),t=Math.max(0,y0),right=Math.min(o.c.width,x0+size),bottom=Math.min(o.c.height,y0+size);
  // Out-of-canvas samples are transparent per Canvas2D. Explicit clipping
  // also avoids inconsistent accelerated readbacks observed at negative
  // read origins, without changing the intended 3-art-pixel hit tolerance.
  if(right<=l||bottom<=t)return false;
  const surface=visualHitSurface(o.c),ctx=surface===o.c?o.ctx:surface.getContext('2d');
  return ctx.getImageData(l,t,right-l,bottom-t).data.some((a,i)=>i%4===3&&a>20);
 }
 // NaN is treated as zero by the old sort comparator. Preserve its exact
 // historical filter-then-sort semantics if an unexpected z-index appears.
 const ordered=candidates.every(c=>Number.isFinite(c.z));
 const sort=(a,b)=>b.z-a.z;
 return (ordered?candidates.sort(sort).find(hit):candidates.filter(hit).sort(sort)[0])?.o??null;
}
