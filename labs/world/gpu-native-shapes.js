// Native analytic geometry backend for source-authored wheel/jet/shadow paths.
// Shape geometry is exact recorder input; raster AA/color parity still gated.
import {EXHAUST_CAP,EXHAUST_CEL_TABLE} from "./native-player-exhaust.js";
import {exhaustPalette} from "../../src/player/effects/trails.js";
import {createSceneProgram} from "../../src/engine/render/scene-v2/gpu-backend.js";
export const SHAPE_STRIDE=40,MAX_CLIP_EDGES=80;
const ATTR=[["iWorldX",4,0],["iWorldY",2,4],["iLocal",4,6],["iRect",4,10],["iMeta",4,14],["iColor0",4,18],["iColor1",4,22],["iColor2",4,26],["iGrad",4,30]];
// 34 used floats, six reserved for future source primitive data.
const VERT=`#version 300 es
in vec4 iWorldX;in vec2 iWorldY;in vec4 iLocal;in vec4 iRect;in vec4 iMeta;in vec4 iColor0;in vec4 iColor1;in vec4 iColor2;in vec4 iGrad;
uniform vec2 uSize;uniform vec4 uProj;
out vec2 vLocal;out vec2 vWorld;
flat out vec4 vRect;flat out vec4 vMeta;flat out vec4 vColor0;flat out vec4 vColor1;flat out vec4 vColor2;flat out vec4 vGrad;
void main(){int n=gl_VertexID;vec2 c=vec2(n==1||n==4||n==5?1.:0.,n==2||n==3||n==5?1.:0.);
vec2 pos=iWorldX.xy+iWorldX.zw*c.x+iWorldY*c.y;
gl_Position=vec4(pos/uSize*vec2(2.,-2.)+vec2(-1.,1.),0.,1.);
vLocal=iLocal.xy+c*iLocal.zw;vWorld=(pos-uProj.zw)/uProj.xy;vRect=iRect;vMeta=iMeta;vColor0=iColor0;vColor1=iColor1;vColor2=iColor2;vGrad=iGrad;}`;
const FRAG=`#version 300 es
precision highp float;
in vec2 vLocal;in vec2 vWorld;
flat in vec4 vRect;flat in vec4 vMeta;flat in vec4 vColor0;flat in vec4 vColor1;flat in vec4 vColor2;flat in vec4 vGrad;
uniform vec4 uEdges[80];uniform int uEdgeCount;
out vec4 color;
bool insideFloor(vec2 p){int winding=0;for(int i=0;i<80;i++){if(i>=uEdgeCount)break;vec4 e=uEdges[i];vec2 a=e.xy,b=e.zw;float side=(b.x-a.x)*(p.y-a.y)-(b.y-a.y)*(p.x-a.x);if(a.y<=p.y){if(b.y>p.y&&side>0.)winding++;}else if(b.y<=p.y&&side<0.)winding--;}return winding!=0;}
float rectDist(vec2 p,vec2 halfSize,float rad){vec2 q=abs(p)-halfSize+rad;return length(max(q,0.))+min(max(q.x,q.y),0.)-rad;}
float ellipseDist(vec2 p,vec2 radii){float a=length(p/radii);float b=length(p/(radii*radii));return b>.000001?a*(a-1.)/b:-min(radii.x,radii.y);}
void main(){
 if(vMeta.w>.5&&!insideFloor(vWorld)){color=vec4(0.);return;}
 vec2 h=vRect.zw*.5,p=vLocal-vRect.xy-h;
 if(vMeta.x>2.5){float u=clamp(length(vLocal-vGrad.xy)/vGrad.z,0.,1.);vec4 c=u<vGrad.w?mix(vColor0,vColor1,u/vGrad.w):mix(vColor1,vColor2,(u-vGrad.w)/(1.-vGrad.w));float sdf=rectDist(p,h,0.);float aa=max(.0001,fwidth(sdf)*.5);color=c*(1.-smoothstep(-aa,aa,sdf));return;}
 float sd=vMeta.x>1.5?ellipseDist(p,h):rectDist(p,h,min(vMeta.y,min(h.x,h.y)));
 if(vMeta.z>0.)sd=abs(sd)-vMeta.z*.5;
 float aa=max(.0001,fwidth(sd)*.5),coverage=1.-smoothstep(-aa,aa,sd);color=vColor0*coverage;
}`;
export function colorPremultiplied(css,alpha=1){
 if(!Number.isFinite(alpha)||alpha<0||alpha>1)throw Error("Bad primitive alpha");
 let n;
 if(/^#[0-9a-f]{6}([0-9a-f]{2})?$/i.test(css)){n=[parseInt(css.slice(1,3),16),parseInt(css.slice(3,5),16),parseInt(css.slice(5,7),16),css.length===9?parseInt(css.slice(7,9),16)/255:1];}
 else{const match=/^rgba?\(\s*([0-9.]+)\s*,\s*([0-9.]+)\s*,\s*([0-9.]+)\s*(?:,\s*([0-9.eE+-]+))?\s*\)$/.exec(css);if(!match)throw Error("Unsupported native CSS "+css);n=[+match[1],+match[2],+match[3],match[4]===undefined?1:+match[4]];}
 if(n.some(v=>!Number.isFinite(v))||n.slice(0,3).some(v=>v<0||v>255)||n[3]<0||n[3]>1)throw Error("Invalid primitive color");
 const a=n[3]*alpha;return [n[0]*a/255,n[1]*a/255,n[2]*a/255,a];
}
export function compileShapeCommands(shapes,projection,buffer,edgesBuffer,{allowLinear=false,allowExhaust=false}={}){
 if(shapes.length*SHAPE_STRIDE>buffer.length)throw Error("Shape capacity");
 const [sx,sy,ox,oy]=projection;let floor=null,edgeCount=0;
 for(const [i,c] of shapes.entries()){
  const kind=c.shape==="exhaust-cel"&&allowExhaust?5:(allowLinear?["rect","roundRect","ellipse","radial","linear"]:["rect","roundRect","ellipse","radial"]).indexOf(c.shape);if(kind<0)throw Error("Unsupported shape "+c.shape);
  const [x,y,w,h]=c.rect,margin=c.stroke/2+1,local=[x-margin,y-margin,w+2*margin,h+2*margin];
  const q=c.quad.map((v,j)=>j%2===0?v*sx+ox:v*sy+oy),[x0,y0,x1,y1,x2,y2]=q;
  let col0,col1=[0,0,0,0],col2=[0,0,0,0],grad=[0,0,1,.5],linearMid=0;
  if(c.shape==="radial"){
   const g=c.gradient;if(g.stops.length!==3||g.stops[0][0]!==0||g.stops[2][0]!==1||!(g.stops[1][0]>0&&g.stops[1][0]<1))throw Error("Unsupported gradient stops");
   [col0,col1,col2]=g.stops.map(s=>colorPremultiplied(s[1],c.alpha));grad=[g.x,g.y,g.r,g.stops[1][0]];
  }else if(c.shape==="linear"){
   const g=c.gradient;
   if(c.stroke!==0||c.radius!==0||!g||!Array.isArray(g.start)||!Array.isArray(g.end)||g.start.length!==2||g.end.length!==2||![...g.start,...g.end].every(Number.isFinite)||Math.hypot(g.end[0]-g.start[0],g.end[1]-g.start[1])<=1e-9||!Array.isArray(g.stops)||![2,3].includes(g.stops.length)||g.stops[0][0]!==0||g.stops.at(-1)[0]!==1||(g.stops.length===3&&!(g.stops[1][0]>0&&g.stops[1][0]<1)))throw Error("Unsupported native linear gradient");
   [col0,col1]=g.stops.map(v=>colorPremultiplied(v[1],c.alpha));if(g.stops.length===3){linearMid=g.stops[1][0];col2=colorPremultiplied(g.stops[2][1],c.alpha);}grad=[...g.start,...g.end];
   }else if(c.shape==="exhaust-cel"){
   const cel=EXHAUST_CEL_TABLE[c.cel],scale=c.celScale;
   if(!cel||![1,2].includes(scale)||c.stroke!==0||c.radius!==0||!c.clip||!Number.isInteger(x)||!Number.isInteger(y)||w!==cel[0].length*scale||h!==cel.length*scale)throw Error("Invalid native original exhaust instance");
   col0=colorPremultiplied("#ffffff",c.alpha);grad=[c.cel,scale,0,0];
  }else col0=colorPremultiplied(c.color,c.alpha);
  if(c.clip){
   if(floor&&JSON.stringify(floor)!==JSON.stringify(c.clip))throw Error("Multiple clip paths need stencil pass");
   if(!floor){floor=c.clip;
    for(const polygon of floor){if(polygon.length<3)throw Error("Invalid floor polygon");
     for(let j=0;j<polygon.length;j++){
      const a=polygon[j],b=polygon[(j+1)%polygon.length];if(edgeCount>=MAX_CLIP_EDGES)throw Error("Floor polygon capacity");
      edgesBuffer.set([...a,...b],edgeCount++*4);
     }
    }
   }
  }
  const row=[x0,y0,x1-x0,y1-y0,x2-x0,y2-y0,...local,...c.rect,kind,c.shape==='linear'?linearMid:c.radius,c.stroke,c.clip?1:0,...col0,...col1,...col2,...grad];
  if(row.length!==34||row.some(v=>!Number.isFinite(v)))throw Error("Invalid vector instance");
  buffer.set(row,i*SHAPE_STRIDE);
 }
 return edgeCount;
}
// Opt-in only: default shader string remains byte-identical to original.
const LINEAR_FRAGMENT=FRAG.replace(" if(vMeta.x>2.5)",` if(vMeta.x>3.5){vec2 d=vGrad.zw-vGrad.xy;float u=clamp(dot(vLocal-vGrad.xy,d)/dot(d,d),0.,1.);float sdf=rectDist(p,h,0.);float aa=max(.0001,fwidth(sdf)*.5);vec4 c=vMeta.y>0.?(u<vMeta.y?mix(vColor0,vColor1,u/vMeta.y):mix(vColor1,vColor2,(u-vMeta.y)/(1.-vMeta.y))):mix(vColor0,vColor1,u);color=c*(1.-smoothstep(-aa,aa,sdf));return;}\n if(vMeta.x>2.5)`);
// The original pixelated integer source cells, packed into 3-bit colors per
// row. Shader constants are derived from the same literal authored palette
// and cel tables (no new asset, per-frame raster, or texture upload).
function exhaustFragment(source){
 const letters=".roywdsl",rows=EXHAUST_CEL_TABLE.flatMap(c=>Array.from({length:8},(_,y)=>Array.from(c[y]??"").reduce((n,ch,x)=>{
   const v=letters.indexOf(ch);if(v<0||x>=7)throw Error("Unported exhaust palette/cel");return n|(v<<(x*3));
 },0)));
 const palette=Array.from(letters,ch=>ch==="."?"vec3(0.)":'vec3('+colorPremultiplied(exhaustPalette[ch]).slice(0,3).map(x=>x.toFixed(9)).join(",")+')');
 if(rows.length!==56)throw Error("Original exhaust cel inventory");
 const constants=`precision highp int;
uniform vec2 uSize;uniform vec4 uProj;
const uint EXHAUST_ROWS[56]=uint[56](${rows.map(v=>v+"u").join(",")});
const vec3 EXHAUST_PALETTE[8]=vec3[8](${palette.join(",")});`;
 const branch=` if(vMeta.x>4.5){
  // Use actual fragment centres, not rasterized quad interpolation. The
  // existing projection maps exact source-cell boundaries to screen pixels.
  // Compare in screen space to resolve exact nearest-neighbour ties upward,
  // without shifting samples on either side of the boundary.
  vec2 pos=vec2(gl_FragCoord.x,uSize.y-gl_FragCoord.y);
  vec2 q=((pos-uProj.zw)/uProj.xy-vRect.xy)/vGrad.y;
  vec2 cell=floor(q);
  vec2 low=(vRect.xy+cell*vGrad.y)*uProj.xy+uProj.zw;
  vec2 high=(vRect.xy+(cell+1.)*vGrad.y)*uProj.xy+uProj.zw;
  cell+=step(high,pos)-vec2(1.)+step(low,pos);
  ivec2 k=ivec2(cell);
  if(any(lessThan(k,ivec2(0)))||any(greaterThanEqual(cell,vRect.zw/vGrad.y))||k.x>=7||k.y>=8){color=vec4(0.);return;}
  uint id=(EXHAUST_ROWS[int(vGrad.x)*8+k.y]>>uint(k.x*3))&7u;
  color=id==0u?vec4(0.):vec4(EXHAUST_PALETTE[int(id)]*vColor0.a,vColor0.a);return;
 }`;
 const result=source.replace("precision highp float;","precision highp float;\n"+constants).replace(" vec2 h=vRect.zw*.5,p=vLocal-vRect.xy-h;",branch+"\n vec2 h=vRect.zw*.5,p=vLocal-vRect.xy-h;");
 if(result===source||!result.includes("EXHAUST_ROWS[int(vGrad.x)"))throw Error("Original exhaust shader branch missing");return result;
}
export function createShapeGpuProgram(gl,maxCommands,{allowLinear=false,allowExhaust=false}={}){
 if(allowLinear&&LINEAR_FRAGMENT===FRAG)throw Error("Native linear shader insertion missing");
 const fragment=allowLinear?LINEAR_FRAGMENT:FRAG;
 const program=createSceneProgram(gl,VERT,allowExhaust?exhaustFragment(fragment):fragment),vao=gl.createVertexArray(),vbo=gl.createBuffer();
 if(!program||!vao||!vbo)throw Error("Shape GPU allocation");
 const data=new Float32Array(SHAPE_STRIDE*maxCommands),edges=new Float32Array(MAX_CLIP_EDGES*4);
 gl.bindVertexArray(vao);gl.bindBuffer(gl.ARRAY_BUFFER,vbo);gl.bufferData(gl.ARRAY_BUFFER,data.byteLength,gl.DYNAMIC_DRAW);
 const attrs=ATTR.map(([key,n,o])=>[gl.getAttribLocation(program,key),n,o]);if(attrs.some(x=>x[0]<0))throw Error("Shape instance ABI");
 for(const [l] of attrs){gl.enableVertexAttribArray(l);gl.vertexAttribDivisor(l,1);}
 return {data,edges,...((allowLinear||allowExhaust)?{capabilities:Object.freeze([...(allowLinear?["native-linear-gradient","native-linear-gradient-3-stop"]:[]),...(allowExhaust?[EXHAUST_CAP]:[])])}:{}),upload(shapes,project,width,height){
   const n=compileShapeCommands(shapes,project,data,edges,{allowLinear,allowExhaust}),count=shapes.length*SHAPE_STRIDE;
   gl.useProgram(program);gl.bindVertexArray(vao);gl.bindBuffer(gl.ARRAY_BUFFER,vbo);gl.bufferSubData(gl.ARRAY_BUFFER,0,data,0,count);
   gl.uniform2f(gl.getUniformLocation(program,"uSize"),width,height);gl.uniform4fv(gl.getUniformLocation(program,"uProj"),project);
   gl.uniform1i(gl.getUniformLocation(program,"uEdgeCount"),n);
   if(n)gl.uniform4fv(gl.getUniformLocation(program,"uEdges[0]"),edges.subarray(0,n*4));
   return count*4+n*16;
  },draw(start,count){gl.useProgram(program);gl.bindVertexArray(vao);gl.bindBuffer(gl.ARRAY_BUFFER,vbo);
   for(const [loc,n,o] of attrs)gl.vertexAttribPointer(loc,n,gl.FLOAT,false,SHAPE_STRIDE*4,(start*SHAPE_STRIDE+o)*4);
   gl.drawArraysInstanced(gl.TRIANGLES,0,6,count);
  },dispose(){gl.deleteBuffer(vbo);gl.deleteVertexArray(vao);gl.deleteProgram(program);}
 };
}

// Actual browser shader compilation and source raster qualification remain required.
export const createLinearShapeGpuProgram=(gl,maxCommands)=>createShapeGpuProgram(gl,maxCommands,{allowLinear:true});
