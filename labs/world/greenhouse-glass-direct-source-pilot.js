// Literal original greenhouse glass, source registration greenhouse.js z580.
// Shared source time; GPU exact rectangular pixel coverage, original path mask.
const F=Object.freeze;
export const GLASS_BOX=F([969,88,281,196]),GLASS_SRC=F([1215,110,340,238]),GLASS_DURATION=1.2;
export const GLASS_ARCH='M1221 296L1221 209Q1226 170 1290 151L1292 137 1300 147 1311 130 1316 141 1331 132 1334 145 1356 141 1363 127 1371 132 1373 119 1383 124 1390 114 1396 122 1408 117 1409 132 1423 128 1425 143 1469 152 1473 135 1483 146 1493 132 1494 144 1513 150 1505 157 1521 168 1517 175Q1549 196 1549 217L1549 308 1454 340Z';
export function literalGlass(g,a){const f=Math.min(a/1.2,1);if(f<1){g.save();g.clip(new Path2D(GLASS_ARCH));g.globalAlpha=.2*Math.sin(f*Math.PI);g.strokeStyle='#fff8cd';g.lineWidth=16;g.lineCap='round';g.lineJoin='round';g.beginPath();g.moveTo(1190+460*f,114);g.lineTo(1100+460*f,306);g.stroke();g.restore();}}
// Exact small authored source alpha transfer, only during the original click.
// No Canvas TexImageSource interop, no GPU readback, no full source upload.
export function createGlassAlphaSource(){
 const c=document.createElement('canvas');c.width=281;c.height=196;const g=c.getContext('2d',{alpha:true,willReadFrequently:false}),pixels=new Uint8Array(96*176);
 let last=null;
 function paint(age){
  if(!Number.isFinite(age)||age<0||age>1.2)throw Error('Original glass age');
  if(last?.age===age)return last;
  g.resetTransform();g.clearRect(0,0,281,196);g.scale(281/340,196/238);g.translate(-1215,-110);literalGlass(g,age);
  const f=age/1.2,x0=Math.max(0,Math.floor((1100+460*f-11-1215)*281/340)),x1=Math.min(281,Math.ceil((1190+460*f+11-1215)*281/340)),w=Math.max(0,x1-x0);
  if(w>96)throw Error('Original glass bounded strip');
  if(w){const d=g.getImageData(x0,0,w,176).data;for(let i=0;i<w*176;i++)pixels[i]=d[i*4+3];}
  return last=Object.freeze({age,origin:x0,width:w,height:176,bytes:pixels.subarray(0,w*176)});
 }
 return Object.freeze({paint});
}
const vert=`#version 300 es
precision highp float;uniform vec4 uRect;uniform vec2 uSize;out vec2 uv;
void main(){int n=gl_VertexID;vec2 c=vec2(n==1||n==4||n==5?1.:0.,n==2||n==3||n==5?1.:0.);vec2 p=uRect.xy+c*uRect.zw;gl_Position=vec4(p/uSize*vec2(2.,-2.)+vec2(-1.,1.),0.,1.);uv=c;}`;
const frag=`#version 300 es
precision highp float;uniform sampler2D uAlpha;uniform ivec2 uStrip;in vec2 uv;out vec4 color;
float alphaAt(ivec2 p){int x=p.x-uStrip.x;if(x<0||x>=uStrip.y||p.y<0||p.y>=176)return 0.;return texelFetch(uAlpha,ivec2(x,p.y),0).r;}
void main(){vec2 q=uv*vec2(281.,196.)-.5;ivec2 p=ivec2(floor(q));vec2 f=fract(q);float a=mix(mix(alphaAt(p),alphaAt(p+ivec2(1,0)),f.x),mix(alphaAt(p+ivec2(0,1)),alphaAt(p+ivec2(1,1)),f.x),f.y);color=vec4(vec3(1.,248./255.,205./255.)*a,a);}`;
export function makeGlassRaster(gl){
 const shader=(kind,src)=>{const s=gl.createShader(kind);gl.shaderSource(s,src);gl.compileShader(s);if(!gl.getShaderParameter(s,gl.COMPILE_STATUS))throw Error(gl.getShaderInfoLog(s));return s;};
 const program=gl.createProgram(),vs=shader(gl.VERTEX_SHADER,vert),fs=shader(gl.FRAGMENT_SHADER,frag);gl.attachShader(program,vs);gl.attachShader(program,fs);gl.linkProgram(program);gl.deleteShader(vs);gl.deleteShader(fs);if(!gl.getProgramParameter(program,gl.LINK_STATUS))throw Error(gl.getProgramInfoLog(program));const vao=gl.createVertexArray(),tex=gl.createTexture(),source=createGlassAlphaSource();
 gl.activeTexture(gl.TEXTURE0);gl.bindTexture(gl.TEXTURE_2D,tex);gl.pixelStorei(gl.UNPACK_ALIGNMENT,1);gl.texImage2D(gl.TEXTURE_2D,0,gl.R8,96,176,0,gl.RED,gl.UNSIGNED_BYTE,null);gl.pixelStorei(gl.UNPACK_ALIGNMENT,4);for(const k of [gl.TEXTURE_MAG_FILTER,gl.TEXTURE_MIN_FILTER])gl.texParameteri(gl.TEXTURE_2D,k,gl.NEAREST);
 const loc=Object.fromEntries(['uAlpha','uStrip','uRect','uSize'].map(k=>[k,gl.getUniformLocation(program,k)]));let uploads=0,bytes=0,maxBytes=0,last=null;
 function draw(age,rect,w,h){const row=source.paint(age);gl.useProgram(program);gl.bindVertexArray(vao);gl.activeTexture(gl.TEXTURE0);gl.bindTexture(gl.TEXTURE_2D,tex);if(last!==row&&row.width){const alignment=gl.getParameter(gl.UNPACK_ALIGNMENT);gl.pixelStorei(gl.UNPACK_ALIGNMENT,1);try{gl.texSubImage2D(gl.TEXTURE_2D,0,0,0,row.width,row.height,gl.RED,gl.UNSIGNED_BYTE,row.bytes);}finally{gl.pixelStorei(gl.UNPACK_ALIGNMENT,alignment);}if(gl.getError()!==gl.NO_ERROR||gl.isContextLost())throw Error('Original glass bounded transfer');uploads++;bytes+=row.bytes.length;maxBytes=Math.max(maxBytes,row.bytes.length);}last=row;gl.uniform1i(loc.uAlpha,0);gl.uniform2i(loc.uStrip,row.origin,row.width);gl.uniform4f(loc.uRect,...rect);gl.uniform2f(loc.uSize,w,h);gl.drawArrays(gl.TRIANGLES,0,6);}
 return F({draw,snapshot:()=>({uploads,bytes,maxBytes}),dispose(){gl.deleteTexture(tex);gl.deleteVertexArray(vao);gl.deleteProgram(program);}});
}
export async function proveGlassFiles(ages){
 const c=new OffscreenCanvas(281,196),gl=c.getContext('webgl2',{alpha:true,antialias:false,premultipliedAlpha:true,preserveDrawingBuffer:true});if(!gl)throw Error('WebGL2');const gpu=makeGlassRaster(gl),rows=[],out=new Uint8Array(281*196*4),canvas=new OffscreenCanvas(281,196),g=canvas.getContext('2d',{willReadFrequently:true});
 for(const age of ages){const u='/_source/fixed-'+age.toFixed(4)+'-source.png',r=await fetch(u);if(!r.ok)throw Error('Source '+u);const im=await createImageBitmap(await r.blob());g.clearRect(0,0,281,196);g.drawImage(im,0,0);im.close();const ref=g.getImageData(0,0,281,196).data;
  gl.viewport(0,0,281,196);gl.clearColor(0,0,0,0);gl.clear(gl.COLOR_BUFFER_BIT);gpu.draw(age,[0,0,281,196],281,196);gl.readPixels(0,0,281,196,gl.RGBA,gl.UNSIGNED_BYTE,out);
  let outside=0,changes=0;const dif=[];for(let y=0;y<196;y++)for(let x=0;x<281;x++){let i=(y*281+x)*4,j=((195-y)*281+x)*4;let ea=ref[i+3],aa=out[j+3];let d=Math.max(Math.abs(ea-aa),...Array.from({length:3},(_,k)=>Math.abs(Math.round(ref[i+k]*ea/255)-out[j+k])));if(ea||aa){dif.push(d);changes+=d>0;}else outside+=d>0;}
  dif.sort((a,b)=>a-b);rows.push({age,support:dif.length,changes,outside,mean:dif.reduce((a,b)=>a+b,0)/Math.max(1,dif.length),p95:dif[Math.floor(.95*(dif.length-1))]??0,peak:dif.at(-1)??0});
 }
 const counters=gpu.snapshot();gpu.dispose();return {rows,counters,renderer:gl.getParameter(gl.getExtension('WEBGL_debug_renderer_info').UNMASKED_RENDERER_WEBGL),error:gl.getError()};
}
