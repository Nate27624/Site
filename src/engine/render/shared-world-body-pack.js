// Generated manifest for one lossless sheet; per-room fallback is retained.
import {assetUrl} from '../../app/asset-url.js';
const pack={"url":"layered/static-body-atlas/world.webp","size":[1024,1208],"sha256":"144c498b9659b20b308d9b411a520b46691d83340c54b26ee12f90d40bc762c6","bytes":378582,"rooms":{"library":{"offset":[0,0],"size":[1024,224],"sourceSHA256":"8a5fb5be452e7b86ed48de9faa3cbf0f069dd1ea7f7f603301c90d2408ac0067","rgbaSHA256":"b84833d7deebb53785478a612f4b8d0a1f154133583a0367620938ac5b9ece5d"},"greenhouse":{"offset":[0,225],"size":[1024,277],"sourceSHA256":"a62abc891096b3f3ac8b27d5e211554fd2f2847d87e9729fe8b144534955cd16","rgbaSHA256":"d6bf38bad56d34773cd6c7f946b403dd48fafba206c81408bf93f1a883cf1cae"},"study":{"offset":[0,503],"size":[1024,96],"sourceSHA256":"9070670f349eeb78823cd6117cc6407f8cd39fb3db702c1fa494843de898a7c0","rgbaSHA256":"fe175a5efe97c794eac00dd2b52e3cc79b5dabdee96821445779dbbf763d4d5f"},"terrace":{"offset":[0,600],"size":[1024,222],"sourceSHA256":"832c2f0fdfc284670c254ab90fd7d74d1effcb97a754e5d46d25c413c78e3893","rgbaSHA256":"2bae2a43816f40a123afdcdd4d25b7e5084c9c79c418065258baeb22d218a65c"},"workshop":{"offset":[0,823],"size":[1024,385],"sourceSHA256":"183883fb20e376605aadf7900e53d9da8c1b548ef500ff24450e2d448287e799","rgbaSHA256":"7d10e1a1651475f8cd5f026ff03b16f0e5899988ae3a791c6f08f908585a31e2"}}};
let shared=null;
function image(){
 if(!shared)shared=(async()=>{const im=new Image();im.src=assetUrl(pack.url);await im.decode();if(im.naturalWidth!==pack.size[0]||im.naturalHeight!==pack.size[1])throw Error('World body pack dimensions');return im;})();
 return shared;
}
export async function loadWorldBodySlices(atlas){
 const room=atlas.url.split('/').at(-1).replace(/\.webp$/,'');
 const entry=pack.rooms[room];
 if(!entry||entry.sourceSHA256!==atlas.sha256||entry.size.some((v,i)=>v!==atlas.size[i]))throw Error('Unregistered world body pack source '+room);
 const im=await image(),[ox,oy]=entry.offset,slices=new Map();
 const results=await Promise.allSettled(atlas.bodies.map(async item=>{
  const [x,y,w,h]=item.rect;const bitmap=await globalThis.createImageBitmap(im,ox+x,oy+y,w,h);slices.set(item.id,bitmap);
 }));
 const rejected=results.find(r=>r.status==='rejected');if(rejected){for(const b of slices.values())b.close();throw rejected.reason;}
 return slices;
}
