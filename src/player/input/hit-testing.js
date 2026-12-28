import {visualHitSurface} from '../../engine/render/static-effect-hit-surface.js';
import {preparedAlphaAt} from './source-hit-alpha.js';
import {canvas2D} from "../../engine/render/canvas-context.js";
import { SCENE_WIDTH,SCENE_HEIGHT } from "../../engine/core/scene-space.js";
export const within=(box,x,y)=>x>=box[0]&&x<=box[2]&&y>=box[1]&&y<=box[3];
// Reuse one pixel target per scene for artwork alpha hit testing.
export function createArtworkHitTester(lookup) {
 const $=lookup;
const hitPixel=document.createElement('canvas');
hitPixel.width=hitPixel.height=1;
const hitCtx=canvas2D(hitPixel,{willReadFrequently:true});
return function onArt(id,e){
 const image=$('layered-'+id);
 if(!image||image.hidden||image.complete===false)return false;
 const r=image.getBoundingClientRect();
 if(!r.width||!r.height||e.clientX<r.left||e.clientX>=r.right||e.clientY<r.top||e.clientY>=r.bottom)return false;
 const sx=(e.clientX-r.left)*(image.naturalWidth||image.width)/r.width;
 const sy=(e.clientY-r.top)*(image.naturalHeight||image.height)/r.height;
 const x=Math.floor(sx),y=Math.floor(sy),prepared=preparedAlphaAt(id,image,x,y);
 if(prepared!==null)return prepared>70;
 hitCtx.clearRect(0,0,1,1);hitCtx.drawImage(visualHitSurface(image),x,y,1,1,0,0,1,1);
 return hitCtx.getImageData(0,0,1,1).data[3]>70;
}
}

// Accessible keyboard controls use the same authored rectangle as click routing.
export function createFocusTarget(stage) {
 const W=SCENE_WIDTH,H=SCENE_HEIGHT;
return function focusTarget(label,[l,t,r,b],activate){
 const el=document.createElement('button');el.type='button';el.setAttribute('aria-label',label);
 el.style.cssText='position:absolute;pointer-events:none;z-index:2000;background:transparent;border:0;padding:0';
 Object.assign(el.style,{left:l/W*100+'%',top:t/H*100+'%',width:(r-l)/W*100+'%',height:(b-t)/H*100+'%'});
 el.addEventListener('click',e=>{e.stopPropagation();activate()});stage.append(el);return el
}
}
