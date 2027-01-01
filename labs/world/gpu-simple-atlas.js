// Opt-in GPU consumer for the exact authored citadel, windmill, telescope,
// wall-clock and orrery command stream. Uses existing packed sprite path and
// a generic analytic vector shader. No raster fallback or per-frame textures.
// Live library's nested clip / arbitrary path opcodes remain explicit blockers.
import {createSceneProgram} from "../../src/engine/render/scene-v2/gpu-backend.js";
import {colorPremultiplied,createShapeGpuProgram} from "./gpu-native-shapes.js";
import {createAtlasActorSystem} from "./gpu-atlas-actors.js";
import {createNativeVectorRecorder,NativePath} from "./gpu-native-vector-witness.js";
export const SIMPLE_ATLAS_IDS=Object.freeze(["sky-city","wall-clock","windmill","orrery","brass-scope"]);
export const SIMPLE_ATLAS_CAPS=Object.freeze(["bounded-actor","stroke-polyline","polygon-fill","radial-gradient","round-stroke-polyline"]);
const names=new Set(SIMPLE_ATLAS_IDS);
const finite=a=>Array.isArray(a)&&a.every(Number.isFinite);
const same=(a,b)=>a.length===b.length&&a.every((v,i)=>v===b[i]);
const project=([a,b,c,d,e,f],x,y)=>[a*x+c*y+e,b*x+d*y+f];
const expand=([l,t,r,b],p)=>[l-p,t-p,r+p,b+p];
function bounds(points){return [Math.min(...points.map(p=>p[0])),Math.min(...points.map(p=>p[1])),Math.max(...points.map(p=>p[0])),Math.max(...points.map(p=>p[1]))];}
function rectQuad(m,[l,t,r,b]){return [...project(m,l,t),...project(m,r,t),...project(m,l,b),...project(m,r,b)];}
const validRect=b=>finite(b)&&b.length===4&&b[2]>0&&b[3]>0;
function four([x,y,w,h]){return [x,y,x+w,y+h];}
function vertices(path){
 if(path.svg||!Array.isArray(path.ops))throw Error("Arbitrary native SVG path needs a tessellator");
 const p=[];let closed=false;
 for(const [op,...v] of path.ops){
  if(op==="closePath"&&!v.length&&!closed){closed=true;continue;}
  if(closed||!["moveTo","lineTo"].includes(op)||!finite(v)||v.length!==2||(op==="moveTo"&&p.length))throw Error("Unsupported native subpath");
  p.push(v);
 }
 return {points:p,closed};
}
export function loweredVector(c,clip){
 if(c.kind!=="nativeVector"||c.clips?.length||!finite(c.matrix)||c.matrix.length!==6||Math.abs(c.matrix[0]*c.matrix[3]-c.matrix[1]*c.matrix[2])<1e-12||!c.path||!same(c.path.matrix,c.matrix))throw Error("Nested clip or invalid vector transform");
 if(!Number.isFinite(c.alpha)||c.alpha<0||c.alpha>1||!Number.isFinite(c.lineWidth)||c.lineWidth<0)throw Error("Invalid vector paint state");
 let type,geom=[0,0,0,0],points=[],local,col0,col1=[0,0,0,0],cap=0,half=0;
 if(c.op==="fillRect"){
  const g=c.paint,op=c.path.ops;
  if(c.path.svg||op.length!==1||op[0][0]!=="rect"||!validRect(op[0].slice(1))||g?.kind!=="radial"||!same(g.createdMatrix,c.matrix))throw Error("Only original concentric radial fillRect is supported");
  const [x,y,w,h]=op[0].slice(1),[cx,cy,r0,cx1,cy1,r]=g.coords;
  if(!finite(g.coords)||g.coords.length!==6||r0!==0||cx!==cx1||cy!==cy1||!(r>0)||g.stops.length!==2||g.stops[0][0]!==0||g.stops[1][0]!==1||Math.abs(x-(cx-r))>1e-7||Math.abs(y-(cy-r))>1e-7||Math.abs(w-2*r)>1e-7||Math.abs(h-2*r)>1e-7)throw Error("Unsupported radial source geometry");
  type=2;geom=[cx,cy,r,0];local=four([x,y,w,h]);col0=colorPremultiplied(g.stops[0][1],c.alpha);col1=colorPremultiplied(g.stops[1][1],c.alpha);
 }else if(c.op==="stroke"){
  const v=vertices(c.path);if(v.closed||v.points.length!==2||!(c.lineWidth>0)||typeof c.paint!=="string")throw Error("Unsupported stroke: connected joins need general stroke tessellation");
  type=0;points=v.points;geom=points.flat();half=c.lineWidth/2;cap=["butt","round","square"].indexOf(c.lineCap);if(cap<0)throw Error("Unsupported cap");
  if(Math.hypot(geom[2]-geom[0],geom[3]-geom[1])<1e-12)throw Error("Degenerate segment");
  local=expand(bounds(points),half*(cap===2?Math.SQRT2:1));col0=colorPremultiplied(c.paint,c.alpha);points=[];
 }else if(c.op==="fill"){
  if(typeof c.paint!=="string")throw Error("Unsupported polygon paint");
  const op=c.path.ops;if(!c.path.svg&&op.length===1&&["arc","ellipse"].includes(op[0][0])){
   const p=op[0];let cx,cy,rx,ry,start,end,rot=0,ccw=false;
   if(p[0]==="arc"){[,cx,cy,rx,start,end,ccw=false]=p;ry=rx;}else{[,cx,cy,rx,ry,rot,start,end,ccw=false]=p;}
   if(!finite([cx,cy,rx,ry,rot,start,end])||rx<=0||ry<=0||rot!==0||start!==0||Math.abs(end-2*Math.PI)>1e-8||ccw)throw Error("Unsupported arc geometry");
   type=3;geom=[cx,cy,rx,ry];local=[cx-rx,cy-ry,cx+rx,cy+ry];
  }else{
   points=vertices(c.path).points;if(points.length<3||points.length>8)throw Error("Polygon capacity");
   type=1;local=bounds(points);
   // Zero-area source star contributes no coverage, but retain command order.
   if(local[0]===local[2]||local[1]===local[3])return null;
  }
  col0=colorPremultiplied(c.paint,c.alpha);
 }else throw Error("Unsupported vector operation "+c.op);
 // One framebuffer pixel of conservative local AA padding expressed relative
 // to min singular value of actor transform; if screen projection is tiny,
 // compile expands to screen pixel in the shader input without raster upload.
 return {kind:"shape",shape:"native-analytic",type,geom,points,half,cap,local,matrix:c.matrix.slice(),clip:clip.slice(),col0,col1};
}
export function lowerAtlasBatch(batch){
 if(!names.has(batch.id))throw Error("Not a simple atlas actor: "+batch.id);
 if(batch.status!=="recorded"||batch.foregroundExclusions||!validRect(batch.clipRect))throw Error("Actor is not qualified for this bounded primitive subset: "+batch.id);
 const clip=four(batch.clipRect),[x,y,r,b]=clip,w=r-x,h=b-y,out=[];
 // These source callbacks contain no authored nested clips. Refuse rather
 // than flatten any new clip path, including if one was lost by lowering.
 if(!Array.isArray(batch.stateEvents)||batch.stateEvents.some(e=>e[0]==="call"&&e[1]==="clip"))throw Error("Ordered nested clip unsupported");
 for(const c of batch.commands){
  if(c.kind==="nativeVector"){const p=loweredVector(c,clip);if(p)out.push(p);continue;}
  if(c.kind!==undefined&&c.kind!=="sprite"||c.nativeClips?.length||c.parentLocal!==null||!finite(c.quad)||c.quad.length!==8)throw Error("Unsupported sprite clip/geometry");
  const parentLocal=c.quad.map((v,i)=>i%2?(v-y)/h:(v-x)/w);
  out.push({...c,parentLocal});
 }
 return {...batch,commands:out,lowered:true};
}
export function createSimpleGpuAtlasSystem(map,options={}){
 const actor=createAtlasActorSystem(map,{...options,capabilities:SIMPLE_ATLAS_CAPS,makeRecorder:createNativeVectorRecorder,Path:NativePath});
 return {...actor,advance(...p){const frame=actor.advance(...p),selected=frame.batches.filter(b=>names.has(b.id));
  if(selected.length!==SIMPLE_ATLAS_IDS.length)throw Error("Incomplete simple actor slots");
  return {...frame,simpleBatches:selected.map(lowerAtlasBatch),simpleComplete:true,complete:false};
 }};
}
// Exact ordered primitive data. Existing root shape ABI remains unchanged.
export const ANALYTIC_STRIDE=46;
const ATTR=[["iWorldX",4,0],["iWorldY",2,4],["iLocal",4,6],["iClip",4,10],["iMeta",4,14],["iGeom",4,18],["iV0",4,22],["iV1",4,26],["iV2",4,30],["iV3",4,34],["iColor0",4,38],["iColor1",4,42]];
export const ANALYTIC_VERTEX=`#version 300 es
in vec4 iWorldX;in vec2 iWorldY;in vec4 iLocal;in vec4 iClip;in vec4 iMeta;in vec4 iGeom;
in vec4 iV0;in vec4 iV1;in vec4 iV2;in vec4 iV3;in vec4 iColor0;in vec4 iColor1;
uniform vec2 uSize;uniform vec4 uProj;out vec2 vLocal;out vec2 vWorld;
flat out vec4 vClip;flat out vec4 vMeta;flat out vec4 vGeom;flat out vec4 vV0;flat out vec4 vV1;flat out vec4 vV2;flat out vec4 vV3;flat out vec4 vColor0;flat out vec4 vColor1;
void main(){int n=gl_VertexID;vec2 c=vec2(n==1||n==4||n==5?1.:0.,n==2||n==3||n==5?1.:0.);
vec2 pos=iWorldX.xy+iWorldX.zw*c.x+iWorldY*c.y;
gl_Position=vec4(pos/uSize*vec2(2.,-2.)+vec2(-1.,1.),0.,1.);
vLocal=iLocal.xy+c*iLocal.zw;vWorld=(pos-uProj.zw)/uProj.xy;
vClip=iClip;vMeta=iMeta;vGeom=iGeom;vV0=iV0;vV1=iV1;vV2=iV2;vV3=iV3;vColor0=iColor0;vColor1=iColor1;}`;
export const ANALYTIC_FRAGMENT=`#version 300 es
precision highp float;
in vec2 vLocal;in vec2 vWorld;flat in vec4 vClip;flat in vec4 vMeta;flat in vec4 vGeom;flat in vec4 vV0;flat in vec4 vV1;flat in vec4 vV2;flat in vec4 vV3;flat in vec4 vColor0;flat in vec4 vColor1;
out vec4 color;
float boxDist(vec2 p,vec2 h){vec2 q=abs(p)-h;return length(max(q,0.))+min(max(q.x,q.y),0.);}
vec2 pointAt(int n){if(n==0)return vV0.xy;if(n==1)return vV0.zw;if(n==2)return vV1.xy;if(n==3)return vV1.zw;if(n==4)return vV2.xy;if(n==5)return vV2.zw;if(n==6)return vV3.xy;return vV3.zw;}
float polygonDistance(vec2 p,int n){int winding=0;float dist=1e10;
 for(int i=0;i<8;i++){if(i>=n)break;vec2 a=pointAt(i),b=pointAt(i+1==n?0:i+1),d=b-a,q=p-a;
 float l2=dot(d,d);if(l2>1e-12){dist=min(dist,length(q-d*clamp(dot(q,d)/l2,0.,1.)));float side=d.x*q.y-d.y*q.x;
 if(a.y<=p.y){if(b.y>p.y&&side>0.)winding++;}else if(b.y<=p.y&&side<0.)winding--;}}
 return winding==0?dist:-dist;}
float segmentDistance(vec2 p){vec2 a=vGeom.xy,b=vGeom.zw,d=b-a;float l=length(d);vec2 axis=d/l,q=p-a;float along=dot(q,axis),perp=dot(q,vec2(-axis.y,axis.x)),halfW=vMeta.z;
 if(vMeta.y>.5&&vMeta.y<1.5)return length(vec2(along-clamp(along,0.,l),perp))-halfW;
 return boxDist(vec2(along-l*.5,perp),vec2(l*.5+(vMeta.y>1.5?halfW:0.),halfW));}
float ellipseDistance(vec2 p,vec2 radii){float a=length(p/radii),b=length(p/(radii*radii));return b>.000001?a*(a-1.)/b:-min(radii.x,radii.y);}
void main(){
 if(vWorld.x<vClip.x||vWorld.y<vClip.y||vWorld.x>vClip.z||vWorld.y>vClip.w)discard;
 if(vMeta.x>1.5&&vMeta.x<2.5){float u=clamp(length(vLocal-vGeom.xy)/vGeom.z,0.,1.);float sd=boxDist(vLocal-vGeom.xy,vec2(vGeom.z));float aa=max(.0001,fwidth(sd)*.5);color=mix(vColor0,vColor1,u)*(1.-smoothstep(-aa,aa,sd));return;}
 float sd=vMeta.x<.5?segmentDistance(vLocal):vMeta.x<1.5?polygonDistance(vLocal,int(vMeta.w+.5)):ellipseDistance(vLocal-vGeom.xy,vGeom.zw);
 float aa=max(.0001,fwidth(sd)*.5);color=vColor0*(1.-smoothstep(-aa,aa,sd));}`;
