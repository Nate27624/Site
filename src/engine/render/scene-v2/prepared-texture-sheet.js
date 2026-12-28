import {assetUrl} from '../../../app/asset-url.js';
import {extraFixedBodyRegions} from '../extra-fixed-body-regions.js';
import {gpuFixedWorldRegion} from '../gpu-fixed-world-region.js';

// A shared immutable bitmap can occupy one packed GPU atlas rectangle.
// Each existing painter node keeps its own geometry, order, hit source and
// texture UVs. No merging across depth or dependence on viewport density.
export function planPreparedTextureSheet(records,regions){
 if(!regions?.length)return null;
 const {url,size}=regions[0].spec.atlas;
 if(!url||!Array.isArray(size)||size.length!==2||!size.every(n=>Number.isSafeInteger(n)&&n>0))return null;
 const [width,height]=size,entries=new Map(),rects=[];
 const known=new Map();
 for(const r of records){
  const id=r.definition?.id;
  if(!id)continue;
  if(known.has(id)){known.set(id,null);continue;}
  known.set(id,r);
 }
 for(const region of regions){
  const atlas=region.spec.atlas;
  if(atlas.url!==url||atlas.size.join(',')!==size.join(','))return null;
  for(const body of atlas.bodies){
   const r=known.get(body.id),key=r?.textureId??r?.id,rect=body.rect;
   const source=region.spec.sourceGeometry.find(s=>s.id===body.id);
   if(!region.fixedIds.has(body.id)||!r||!key||r.part||r.composite||r.root||!r.visible||!r.registered||
    !source||!Array.isArray(rect)||rect.length!==4||!rect.every(Number.isSafeInteger)||entries.has(key))return null;
   const [x,y,w,h]=rect;
   if(x<0||y<0||w<=0||h<=0||x+w>width||y+h>height||w!==r.w||h!==r.h||source.width!==w||source.height!==h||
    rects.some(([a,b,c,d])=>x<a+c&&a<x+w&&y<b+d&&b<y+h))return null;
   entries.set(key,{record:r,rect,revision:r.revision});rects.push(rect);
  }
 }
 if(!entries.size)return null;
 return {id:'__prepared-fixed-sheet',url,width,height,entries};
}
export function mapPreparedTextureSheet(packed,plan){
 const slot=packed?.slots.get(plan.id);
 if(!slot||slot.width!==plan.width||slot.height!==plan.height)return false;
 if([...plan.entries.keys()].some(key=>packed.slots.has(key)))return false;
 // The packed sheet rectangle is private to these source slots.
 for(const [key,{rect:[x,y,width,height]}] of plan.entries){
  packed.slots.set(key,{x:slot.x+x,y:slot.y+y,width,height,preparedSheet:plan.id});
 }
 return true;
}
export function requestPreparedTextureSheet(world=false){
 let image=null,failed=null;
 const regions=world?[gpuFixedWorldRegion]:extraFixedBodyRegions;
 const [width,height]=regions[0].spec.atlas.size,url=regions[0].spec.atlas.url;
 const source=new Image();
 source.src=assetUrl(url);
 source.decode().then(()=>{
  if(source.naturalWidth!==width||source.naturalHeight!==height)throw Error('Prepared fixed texture dimensions');
  image=source;
 }).catch(error=>{failed=String(error)});
 return {get ready(){return image;},get error(){return failed;},regions};
}
