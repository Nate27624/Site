// Optional exact transport envelope. Canonical manifest rows remain the
// authority for raw bytes; only compressed transport is different.
export const NATIVE_BINARY_TRANSPORT=Object.freeze(Object.fromEntries(Object.entries({"test/gear-variant/gear-hit.bin":{"destination":"test/packed-binary/gear-hit.bin.zlib","rawBytes":106352,"rawSha256":"4330962bfbb3155f897d4bdaff8563c4cf7d6172f18f69aeddb787ff2a81e6cf","bytes":9058,"sha256":"889c630838bcc532bc5c810b4ef58c88f8eb1b43798db39cc9ca43fb0fe7efc3"},"test/orrery-hit.bin":{"destination":"test/packed-binary/orrery-hit.bin.zlib","rawBytes":116616,"rawSha256":"893cdadf9266e2d0bdeabd4721a6a68be7d518e95a84dc27bb090110dbabd436","bytes":1491,"sha256":"97e2880c338848636dd9752f5cd75747a4c0281cd383b465f4ca986b79295a1c"},"test/sofa-hit.bin":{"destination":"test/packed-binary/sofa-hit.bin.zlib","rawBytes":303788,"rawSha256":"93c499acb6d0c12f164201b7e84310b4c7a0ebb623726ce834c0fe77ac7a14c8","bytes":1485,"sha256":"f9dd4477c7871b368ba43d349637610f898d4717e5c1f43b9654e325a8b09036"},"test/world-depth-alpha.bin":{"destination":"test/packed-binary/world-depth-alpha.bin.zlib","rawBytes":480360,"rawSha256":"86c5357a47123dcaf132b53c50d663650f62072191b44ccd94bed19064578e25","bytes":46809,"sha256":"4b83bcc5858cecd92df61236aef2ccd3a4e345d9c0bbacd8308e922dc38b3f0e"}}).map(([k,v])=>[k,Object.freeze(v)])));
export async function inflatePinnedBinary(encoded,pin,gate){
 if(typeof DecompressionStream!=="function")throw Error("Packed binary decompressor unavailable");
 gate();const reader=new Blob([encoded]).stream().pipeThrough(new DecompressionStream("deflate")).getReader(),out=new Uint8Array(pin.rawBytes);
 let used=0,done=false;
 try{
  while(true){gate();const next=await reader.read();gate();if(next.done){done=true;break;}if(!(next.value instanceof Uint8Array)||used+next.value.byteLength>out.byteLength)throw Error("Packed binary output exceeds exact bound");
   out.set(next.value,used);used+=next.value.byteLength;
  }
  if(used!==out.byteLength)throw Error("Packed binary output length mismatch");
  return out;
 }finally{if(!done)try{await reader.cancel();}catch{}reader.releaseLock();}
}
