// Original immutable plinth, lamp sprites and wall shadow, one bounded wave tile.
// All GPU sampling uses premultiplied RGBA with the original painter order.
import {createSceneProgram} from "../../src/engine/render/scene-v2/gpu-backend.js";
const F=Object.freeze,need=(ok,m)=>{if(!ok)throw Error("Original star dial GPU: "+m);};
const VERT=`#version 300 es
precision highp float;uniform vec4 uRects[10],uUVs[10];uniform float uAlphas[10];uniform vec2 uSize;out vec2 uv;out float opacity;
void main(){int n=gl_VertexID,i=gl_InstanceID;vec2 q=vec2(n==1||n==4||n==5?1.:0.,n==2||n==3||n==5?1.:0.);vec4 r=uRects[i],u=uUVs[i];gl_Position=vec4((r.xy+q*r.zw)/uSize*vec2(2.,-2.)+vec2(-1.,1.),0.,1.);uv=u.xy+q*u.zw;opacity=uAlphas[i];}`;
const FRAG=`#version 300 es
precision highp float;uniform sampler2D uTexture;in vec2 uv;in float opacity;out vec4 color;
void main(){color=texture(uTexture,uv)*opacity;}`;
const W=238,H=112,AW=512,AH=256;
const wallEdge=[[816,251],[823.5,260],[824.5,268.5],[824.5,278.5],[831.5,284],[832,297],[832.8,313],[833.2,331],[833.8,357],[834,378]];
export function paintDialWave(g,t,rect=[63,30,112,34]){
 g.resetTransform();g.globalAlpha=1;g.clearRect(0,0,rect[2],rect[3]);g.save();
 try{g.translate(-rect[0],-rect[1]);const wall=new Path2D();for(const [i,[x,y]] of [[620,243],...wallEdge,[620,380]].entries())wall[i?"lineTo":"moveTo"](x-635,y-255);wall.closePath();g.clip(wall);g.translate(119,47);g.scale(.806,.805);g.lineJoin=g.lineCap="round";
 const f=(t*.23)%1;g.globalAlpha=.55*(1-f);g.beginPath();g.ellipse(0,0,10+56*f,3+15*f,0,0,2*Math.PI);g.strokeStyle="#75fbff";g.lineWidth=1.4;g.stroke();
 }finally{g.restore();}
}
export function createStarDialGpuOwner(gl,atlas,{hidden=()=>false,parts,box,wave,admitted}={}){
 let program=null,vao=null,source=null,waveTex=null,target=null,fbo=null,waveCanvas=null,ctx=null,prepared=null,lastTime=null,dest=null,closed=false,uploads=0,waveUploads=0,prepares=0,samples=0,passes=0;
 const loc={},rects=new Float32Array(40),uvs=new Float32Array(40),alphas=new Float32Array(10);
 function tex(){const q=gl.createTexture();need(q,"texture");gl.activeTexture(gl.TEXTURE0);gl.bindTexture(gl.TEXTURE_2D,q);for(const k of [gl.TEXTURE_MIN_FILTER,gl.TEXTURE_MAG_FILTER])gl.texParameteri(gl.TEXTURE_2D,k,gl.LINEAR);for(const k of [gl.TEXTURE_WRAP_S,gl.TEXTURE_WRAP_T])gl.texParameteri(gl.TEXTURE_2D,k,gl.CLAMP_TO_EDGE);return q;}
 function upload(q,img,first){gl.activeTexture(gl.TEXTURE0);gl.bindTexture(gl.TEXTURE_2D,q);const keys=[gl.UNPACK_FLIP_Y_WEBGL,gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL,gl.UNPACK_ROW_LENGTH,gl.UNPACK_SKIP_PIXELS,gl.UNPACK_SKIP_ROWS],saved=keys.map(k=>gl.getParameter(k));try{gl.pixelStorei(keys[0],false);gl.pixelStorei(keys[1],true);for(const k of keys.slice(2))gl.pixelStorei(k,0);if(first)gl.texImage2D(gl.TEXTURE_2D,0,gl.RGBA8,gl.RGBA,gl.UNSIGNED_BYTE,img);else gl.texSubImage2D(gl.TEXTURE_2D,0,0,0,gl.RGBA,gl.UNSIGNED_BYTE,img);}finally{keys.forEach((k,i)=>gl.pixelStorei(k,saved[i]));}}
 function park(){prepared=lastTime=dest=null;if(fbo)gl.deleteFramebuffer(fbo);if(target)gl.deleteTexture(target);if(waveTex)gl.deleteTexture(waveTex);fbo=target=waveTex=null;if(waveCanvas)waveCanvas.width=waveCanvas.height=1;waveCanvas=ctx=null;}
 function dispose(){if(closed)return;closed=true;park();if(source)gl.deleteTexture(source);if(vao)gl.deleteVertexArray(vao);if(program)gl.deleteProgram(program);source=null;}
 function allocate(){need(!fbo&&!target&&!waveTex,"exact transient target");target=tex();gl.texImage2D(gl.TEXTURE_2D,0,gl.RGBA8,W,H,0,gl.RGBA,gl.UNSIGNED_BYTE,null);fbo=gl.createFramebuffer();need(fbo,"transient FBO");gl.bindFramebuffer(gl.FRAMEBUFFER,fbo);gl.framebufferTexture2D(gl.FRAMEBUFFER,gl.COLOR_ATTACHMENT0,gl.TEXTURE_2D,target,0);need(gl.checkFramebufferStatus(gl.FRAMEBUFFER)===gl.FRAMEBUFFER_COMPLETE,"complete local source");waveTex=tex();waveCanvas=document.createElement("canvas");waveCanvas.width=wave[2];waveCanvas.height=wave[3];ctx=waveCanvas.getContext("2d",{alpha:true,willReadFrequently:true,colorSpace:"srgb"});need(ctx,"exact original HTML canvas wave tile");}
 function row(i,rect,uv,alpha){rects.set(rect,i*4);uvs.set(uv,i*4);alphas[i]=alpha;}
 function draw(texture,count,w,h){gl.useProgram(program);gl.bindVertexArray(vao);gl.activeTexture(gl.TEXTURE0);gl.bindTexture(gl.TEXTURE_2D,texture);gl.uniform1i(loc.uTexture,0);gl.uniform2f(loc.uSize,w,h);gl.uniform4fv(loc.uRects,rects);gl.uniform4fv(loc.uUVs,uvs);gl.uniform1fv(loc.uAlphas,alphas);gl.drawArraysInstanced(gl.TRIANGLES,0,6,count);}
 function atlasRow(i,p,a){const [x,y,w,h]=p.atlas;row(i,p.rect,[x/AW,y/AH,w/AW,h/AH],a);}
 try{
  need(!hidden()&&atlas?.width===AW&&atlas?.height===AH&&parts?.length===11&&wave?.length===4,"exact immutable atlas and source layout");
  program=createSceneProgram(gl,VERT,FRAG);vao=gl.createVertexArray();need(program&&vao,"shader/VAO");
  for(const name of ["uRects","uUVs","uAlphas","uSize","uTexture"]){loc[name]=gl.getUniformLocation(program,name+(/^u(Rects|UVs|Alphas)$/.test(name)?"[0]":""));need(loc[name]!==null,"exact shader ABI "+name);}
  source=tex();upload(source,atlas,true);need(gl.getError()===gl.NO_ERROR&&!gl.isContextLost(),"immutable source upload");uploads++;
 }catch(e){dispose();throw e;}
 function prepare(c,p){need(!closed&&!hidden()&&admitted.has(c)&&p?.length===4&&p.every(Number.isFinite)&&p[0]>0&&p[1]>0,"current original authored source");
  const t=c.state.t;if(t!==lastTime||!fbo){const first=!fbo;if(first)allocate();paintDialWave(ctx,t,wave);upload(waveTex,waveCanvas,first);waveUploads++;
   gl.bindFramebuffer(gl.FRAMEBUFFER,fbo);gl.viewport(0,0,W,H);gl.disable(gl.SCISSOR_TEST);gl.disable(gl.STENCIL_TEST);gl.disable(gl.DEPTH_TEST);gl.colorMask(true,true,true,true);gl.clearColor(0,0,0,0);gl.clear(gl.COLOR_BUFFER_BIT);gl.enable(gl.BLEND);gl.blendFunc(gl.ONE,gl.ONE_MINUS_SRC_ALPHA);
   atlasRow(0,parts[0],1);for(let i=1;i<10;i++)atlasRow(i,parts[i],.42+.17*Math.sin(t*1.25+i-1));draw(source,10,W,H);passes++;
   row(0,wave,[0,0,1,1],1);draw(waveTex,1,W,H);passes++;
   atlasRow(0,parts[10],1);draw(source,1,W,H);passes++;
   need(gl.getError()===gl.NO_ERROR&&!gl.isContextLost(),"bounded wave and ordered local source");lastTime=t;prepares++;
  }
  const [x,y,w,h]=box;dest=[p[2]+p[0]*x,p[3]+p[1]*y,p[0]*w,p[1]*h];prepared=c;return true;
 }
 function sample(c,w,h){need(!closed&&!hidden()&&prepared===c&&target&&dest,"current source sample");row(0,dest,[0,1,1,-1],1);draw(target,1,w,h);need(!gl.isContextLost(),"ordered source sample");samples++;}
 return F({prepare,sample,park,dispose,snapshot:()=>F({uploads,waveUploads,wavePixels:waveUploads*wave[2]*wave[3],prepares,samples,passes,atlasPixels:source?AW*AH:0,targetPixels:target?W*H:0,waveTilePixels:waveTex?wave[2]*wave[3]:0,preparedRevision:prepared?.revision??null,closed})});
}
