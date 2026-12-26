import {assetUrl} from '../../app/asset-url.js';

// The prepared rig already owns exact native source canvases. This optional,
// post-ready pack supplies identical individual PNGs for the retained visible
// pieces without running dozens of canvas encoders while the world is open.
export async function loadKitchenPresentationPack(parts){
 try{
  const [meta,pack]=await Promise.all([
   fetch(assetUrl('layered/kitchen-present.json'),{priority:'low'}),
   fetch(assetUrl('layered/kitchen-present.pack'),{priority:'low'})
  ]);
  if(!meta.ok||!pack.ok)return null;
  const [manifest,buffer]=await Promise.all([meta.json(),pack.arrayBuffer()]);
  if(manifest.version!==1||!manifest.entries||!buffer.byteLength)return null;
  const originals=new Map(parts.map(p=>[p.id,p])),entries=new Map();
  for(const [id,tile] of Object.entries(manifest.entries)){
   const p=originals.get(id);
   if(!p||id==='right-ivy'||!Array.isArray(tile)||tile.length!==4||!tile.every(Number.isInteger))return null;
   const [offset,length,w,h]=tile;
   if(offset<0||length<8||offset+length>buffer.byteLength||w!==p.w||h!==p.h)return null;
   const header=new Uint8Array(buffer,offset,8);
   if([137,80,78,71,13,10,26,10].some((v,i)=>header[i]!==v))return null;
   entries.set(id,{offset,length,w,h});
  }
  return {size:entries.size,blobFor(part){
   const e=entries.get(part.id);
   return e&&part.w===e.w&&part.h===e.h?
    new Blob([new Uint8Array(buffer,e.offset,e.length)],{type:'image/png'}):null;
  }};
 }catch{return null;}
}

// Optional direct presentation: the PNG bytes are identical to the prepared
// atlas crop. The fallback is always the normal editable source canvas.
export async function decodeKitchenPart(pack,part){
 const blob=pack?.blobFor(part);if(!blob)return null;
 const image=new Image(),url=URL.createObjectURL(blob);
 try{
  image.src=url;await image.decode();
  if(image.naturalWidth!==part.w||image.naturalHeight!==part.h)return null;
  image.width=part.w;image.height=part.h;image.alt='';image.draggable=false;image.style.objectFit='fill';
  return image;
 }catch{return null;}
 finally{URL.revokeObjectURL(url);}
}
