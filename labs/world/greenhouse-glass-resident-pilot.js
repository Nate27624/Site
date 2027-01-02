// Literal original greenhouse glass, source registration greenhouse.js z580.
// Shared source time; GPU exact rectangular pixel coverage, original path mask.
const F=Object.freeze;
export const GLASS_BOX=F([969,88,281,196]),GLASS_SRC=F([1215,110,340,238]),GLASS_DURATION=1.2;
export const GLASS_ARCH='M1221 296L1221 209Q1226 170 1290 151L1292 137 1300 147 1311 130 1316 141 1331 132 1334 145 1356 141 1363 127 1371 132 1373 119 1383 124 1390 114 1396 122 1408 117 1409 132 1423 128 1425 143 1469 152 1473 135 1483 146 1493 132 1494 144 1513 150 1505 157 1521 168 1517 175Q1549 196 1549 217L1549 308 1454 340Z';
export function literalGlass(g,a){const f=Math.min(a/1.2,1);if(f<1){g.save();g.clip(new Path2D(GLASS_ARCH));g.globalAlpha=.2*Math.sin(f*Math.PI);g.strokeStyle='#fff8cd';g.lineWidth=16;g.lineCap='round';g.lineJoin='round';g.beginPath();g.moveTo(1190+460*f,114);g.lineTo(1100+460*f,306);g.stroke();g.restore();}}
// Offline source cels on exact pinned HTML Canvas2D scene backend.
// The runtime samples continuous original age; never uploads between cels.
const need=(ok,m)=>{if(!ok)throw Error(m);};
function sourceCanvas(){const c=document.createElement('canvas');c.width=281;c.height=196;const g=c.getContext('2d',{alpha:true,willReadFrequently:true});return {c,g,paint(age){g.resetTransform();g.clearRect(0,0,281,196);g.scale(281/340,196/238);g.translate(-1215,-110);literalGlass(g,age);return g.getImageData(0,0,281,196).data;}};}
export function makeAlphaAtlas(fps){
 const count=Math.round(1.2*fps)+1,src=sourceCanvas(),cells=[],blockW=26,blockH=176,cols=78,W=blockW*cols,H=Math.ceil(count/cols)*blockH,pixels=new Uint8Array(W*H);
 need(H<=3695,"Resident row atlas hardware limit");let maxRun=0;
 for(let i=0;i<count;i++){
  const a=src.paint(i/fps),ax=(i%cols)*blockW,ay=Math.floor(i/cols)*blockH;let l=281,t=196,r=0,b=0;
  for(let yy=0;yy<196;yy++){
   let x0=281,x1=0;for(let xx=0;xx<281;xx++)if(a[(yy*281+xx)*4+3]){x0=Math.min(x0,xx);x1=Math.max(x1,xx+1);}
   if(x0>=x1)continue;need(yy<blockH&&x1-x0<=24,"Exact original source row support");
   l=Math.min(l,x0);r=Math.max(r,x1);t=Math.min(t,yy);b=Math.max(b,yy+1);maxRun=Math.max(maxRun,x1-x0);
   const k=(ay+yy)*W+ax;pixels[k]=x0&255;pixels[k+1]=x0>>>8;for(let xx=x0;xx<x1;xx++)pixels[k+2+xx-x0]=a[(yy*281+xx)*4+3];
  }
  if(l>=r||t>=b){l=t=0;r=b=1;}
  cells.push([l,t,r-l,b-t,ax,ay]);
 }
 return {width:W,height:H,fps,rows:cells,pixels,maxRun};
}
const vertex=`#version 300 es
precision highp float;uniform vec4 uRect,uUv;uniform vec2 uSize;out vec2 uv;
void main(){int n=gl_VertexID;vec2 c=vec2(n==1||n==4||n==5?1.:0.,n==2||n==3||n==5?1.:0.);vec2 p=uRect.xy+c*uRect.zw;gl_Position=vec4(p/uSize*vec2(2.,-2.)+vec2(-1.,1.),0.,1.);uv=uUv.xy+c*uUv.zw;}`;
const frag=`#version 300 es
precision highp float;uniform sampler2D uAtlas;uniform ivec4 uBounds0,uBounds1;uniform ivec2 uOrigin0,uOrigin1;uniform float uMix;in vec2 uv;out vec4 color;
float cell(ivec2 p,ivec4 b,ivec2 o){ivec2 q=p-b.xy;if(any(lessThan(q,ivec2(0)))||any(greaterThanEqual(q,b.zw)))return 0.;ivec2 row=o+ivec2(0,p.y);int origin=int(round(texelFetch(uAtlas,row,0).r*255.))+256*int(round(texelFetch(uAtlas,row+ivec2(1,0),0).r*255.));int x=p.x-origin;if(x<0||x>=24)return 0.;return texelFetch(uAtlas,row+ivec2(x+2,0),0).r;}
float alphaAt(ivec2 p){return mix(cell(p,uBounds0,uOrigin0),cell(p,uBounds1,uOrigin1),uMix);}
void main(){vec2 q=uv*vec2(281.,196.)-.5;ivec2 p=ivec2(floor(q));vec2 f=fract(q);float a=mix(mix(alphaAt(p),alphaAt(p+ivec2(1,0)),f.x),mix(alphaAt(p+ivec2(0,1)),alphaAt(p+ivec2(1,1)),f.x),f.y);color=vec4(vec3(1.,248./255.,205./255.)*a,a);}`;
function makeRaster(gl,atlas,bitmap=null){
 const shader=(kind,src)=>{const s=gl.createShader(kind);gl.shaderSource(s,src);gl.compileShader(s);need(gl.getShaderParameter(s,gl.COMPILE_STATUS),gl.getShaderInfoLog(s));return s;};
 const p=gl.createProgram(),v=shader(gl.VERTEX_SHADER,vertex),f=shader(gl.FRAGMENT_SHADER,frag);gl.attachShader(p,v);gl.attachShader(p,f);gl.linkProgram(p);gl.deleteShader(v);gl.deleteShader(f);need(gl.getProgramParameter(p,gl.LINK_STATUS),gl.getProgramInfoLog(p));const vao=gl.createVertexArray(),tex=gl.createTexture();
 gl.activeTexture(gl.TEXTURE0);gl.bindTexture(gl.TEXTURE_2D,tex);gl.pixelStorei(gl.UNPACK_ALIGNMENT,1);if(bitmap)gl.texImage2D(gl.TEXTURE_2D,0,gl.R8,gl.RED,gl.UNSIGNED_BYTE,bitmap);else gl.texImage2D(gl.TEXTURE_2D,0,gl.R8,atlas.width,atlas.height,0,gl.RED,gl.UNSIGNED_BYTE,atlas.pixels);gl.pixelStorei(gl.UNPACK_ALIGNMENT,4);for(const k of [gl.TEXTURE_MAG_FILTER,gl.TEXTURE_MIN_FILTER])gl.texParameteri(gl.TEXTURE_2D,k,gl.NEAREST);need(gl.getError()===gl.NO_ERROR,'resident alpha atlas upload');
 const loc=Object.fromEntries(['uAtlas','uBounds0','uBounds1','uOrigin0','uOrigin1','uMix','uRect','uUv','uSize'].map(k=>[k,gl.getUniformLocation(p,k)]));
 function draw(age,rect,w,h){
  const n=Math.min(atlas.rows.length-1,Math.max(0,age*atlas.fps)),i=Math.floor(n),j=Math.min(i+1,atlas.rows.length-1),a=atlas.rows[i],b=atlas.rows[j],mix=n-i;
  const l=Math.max(0,Math.min(a[0],b[0])-1),t=Math.max(0,Math.min(a[1],b[1])-1),r=Math.min(281,Math.max(a[0]+a[2],b[0]+b[2])+1),bottom=Math.min(196,Math.max(a[1]+a[3],b[1]+b[3])+1);
  const q=[l/281,t/196,(r-l)/281,(bottom-t)/196],s=[rect[0]+q[0]*rect[2],rect[1]+q[1]*rect[3],q[2]*rect[2],q[3]*rect[3]];
  gl.useProgram(p);gl.bindVertexArray(vao);gl.activeTexture(gl.TEXTURE0);gl.bindTexture(gl.TEXTURE_2D,tex);gl.uniform1i(loc.uAtlas,0);gl.uniform4i(loc.uBounds0,...a.slice(0,4));gl.uniform4i(loc.uBounds1,...b.slice(0,4));gl.uniform2i(loc.uOrigin0,...a.slice(4));gl.uniform2i(loc.uOrigin1,...b.slice(4));gl.uniform1f(loc.uMix,mix);gl.uniform4f(loc.uRect,...s);gl.uniform4f(loc.uUv,...q);gl.uniform2f(loc.uSize,w,h);gl.drawArrays(gl.TRIANGLES,0,6);
 }
 return {draw,dispose(){gl.deleteTexture(tex);gl.deleteVertexArray(vao);gl.deleteProgram(p);}};
}
export async function proveResident(fps,emit=false){
 const atlas=makeAlphaAtlas(fps),c=new OffscreenCanvas(281,196),gl=c.getContext('webgl2',{alpha:true,antialias:false,premultipliedAlpha:true,preserveDrawingBuffer:true});let bitmap=null;if(emit){const ac=new OffscreenCanvas(atlas.width,atlas.height),ag=ac.getContext('2d',{willReadFrequently:true}),rgba=new Uint8ClampedArray(atlas.pixels.length*4);for(let i=0;i<atlas.pixels.length;i++){rgba[i*4]=rgba[i*4+1]=rgba[i*4+2]=atlas.pixels[i];rgba[i*4+3]=255;}ag.putImageData(new ImageData(rgba,atlas.width,atlas.height),0,0);bitmap=await createImageBitmap(await ac.convertToBlob({type:'image/png'}),{premultiplyAlpha:'premultiply',colorSpaceConversion:'default'});}const gpu=makeRaster(gl,atlas,bitmap);bitmap?.close();const src=sourceCanvas(),out=new Uint8Array(281*196*4),ages=Array.from({length:97},(_,i)=>i/80),rows=[];
 for(let i=0;i<193;i++){const f=(i+.371)/193;ages.push(1.2*f);}
 // Additional near-entry and near-exit phases that previously tripped
 // strict source threshold. These are not the generated cel timestamps.
 ages.push(.171,.174,.1751,.1764,.179,.181,.184,.1871,.189,.191,1.147,1.153);
 for(const age of ages){
  let ref;
  if(Math.abs(age*80-Math.round(age*80))<1e-8){const r=await fetch('/_source/fixed-'+age.toFixed(4)+'-source.png');need(r.ok,'Exact source PNG');const im=await createImageBitmap(await r.blob());src.g.resetTransform();src.g.clearRect(0,0,281,196);src.g.drawImage(im,0,0);im.close();ref=src.g.getImageData(0,0,281,196).data;}
  else ref=src.paint(age);
  gl.viewport(0,0,281,196);gl.clearColor(0,0,0,0);gl.clear(gl.COLOR_BUFFER_BIT);gpu.draw(age,[0,0,281,196],281,196);gl.readPixels(0,0,281,196,gl.RGBA,gl.UNSIGNED_BYTE,out);
  let outside=0;const dif=[];for(let y=0;y<196;y++)for(let x=0;x<281;x++){let i=(y*281+x)*4,j=((195-y)*281+x)*4;let ea=ref[i+3],aa=out[j+3];let d=Math.max(Math.abs(ea-aa),...Array.from({length:3},(_,k)=>Math.abs(Math.round(ref[i+k]*ea/255)-out[j+k])));if(ea||aa){dif.push(d);}else outside+=d>0;}
  dif.sort((a,b)=>a-b);rows.push({age,support:dif.length,outside,mean:dif.reduce((a,b)=>a+b,0)/Math.max(1,dif.length),p95:dif[Math.floor(.95*(dif.length-1))]??0,peak:dif.at(-1)??0});
 }
 const res={fps,size:[atlas.width,atlas.height],pixels:atlas.pixels.length,maxRun:atlas.maxRun,rows,error:gl.getError(),renderer:gl.getParameter(gl.getExtension('WEBGL_debug_renderer_info').UNMASKED_RENDERER_WEBGL)};
 if(emit){const chunks=[];for(let i=0;i<atlas.pixels.length;i+=8192)chunks.push(String.fromCharCode(...atlas.pixels.subarray(i,i+8192)));res.raw=btoa(chunks.join(''));res.table=atlas.rows;}
 gpu.dispose();return res;
}