export function compileAnalyticCommands(shapes,proj,data){
 if(!finite(proj)||proj.length!==4||proj[0]<=0||proj[1]<=0||!(data instanceof Float32Array)||shapes.length*ANALYTIC_STRIDE>data.length)throw Error("Invalid primitive capacity/projection");
 const [sx,sy,ox,oy]=proj;
 for(const [i,c] of shapes.entries()){
  if(c.shape!=="native-analytic"||!finite(c.matrix)||c.matrix.length!==6||!finite(c.local)||c.local.length!==4||!finite(c.clip)||c.clip.length!==4||!finite(c.geom)||c.geom.length!==4||!finite(c.col0)||c.col0.length!==4||!finite(c.col1)||c.col1.length!==4||!Number.isInteger(c.type)||c.type<0||c.type>3||c.points.length>8)throw Error("Bad native analytic descriptor");
  const [a,b,d,e]=[c.matrix[0]*sx,c.matrix[1]*sy,c.matrix[2]*sx,c.matrix[3]*sy],det=Math.abs(a*e-b*d),maxNorm=Math.hypot(a,b,d,e);
  if(!det||!maxNorm)throw Error("Degenerate projection");
  const pad=maxNorm/det*1.5;
  const l=expand(c.local,pad),[x,y,r,bot]=l,q=rectQuad(c.matrix,l).map((v,j)=>j%2?v*sy+oy:v*sx+ox),[x0,y0,x1,y1,x2,y2]=q;
  const pts=c.points.flat();while(pts.length<16)pts.push(0);
  const row=[x0,y0,x1-x0,y1-y0,x2-x0,y2-y0,x,y,r-x,bot-y,...c.clip,c.type,c.cap,c.half,c.points.length,...c.geom,...pts,...c.col0,...c.col1];
  if(row.length!==ANALYTIC_STRIDE||row.some(v=>!Number.isFinite(v)))throw Error("Bad analytic instance");
  data.set(row,i*ANALYTIC_STRIDE);
 }
 return shapes.length*ANALYTIC_STRIDE;
}
export function createAnalyticProgram(gl,maxCommands){
 let program=null,vao=null,vbo=null,count=0;
 const dispose=()=>{if(vbo)gl.deleteBuffer(vbo);if(vao)gl.deleteVertexArray(vao);if(program)gl.deleteProgram(program);vbo=vao=program=null;};
 try{
  program=createSceneProgram(gl,ANALYTIC_VERTEX,ANALYTIC_FRAGMENT);vao=gl.createVertexArray();vbo=gl.createBuffer();if(!vao||!vbo)throw Error("Analytic allocation");
  const data=new Float32Array(maxCommands*ANALYTIC_STRIDE);
  gl.bindVertexArray(vao);gl.bindBuffer(gl.ARRAY_BUFFER,vbo);gl.bufferData(gl.ARRAY_BUFFER,data.byteLength,gl.DYNAMIC_DRAW);
  const attrs=ATTR.map(([k,n,o])=>[gl.getAttribLocation(program,k),n,o]);if(attrs.some(([l])=>l<0))throw Error("Analytic ABI");for(const [l] of attrs){gl.enableVertexAttribArray(l);gl.vertexAttribDivisor(l,1);}
  return {upload(shapes,proj,w,h){count=shapes.length;const n=compileAnalyticCommands(shapes,proj,data);gl.useProgram(program);gl.bindVertexArray(vao);gl.bindBuffer(gl.ARRAY_BUFFER,vbo);if(n)gl.bufferSubData(gl.ARRAY_BUFFER,0,data,0,n);gl.uniform2f(gl.getUniformLocation(program,"uSize"),w,h);gl.uniform4fv(gl.getUniformLocation(program,"uProj"),proj);return n*4;},
   draw(start,n){if(start<0||n<1||start+n>count)throw Error("Analytic draw range");gl.useProgram(program);gl.bindVertexArray(vao);gl.bindBuffer(gl.ARRAY_BUFFER,vbo);for(const [l,k,o] of attrs)gl.vertexAttribPointer(l,k,gl.FLOAT,false,ANALYTIC_STRIDE*4,(start*ANALYTIC_STRIDE+o)*4);gl.drawArraysInstanced(gl.TRIANGLES,0,6,n);},dispose};
 }catch(e){dispose();throw e;}
}
// Same shape interface as existing ordered packed renderer. Legacy and new
// shape runs are split only across consecutive program types; no reordering.
export function createAtlasShapeGpuProgram(gl,maxCommands,{allowLinear=false,allowExhaust=false}={}){
 let original=null,analytic=null,runs=[];
 const dispose=()=>{original?.dispose();analytic?.dispose();original=analytic=null;};
 try{original=createShapeGpuProgram(gl,maxCommands,{allowLinear,allowExhaust});analytic=createAnalyticProgram(gl,maxCommands);
 return {capabilities:Object.freeze(['native-analytic-atlas-shape',...(original.capabilities??[])]),upload(shapes,proj,w,h){const legacy=[],added=[];runs=[];
  for(const c of shapes){const isNew=c.shape==="native-analytic",arr=isNew?added:legacy,start=arr.length;arr.push(c);runs.push({isNew,start});}
  return (legacy.length?original.upload(legacy,proj,w,h):0)+(added.length?analytic.upload(added,proj,w,h):0);
 },draw(start,n){if(start<0||n<1||start+n>runs.length)throw Error("Mixed shape draw range");let i=start,end=start+n,draws=0;while(i<end){const r=runs[i];let j=i+1;while(j<end&&runs[j].isNew===r.isNew&&runs[j].start===r.start+j-i)j++;(r.isNew?analytic:original).draw(r.start,j-i);draws++;i=j;}return draws;},dispose};
 }catch(e){dispose();throw e;}
}
