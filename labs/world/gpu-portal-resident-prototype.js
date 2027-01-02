// Experimental independent GPU-native portal. No normal-route selection.
// The authored clip is rasterized once as a fixed mask; all moving color
// is computed on the GPU from the original wall-time, star and spiral math.
import {createSceneProgram} from "../../src/engine/render/scene-v2/gpu-backend.js";
const W=111,H=239,OPENING="M21 179V76C21 49 39 31 58 29C77 28 89 44 89 69V165Z",TAU=Math.PI*2;
const VERT=`#version 300 es
void main(){vec2 p=gl_VertexID==0?vec2(-1,-1):gl_VertexID==1?vec2(3,-1):vec2(-1,3);gl_Position=vec4(p,0,1);}
`;
const FRAG=`#version 300 es
precision highp float;precision highp int;
uniform sampler2D uMask;uniform float uTime,uPull;uniform vec4 uStars[74];uniform highp uvec3 uStarTileMasks[105];out vec4 outColor;
const float PI=3.141592653589793,TAU=6.283185307179586;
vec3 rgb(float r,float g,float b){return vec3(r,g,b)/255.;}
float cov(float d,float r){float a=max(fwidth(d)*.5,.12);return 1.-smoothstep(r-a,r+a,d);}
vec2 portalPoint(vec2 frag){
 vec2 top=vec2(frag.x,239.-frag.y);
 vec2 q=(top+vec2(30.,42.))/1.55-vec2(55.,98.);
 return vec2(q.x,(q.y+.19*q.x)/1.72);
}
// fwidth in the tile-dependent loop is undefined by GLSL's uniform-flow
// rule, even though every tile aligns to derivative quads. Evaluate the
// exact paired pixel-center distances explicitly, with original transforms.
// On a 2x2 derivative quad each lane's partner differs by one pixel.
float starCoverage(vec2 p,vec2 star,float radius,ivec2 pixel){
 vec2 frag=gl_FragCoord.xy;
 vec2 px=portalPoint(frag+vec2((pixel.x&1)==0?1.:-1.,0.));
 vec2 py=portalPoint(frag+vec2(0.,(pixel.y&1)==0?1.:-1.));
 float d=length(p-star),a=max(.5*(abs(length(px-star)-d)+abs(length(py-star)-d)),.12);
 return 1.-smoothstep(radius-a,radius+a,d);
}
vec3 sky(float r){
 float t=clamp(r/48.,0.,1.);
 if(t<.09)return mix(rgb(209.,255.,255.),rgb(119.,91.,245.),t/.09);
 if(t<.32)return mix(rgb(119.,91.,245.),rgb(55.,42.,155.),(t-.09)/.23);
 if(t<.75)return mix(rgb(55.,42.,155.),rgb(33.,19.,97.),(t-.32)/.43);
 return mix(rgb(33.,19.,97.),rgb(17.,12.,60.),(t-.75)/.25);
}
// Refine the closest parameter on the exact authored smooth spiral from
// angular seeds. The original Canvas path uses 156 points on this curve.
vec2 spiral(vec2 p,float phase,float u){float b=phase+u*8.1,r=(3.+u*33.)*(1.+.035*sin(4.*b+uTime*.6));return r*vec2(cos(b),sin(b));}
float seedDistance(vec2 p,float phase,float u){
 u=clamp(u,0.,1.);
 for(int i=0;i<2;i++){
  vec2 q=spiral(p,phase,u),v=(spiral(p,phase,u+.0005)-spiral(p,phase,u-.0005))/.001;
  u=clamp(u+dot(p-q,v)/max(dot(v,v),.01),0.,1.);
 }
 return length(p-spiral(p,phase,u));
}
float spiralDistance(vec2 p,float phase){
 float theta=mod(atan(p.y,p.x)-phase,TAU);
 float a=seedDistance(p,phase,theta/8.1);
 return min(a,min(seedDistance(p,phase,(theta+TAU)/8.1),seedDistance(p,phase,(theta-TAU)/8.1)));
}
// WebGL2 GLSL ES 3.00 lacks the later findLSB builtin. Exact 32-bit
// unsigned binary search selects the same next original star index.
int lowestSetBit(uint x){
 int i=0;
 if((x&65535u)==0u){i+=16;x=x>>16u;}
 if((x&255u)==0u){i+=8;x=x>>8u;}
 if((x&15u)==0u){i+=4;x=x>>4u;}
 if((x&3u)==0u){i+=2;x=x>>2u;}
 if((x&1u)==0u)i++;
 return i;
}
float tint(float r){float q=r/38.;return q<=.7?1.:q<=.91?mix(1.,1./3.,(q-.7)/.21):max(0.,(1.-q)/(1.-.91)/3.);}
void main(){
 ivec2 pixel=ivec2(gl_FragCoord.xy);float mask=texelFetch(uMask,pixel,0).a;if(mask<=0.){outColor=vec4(0);return;}
 vec2 top=vec2(gl_FragCoord.x,239.-gl_FragCoord.y);
 vec2 q=(top+vec2(30.,42.))/1.55-vec2(55.,98.);
 vec2 p=vec2(q.x,(q.y+.19*q.x)/1.72);
 float r=length(p),bg=step(abs(p.x),48.)*step(abs(p.y),60.);
 vec3 c=sky(r)*bg;float alpha=bg;
 // 16x16 framebuffer-aligned tiles keep every derivative quad in the
 // same control-flow path. Only stars with conservative coverage in this
 // tile are visited, in their exact original ascending blend order.
 ivec2 tile=pixel/16;uvec3 tileMasks=uStarTileMasks[tile.y*7+tile.x];
 for(int group=0;group<3;group++){
  uint bits=tileMasks[group];
  for(int j=0;j<32;j++){
   if(bits==0u)break;
   int i=group*32+lowestSetBit(bits);bits=bits&(bits-1u);
   vec4 star=uStars[i];
   float a=star.w*starCoverage(p,star.xy,star.z,pixel);c+=rgb(187.,234.,255.)*a;alpha+=a;
  }
 }
 for(int j=0;j<3;j++){
  float phase=uTime*.34+float(j)*TAU/3.+uPull*.9,d=spiralDistance(p,phase);
  float a=tint(r)*(.08*cov(d,3.)+.2*cov(d,1.25)+.72*cov(d,.36));
  vec3 hue=j==0?rgb(89.,206.,255.):j==1?rgb(184.,119.,255.):rgb(66.,139.,255.);
  c+=hue*a;alpha+=a;
 }
 float halo=.9*.65*max(0.,1.-r/(8.+uPull*14.));c+=rgb(121.,237.,255.)*halo;alpha+=halo;
 float core=.9*cov(r,1.7+uPull*4.);c+=rgb(236.,255.,255.)*core;alpha+=core;
 outColor=vec4(clamp(c,0.,1.),clamp(alpha,0.,1.))*mask;
}
`;
export function createGpuResidentPortalPrototype(gl){
 const program=createSceneProgram(gl,VERT,FRAG),vao=gl.createVertexArray(),mask=gl.createTexture(),tex=gl.createTexture(),fbo=gl.createFramebuffer();
 let closed=false;
 function dispose(){if(closed)return;closed=true;if(fbo)gl.deleteFramebuffer(fbo);if(tex)gl.deleteTexture(tex);if(mask)gl.deleteTexture(mask);if(vao)gl.deleteVertexArray(vao);if(program)gl.deleteProgram(program);}
 try{
 if(!program||!vao||!mask||!tex||!fbo)throw Error("GPU portal prototype allocation");
 const starData=new Float32Array(74*4),starTiles=new Uint32Array(7*15*3),uStarTileMasks=gl.getUniformLocation(program,"uStarTileMasks[0]"),uMask=gl.getUniformLocation(program,"uMask"),uTime=gl.getUniformLocation(program,"uTime"),uPull=gl.getUniformLocation(program,"uPull"),uStars=gl.getUniformLocation(program,"uStars[0]");
 if(!uMask||!uTime||!uPull||!uStars||!uStarTileMasks)throw Error("GPU portal prototype shader ABI");
 const maskCanvas=new OffscreenCanvas(W,H),g=maskCanvas.getContext("2d");g.setTransform(1.55,0,0,1.55,-30,-42);g.fillStyle="#fff";g.fill(new Path2D(OPENING));
 const keys=[gl.UNPACK_FLIP_Y_WEBGL,gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL,gl.UNPACK_ROW_LENGTH,gl.UNPACK_SKIP_PIXELS,gl.UNPACK_SKIP_ROWS],saved=keys.map(k=>gl.getParameter(k));
 gl.activeTexture(gl.TEXTURE0);
 function setup(t){gl.bindTexture(gl.TEXTURE_2D,t);for(const k of [gl.TEXTURE_MIN_FILTER,gl.TEXTURE_MAG_FILTER])gl.texParameteri(gl.TEXTURE_2D,k,gl.NEAREST);for(const k of [gl.TEXTURE_WRAP_S,gl.TEXTURE_WRAP_T])gl.texParameteri(gl.TEXTURE_2D,k,gl.CLAMP_TO_EDGE);}
 setup(mask);try{gl.pixelStorei(keys[0],true);gl.pixelStorei(keys[1],false);for(const k of keys.slice(2))gl.pixelStorei(k,0);gl.texImage2D(gl.TEXTURE_2D,0,gl.RGBA8,gl.RGBA,gl.UNSIGNED_BYTE,maskCanvas);}finally{keys.forEach((k,i)=>gl.pixelStorei(k,saved[i]));}
 maskCanvas.width=maskCanvas.height=1;setup(tex);gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_MIN_FILTER,gl.LINEAR);gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_MAG_FILTER,gl.LINEAR);gl.texImage2D(gl.TEXTURE_2D,0,gl.RGBA8,W,H,0,gl.RGBA,gl.UNSIGNED_BYTE,null);gl.bindFramebuffer(gl.FRAMEBUFFER,fbo);gl.framebufferTexture2D(gl.FRAMEBUFFER,gl.COLOR_ATTACHMENT0,gl.TEXTURE_2D,tex,0);
 if(gl.checkFramebufferStatus(gl.FRAMEBUFFER)!==gl.FRAMEBUFFER_COMPLETE||gl.getError()!==gl.NO_ERROR)throw Error("GPU portal framebuffer/mask");
 let frames=0;
 function draw(t,pull=0){
  if(closed||!Number.isFinite(t)||t<0||!Number.isFinite(pull)||pull<0||pull>1)throw Error("Portal source clock");
  starTiles.fill(0);
  for(let i=0;i<74;i++){
   const b=i*2.4+t*.09,r=3+(i*17.31+t*.9)%49;
   starData.set([r*Math.cos(b),r*Math.sin(b),i%9?.29:.62,.42+.33*Math.sin(t*1.15+i)],i*4);
   const x=starData[i*4],y=starData[i*4+1],rad=starData[i*4+2];
   // d(x,y) is 1-Lipschitz; the derivative half-width is at most
   // (.65+.38)/2 < .52 in source space. A full 1.0 extra radius is
   // therefore conservative for every AA sample, including helpers.
   const m=rad+1,px=(x+55)*1.55-30,py=239-((y*1.72-.19*x+98)*1.55-42);
   const dx=1.55*m,dy=1.55*(1.72+.19)*m;
   const l=Math.max(0,Math.floor((px-dx)/16)),right=Math.min(6,Math.floor((px+dx)/16));
   const down=Math.max(0,Math.floor((py-dy)/16)),up=Math.min(14,Math.floor((py+dy)/16));
   for(let ty=down;ty<=up;ty++)for(let tx=l;tx<=right;tx++)starTiles[(ty*7+tx)*3+(i>>>5)]|=1<<(i&31);
  }
  gl.bindFramebuffer(gl.FRAMEBUFFER,fbo);gl.viewport(0,0,W,H);gl.disable(gl.BLEND);gl.disable(gl.SCISSOR_TEST);gl.disable(gl.STENCIL_TEST);gl.useProgram(program);gl.bindVertexArray(vao);gl.activeTexture(gl.TEXTURE0);gl.bindTexture(gl.TEXTURE_2D,mask);
  gl.uniform1i(uMask,0);gl.uniform1f(uTime,t);gl.uniform1f(uPull,pull);gl.uniform4fv(uStars,starData);gl.uniform3uiv(uStarTileMasks,starTiles);gl.drawArrays(gl.TRIANGLES,0,3);frames++;
  if(gl.getError()!==gl.NO_ERROR||gl.isContextLost())throw Error("GPU portal prototype render");
 }
 return {draw,dispose,texture:tex,framebuffer:fbo,snapshot:()=>({frames,maskUploads:1,perFramePixelUploads:0,uniformBytesPerFrame:starData.byteLength+starTiles.byteLength,allocatedPixels:W*H*2,prototypeOnly:true})};
 }catch(e){dispose();throw e;}
}
