// Audited, fixed kitchen viewport-only immutable static source crops.
 // Originals and dynamic textures remain unchanged. Never use for a whole-world camera.
import {KITCHEN_TEXTURES,createKitchenCommands} from "./kitchen-gpu-scene.js";
export const STATIC_CROPS=Object.freeze({"sky":{"originalSize":[1344,756],"rect":[300,193,175,187],"asset":["sky-kitchen-crop.png",175,187,"a4e00cd69a1e9cb37a4f4b3623731fbb878c17f8a9fd450f5165efb9df59d882"],"originalSha":"89d1d7d6e8ba25e8a73052bad11d002be57f082e218da30ea29bf5a7821e2458"},"base-consolidated-0":{"originalSize":[1997,1240],"rect":[297,282,322,344],"asset":["base-consolidated-0-kitchen-crop.png",322,344,"cc2f40680110309d7ac83d5a14bb3a80b0fc9cac52c3a3d3cf95ebfc1cc0bf22"],"originalSha":"9e59ed9db971ce8520e76303c9c9ef44200d59c557fcadc9f201efb9645af1b3"},"house-3":{"originalSize":[956,650],"rect":[100,99,322,344],"asset":["house-3-kitchen-crop.png",322,344,"0578656a4f02584e8de7d4d4f84b160198413fd7f600c16f856a8991580f1a8d"],"originalSha":"86e9c2f7e845f7bc9c631dcdca47fa2d7f78b7e475ce9dedd2b28f8f681033b7"},"sofa-0":{"originalSize":[534,200],"rect":[0,0,161,75],"asset":["sofa-0-kitchen-crop.png",161,75,"ac82c875ab0a2921f2709474405668f7ae5552417000e0f5df19ac1317faf5b7"],"originalSha":"b66004a172ef105c6df14874469a8a8e9a4404a628acdc73ff83fdb6cc7cba6a"},"table-consolidated-2":{"originalSize":[1793,957],"rect":[199,85,322,344],"asset":["table-consolidated-2-kitchen-crop.png",322,344,"b0cddf600536b651e0818236b89de6e3f9eb81191f6e7cfc6c5f6e21cc59a72b"],"originalSha":"7ce457cd2820383513842c34cdf34fd3faf6e18e0c05f60f4d81394563efd425"}});
export const CROPPED_KITCHEN_TEXTURES=Object.freeze(Object.fromEntries(Object.entries(KITCHEN_TEXTURES).map(([k,v])=>{
 const c=STATIC_CROPS[k];if(!c)return [k,v];
 if(v[1]!==c.originalSize[0]||v[2]!==c.originalSize[1]||v[3]!==c.originalSha)throw Error("Static crop source changed "+k);
 return [k,Object.freeze(c.asset.slice())];
})));
export function cropStaticCommand(c){
 const crop=STATIC_CROPS[c.key];if(!crop)return c;
 const [w,h]=crop.originalSize,[x,y,cw,ch]=crop.rect;
 if(c.kind==="shape"||c.parentLocal!==null||c.alpha!==1||c.source.length!==4||c.source.some((n,i)=>n!==[0,0,w,h][i]))throw Error("Static source command changed "+c.key);
 const q=c.quad,[l,t,r,, ,b]=q;
 if(q.length!==8||q.some((n,i)=>!Number.isFinite(n)||n!==[l,t,r,t,l,b,r,b][i])||r<=l||b<=t)throw Error("Static quad changed "+c.key);
 const a=l+(r-l)*x/w,d=t+(b-t)*y/h,z=l+(r-l)*(x+cw)/w,f=t+(b-t)*(y+ch)/h;
 return Object.freeze({...c,source:Object.freeze([0,0,cw,ch]),quad:Object.freeze([a,d,z,d,a,f,z,f])});
}
export function createKitchenCroppedCommands(map){
 const build=createKitchenCommands(map),cache=new Map();
 return function(state,skyScale){
  const commands=build(state,skyScale);
  for(let i=0;i<commands.length;i++){
   const c=commands[i];if(!STATIC_CROPS[c.key])continue;
   let saved=cache.get(c.key);
   if(!saved){saved={original:c,result:cropStaticCommand(c)};cache.set(c.key,saved);}
   else if(c.kind=== "shape"||c.alpha!==saved.original.alpha||c.parentLocal!==saved.original.parentLocal||c.source.length!==4||c.quad.length!==8||
      c.source.some((n,j)=>n!==saved.original.source[j])||c.quad.some((n,j)=>n!==saved.original.quad[j]))throw Error("Fixed crop camera or source command changed "+c.key);
   commands[i]=saved.result;
  }
  return commands;
 };
}
