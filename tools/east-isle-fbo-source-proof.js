(() => {
 const W=79,H=119,sx=W/120,sy=H/186;
 const V=`#version 300 es
 precision highp float;out vec2 uv;uniform vec4 uRect;uniform vec2 uSize;
 void main(){int n=gl_VertexID;vec2 c=vec2(n==1||n==4||n==5?1.:0.,n==2||n==3||n==5?1.:0.);vec2 p=uRect.xy+c*uRect.zw;gl_Position=vec4(p/uSize*vec2(2.,-2.)+vec2(-1.,1.),0.,1.);uv=c;}`;
 const srcFrag=`#version 300 es
 precision highp float;in vec2 uv;out vec4 color;uniform sampler2D body,water;uniform float time,drift;
 const vec2 scale=vec2(79./120.,119./186.);
 vec4 over(vec4 a,vec4 b){return a+b*(1.-a.a);}
 float capsule(vec2 p,vec2 a,vec2 b,float r){vec2 d=b-a;float t=clamp(dot(p-a,d)/max(dot(d,d),1.e-6),0.,1.);return clamp(r+.5-length(p-a-d*t),0.,1.);}
 void main(){
  vec2 p=uv*vec2(79.,119.);vec2 a=p/scale+vec2(1550.,160.-drift);
  // Body variants are exact original cut raster at 8 subpixel vertical offsets.
  // Integer translation stays exact; select nearest authored subpixel sample.
  float grid=floor(drift*scale.y*8.+.5),iy=floor(grid/8.),phase=grid-8.*iy;
  vec2 bp=vec2(p.x,p.y-iy);
  vec4 c=vec4(0.);if(bp.y>=.5&&bp.y<=67.5)c=texture(body,vec2(bp.x,bp.y+phase*68.)/vec2(79.,544.));
  vec2 wUV=(a-vec2(1613.,209.))/vec2(11.,125.);
  if(all(greaterThanEqual(wUV,vec2(0.)))&&all(lessThanEqual(wUV,vec2(1.))))c=over(texture(water,wUV),c);
  for(int i=0;i<10;i++){float f=fract(float(i)*.618+time*(.39+float(i%3)*.07));float u=1613.+11.*(.21+.54*float(i*7%11)/10.),v=209.+125.*f;float len=min(4.+float(i%6),125.*.24)*(1.-f*.48);
   vec2 p0=(vec2(u,v)-vec2(1550.,160.-drift))*scale,p1=(vec2(u+.35*f,v+len)-vec2(1550.,160.-drift))*scale;
   float alpha=min(1.,f*15.)*pow(1.-f,1.55)*.64*capsule(p,p0,p1,(i%2==1?.68:1.1)*scale.x*.5);
   vec3 rgb=i%3==0?vec3(205.,251.,255.)/255.:vec3(153.,224.,255.)/255.;c=over(vec4(rgb*alpha,alpha),c);
  }color=c;
 }`;
 const finalFrag=`#version 300 es
 precision highp float;in vec2 uv;out vec4 color;uniform sampler2D inputTex;
 void main(){color=texture(inputTex,vec2(uv.x,1.-uv.y));}`;
 const img=async path=>{const i=new Image();i.src=path;await i.decode();return i};
 function program(gl,frag){const result=gl.createProgram();for(const [kind,source] of [[gl.VERTEX_SHADER,V],[gl.FRAGMENT_SHADER,frag]]){const s=gl.createShader(kind);gl.shaderSource(s,source);gl.compileShader(s);if(!gl.getShaderParameter(s,gl.COMPILE_STATUS))throw Error(gl.getShaderInfoLog(s));gl.attachShader(result,s);gl.deleteShader(s);}gl.linkProgram(result);if(!gl.getProgramParameter(result,gl.LINK_STATUS))throw Error(gl.getProgramInfoLog(result));return result;}
 let env;
 window.__initEastProof=async()=>{
  const canvas=document.createElement("canvas");canvas.width=canvas.height=256;const gl=canvas.getContext("webgl2",{alpha:false,antialias:false,depth:false,stencil:false,preserveDrawingBuffer:true});if(!gl||!String(gl.getParameter(gl.getExtension("WEBGL_debug_renderer_info").UNMASKED_RENDERER_WEBGL)).match(/swiftshader/i))throw Error("software source browser witness only");
  const sources=[globalThis.__eastBodyAtlas,await img("/east-proof/water.png")];if(sources[0]?.width!==79||sources[0].height!==544||sources[1].width!==22||sources[1].height!==250)throw Error("wrong original exact author body atlas or water dimensions");
  const tex=(source,w,h,mip=false)=>{const t=gl.createTexture();gl.bindTexture(gl.TEXTURE_2D,t);gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_MIN_FILTER,mip?gl.LINEAR_MIPMAP_LINEAR:gl.LINEAR);gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_MAG_FILTER,gl.LINEAR);gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_WRAP_S,gl.CLAMP_TO_EDGE);gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_WRAP_T,gl.CLAMP_TO_EDGE);gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL,true);if(source){gl.texImage2D(gl.TEXTURE_2D,0,gl.RGBA8,gl.RGBA,gl.UNSIGNED_BYTE,source);if(mip)gl.generateMipmap(gl.TEXTURE_2D);}else gl.texStorage2D(gl.TEXTURE_2D,1,gl.RGBA8,w,h);return t;};
  const body=tex(sources[0],0,0,false),water=tex(sources[1],0,0,true),fboTex=tex(null,W,H),fbo=gl.createFramebuffer();gl.bindFramebuffer(gl.FRAMEBUFFER,fbo);gl.framebufferTexture2D(gl.FRAMEBUFFER,gl.COLOR_ATTACHMENT0,gl.TEXTURE_2D,fboTex,0);
  if(gl.checkFramebufferStatus(gl.FRAMEBUFFER)!==gl.FRAMEBUFFER_COMPLETE||gl.getError()!==gl.NO_ERROR)throw Error("bounded source initialization");
  const source=program(gl,srcFrag),final=program(gl,finalFrag),vao=gl.createVertexArray();gl.bindVertexArray(vao);
  env={gl,canvas,body,water,fboTex,fbo,source,final,sourceCount:2,sourcePixels:79*544+22*250,targetPixels:W*H,prepareCalls:0,sourceUploads:2,sourceGuards:1};
 };
 const bg=[31,38,70],profiles=[[1280,800,1],[800,500,1],[1536,791,2.5],[390,844,3]],labels=["author","desktop","compact","high-dpr","narrow"];
 function measure(w,h,dpr){const short=Math.min(w,h),u=Math.max(0,Math.min(1,(short-600)/180)),preferred=2100000-500000*u*u*(3-2*u),area=Math.max(1,w*h),density=Math.min(dpr,Math.max(1,Math.sqrt(preferred/area)),Math.sqrt(2100000/area)),width=Math.floor(w*density),height=Math.floor(h*density),unit=Math.min((w-2*Math.min(26,Math.max(8,w*.012)))/1344,h/862),left=(w-1344*unit)/2,top=(h-756*unit)/2;return [width/w*unit,height/h*unit,width/w*left,height/h*top];}
 const dims=[[1,1,0,0],...profiles.map(p=>measure(...p))];
 function up(gl,p,k,v){const l=gl.getUniformLocation(p,k);if(Array.isArray(v)){if(v.length===2)gl.uniform2fv(l,v);else gl.uniform4fv(l,v);}else gl.uniform1f(l,v);}
 function bind(gl,p,k,t,unit){gl.activeTexture(gl.TEXTURE0+unit);gl.bindTexture(gl.TEXTURE_2D,t);gl.uniform1i(gl.getUniformLocation(p,k),unit);}
 function renderPose(pose){
  let {gl,body,water,fbo,source}=env;
  gl.bindFramebuffer(gl.FRAMEBUFFER,fbo);gl.viewport(0,0,W,H);gl.disable(gl.BLEND);gl.useProgram(source);up(gl,source,"uRect",[0,0,W,H]);up(gl,source,"uSize",[W,H]);up(gl,source,"time",pose.time);up(gl,source,"drift",pose.drift);bind(gl,source,"body",body,0);bind(gl,source,"water",water,1);gl.drawArrays(gl.TRIANGLES,0,6);env.prepareCalls++;
 }
 function resample(author,s,idx){
  const {gl,canvas,fboTex,final}=env,ox=s[2]+1263*s[0],oy=s[3]+158*s[1],rect=[2+(ox-Math.floor(ox)),2+(oy-Math.floor(oy)),W*s[0],H*s[1]],w=Math.ceil(rect[0]+rect[2]+3),h=Math.ceil(rect[1]+rect[3]+3);
  if(w>canvas.width||h>canvas.height)throw Error("bound");
  const oracle=new OffscreenCanvas(w,h),g=oracle.getContext("2d",{alpha:false,willReadFrequently:true});g.fillStyle="rgb("+bg.join(",")+")";g.fillRect(0,0,w,h);g.drawImage(author,...rect);const ref=g.getImageData(0,0,w,h).data;
  gl.bindFramebuffer(gl.FRAMEBUFFER,null);gl.viewport(0,0,w,h);gl.clearColor(...bg.map(x=>x/255),1);gl.clear(gl.COLOR_BUFFER_BIT);gl.enable(gl.BLEND);gl.blendFunc(gl.ONE,gl.ONE_MINUS_SRC_ALPHA);gl.useProgram(final);up(gl,final,"uRect",rect);up(gl,final,"uSize",[w,h]);bind(gl,final,"inputTex",fboTex,0);gl.drawArrays(gl.TRIANGLES,0,6);
  const pixels=new Uint8Array(w*h*4);gl.readPixels(0,0,w,h,gl.RGBA,gl.UNSIGNED_BYTE,pixels);
  if(gl.isContextLost()||gl.getError()!==gl.NO_ERROR)throw Error("test readback");
  const diffs=[];let outside=0,n=0,actual=0,expected=0;
  for(let y=0;y<h;y++)for(let x=0;x<w;x++){const k=(y*w+x)*4,j=((h-1-y)*w+x)*4;let a=0,r=0;for(let q=0;q<3;q++){a|=pixels[j+q]!==bg[q];r|=ref[k+q]!==bg[q];}actual+=a;expected+=r;if(a||r){n++;for(let q=0;q<3;q++)diffs.push(Math.abs(pixels[j+q]-ref[k+q]));if(x<Math.floor(rect[0])-1||x>Math.ceil(rect[0]+rect[2])+1||y<Math.floor(rect[1])-1||y>Math.ceil(rect[1]+rect[3])+1)outside++;}}
  diffs.sort((a,b)=>a-b);let mean=diffs.reduce((a,b)=>a+b,0)/diffs.length,p95=diffs[Math.floor((diffs.length-1)*.95)];return{label:labels[idx],size:[w,h],union:n,actual,expected,outside,mean,p95,max:diffs.at(-1),pass:outside===0&&actual>0&&expected>0&&mean<=4&&p95<=16};
 }
 window.__sampleEastProof=label=>{
  const author=document.getElementById("layered-east-isle"),pose=structuredClone(window.__eastPose);if(author.width!==W||author.height!==H)throw Error("author density mismatch");
  renderPose(pose);const proofs=dims.map((s,i)=>resample(author,s,i));return{label,pose,proofs,proofResource:{sourceUploads:env.sourceUploads,targetPixels:env.targetPixels,sourcePixels:env.sourcePixels,prepareCalls:env.prepareCalls,sourceGuards:env.sourceGuards},pass:proofs.every(p=>p.pass)};
 };
})()
