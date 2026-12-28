import {immutableAlphaBounds} from './source-registry.js';

// Prepare the largest measured early GPU image upload while normal
// HTML artwork decodes. No render or startup path waits for this cache.
export function requestGpuImageBitmaps(stage,create=globalThis.createImageBitmap,ids=['layered-house']){
 const entries=new Map(),requests=new Map(),listeners=[];
 let closed=false,requested=0,decoded=0,failed=0,used=0;
 if(typeof create!=='function')return null;
 function prepare(el){
  if(closed||!el.complete||!el.naturalWidth||!el.currentSrc)return;
  const url=el.currentSrc,w=el.naturalWidth,h=el.naturalHeight;
  if(requests.get(el)===url)return;
  const base=new URL('assets/',document.baseURI),source=new URL(url,document.baseURI);
  if(source.origin!==base.origin||!source.pathname.startsWith(base.pathname))return;
  const name=source.pathname.slice(base.pathname.length);
  if(!globalThis.realmAssetVersions?.[name]||globalThis.realmAssetVersions[name]!==source.searchParams.get('v'))return;
  const coverage=immutableAlphaBounds(el,w,h)??[0,0,1,1];
  // Exact build fingerprint guards both sparse crop and complete opaque source.
  const [x,y,r,b]=coverage.map((v,i)=>Math.round(v*(i%2?h:w)));
  const rect=[x,y,r-x,b-y];
  if(rect[2]<1||rect[3]<1)return;
  requests.set(el,url);requested++;
  let conversion;try{conversion=create.call(globalThis,el,...rect,{premultiplyAlpha:'premultiply',colorSpaceConversion:'default'});}catch{failed++;return;}
  Promise.resolve(conversion).then(bitmap=>{
   if(closed||el.currentSrc!==url||el.naturalWidth!==w||el.naturalHeight!==h){bitmap.close();return;}
   entries.get(el)?.bitmap.close();
   if(bitmap.width!==rect[2]||bitmap.height!==rect[3]){bitmap.close();failed++;return;}
   entries.set(el,{bitmap,url,w,h,rect});decoded++;
  }).catch(()=>failed++);
 }
 for(const id of ids){
  const el=stage.querySelector('#'+id);if(!el)continue;
  const listener=()=>prepare(el);
  listeners.push([el,listener]);el.addEventListener('load',listener);prepare(el);
 }
 return {
  take(el,slot){
   const e=entries.get(el);if(!e)return null;
   const expected=slot.crop?[slot.crop[0],slot.crop[1],slot.width,slot.height]:[0,0,slot.width,slot.height];
   if(el.currentSrc!==e.url||el.naturalWidth!==e.w||el.naturalHeight!==e.h||expected.some((v,i)=>v!==e.rect[i]))return null;
   entries.delete(el);used++;return e.bitmap;
  },
  stats:()=>({requested,decoded,failed,used,remaining:entries.size}),
  dispose(){closed=true;for(const [el,listener] of listeners)el.removeEventListener('load',listener);for(const e of entries.values())e.bitmap.close();entries.clear();requests.clear();listeners.length=0;}
 };
}
