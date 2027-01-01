// Verified decoded source lease authority. The registry alone owns close();
// no Bitmap/Canvas/typed array lives in published world snapshots.
export const PUPPY_SOURCE_CAP="native-owned-puppy-raster-source";
export const PUPPY_SOURCE_SHA="87ee8ed0fa3f0753d6af3704817334091fd7fb850db7cd17ff23fcd0e3e2eab6";
export const PUPPY_ALPHA_SHA="454bf73c5c2edc20e38481e2e9633ceedd70e7f2d7503d6f4d3bcfeea98a4f95";
const authorities=new WeakSet(),need=(ok,m)=>{if(!ok)throw Error("HOLD puppy source lease: "+m);};
export function isPuppyLeaseAuthority(x){return authorities.has(x);}
export function createPuppyLeaseAuthority(){
 const records=new WeakMap();let latest=0,current=null;
 const record=l=>{const r=records.get(l);need(r&&current===l,"foreign, stale or revoked lease");return r;};
 const port=Object.freeze({
  // Caller is the registry after hash-verified source+alpha and unique decode.
  issue({generation,bitmap,sourceSha256,alphaSha256}){
   need(Number.isSafeInteger(generation)&&generation>latest&&!current&&bitmap&&bitmap.width===80&&bitmap.height===65&&sourceSha256===PUPPY_SOURCE_SHA&&alphaSha256===PUPPY_ALPHA_SHA,"unverified or reused generation source");
   const l=Object.freeze({generation,key:"puppy",sourceSha256,alphaSha256,width:80,height:65});
   records.set(l,{bitmap,onRevoke:null});latest=generation;current=l;return l;
  },
  live:l=>records.has(l)&&l===current,
  borrow:l=>record(l).bitmap,
  subscribe(l,onRevoke){const r=record(l);need(typeof onRevoke==="function"&&!r.onRevoke,"duplicate source subscriber");r.onRevoke=onRevoke;
   return ()=>{if(records.get(l)===r&&r.onRevoke===onRevoke)r.onRevoke=null;};},
  revoke(l){const r=record(l);records.delete(l);current=null;const cb=r.onRevoke;r.onRevoke=null;r.bitmap=null;cb?.();}
 });
 authorities.add(port);return port;
}
