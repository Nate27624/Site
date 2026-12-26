import assert from 'node:assert/strict';
import {createHash} from 'node:crypto';
import {preparedHitAlpha} from '../src/player/input/prepared-hit-alpha.js';
globalThis.realmAssetVersions=Object.fromEntries(Object.values(preparedHitAlpha).map(s=>[s.asset,s.assetSha256.slice(0,12)]));
const {preparedAlphaAt}=await import('../src/player/input/source-hit-alpha.js');
const {assetUrl}=await import('../src/app/asset-url.js');
for(const [id,spec] of Object.entries(preparedHitAlpha)){
 const image={complete:true,naturalWidth:spec.width,naturalHeight:spec.height,currentSrc:assetUrl(spec.asset)};
 const all=new Uint8Array(spec.width*spec.height);
 for(let y=0;y<spec.height;y++)for(let x=0;x<spec.width;x++)
  all[y*spec.width+x]=preparedAlphaAt(id,image,x,y);
 assert.equal(createHash('sha256').update(all).digest('hex'),spec.alphaSha256);
 assert.equal(preparedAlphaAt(id,image,-1,1),0);
 assert.equal(preparedAlphaAt(id,image,spec.width,1),0);
 for(const patch of [{complete:false},{naturalWidth:1},{currentSrc:'blob:edited'},{currentSrc:image.currentSrc+'old'}])
  assert.equal(preparedAlphaAt(id,{...image,...patch},0,0),null);
}
console.log('369k exact prepared coffee-table and sofa source alpha values; edited/stale/fallback sources stay native.');
