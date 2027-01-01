import {drawCatSleepMarks,catSleepMarkSupports} from "./cat-sleep.js";
// Private actual original-grid split atlas experiment. No scene runtime,
// gameplay route, benchmark or production entry imports this fixture.
const need=(v,m)=>{if(!v)throw Error(m)},W=514,H=191,slots=[[293,0,50,112],[460,0,50,112]],used=[[50,54,79,91],[205,24,86,85],[373,36,85,88],[133,111,80,73]];
const hits=([x,y,w,h],[a,b,c,d])=>x<a+c&&x+w>a&&y<b+d&&y+h>b;
need(!hits(slots[0],slots[1])&&slots.every(r=>r[0]+r[2]<=W&&r[1]+r[3]<=H&&used.every(([x,y,w,h])=>!hits(r,[x-2,y-2,w+4,h+4]))),"Source-grid reserves overlap current screens");
const rawCanvas=document.querySelector("#raw"),gpu=document.querySelector("#gpu");
const bytes=(a)=>{let s="";for(let i=0;i<a.length;i+=8192)s+=String.fromCharCode(...a.subarray(i,i+8192));return btoa(s);};
const earlier=(r,x,y)=>x>=r[0]&&y>=r[1]&&x<r[2]&&y<r[3];
const partition=(rs,width)=>{
 const xs=[...new Set([...rs.flatMap(r=>[r[0],r[2]]),Math.min(48,width)])].sort((a,b)=>a-b),out=[];
 for(let i=0;i<xs.length-1;i++){const x=xs[i],X=xs[i+1],ys=rs.filter(r=>r[0]<=x&&r[2]>=X).map(r=>[r[1],r[3]]).sort((a,b)=>a[0]-b[0]),merged=[];
  for(const q of ys){const last=merged.at(-1);if(last&&q[0]<=last[1])last[1]=Math.max(last[1],q[1]);else merged.push(q.slice());}
  for(const [y,Y] of merged)out.push([x,y,X-x,Y-y]);
 }return out;
};
const VERT="#version 300 es\nprecision highp float;uniform vec2 uView;uniform vec4 uRect;void main(){vec2 p=vec2((gl_VertexID==1||gl_VertexID==3||gl_VertexID==4)?1.:0.,(gl_VertexID==2||gl_VertexID==4||gl_VertexID==5)?1.:0.);vec2 q=uRect.xy+p*uRect.zw;gl_Position=vec4(q.x/uView.x*2.-1.,1.-q.y/uView.y*2.,0.,1.);}";
const FRAG="#version 300 es\nprecision highp float;precision highp int;uniform sampler2D uTexture;uniform vec2 uView;uniform vec4 uRect;uniform ivec2 uSource;uniform ivec4 uSupport[3];uniform int uCount;out vec4 frag;vec4 get(ivec2 p){p=clamp(p,ivec2(0),uSource-1);bool hasTexel=false;for(int i=0;i<3;i++){if(i>=uCount)break;ivec4 r=uSupport[i];if(p.x>=r.x&&p.y>=r.y&&p.x<r.z&&p.y<r.w)hasTexel=true;}if(!hasTexel)return vec4(0.);int x=p.x<48?294+p.x:461+p.x-48;return texelFetch(uTexture,ivec2(x,189-p.y),0);}void main(){vec2 q=vec2(gl_FragCoord.x,uView.y-gl_FragCoord.y);vec2 s=(q-uRect.xy)/uRect.zw*vec2(uSource)-.5;ivec2 p=ivec2(floor(s));vec2 f=fract(s);frag=mix(mix(get(p),get(p+ivec2(1,0)),f.x),mix(get(p+ivec2(0,1)),get(p+ivec2(1,1)),f.x),f.y);}";
function shader(gl,type,src){const s=gl.createShader(type);gl.shaderSource(s,src);gl.compileShader(s);need(gl.getShaderParameter(s,gl.COMPILE_STATUS),gl.getShaderInfoLog(s));return s;}
async function settle(){await new Promise(r=>requestAnimationFrame(()=>requestAnimationFrame(r)));}
let current=null;
async function prepare(c){
 const [sw,sh]=c.witness.density,d=sw/48;need((d===1||d===2)&&sh===55*d,"Actual original density");
 rawCanvas.width=sw;rawCanvas.height=sh;
 const [x,y,w,h]=c.witness.dreamRect;
 Object.assign(rawCanvas.style,{position:"absolute",left:x+"px",top:y+"px",width:w+"px",height:h+"px",imageRendering:"auto",display:"block"});
 const g=rawCanvas.getContext("2d",{alpha:true,colorSpace:"srgb"});
 g.setTransform(d,0,0,d,0,0);g.clearRect(0,0,48,55);g.save();g.lineJoin="round";g.lineCap="round";
 const {time,still,petting}=c.actualPaint;drawCatSleepMarks(g,time,{still,petting});g.restore();
 const rgba=g.getImageData(0,0,sw,sh).data;
 const archived=await createImageBitmap(await(await fetch(c.source)).blob());
 need(archived.width===sw&&archived.height===sh,"archived actual source dimensions");
 const o=new OffscreenCanvas(sw,sh),oc=o.getContext("2d",{alpha:true,colorSpace:"srgb"});oc.drawImage(archived,0,0);archived.close();
 const image=oc.getImageData(0,0,sw,sh).data;let alphaMax=0,premulMax=0,alphaPixels=0;for(let i=0;i<rgba.length;i+=4){alphaMax=Math.max(alphaMax,Math.abs(rgba[i+3]-image[i+3]));if(rgba[i+3])alphaPixels++;for(let k=0;k<3;k++)premulMax=Math.max(premulMax,Math.abs(Math.round(rgba[i+k]*rgba[i+3]/255)-Math.round(image[i+k]*image[i+3]/255)));}
 need(alphaMax===0&&premulMax===0&&alphaPixels>0,"Strict real original archived source pixel match");
 const support=catSleepMarkSupports(time,{still,petting}).map(([l,t,r,b])=>[Math.max(0,Math.floor(l*d)-2),Math.max(0,Math.floor(t*d)-2),Math.min(sw,Math.ceil(r*d)+2),Math.min(sh,Math.ceil(b*d)+2)]);
 need(support.length>0&&support.length<=3,"exact finite original support");
 const rows=partition(support,sw),pixels=rows.reduce((n,r)=>n+r[2]*r[3],0);
 need(pixels<=1428&&pixels+18529<=20000&&rows.every(([x,y,w,h])=>x>=0&&y>=0&&x+w<=sw&&y+h<=sh&&(x<48?x+w<=48:x>=48)),"Exact source-grid sparse pixel budget");
 for(let y=0;y<sh;y++)for(let x=0;x<sw;x++)need(!rgba[(y*sw+x)*4+3]||support.some(r=>earlier(r,x,y)),"Real original source alpha escaped support");
 const br=rawCanvas.getBoundingClientRect();need([br.x,br.y,br.width,br.height].every((v,i)=>Math.abs(v-c.witness.dreamRect[i])<1e-9),"Actual CSS fractional rectangle drift");
 const dpr=devicePixelRatio;need(dpr===c.dpr&&innerWidth===c.viewport.width&&innerHeight===c.viewport.height,"Actual fixed original measured viewport");
 gpu.width=innerWidth*dpr;gpu.height=innerHeight*dpr;Object.assign(gpu.style,{position:"absolute",left:"0",top:"0",width:innerWidth+"px",height:innerHeight+"px",display:"none"});
 const gl=gpu.getContext("webgl2",{alpha:false,premultipliedAlpha:true,antialias:false,depth:false,stencil:false,preserveDrawingBuffer:true});need(gl,"Actual WebGL2 context");
 const ext=gl.getExtension("WEBGL_debug_renderer_info"),renderer=ext&&gl.getParameter(ext.UNMASKED_RENDERER_WEBGL);need(/swiftshader/i.test(renderer),"Explicit correctness SwiftShader only");
 const vs=shader(gl,gl.VERTEX_SHADER,VERT),fs=shader(gl,gl.FRAGMENT_SHADER,FRAG),program=gl.createProgram();gl.attachShader(program,vs);gl.attachShader(program,fs);gl.linkProgram(program);need(gl.getProgramParameter(program,gl.LINK_STATUS),gl.getProgramInfoLog(program));gl.deleteShader(vs);gl.deleteShader(fs);
 const va=gl.createVertexArray(),tex=gl.createTexture();gl.activeTexture(gl.TEXTURE0);gl.bindTexture(gl.TEXTURE_2D,tex);gl.texStorage2D(gl.TEXTURE_2D,1,gl.RGBA8,W,H);
 gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_MIN_FILTER,gl.NEAREST);gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_MAG_FILTER,gl.NEAREST);gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_WRAP_S,gl.CLAMP_TO_EDGE);gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_WRAP_T,gl.CLAMP_TO_EDGE);
 const stale=new Uint8Array(W*H*4);for(let y=0;y<H;y++)for(let x=0;x<W;x++){const i=(y*W+x)*4;stale[i]=(x*17+y)%251;stale[i+1]=(y*23+x)%253;stale[i+2]=(x+y*11)%255;stale[i+3]=255;}
 gl.texSubImage2D(gl.TEXTURE_2D,0,0,0,W,H,gl.RGBA,gl.UNSIGNED_BYTE,stale);
 const destinations=[];gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL,true);gl.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL,true);
 for(const [x,y,w,h] of rows){const ax=(x<48?294:461)+x%48,ay=H-1-y-h;gl.pixelStorei(gl.UNPACK_SKIP_PIXELS,x);gl.pixelStorei(gl.UNPACK_SKIP_ROWS,sh-y-h);gl.texSubImage2D(gl.TEXTURE_2D,0,ax,ay,w,h,gl.RGBA,gl.UNSIGNED_BYTE,rawCanvas);destinations.push([ax,ay,w,h,x,y]);}
 gl.pixelStorei(gl.UNPACK_SKIP_PIXELS,0);gl.pixelStorei(gl.UNPACK_SKIP_ROWS,0);gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL,false);gl.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL,false);
 need(gl.getError()===gl.NO_ERROR&&!gl.isContextLost(),"Actual sparse grid upload error");
 // Verify actual stored source rows and exact untouched sentinel pixels.
 const fbo=gl.createFramebuffer(),raw=new Uint8Array(W*H*4);gl.bindFramebuffer(gl.FRAMEBUFFER,fbo);gl.framebufferTexture2D(gl.FRAMEBUFFER,gl.COLOR_ATTACHMENT0,gl.TEXTURE_2D,tex,0);need(gl.checkFramebufferStatus(gl.FRAMEBUFFER)===gl.FRAMEBUFFER_COMPLETE,"Grid forensic FBO");
 gl.readPixels(0,0,W,H,gl.RGBA,gl.UNSIGNED_BYTE,raw);gl.bindFramebuffer(gl.FRAMEBUFFER,null);gl.deleteFramebuffer(fbo);
 let staleChanged=0,sourceAlpha=0,sourcePremul=0;for(let y=0;y<H;y++)for(let x=0;x<W;x++){
  const q=destinations.find(([a,b,w,h])=>x>=a&&x<a+w&&y>=b&&y<b+h),i=(y*W+x)*4;
  if(!q){if(raw.subarray(i,i+4).some((v,k)=>v!==stale[i+k]))staleChanged++;continue;}
  const [ax,ay,w,h,sx,sy]=q,j=((sy+h-1-(y-ay))*sw+sx+(x-ax))*4;
  sourceAlpha=Math.max(sourceAlpha,Math.abs(raw[i+3]-rgba[j+3]));for(let k=0;k<3;k++)sourcePremul=Math.max(sourcePremul,Math.abs(raw[i+k]-Math.round(rgba[j+k]*rgba[j+3]/255)));
 }
 need(staleChanged===0&&sourceAlpha===0&&sourcePremul<=1&&gl.getError()===gl.NO_ERROR,"Actual split grid upload/sentinel parity");
 const u=Object.fromEntries(["uView","uRect","uTexture","uSource","uSupport[0]","uCount"].map(k=>[k,gl.getUniformLocation(program,k)]));
 need(Object.values(u).every(x=>x!==null),"Actual fixed grid shader ABI");
 current={gl,va,tex,program,u,sw,sh,support,rect:[br.x*dpr,br.y*dpr,br.width*dpr,br.height*dpr]};
 return {renderer,sourceDensity:d,sourceAlphaPixels:alphaPixels,archivePremulMax:premulMax,archiveAlphaMax:alphaMax,sourceAlpha,sourcePremul,staleChanged,pixels,bytes:pixels*4,rows:rows.length,destinations,support,physicalRect:current.rect,backing:[gpu.width,gpu.height]};
}
async function present(kind,color){
 need(current&&["reference","gpu"].includes(kind)&&Array.isArray(color)&&color.length===3,"Actual scoped presentation");
 document.body.style.backgroundColor="rgb("+color.join(",")+")";
 if(kind==="reference"){gpu.style.display="none";rawCanvas.style.display="block";await settle();return;}
 rawCanvas.style.display="none";gpu.style.display="block";
 const {gl,va,tex,program,u,sw,sh,support,rect}=current;gl.bindFramebuffer(gl.FRAMEBUFFER,null);gl.viewport(0,0,gpu.width,gpu.height);gl.clearColor(...color.map(x=>x/255),1);gl.clear(gl.COLOR_BUFFER_BIT);gl.enable(gl.BLEND);gl.blendEquation(gl.FUNC_ADD);gl.blendFunc(gl.ONE,gl.ONE_MINUS_SRC_ALPHA);gl.activeTexture(gl.TEXTURE0);gl.bindTexture(gl.TEXTURE_2D,tex);gl.useProgram(program);gl.bindVertexArray(va);
 gl.uniform2f(u.uView,gpu.width,gpu.height);gl.uniform4f(u.uRect,...rect);gl.uniform1i(u.uTexture,0);gl.uniform2i(u.uSource,sw,sh);gl.uniform4iv(u["uSupport[0]"],new Int32Array([...support.flat(),...Array((3-support.length)*4).fill(0)]));gl.uniform1i(u.uCount,support.length);
 gl.drawArrays(gl.TRIANGLES,0,6);need(gl.getError()===gl.NO_ERROR&&!gl.isContextLost(),"Actual split source sampler draw error");await settle();
 const out=new Uint8Array(gpu.width*gpu.height*4);gl.readPixels(0,0,gpu.width,gpu.height,gl.RGBA,gl.UNSIGNED_BYTE,out);need(gl.getError()===gl.NO_ERROR,"Actual split grid raw frame");return bytes(out);
}
window.__CAT_GRID={prepare,present};
