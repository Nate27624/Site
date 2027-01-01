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

// Frozen command sequence witness for the *future* shader feature. No shader
// string or executable program, no production root admission. Only the sole
// canonical first sky root may request the typed sampler.
// Precompute inward representable f32 center bounds. Shader plan must clamp
// UV after f32 arithmetic too, avoiding a fractional neighbor read at an
// atlas edge. No actual GLSL or driver precision validated here.
function inward(v,min){const f=Math.fround(v);if(min?f>=v:f<=v)return f;const buf=new ArrayBuffer(4),a=new Float32Array(buf),b=new Uint32Array(buf);a[0]=f;b[0]+=min?1:-1;return a[0];}
const samplerBounds=F({luma:F([inward((2054+.5)/3695,true),inward((721+.5)/3340,true),inward((2054+1343+.5)/3695,false),inward((721+755+.5)/3340,false)]),chroma:F([inward((2054+.5)/3695,true),inward((721+.5)/3340,true),inward((2054+671+.5)/3695,false),inward((721+377+.5)/3340,false)])});
export function packedSkyF32SampleProbe(u,v){need(Number.isFinite(u)&&Number.isFinite(v),"invalid f32 source coordinate");const f=Math.fround,s=PACKED_SKY_PROBE.slot;u=f(u);v=f(v);const uv=(x,y,w,h,b)=>F([clamp(f(f(f(s.x+clamp(x,0,w-1))+.5)/3695),b[0],b[2]),clamp(f(f(f(s.y+clamp(y,0,h-1))+.5)/3340),b[1],b[3])]);return F({luma:uv(u,v,1344,756,samplerBounds.luma),chroma:uv(f(f(u*.5)-.25),f(f(v*.5)-.25),672,378,samplerBounds.chroma)});}
const rootPlans=new WeakMap();
function deeplyFrozen(v,seen=new Set()){if(!v||typeof v!=="object")return true;if(seen.has(v))return false;seen.add(v);const ok=Object.isFrozen(v)&&Object.values(v).every(x=>deeplyFrozen(x,seen));seen.delete(v);return ok;}
export function planHeldPackedSkyRoot({commands,view,atlas}){
 need(Array.isArray(commands)&&deeplyFrozen(commands)&&commands.length>0,"frozen original command sequence");
 const root=commands[0];let count=0;
 function visit(v,allow=false){
  if(typeof v==="string"){if(v==="sky"){need(allow,"foreign/nested sky reference");count++;}return;}
  if(!v||typeof v!=="object")return;
  for(const [k,x] of Object.entries(v))visit(x,allow&&k==="key");
 }
 for(let i=0;i<commands.length;i++)visit(commands[i],i===0);
 need(count===1&&root.key==="sky","sole first authored sky");
 const slot=atlas?.locations.get("sky"),page=atlas?.pages[0],canonical=packedSkySourceProbe({command:root,skyScale:view.skyScale,slot,pageSize:[page?.width,page?.height],atlasPages:atlas?.pages.length,atlasPixels:atlas?.pixels,orientation:"top-down"});
 const plan=F({sourceOnly:true,shaderExecutable:false,normalRgbaAllowed:false,rootIndex:0,textureReads:2,precision:"highp-f32-required",textureFormat:"RGBA8",lumaChannel:"r",chromaChannels:"gb",chromaCenter:F([-.25,-.25]),separatePlaneClamp:true,inwardF32SamplerBounds:samplerBounds,limitedRangeBT601:true,outputAlpha:1,canonical});
 rootPlans.set(plan,{commands,root});return plan;
}
export function validateHeldPackedSkyRoot(plan,commands){
 const m=rootPlans.get(plan);return !!m&&m.commands===commands&&m.root===commands[0]&&deeplyFrozen(commands);
}
