import assert from 'node:assert/strict';
import fs from 'node:fs';
import vm from 'node:vm';
const code=fs.readFileSync(new URL('../src/app/preload-art.js',import.meta.url),'utf8');
function links(search,layered=true){
 const out=[];
 vm.runInNewContext(code,{URLSearchParams,location:{search},realmAssetVersions:{'layered/accent-atlas.webp':'hash'},
 document:{documentElement:{classList:{contains:()=>layered}},createElement:()=>({}),head:{append:l=>out.push(l)}}});
 return JSON.parse(JSON.stringify(out));
}
assert.deepEqual(links('?view=full'),[]);
assert.deepEqual(links('?preload=accent',false),[]);
assert.deepEqual(links('?preload=accent'),[{rel:'preload',as:'image',href:'assets/layered/accent-atlas.webp?v=hash',fetchPriority:'auto'}]);
const art=links('?preload=art&kitchen=owner');
assert.equal(art.length,4);assert(art.every(l=>l.fetchPriority==='low'));
console.log('Critical accent-only preload is independently selectable, versioned and never affects the legacy/default route.');
