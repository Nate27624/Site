import {assetUrl} from '../../app/asset-url.js';
import {preparedHitAlpha} from './prepared-hit-alpha.js';

// These immutable source indexes are generated from the exact prepared
// furniture PNGs. Decode only upon the first matching hit, not first paint.
const decoded=new Map();
function planeFor(id,image){
 const spec=Object.hasOwn(preparedHitAlpha,id)?preparedHitAlpha[id]:null;
 if(!spec||!image.complete||image.naturalWidth!==spec.width||image.naturalHeight!==spec.height)return null;
 const url=assetUrl(spec.asset);
 if((image.currentSrc||image.src)!==url||new URL(url).searchParams.get('v')!==spec.assetSha256.slice(0,12))return null;
 if(!decoded.has(id)){
  const runs=globalThis.atob(spec.rle),alpha=new Uint8Array(spec.width*spec.height);
  if(runs.length%2)return null;
  let at=0;
  for(let i=0;i<runs.length;i+=2){
   const n=runs.charCodeAt(i),v=runs.charCodeAt(i+1);
   if(!n||at+n>alpha.length)return null;
   alpha.fill(v,at,at+n);at+=n;
  }
  if(at!==alpha.length)return null;
  decoded.set(id,alpha);
 }
 return decoded.get(id);
}
export function preparedAlphaPlane(id,image){
 const alpha=planeFor(id,image);return alpha?{alpha,width:image.naturalWidth,height:image.naturalHeight}:null;
}
export function preparedAlphaAt(id,image,x,y){
 const plane=planeFor(id,image);
 if(!plane)return null;
 const w=image.naturalWidth,h=image.naturalHeight;
 if(x<0||x>=w||y<0||y>=h)return 0;
 return plane[y*w+x];
}
