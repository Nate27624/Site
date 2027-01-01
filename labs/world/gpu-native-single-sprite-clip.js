// Admission for the known, literal source cut; the rendering primitive itself
// is generic. Unknown path/source/pose support falls back to the original
// stencil push/leaf/pop. Never rewrite the authoritative command stream.
import {packCompoundClip} from "./gpu-native-stencil-scopes.js";
import {parseNativeClipPath} from "./native-shelf-clip.js";
const finite=(x,n)=>Array.isArray(x)&&x.length===n&&x.every(v=>Number.isFinite(v)&&Math.abs(v)<=4096);
const exact=(a,b)=>JSON.stringify(a)===JSON.stringify(b);
const keys=(o,k)=>o&&typeof o==="object"&&exact(Object.keys(o).sort(),k.slice().sort());
const xy=([a,b,c,d,e,f],[x,y])=>[a*x+c*y+e,b*x+d*y+f];
export function singleSpriteClip(commands,index,parentDepth){
 const a=commands[index],c=commands[index+1],b=commands[index+2],s=a?.scope;
 if(!Number.isInteger(parentDepth)||parentDepth<1||parentDepth>=6||
    a?.kind!=="clip-push"||!keys(s,["paths"])||!Array.isArray(s.paths)||s.paths.length!==1||
    b?.kind!=="clip-pop"||!keys(b,["kind"])||
    (c?.kind!==undefined&&c.kind!=="sprite")||c?.key!=="shelfSource"||
    !exact(c.source,[0,0,66,131])||!exact(c.nativeArgs,[670,229])||
    !finite(c.quad,8)||!finite(c.parentLocal,8)||!finite(c.nativeAffine,6)||
    !Number.isFinite(c.alpha)||c.alpha<0||c.alpha>1||!Array.isArray(c.nativeClips))return null;
 const path=s.paths[0],loop=path?.segments?.[0],source=c.nativeClips.at(-1);
 if(!keys(path,["op","rule","segments"])||path.op!=="intersect"||path.rule!=="nonzero"||
   !Array.isArray(path.segments)||path.segments.length!==1||!Array.isArray(loop)||loop.length!==4||
   !source||source.rule!=="nonzero"||!exact(source.ops,[])||!exact(source.matrix,c.nativeAffine)||typeof source.svg!=="string")return null;
 const m=c.nativeAffine,[A,B,C,D,E,F]=m,det=A*D-B*C;
 if(!Number.isFinite(det)||Math.abs(det)<1e-8)return null;
 const q=[[670,229],[736,229],[670,360],[736,360]].flatMap(v=>xy(m,v));
 if(!exact(q,c.quad))return null;
 try{
  const literal=parseNativeClipPath(source.svg);
  if(literal.length!==1||literal[0].length!==4)return null;
  let sign=0;
  for(let i=0;i<4;i++){
   const e=loop[i],n=loop[(i+1)%4],l=literal[0][i];
   if(!keys(e,["kind","from","to"])||e.kind!=="line"||l.kind!=="line"||
      !finite(e.from,2)||!finite(e.to,2)||!exact(e.to,n.from)||
      !exact(e.from,xy(m,l.from))||!exact(e.to,xy(m,l.to)))return null;
   const [x,y]=l.from;
   // Known literal cut lies inside the source image. Retain parent-local
   // clipping anyway: no support approximation or inferred depth semantics.
   if(x<=670||x>=736||y<=229||y>=360)return null;
   const z=(e.to[0]-e.from[0])*(n.to[1]-n.from[1])-(e.to[1]-e.from[1])*(n.to[0]-n.from[0]);
   if(!Number.isFinite(z)||Math.abs(z)<1e-8||sign&&Math.sign(z)!==sign)return null;
   sign=Math.sign(z);
  }
  const packed=packCompoundClip(s);
  if(packed.rect!==null||packed.edgeCount!==4||packed.pathCount!==1||
    !exact(Array.from(packed.paths.subarray(0,4)),[0,4,0,0]))return null;
  return {sprite:c,edges:packed.edges.slice(0,16)};
 }catch{return null;}
}
