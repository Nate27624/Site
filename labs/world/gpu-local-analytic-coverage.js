// Local-only experimental source raster, convex straight-line rectangle fills.
// Each authored draw blends once, preserving Canvas AA clip accumulation.
// No CPU raster, texture upload/readback, extra color target, or default activation.
import {createSceneProgram} from "../../src/engine/render/scene-v2/gpu-backend.js";
import {colorPremultiplied} from "./gpu-native-shapes.js";
const MAX_CLIPS=6,MAX_POLYGONS=7,finite=v=>Array.isArray(v)&&v.every(Number.isFinite);
const fail=m=>{throw Error("HOLD local analytical coverage: "+m)};
const VERT=`#version 300 es
void main(){vec2 p=vec2(gl_VertexID==1?3.:-1.,gl_VertexID==2?3.:-1.);gl_Position=vec4(p,0.,1.);}`;
const FRAG=`#version 300 es
precision highp float;
uniform vec2 uSize;
uniform vec2 uVertices[28];
uniform int uPolygonCount;
uniform int uMode;
uniform vec4 uColor0,uColor1,uGrad;
uniform vec3 uInverseX,uInverseY;
uniform int uLinear;
out vec4 color;
float cross2(vec2 a,vec2 b){return a.x*b.y-a.y*b.x;}
// True convex intersection with a unit pixel; at most eight vertices.
float boxArea(int slot,vec2 lower){
 vec2 a[8],b[8];
 int n=4;for(int i=0;i<4;i++)a[i]=uVertices[slot*4+i]-lower;
 for(int edge=0;edge<4;edge++){
  int count=0;vec2 p=a[n-1];float prev=edge==0?p.x:edge==1?1.-p.x:edge==2?p.y:1.-p.y;
  for(int i=0;i<8;i++){
   if(i>=n)break;vec2 q=a[i];float next=edge==0?q.x:edge==1?1.-q.x:edge==2?q.y:1.-q.y;
   if((prev>=0.)!=(next>=0.)){if(count>=8)return 0.;b[count++]=mix(p,q,prev/(prev-next));}
   if(next>=0.){if(count>=8)return 0.;b[count++]=q;}p=q;prev=next;
  }
  n=count;if(n<3)return 0.;for(int i=0;i<8;i++){if(i>=n)break;a[i]=b[i];}
 }
 float area=0.;for(int i=0;i<8;i++){if(i>=n)break;area+=cross2(a[i],a[(i+1)%n]);}
 return clamp(abs(area)*.5,0.,1.);
}
// Four fixed vertical sampling rows, exact horizontal span on each row.
// Unlike an NxN hard mask this preserves fractional horizontal coverage.
float scanArea(int slot,vec2 lower){
 float total=0.;
 for(int j=0;j<4;j++){
  float y=lower.y+(float(j)+.5)*.25;float lo=1e20,hi=-1e20;
  for(int i=0;i<4;i++){
   vec2 a=uVertices[slot*4+i],b=uVertices[slot*4+(i+1)%4];
   if((a.y<=y&&y<b.y)||(b.y<=y&&y<a.y)){float x=mix(a.x,b.x,(y-a.y)/(b.y-a.y));lo=min(lo,x);hi=max(hi,x);}
  }
  total+=max(0.,min(hi,lower.x+1.)-max(lo,lower.x));
 }
 return clamp(total*.25,0.,1.);
}
bool axisAligned(int slot){
 for(int i=0;i<4;i++){vec2 d=uVertices[slot*4+(i+1)%4]-uVertices[slot*4+i];if(abs(d.x)>.00001&&abs(d.y)>.00001)return false;}return true;
}
void main(){
 vec2 p=vec2(gl_FragCoord.x,uSize.y-gl_FragCoord.y),lower=p-.5;
 float cov=(uMode==0||axisAligned(0))?boxArea(0,lower):scanArea(0,lower);
 for(int i=1;i<7;i++){if(i>=uPolygonCount)break;cov*=uMode==0?boxArea(i,lower):scanArea(i,lower);}
 vec4 c=uColor0;
 if(uLinear!=0){vec3 world=vec3(p,1.);vec2 local=vec2(dot(uInverseX,world),dot(uInverseY,world)),d=uGrad.zw-uGrad.xy;
  float t=clamp(dot(local-uGrad.xy,d)/dot(d,d),0.,1.);c=mix(uColor0,uColor1,t);}
 color=c*cov;
}`;
function polygon(p){
 if(!Array.isArray(p)||p.length!==4||p.some(q=>!finite(q)||q.length!==2))fail("four straight vertices required");
 let sign=0;
 for(let i=0;i<4;i++){const a=p[i],b=p[(i+1)%4],c=p[(i+2)%4],cross=(b[0]-a[0])*(c[1]-b[1])-(b[1]-a[1])*(c[0]-b[0]);if(Math.abs(cross)<1e-8||sign&&Math.sign(cross)!==sign)fail("strictly convex polygon required");sign=Math.sign(cross);}
 return p;
}
const rectPoly=([x,y,w,h])=>[[x,y],[x+w,y],[x+w,y+h],[x,y+h]];
const transform=(p,[a,b,c,d,x,y])=>p.map(([u,v])=>[a*u+c*v+x,b*u+d*v+y]);
const projectionMatrix=([sx,sy,ox,oy])=>[sx,0,0,sy,ox,oy];
function scopePolygons(scope){
 if(!scope||Object.keys(scope).some(k=>!["rect","intersection"].includes(k)))fail("subtractive/curved/compound clips unsupported");
 const result=[];
 if(scope.rect){if(!finite(scope.rect)||scope.rect.length!==4||scope.rect[2]<=0||scope.rect[3]<=0)fail("invalid rectangle clip");result.push(rectPoly(scope.rect));}
 if(scope.intersection!==undefined){if(!Array.isArray(scope.intersection))fail("invalid clip intersection");for(const p of scope.intersection)result.push(polygon(p));}
 if(!result.length)fail("empty clip");return result;
}
function inverse([a,b,c,d,x,y]){
 const det=a*d-b*c;if(Math.abs(det)<1e-8)fail("singular shape transform");
 return [[d/det,-c/det,(c*y-d*x)/det],[-b/det,a/det,(b*x-a*y)/det]];
}
export function compileLocalAnalyticalCommands(commands,projection,width,height){
 if(!finite(projection)||projection.length!==4||projection[0]<=0||projection[1]<=0||!Number.isSafeInteger(width)||!Number.isSafeInteger(height)||width<=0||height<=0)fail("invalid local projection");
 const stack=[],out=[],P=projectionMatrix(projection);
 for(const c of commands){
  if(c.kind==="clip-push"){stack.push(scopePolygons(c.scope).map(p=>transform(p,P)));if(stack.reduce((n,s)=>n+s.length,0)>MAX_CLIPS)fail("clip budget");continue;}
  if(c.kind==="clip-pop"){if(!stack.length)fail("unbalanced clips");stack.pop();continue;}
  if(c.kind!=="shape"||!["rect","linear"].includes(c.shape)||c.stroke!==0||c.radius!==0||c.clip||!finite(c.rect)||c.rect.length!==4||c.rect[2]<=0||c.rect[3]<=0||!finite(c.matrix)||c.matrix.length!==6)fail("unsupported source primitive");
  const [sx,sy,ox,oy]=projection,[a,b,d,e,x,y]=c.matrix,m=[a*sx,b*sy,d*sx,e*sy,x*sx+ox,y*sy+oy],shape=polygon(transform(rectPoly(c.rect),m)),p=[shape,...stack.flat()];
  const bounds=p.map(q=>[Math.min(...q.map(v=>v[0])),Math.min(...q.map(v=>v[1])),Math.max(...q.map(v=>v[0])),Math.max(...q.map(v=>v[1]))]);
  const rect=[Math.max(0,Math.floor(Math.max(...bounds.map(v=>v[0])))),Math.max(0,Math.floor(Math.max(...bounds.map(v=>v[1])))),Math.min(width,Math.ceil(Math.min(...bounds.map(v=>v[2])))),Math.min(height,Math.ceil(Math.min(...bounds.map(v=>v[3]))))];
  let colors,grad=[0,0,1,1];
  if(c.shape==="linear"){const g=c.gradient;if(!g||!finite(g.start)||!finite(g.end)||g.start.length!==2||g.end.length!==2||Math.hypot(g.end[0]-g.start[0],g.end[1]-g.start[1])<=1e-8||g.stops?.length!==2||g.stops[0][0]!==0||g.stops[1][0]!==1)fail("unsupported source gradient");colors=g.stops.map(s=>colorPremultiplied(s[1],c.alpha));grad=[...g.start,...g.end];}
  else{const color=colorPremultiplied(c.color,c.alpha);colors=[color,color];}
  if(rect[2]>rect[0]&&rect[3]>rect[1])out.push({vertices:p.flat(2),polygonCount:p.length,rect,colors,grad,inverse:inverse(m),linear:c.shape==="linear"});
 }
 if(stack.length)fail("unbalanced source clips");return out;
}
export function createLocalAnalyticalCoverage(gl,{mode}){
 if(!["area","scan4"].includes(mode))fail("unknown diagnostic mode");
 const program=createSceneProgram(gl,VERT,FRAG),vao=gl.createVertexArray();
 if(!program||!vao)fail("GPU program allocation");
 const names=["uSize","uVertices[0]","uPolygonCount","uMode","uColor0","uColor1","uGrad","uInverseX","uInverseY","uLinear"],u=Object.fromEntries(names.map(n=>[n,gl.getUniformLocation(program,n)]));
 if(Object.values(u).some(x=>x===null)){gl.deleteProgram(program);gl.deleteVertexArray(vao);fail("shader ABI");}
 const packed=new Float32Array(MAX_POLYGONS*8);
 return {draw(commands,{width,height,projection,rect}){
  const draws=compileLocalAnalyticalCommands(commands,projection,width,height);
  gl.useProgram(program);gl.bindVertexArray(vao);gl.disable(gl.STENCIL_TEST);gl.disable(gl.DEPTH_TEST);gl.enable(gl.SCISSOR_TEST);
  gl.uniform2f(u.uSize,width,height);gl.uniform1i(u.uMode,mode==="area"?0:1);
  let submitted=0;
  for(const d of draws){
   const [l,t,r,b]=[Math.max(rect[0],d.rect[0]),Math.max(rect[1],d.rect[1]),Math.min(rect[2],d.rect[2]),Math.min(rect[3],d.rect[3])];
   if(l>=r||t>=b)continue;
   packed.fill(0);packed.set(d.vertices);gl.scissor(l,height-b,r-l,b-t);
   gl.uniform2fv(u["uVertices[0]"],packed);gl.uniform1i(u.uPolygonCount,d.polygonCount);gl.uniform4fv(u.uColor0,d.colors[0]);gl.uniform4fv(u.uColor1,d.colors[1]);gl.uniform4fv(u.uGrad,d.grad);gl.uniform3fv(u.uInverseX,d.inverse[0]);gl.uniform3fv(u.uInverseY,d.inverse[1]);gl.uniform1i(u.uLinear,d.linear?1:0);
   gl.drawArrays(gl.TRIANGLES,0,3);submitted++;
  }
  gl.disable(gl.SCISSOR_TEST);return submitted;
 },dispose(){gl.deleteVertexArray(vao);gl.deleteProgram(program);},capabilities:Object.freeze(["experimental-local-convex-analytical-coverage"]),rasterQualified:false};
}
