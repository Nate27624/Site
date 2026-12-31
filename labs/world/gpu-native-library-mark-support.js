// Optional bounded mark for the EXACT original library foreground scope.
// It changes only stencil shader raster support, after the complete reusable
// bit clear. No clip equation, sprite geometry, draw order or color changes.
import {shelfForegroundClip} from "./native-shelf-clip.js";
import {nativeStencilSupport} from "./gpu-native-stencil-scopes.js";
const sourcePaths=JSON.stringify(shelfForegroundClip().paths);
const finite=(v,n)=>Array.isArray(v)&&v.length===n&&v.every(Number.isFinite);
const isForeground=c=>c?.kind==="clip-push"&&c.scope&&Object.keys(c.scope).length===1&&Array.isArray(c.scope.paths)&&c.scope.paths.length===2&&c.scope.paths.every(p=>p.op==="intersect"&&p.rule==="evenodd")&&JSON.stringify(c.scope.paths)===sourcePaths;
const quadBox=c=>{
 if(!finite(c.quad,8))return null;
 const q=c.quad;
 if(Math.abs(q[6]-q[2]-q[4]+q[0])>1e-5||Math.abs(q[7]-q[3]-q[5]+q[1])>1e-5)return null;
 return [Math.min(q[0],q[2],q[4],q[6]),Math.min(q[1],q[3],q[5],q[7]),Math.max(q[0],q[2],q[4],q[6]),Math.max(q[1],q[3],q[5],q[7])];
};
function leafBox(c){
 if(c.kind===undefined||c.kind==="sprite"||c.kind==="shape"&&c.shape==="linear")return quadBox(c);
 // The exact analytic fragment shader discards outside vClip before
 // evaluating AA/geometry. Its AA-expanded geometry cannot write beyond
 // this clip even when the actual native polygon is larger than the slot.
 if(c.kind==="shape"&&c.shape==="native-analytic"&&finite(c.clip,4)&&c.clip[2]>=c.clip[0]&&c.clip[3]>=c.clip[1])return c.clip;
 return null;
}
// Source-derived support for all descendant leaf draws of one exact
// foreground scope. Unknown/empty/unbalanced descendants fail to old full
// scissor rather than claiming an unsupported geometry bound. This scans
// only the two matched original source scopes, not all actors every frame.
export function libraryForegroundWorldSupport(commands,index){
 if(!isForeground(commands[index]))return null;
 let depth=1,l=Infinity,t=Infinity,r=-Infinity,b=-Infinity,seen=0;
 for(let i=index+1;i<commands.length;i++){
  const c=commands[i];
  if(c.kind==="clip-push"){depth++;continue;}
  if(c.kind==="clip-pop"){if(--depth===0){
   if(!seen||![l,t,r,b].every(Number.isFinite)||r<l||b<t||Math.max(Math.abs(l),Math.abs(t),Math.abs(r),Math.abs(b))>4096)return null;
   return [l,t,r-l,b-t];
  }continue;}
  const q=leafBox(c);if(!q)return null;
  l=Math.min(l,q[0]);t=Math.min(t,q[1]);r=Math.max(r,q[2]);b=Math.max(b,q[3]);seen++;
 }
 return null;
}
export function libraryForegroundMarkSupport(commands,index,projection,dirty){
 // Apply only the bounded production world coordinate/backing regime.
 // Single precision math error for coordinates <=4096, scales within this
 // band and offsets/backing <=32768 is far below one backing pixel, incl
 // inverse clip evaluation. Existing nativeStencilSupport uses one apron.
 if(!finite(projection,4)||projection[0]<1/256||projection[1]<1/256||projection[0]>16||projection[1]>16||Math.abs(projection[2])>32768||Math.abs(projection[3])>32768||
 !finite(dirty,4)||!dirty.every(Number.isInteger)||dirty.some(v=>v<0||v>32768)||dirty[0]>=dirty[2]||dirty[1]>=dirty[3])return null;
 const box=libraryForegroundWorldSupport(commands,index);
 // Null return = unsupported, use old behavior; a returned object whose
 // scissor is null = known empty support, still clear bit and push stencil.
 return box?{box,scissor:nativeStencilSupport(box,projection,dirty)}:null;
}
