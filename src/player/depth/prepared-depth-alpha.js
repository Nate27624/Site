import {assetUrl} from '../../app/asset-url.js';
import {preparedHitAlpha} from '../input/prepared-hit-alpha.js';
import {preparedAlphaPlane} from '../input/source-hit-alpha.js';
const packUrl='layered/prepared-depth-alpha.json';
let specs=null,pending=null;
const decoded=new Map();
export function loadPreparedDepthAlpha(){
 if(!pending)pending=fetch(assetUrl(packUrl)).then(r=>{if(!r.ok)throw Error('Static depth alpha pack unavailable');return r.json();}).then(data=>{specs=data;return true;}).catch(()=>false);
 return pending;
}
function specFor(id,image){
 const spec=preparedHitAlpha[id]??specs?.[id];
 if(!spec||!image.complete||image.naturalWidth!==spec.width||image.naturalHeight!==spec.height)return null;
 const url=assetUrl(spec.asset);
 if((image.currentSrc||image.src)!==url||new URL(url).searchParams.get('v')!==spec.assetSha256.slice(0,12))return null;
 return spec;
}
export const hasPreparedDepthAlpha=(id,image)=>!!specFor(id,image);
export function preparedDepthAlpha(id,image){
 const spec=specFor(id,image);if(!spec)return null;
 if(Object.hasOwn(preparedHitAlpha,id))return preparedAlphaPlane(id,image);
 if(!decoded.has(id)){
  const runs=globalThis.atob(spec.rle),alpha=new Uint8Array(spec.width*spec.height);let at=0;
  if(runs.length%2)return null;
  for(let i=0;i<runs.length;i+=2){const n=runs.charCodeAt(i),v=runs.charCodeAt(i+1);if(!n||at+n>alpha.length)return null;alpha.fill(v,at,at+n);at+=n;}
  if(at!==alpha.length)return null;
  decoded.set(id,{alpha,width:spec.width,height:spec.height});
 }
 return decoded.get(id);
}
// Pixel-centered bilinear sampling in the scaled integer stencil plane.
// Mapping tables are built once for a given source and viewport, not
// repeated for every moving cursor sample.
export function prepareDepthResampler(source,width,height){
 const axis=(src,dst)=>{
  const lo=new globalThis.Uint32Array(dst),hi=new globalThis.Uint32Array(dst),mix=new Float32Array(dst);
  for(let i=0;i<dst;i++){
   const p=Math.max(0,Math.min(src-1,(i+.5)*src/dst-.5)),l=Math.floor(p);
   lo[i]=l;hi[i]=Math.min(src-1,l+1);mix[i]=p-l;
  }
  return {lo,hi,mix};
 };
 return {source,width,height,x:axis(source.width,width),y:axis(source.height,height)};
}
export function samplePreparedAlpha(plane,x,y){
 const {source,x:xx,y:yy}=plane,{alpha,width}=source;
 const l=xx.lo[x],r=xx.hi[x],t=yy.lo[y]*width,b=yy.hi[y]*width,fx=xx.mix[x],fy=yy.mix[y];
 return Math.round((alpha[t+l]*(1-fx)+alpha[t+r]*fx)*(1-fy)+(alpha[b+l]*(1-fx)+alpha[b+r]*fx)*fy);
}
// The same source-over alpha arithmetic and threshold input as a decoded
// static canvas plane, but evaluate only the visible cursor rectangle.
export function compositePreparedDepth(plane,buffer,stencilW,stencilH,x,y,opacity){
 const x0=Math.max(0,x),x1=Math.min(stencilW,x+plane.width),y1=Math.min(stencilH,y+plane.height);
 for(let j=Math.max(0,y);j<y1;j++){
  let dst=j*stencilW+x0;
  for(let i=x0;i<x1;i++,dst++){const a=samplePreparedAlpha(plane,i-x,j-y)*opacity;buffer[dst]=Math.round(a+buffer[dst]*(1-a/255));}
 }
}
