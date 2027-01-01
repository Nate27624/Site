// Reusable native GPU stencil scopes. No CPU raster, texture upload, readback.
// Engine must provide current framebuffer with >=8 stencil bits and own GL
// color/scissor/depth state. This utility is opt-in; unsupported sources HOLD.
import {createNativeStrokeBatch} from './gpu-native-stroke-batch.js';
import {createSceneProgram} from '../../src/engine/render/scene-v2/gpu-backend.js';
export const CLIP_MAX_EDGES=96,CLIP_MAX_PATHS=12,CLIP_MAX_SEGMENTS=96;
export const STENCIL_CLIP_VERTEX=`#version 300 es
void main(){vec2 p=vec2(gl_VertexID==1?3.:-1.,gl_VertexID==2?3.:-1.);gl_Position=vec4(p,0.,1.);}`;
export const STENCIL_CLIP_FRAGMENT=`#version 300 es
precision highp float;
precision highp int;
uniform vec2 uSize;uniform vec4 uProj;
uniform vec4 uEdges[96];uniform vec4 uCurves[96];uniform ivec4 uPaths[12];uniform int uPathCount;
uniform vec4 uRect;uniform int uHasRect;uniform int uMode;
uniform int uSegmentCount;uniform float uRadius;
uniform vec4 uColor;
out vec4 color;
int curveRoot(vec2 p,vec2 a,vec2 c,vec2 b,float t){
 float dy=2.*mix(c.y-a.y,b.y-c.y,t);
 if(abs(dy)<1e-7)return 0;
 if(dy>0.?(t<0.||t>=1.):(t<=0.||t>1.))return 0;
 float x=mix(mix(a.x,c.x,t),mix(c.x,b.x,t),t);
 if(x<=p.x)return 0;return dy>0.?1:-1;
}
int curveWind(vec2 p,vec2 a,vec2 c,vec2 b){
 float A=a.y-2.*c.y+b.y,B=2.*(c.y-a.y),C=a.y-p.y;
 if(abs(A)<1e-7){if(abs(B)<1e-7)return 0;return curveRoot(p,a,c,b,-C/B);}
 float D=B*B-4.*A*C;if(D<=0.)return 0;float q=sqrt(D);
 return curveRoot(p,a,c,b,(-B-q)/(2.*A))+curveRoot(p,a,c,b,(-B+q)/(2.*A));
}
bool insidePath(vec2 p,ivec4 path){
 int wind=0;
 for(int j=0;j<96;j++){
  if(j>=path.y)break;
  vec4 e=uEdges[path.x+j],q=uCurves[path.x+j];vec2 a=e.xy,b=e.zw;
  if(q.z>.5){wind+=curveWind(p,a,q.xy,b);continue;}
  float side=(b.x-a.x)*(p.y-a.y)-(b.y-a.y)*(p.x-a.x);
  if(a.y<=p.y){if(b.y>p.y&&side>0.)wind++;}
  else if(b.y<=p.y&&side<0.)wind--;
 }
 return path.z==1?abs(wind)%2==1:wind!=0;
}
bool insideStrokeUnion(vec2 p){
 for(int i=0;i<96;i++){
  if(i>=uSegmentCount)break;vec4 e=uEdges[i];vec2 a=e.xy,d=e.zw-a;
  float dd=dot(d,d),t=dd>0.?clamp(dot(p-a,d)/dd,0.,1.):0.;
  if(length(p-(a+t*d))<=uRadius)return true;
 }return false;
}
void main(){
 vec2 p=(vec2(gl_FragCoord.x,uSize.y-gl_FragCoord.y)-uProj.zw)/uProj.xy;
 if(uMode==0){
  if(uHasRect!=0&&(p.x<uRect.x||p.y<uRect.y||p.x>uRect.x+uRect.z||p.y>uRect.y+uRect.w))discard;
  for(int i=0;i<12;i++){if(i>=uPathCount)break;ivec4 path=uPaths[i];bool yes=insidePath(p,path);if((path.w==0&&!yes)||(path.w==1&&yes))discard;}
 }else if(uMode==1&&!insideStrokeUnion(p))discard;
 color=uMode==2?uColor:vec4(0.);
}`;
const finite=a=>Array.isArray(a)&&a.every(Number.isFinite);
// Accept exact loops only, no approximate path flattening. Each path is a
// compound loop set with independently declared fill rule and operation.
// Pond provider's rect/intersection/subtract schema is accepted directly.
export function packCompoundClip(scope,edges=new Float32Array(CLIP_MAX_EDGES*4),paths=new Int32Array(CLIP_MAX_PATHS*4),curves=new Float32Array(CLIP_MAX_EDGES*4)){
 if(!scope||typeof scope!=='object')throw Error('Invalid native clip scope');
 let rect=null,edgeCount=0,pathCount=0;
 if(scope.rect!==undefined){if(!finite(scope.rect)||scope.rect.length!==4||scope.rect[2]<=0||scope.rect[3]<=0)throw Error('Invalid native clip rect');rect=scope.rect.slice()}
 const normalized=[];
 for(const [op,loops] of [['intersect',scope.intersection??[]],['subtract',scope.subtract??[]]]){
  if(!Array.isArray(loops))throw Error('Invalid native clip polygons');
  for(const loop of loops)normalized.push({op,rule:'nonzero',loops:[loop]});
 }
 if(scope.paths!==undefined){if(!Array.isArray(scope.paths))throw Error('Invalid native compound paths');normalized.push(...scope.paths)}
 for(const p of normalized){
  if(!['intersect','subtract'].includes(p.op)||!['nonzero','evenodd'].includes(p.rule)||(!Array.isArray(p.loops)&&!Array.isArray(p.segments))||pathCount>=CLIP_MAX_PATHS)throw Error('Unsupported clip path');
  const start=edgeCount;
  function edge(from,to,control=null){
   if(edgeCount>=CLIP_MAX_EDGES||!finite(from)||from.length!==2||!finite(to)||to.length!==2||control!==null&&(!finite(control)||control.length!==2))throw Error('Invalid authored clip edge');
   edges.set([...from,...to],edgeCount*4);curves.set(control?[...control,1,0]:[0,0,0,0],edgeCount++*4);
  }
  for(const loop of p.loops??[]){
   if(!Array.isArray(loop)||loop.length<3||loop.some(q=>!finite(q)||q.length!==2))throw Error('Invalid authored polygon loop');
   for(let i=0;i<loop.length;i++)edge(loop[i],loop[(i+1)%loop.length]);
  }
  for(const loop of p.segments??[]){
   if(!Array.isArray(loop)||!loop.length)throw Error('Invalid authored curved loop');
   for(let i=0;i<loop.length;i++){
    const q=loop[i],next=loop[(i+1)%loop.length];
    if(!['line','quadratic'].includes(q.kind)||JSON.stringify(q.to)!==JSON.stringify(next.from))throw Error('Unclosed authored curved loop');
    edge(q.from,q.to,q.kind==='quadratic'?q.control:null);
   }
  }
  if(edgeCount===start)throw Error('Empty authored clip path');
  paths.set([start,edgeCount-start,p.rule==='evenodd'?1:0,p.op==='subtract'?1:0],pathCount++*4);
 }
 if(!rect&&!pathCount)throw Error('Empty native clip scope');
 return {rect,edges,curves,paths,edgeCount,pathCount};
}
export function packStrokeUnion(segments,width,buffer=new Float32Array(CLIP_MAX_SEGMENTS*4)){
 if(!Number.isFinite(width)||width<=0||!Array.isArray(segments)||!segments.length||segments.length>CLIP_MAX_SEGMENTS)throw Error('Invalid native stroke union');
 for(const [i,s] of segments.entries()){
  if(!finite(s)||s.length!==4)throw Error('Invalid source segment');buffer.set(s,i*4);
 }
 return {buffer,count:segments.length,radius:width/2};
}
// Source numeric oracle for exact non-AA geometry membership. GPU pixel
// qualification still mandatory, especially source clip/stroke antialiasing.
export function compoundContains(scope,point){
 const p=packCompoundClip(scope),[x,y]=point;
 if(p.rect){const [l,t,w,h]=p.rect;if(x<l||y<t||x>l+w||y>t+h)return false}
 for(let i=0;i<p.pathCount;i++){
  const [start,count,rule,op]=p.paths.subarray(i*4,i*4+4);let wind=0;
  for(let j=start;j<start+count;j++){const [a,b,c,d]=p.edges.subarray(j*4,j*4+4),[qx,qy,curve]=p.curves.subarray(j*4,j*4+4);
   if(curve){
    const A=b-2*qy+d,B=2*(qy-b),C=b-y,D=B*B-4*A*C;
    const roots=Math.abs(A)<1e-7?(Math.abs(B)<1e-7?[]:[-C/B]):D<=0?[]:[(-B-Math.sqrt(D))/(2*A),(-B+Math.sqrt(D))/(2*A)];
    for(const t of roots){const dy=2*((qy-b)*(1-t)+(d-qy)*t);if(Math.abs(dy)<1e-7|| (dy>0?(t<0||t>=1):(t<=0||t>1)))continue;const xx=(1-t)**2*a+2*t*(1-t)*qx+t*t*c;if(xx>x)wind+=dy>0?1:-1}
    continue;
   }
   const side=(c-a)*(y-b)-(d-b)*(x-a);
   if(b<=y){if(d>y&&side>0)wind++;}else if(d<=y&&side<0)wind--;
  }
  const inside=rule===1?Math.abs(wind)%2===1:wind!==0;
  if((op===0&&!inside)||(op===1&&inside))return false;
 }
 return true;
}
// Conservative integer backing support for existing binary pixel-center
// tests. Do not restrict stencil-bit clear; restrict only shader work after
// clear, then restore the original dirty scissor. One-pixel apron covers
// float rounding, negative source scale and inclusive source edges.
export function nativeStencilSupport(rect,projection,dirty){
 if(!Array.isArray(rect)||rect.length!==4||!finite(rect)||rect[2]<0||rect[3]<0||!finite(projection)||projection.length!==4||!dirty?.every(Number.isInteger))throw Error("Invalid stencil support projection");
 const [x,y,w,h]=rect,[sx,sy,ox,oy]=projection,ax=x*sx+ox,bx=(x+w)*sx+ox,ay=y*sy+oy,by=(y+h)*sy+oy;
 const l=Math.max(dirty[0],Math.floor(Math.min(ax,bx))-1),t=Math.max(dirty[1],Math.floor(Math.min(ay,by))-1),r=Math.min(dirty[2],Math.ceil(Math.max(ax,bx))+1),b=Math.min(dirty[3],Math.ceil(Math.max(ay,by))+1);
 return l<r&&t<b?[l,t,r,b]:null;
}
export function nativeStrokeSupport(segments,width,projection,sourceToWorld,dirty){
 const xs=[],ys=[];for(const [x,y,u,v] of segments){xs.push(x,u);ys.push(y,v);}const r=width/2,l=Math.min(...xs)-r,t=Math.min(...ys)-r,rr=Math.max(...xs)+r,bb=Math.max(...ys)+r;
 const [sx,sy,ox,oy]=projection,[a,b,c,d]=sourceToWorld;
 return nativeStencilSupport([l,t,rr-l,bb-t],[sx*a,sy*b,sx*c+ox,sy*d+oy],dirty);
}
export function createNativeStencilScopes(gl,{maxDepth=6,batchedNativeStrokes=false}={}){
 if(!Number.isSafeInteger(maxDepth)||maxDepth<1||maxDepth>7)throw Error('Native stencil depth budget');
 let program=null,vao=null,batch=null,active=false,depth=0,size=null,proj=null;
 const e=new Float32Array(CLIP_MAX_EDGES*4),p=new Int32Array(CLIP_MAX_PATHS*4),curves=new Float32Array(CLIP_MAX_EDGES*4),s=new Float32Array(CLIP_MAX_SEGMENTS*4);
 const dispose=()=>{if(active)end();batch?.dispose?.();if(vao)gl.deleteVertexArray(vao);if(program)gl.deleteProgram(program);vao=program=null};
 try{program=createSceneProgram(gl,STENCIL_CLIP_VERTEX,STENCIL_CLIP_FRAGMENT);vao=gl.createVertexArray();if(!program||!vao)throw Error('Stencil program allocation')}
 catch(err){dispose();throw err}
 const uniforms=Object.fromEntries(['uSize','uProj','uEdges[0]','uCurves[0]','uPaths[0]','uPathCount','uRect','uHasRect','uMode','uSegmentCount','uRadius','uColor'].map(k=>[k,gl.getUniformLocation(program,k)]));
 if(Object.values(uniforms).some(v=>v===null)){dispose();throw Error('Stencil shader ABI')}
 if(batchedNativeStrokes){try{batch=createNativeStrokeBatch(gl,{support:nativeStrokeSupport})}catch(e){dispose();throw e}}
 const mask=()=>((1<<depth)-1);
 function state(){
  if(depth){gl.enable(gl.STENCIL_TEST);gl.stencilMask(0);gl.stencilFunc(gl.EQUAL,mask(),mask());gl.stencilOp(gl.KEEP,gl.KEEP,gl.KEEP)}
  else{gl.stencilMask(0);gl.disable(gl.STENCIL_TEST)}
  gl.colorMask(true,true,true,true);
 }
 function begin(width,height,projection){
  if(active||!program||!Number.isInteger(width)||!Number.isInteger(height)||width<=0||height<=0||!finite(projection)||projection.length!==4||projection[0]<=0||projection[1]<=0)throw Error('Invalid stencil frame scope');
  // Must check the actual currently bound destination, including group FBOs.
  if(gl.getParameter(gl.STENCIL_BITS)<maxDepth+1)throw Error('HOLD destination lacks stencil attachment');
  active=true;size=[width,height];proj=projection.slice();depth=0;
  gl.disable(gl.DEPTH_TEST);gl.stencilMask(255);gl.clearStencil(0);gl.clear(gl.STENCIL_BUFFER_BIT);state();
 }
 function bind(mode,projection=proj){
  gl.useProgram(program);gl.bindVertexArray(vao);
  gl.uniform2fv(uniforms.uSize,size);gl.uniform4fv(uniforms.uProj,projection);gl.uniform1i(uniforms.uMode,mode);
 }
 function mark(bit,parent,draw){
  // Clearing a single bit honors the current engine scissor rectangle and
  // does not alter parent stencil bits. No blending/writes to color.
  gl.enable(gl.STENCIL_TEST);gl.stencilMask(bit);gl.clearStencil(0);gl.clear(gl.STENCIL_BUFFER_BIT);
  gl.stencilFunc(gl.EQUAL,parent|bit,parent);gl.stencilOp(gl.KEEP,gl.KEEP,gl.REPLACE);
  gl.colorMask(false,false,false,false);
  try{draw()}finally{gl.colorMask(true,true,true,true)}
 }
 function scissor(rect){const [l,t,r,b]=rect;gl.enable(gl.SCISSOR_TEST);gl.scissor(l,size[1]-b,r-l,b-t);}
 function push(scope,dirty=null,sourceSupport=null){
  if(!active||depth>=maxDepth)throw Error('Native clip stack capacity');
  const packed=packCompoundClip(scope,e,p,curves),bit=1<<depth,parent=mask(),support=dirty&&packed.rect?nativeStencilSupport(packed.rect,proj,dirty):sourceSupport?sourceSupport.scissor:dirty;let draws=0;
  if(sourceSupport&&(!dirty||packed.rect||support!==null&&(!Array.isArray(support)||support.length!==4||!support.every(Number.isInteger)||support[0]<dirty[0]||support[1]<dirty[1]||support[2]>dirty[2]||support[3]>dirty[3]||support[0]>=support[2]||support[1]>=support[3])))throw Error('Invalid bounded source stencil mark');
  try{mark(bit,parent,()=>{
   if(dirty&&!support)return;if(support)scissor(support);
   bind(0);gl.uniform1i(uniforms.uHasRect,packed.rect?1:0);gl.uniform4fv(uniforms.uRect,packed.rect??[0,0,1,1]);
   gl.uniform1i(uniforms.uPathCount,packed.pathCount);
   if(packed.edgeCount){gl.uniform4fv(uniforms['uEdges[0]'],e.subarray(0,packed.edgeCount*4));gl.uniform4fv(uniforms['uCurves[0]'],curves.subarray(0,packed.edgeCount*4));}
   if(packed.pathCount)gl.uniform4iv(uniforms['uPaths[0]'],p.subarray(0,packed.pathCount*4));
   gl.drawArrays(gl.TRIANGLES,0,3);draws++;
  });depth++;return draws;}finally{if(dirty)scissor(dirty);state()}
 }
 function pop(){if(!active||depth<=0)throw Error('Unbalanced native clip pop');depth--;state()}
 // Source round-capped glints form one native stroke path. Mark the union
 // once in one extra stencil bit, then blend a single solid color over the
 // marked receiver. Intersect parent scopes without blending segment overlap.
 // Caller supplies source→world axis-aligned transform as [sx,sy,ox,oy].
 // Binary pixel-center coverage; NO claim of native edge AA equivalence.
 function strokeUnion(segments,width,premul,sourceToWorld,dirty=null){
  if(!active||depth>=7||!finite(premul)||premul.length!==4||premul.some(v=>v<0||v>1)||premul.slice(0,3).some(v=>v>premul[3]+1e-7)||!finite(sourceToWorld)||sourceToWorld.length!==4||sourceToWorld[0]===0||sourceToWorld[1]===0)throw Error('Invalid native stroke union');
  const packed=packStrokeUnion(segments,width,s),[sx,sy,ox,oy]=proj,[a,b,c,d]=sourceToWorld,m=[sx*a,sy*b,sx*c+ox,sy*d+oy],parent=mask(),bit=1<<depth,support=dirty?nativeStrokeSupport(segments,width,proj,sourceToWorld,dirty):null;
  if(dirty&&!support)return 0;
  try{
   mark(bit,parent,()=>{if(support)scissor(support);bind(1,m);gl.uniform1i(uniforms.uSegmentCount,packed.count);gl.uniform1f(uniforms.uRadius,packed.radius);gl.uniform4fv(uniforms['uEdges[0]'],s.subarray(0,packed.count*4));gl.drawArrays(gl.TRIANGLES,0,3)});
   gl.stencilMask(0);gl.stencilFunc(gl.EQUAL,parent|bit,parent|bit);gl.stencilOp(gl.KEEP,gl.KEEP,gl.KEEP);
   bind(2);gl.uniform4fv(uniforms.uColor,premul);gl.drawArrays(gl.TRIANGLES,0,3);return 2;
  }finally{if(dirty)scissor(dirty);state()}
 }
 function strokeBatch(commands,dirty){
  if(!active||depth>=7||!batch?.available)throw Error('HOLD native stroke batch unavailable');
  // Existing parent stencil test and premultiplied blending stay intact.
  return batch.draw(commands,proj,dirty,size,c=>strokeUnion(c.segments,c.width,c.premul,c.sourceToWorld,dirty));
 }
 function end(){if(!active)return;depth=0;state();active=false;size=proj=null}
 return {begin,push,pop,strokeUnion,...(batch?.available?{strokeBatch}:{}),...(batchedNativeStrokes?{strokeBatchSnapshot:()=>batch?.available?batch.snapshot():{enabled:false,reason:batch?.reason??'unavailable'}}:{}),end,dispose,get depth(){return depth},capabilities:Object.freeze(['native-ordered-compound-stencil','native-round-segment-stroke-union']),rasterQualified:false};
}
