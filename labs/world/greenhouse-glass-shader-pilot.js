// Literal original greenhouse glass, source registration greenhouse.js z580.
// Shared source time; GPU exact rectangular pixel coverage, original path mask.
const F=Object.freeze;
export const GLASS_BOX=F([969,88,281,196]),GLASS_SRC=F([1215,110,340,238]),GLASS_DURATION=1.2;
export const GLASS_ARCH='M1221 296L1221 209Q1226 170 1290 151L1292 137 1300 147 1311 130 1316 141 1331 132 1334 145 1356 141 1363 127 1371 132 1373 119 1383 124 1390 114 1396 122 1408 117 1409 132 1423 128 1425 143 1469 152 1473 135 1483 146 1493 132 1494 144 1513 150 1505 157 1521 168 1517 175Q1549 196 1549 217L1549 308 1454 340Z';
export function literalGlass(g,a){const f=Math.min(a/1.2,1);if(f<1){g.save();g.clip(new Path2D(GLASS_ARCH));g.globalAlpha=.2*Math.sin(f*Math.PI);g.strokeStyle='#fff8cd';g.lineWidth=16;g.lineCap='round';g.lineJoin='round';g.beginPath();g.moveTo(1190+460*f,114);g.lineTo(1100+460*f,306);g.stroke();g.restore();}}
export function makeGlassClip(n=1){const c=new OffscreenCanvas(281*n,196*n),g=c.getContext('2d',{willReadFrequently:true});g.scale(281*n/340,196*n/238);g.translate(-1215,-110);g.fill(new Path2D(GLASS_ARCH));const p=g.getImageData(0,0,281*n,196*n).data,a=new Uint8Array(281*196*n*n);for(let i=0;i<a.length;i++)a[i]=p[4*i+3];return a;}
const vert=`#version 300 es
precision highp float;uniform vec4 uRect;uniform vec2 uSize;out vec2 uv;
void main(){int n=gl_VertexID;vec2 c=vec2(n==1||n==4||n==5?1.:0.,n==2||n==3||n==5?1.:0.);vec2 p=uRect.xy+c*uRect.zw;gl_Position=vec4(p/uSize*vec2(2.,-2.)+vec2(-1.,1.),0.,1.);uv=c;}`;
const frag=`#version 300 es
precision highp float;uniform sampler2D uClip,uFineClip;uniform float uAge;in vec2 uv;out vec4 color;
float p2(float x){return max(0.,x)*max(0.,x);}
float cdf(float x,float a,float b){if(x<=0.)return 0.;if(x>=a+b)return 1.;return (p2(x)-p2(x-a)-p2(x-b)+p2(x-a-b))/(2.*a*b);}
float alphaAt(ivec2 p){if(any(lessThan(p,ivec2(0)))||any(greaterThanEqual(p,ivec2(281,196))))return 0.;vec2 s=(vec2(p)+.5)*vec2(340./281.,238./196.)+vec2(1215.,110.);
 float f=clamp(uAge/1.2,0.,1.);vec2 d=vec2(-90.,192.),n=vec2(192.,90.)/length(d);
 float a=abs(n.x)*340./281.,b=abs(n.y)*238./196.,c=dot(s-vec2(1190.+460.*f,114.),n);
 float l=(a+b)*.5-c;float coverage=clamp(cdf(l+8.,a,b)-cdf(l-8.,a,b),0.,1.);
 vec2 start=vec2(1190.+460.*f,114.);float u=dot(s-start,d)/dot(d,d),m=1.8/length(d);
 if(u < -8./length(d)-m || u > 1.+8./length(d)+m)coverage=0.;
 else if(u<m||u>1.-m){coverage=0.;for(int y=0;y<12;y++)for(int x=0;x<12;x++){vec2 q=s+(vec2(float(x),float(y))+.5-6.)/12.*vec2(340./281.,238./196.);float v=clamp(dot(q-start,d)/dot(d,d),0.,1.);coverage+=float(length(q-start-v*d)<=8.)/144.;}}
 // Round the literal native source RGBA alpha before linear projection.
 float clip=texelFetch(uClip,p,0).r;
 float joint=coverage*clip;
 if(clip>0.&&clip<1.&&coverage>0.&&coverage<1.){
   joint=0.;for(int yy=0;yy<4;yy++)for(int xx=0;xx<4;xx++){vec2 q=s+(vec2(float(xx),float(yy))+.5-2.)/4.*vec2(340./281.,238./196.);float v=clamp(dot(q-start,d)/dot(d,d),0.,1.);
    float h=length(q-start-v*d);joint+=texelFetch(uFineClip,p*4+ivec2(xx,yy),0).r*clamp((8.-h)*4.+.5,0.,1.)/16.;}
 }
 return floor(255.*joint*.2*sin(f*3.141592653589793)+.5)/255.;
}
void main(){vec2 q=uv*vec2(281.,196.)-.5;ivec2 p=ivec2(floor(q));vec2 f=fract(q);float a=mix(mix(alphaAt(p),alphaAt(p+ivec2(1,0)),f.x),mix(alphaAt(p+ivec2(0,1)),alphaAt(p+ivec2(1,1)),f.x),f.y);color=vec4(vec3(1.,248./255.,205./255.)*a,a);}`;
export function makeGlassRaster(gl){
 const shader=(kind,src)=>{const s=gl.createShader(kind);gl.shaderSource(s,src);gl.compileShader(s);if(!gl.getShaderParameter(s,gl.COMPILE_STATUS))throw Error(gl.getShaderInfoLog(s));return s;};
 const program=gl.createProgram(),vs=shader(gl.VERTEX_SHADER,vert),fs=shader(gl.FRAGMENT_SHADER,frag);gl.attachShader(program,vs);gl.attachShader(program,fs);gl.linkProgram(program);gl.deleteShader(vs);gl.deleteShader(fs);if(!gl.getProgramParameter(program,gl.LINK_STATUS))throw Error(gl.getProgramInfoLog(program));
 const vao=gl.createVertexArray(),tex=gl.createTexture(),fine=gl.createTexture();gl.activeTexture(gl.TEXTURE0);gl.bindTexture(gl.TEXTURE_2D,tex);gl.pixelStorei(gl.UNPACK_ALIGNMENT,1);gl.texImage2D(gl.TEXTURE_2D,0,gl.R8,281,196,0,gl.RED,gl.UNSIGNED_BYTE,makeGlassClip());gl.pixelStorei(gl.UNPACK_ALIGNMENT,4);for(const k of [gl.TEXTURE_MAG_FILTER,gl.TEXTURE_MIN_FILTER])gl.texParameteri(gl.TEXTURE_2D,k,gl.NEAREST);
 gl.activeTexture(gl.TEXTURE1);gl.bindTexture(gl.TEXTURE_2D,fine);gl.pixelStorei(gl.UNPACK_ALIGNMENT,1);gl.texImage2D(gl.TEXTURE_2D,0,gl.R8,1124,784,0,gl.RED,gl.UNSIGNED_BYTE,makeGlassClip(4));gl.pixelStorei(gl.UNPACK_ALIGNMENT,4);for(const k of [gl.TEXTURE_MAG_FILTER,gl.TEXTURE_MIN_FILTER])gl.texParameteri(gl.TEXTURE_2D,k,gl.NEAREST);
 const loc=Object.fromEntries(['uClip','uFineClip','uAge','uRect','uSize'].map(k=>[k,gl.getUniformLocation(program,k)]));
 function draw(age,rect,w,h){gl.useProgram(program);gl.bindVertexArray(vao);gl.activeTexture(gl.TEXTURE0);gl.bindTexture(gl.TEXTURE_2D,tex);gl.uniform1i(loc.uClip,0);gl.activeTexture(gl.TEXTURE1);gl.bindTexture(gl.TEXTURE_2D,fine);gl.uniform1i(loc.uFineClip,1);gl.uniform1f(loc.uAge,age);gl.uniform4f(loc.uRect,...rect);gl.uniform2f(loc.uSize,w,h);gl.drawArrays(gl.TRIANGLES,0,6);}
 return F({draw,dispose(){gl.deleteTexture(tex);gl.deleteTexture(fine);gl.deleteVertexArray(vao);gl.deleteProgram(program);}});
}
export function proveGlass(){
 const src=new OffscreenCanvas(281,196),g=src.getContext('2d',{willReadFrequently:true}),c=new OffscreenCanvas(281,196),gl=c.getContext('webgl2',{alpha:true,antialias:false,premultipliedAlpha:true,preserveDrawingBuffer:true});if(!gl)throw Error('WebGL2');const gpu=makeGlassRaster(gl);const rows=[],out=new Uint8Array(281*196*4);
 for(const age of [0,.06,.12,.18,.24,.3,.36,.42,.48,.54,.6,.66,.72,.78,.84,.9,.96,1.02,1.08,1.14,1.2]){
  g.resetTransform();g.clearRect(0,0,281,196);g.scale(281/340,196/238);g.translate(-1215,-110);literalGlass(g,age);const ref=g.getImageData(0,0,281,196).data;
  gl.viewport(0,0,281,196);gl.clearColor(0,0,0,0);gl.clear(gl.COLOR_BUFFER_BIT);gpu.draw(age,[0,0,281,196],281,196);gl.readPixels(0,0,281,196,gl.RGBA,gl.UNSIGNED_BYTE,out);
  let outside=0,changes=0;const dif=[];for(let y=0;y<196;y++)for(let x=0;x<281;x++){let i=(y*281+x)*4,j=((195-y)*281+x)*4;let ea=ref[i+3],aa=out[j+3];let d=Math.max(Math.abs(ea-aa),...Array.from({length:3},(_,k)=>Math.abs(Math.round(ref[i+k]*ea/255)-out[j+k])));if(ea||aa){dif.push(d);changes+=d>0;}else outside+=d>0;}
  dif.sort((a,b)=>a-b);rows.push({age,support:dif.length,changes,outside,mean:dif.reduce((a,b)=>a+b,0)/Math.max(1,dif.length),p95:dif[Math.floor(.95*(dif.length-1))]??0,peak:dif.at(-1)??0});
 }
 gpu.dispose();return {rows,renderer:gl.getParameter(gl.getExtension('WEBGL_debug_renderer_info').UNMASKED_RENDERER_WEBGL),error:gl.getError()};
}
