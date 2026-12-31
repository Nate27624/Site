// Pure renderer-neutral sprite command IR; no canvas, DOM or per-frame pixels.
// Actual native authors may use only this supported affine sprite subset.
export function spriteTokens(sizes){
 const out=Object.create(null);for(const [key,s] of Object.entries(sizes)){
  if(!Array.isArray(s)||s.length!==2||s.some(v=>!Number.isSafeInteger(v)||v<1))throw Error("Invalid texture "+key);
  out[key]=Object.freeze({key,width:s[0],height:s[1],naturalWidth:s[0],naturalHeight:s[1]});
 }return out;
}
export const rectQuad=([x,y,w,h])=>[x,y,x+w,y,x,y+h,x+w,y+h];
export function createSpriteRecorder(tokens){
 const identity=()=>[1,0,0,1,0,0];
 let matrix=identity(),alpha=1,stack=[],out=[];
 const project=(x,y)=>{const [a,b,c,d,e,f]=matrix;return [a*x+c*y+e,b*x+d*y+f];};
 const mult=([a,b,c,d,e,f])=>{const[A,B,C,D,E,F]=matrix;matrix=[A*a+C*b,B*a+D*b,A*c+C*d,B*c+D*d,A*e+C*f+E,B*e+D*f+F];};
 const api={
  save(){stack.push([matrix.slice(),alpha]);},
  restore(){if(!stack.length)throw Error("Unbalanced sprite restore");[matrix,alpha]=stack.pop();},
  translate(x,y){mult([1,0,0,1,x,y]);},
  scale(x,y){mult([x,0,0,y,0,0]);},
  rotate(a){mult([Math.cos(a),Math.sin(a),-Math.sin(a),Math.cos(a),0,0]);},
  get globalAlpha(){return alpha;},set globalAlpha(v){if(!Number.isFinite(v)||v<0||v>1)throw Error("Invalid alpha");alpha=v;},
  drawImage(im,...p){
   if(!im||tokens[im.key]!==im)throw Error("Unexpected mutable or unpinned source");
   let src,dst;
   if(p.length===2){src=[0,0,im.width,im.height];dst=[...p,im.width,im.height];}
   else if(p.length===4){src=[0,0,im.width,im.height];dst=p;}
   else if(p.length===8){src=p.slice(0,4);dst=p.slice(4);}
   else throw Error("Unsupported drawImage arity");
   const [x,y,w,h]=src;
   if([...src,...dst].some(v=>!Number.isFinite(v))||x<0||y<0||w<1||h<1||x+w>im.width||y+h>im.height||dst[2]<=0||dst[3]<=0)throw Error("Invalid source cell/quad");
   const q=rectQuad(dst),quad=[];for(let i=0;i<8;i+=2)quad.push(...project(q[i],q[i+1]));
   out.push({key:im.key,source:src,quad,alpha,parentLocal:null});
  },
  finish(){if(stack.length)throw Error("Unbalanced author transforms");const r=out;out=[];matrix=identity();alpha=1;return r;}
 };
 // Any unsupported Canvas path/vector method intentionally throws TypeError;
 // future shader/vector ports must add explicit op codes, not raster fallback.
 return api;
}
export function paintOrderedCommands(g,sprites,commands){
 for(const c of commands){
  const im=sprites[c.key];if(!im||c.parentLocal!==null)throw Error("Unsupported sprite or clip");
  const [x,y,x1,y1,x2,y2]=c.quad;
  g.save();g.globalAlpha=c.alpha;g.transform(x1-x,y1-y,x2-x,y2-y,x,y);
  g.drawImage(im,...c.source,0,0,1,1);g.restore();
 }
}
// Given two axis-aligned integer rects, union them into disjoint horizontal
// bands, merge contiguous x intervals in each band. No double source-over.
export function disjointRectUnion(rects){
 const edges=[...new Set(rects.flatMap(r=>[r[1],r[3]]))].sort((a,b)=>a-b),out=[];
 for(let i=1;i<edges.length;i++){
  const t=edges[i-1],b=edges[i];
  const spans=rects.filter(r=>r[1]<b&&r[3]>t).map(r=>[r[0],r[2]]).sort((a,b)=>a[0]-b[0]);
  let q=null;
  for(const s of spans){
   if(q&&s[0]<=q[1])q[1]=Math.max(q[1],s[1]);
   else{if(q)out.push([q[0],t,q[1],b]);q=s.slice();}
  }if(q)out.push([q[0],t,q[1],b]);
 }
 return out;
}
