// Offline numerical prerequisite only. Not a renderer/asset admission API.
// The SHA identity refers to exact raw top-down RGBA8 packed source, not
// source image authority. A later private registry must verify/brand bytes.
const F=Object.freeze;
const need=(ok,s)=>{if(!ok)throw Error("Packed sky probe HOLD: "+s);};
export const PACKED_SKY_PROBE=F({
 sourceSHA256:"89d1d7d6e8ba25e8a73052bad11d002be57f082e218da30ea29bf5a7821e2458",
 packedSHA256:"f93164eb5ae3aafa61bd492afa0527fb92bf7f4fe57f895de54d64567a203ac2",
 bytes:4064256,decoder:"libwebp 1.5.0",slot:F({page:0,x:2054,y:721,width:1344,height:756}),
 pageSize:F([3695,3340]),atlasPages:2,atlasPixels:17777160,
 orientation:"top-down",chromaSize:F([672,378]),channels:F(["Y","U","V","255"]),
 sourceOnly:true
});
const close=(a,b)=>Number.isFinite(a)&&Math.abs(a-b)<1e-9;
const clamp=(v,a,b)=>Math.min(b,Math.max(a,v));
export function packedSkySourceProbe({command,skyScale,slot,pageSize,atlasPages,atlasPixels,orientation}){
 const s=PACKED_SKY_PROBE.slot;
 need(command?.key==="sky"&&(command.kind===undefined||command.kind==="sprite")&&command.alpha===1&&command.parentLocal==null&&
  Array.isArray(command.source)&&command.source.length===4&&command.source.every((v,i)=>v===[0,0,1344,756][i]),"canonical sky root");
 need(Number.isFinite(skyScale)&&skyScale>0&&orientation==="top-down"&&slot&&Object.keys(s).every(k=>slot[k]===s[k])&&
  Array.isArray(pageSize)&&pageSize.length===2&&pageSize.every((v,i)=>v===PACKED_SKY_PROBE.pageSize[i])&&
  atlasPages===2&&atlasPixels===17777160,"exact unchanged atlas/orientation");
 const w=1344*skyScale,h=756*skyScale,x=(1344-w)/2,y=(756-h)/2,q=[x,y,x+w,y,x,y+h,x+w,y+h];
 need(Array.isArray(command.quad)&&command.quad.length===8&&command.quad.every((v,i)=>close(v,q[i])),"changed quad or painter orientation");
 // No source brand, GPU upload, backend selection or shader is authorized
 // by this object. It only witnesses original geometry and channel layout.
 return F({sourceOnly:true,slot:s,pageSize:PACKED_SKY_PROBE.pageSize,quad:F(q),extraPages:0,extraPixels:0,extraTextureBytes:0});
}
export function packedSkySampleProbe(u,v){
 need(Number.isFinite(u)&&Number.isFinite(v),"invalid source sample coordinate");
 const {slot:s,pageSize:[pw,ph]}=PACKED_SKY_PROBE;
 // Convert pixel-center relative luma coordinates to the packed texel-center
 // UVs. Compute chroma from the ORIGINAL coordinate; clamp separately.
 const uv=(x,y,w,h)=>F([(s.x+clamp(x,0,w-1)+.5)/pw,(s.y+clamp(y,0,h-1)+.5)/ph]);
 return F({luma:uv(u,v,1344,756),chroma:uv(u/2-.25,v/2-.25,672,378)});
}
export function packedSkyBt601Probe(Y,U,V){
 need([Y,U,V].every(v=>Number.isFinite(v)&&v>=0&&v<=255),"invalid bilinear plane sample");
 const y=1.16438356*(Y-16),u=U-128,v=V-128;
 return F([y+1.596027*v,y-.391762*u-.812968*v,y+2.01723214*u].map(v=>clamp(v,0,255)));
}
