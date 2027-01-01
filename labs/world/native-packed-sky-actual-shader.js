// Isolated actual sky-only shader qualification, never a scene renderer.
// No exported context injection, borrowed raw bytes, or ordinary sprite route.
import {claimPrivatePackedSkyShaderLease} from "./native-asset-registry.js";
import {measurePrivateBootView} from "./native-static-projected-boot.js";
import {createNativeScenePlan,compileScopedNativeScene} from "./native-scene-order.js";
import {PACKED_SKY_PROBE,planHeldPackedSkyRoot,validateHeldPackedSkyRoot} from "./native-packed-yuv-sky-probe.js";
const F=Object.freeze,need=(ok,s)=>{if(!ok)throw Error("Actual packed SKY HOLD: "+s);};
const freeze=v=>{if(v&&typeof v==="object"){for(const x of Object.values(v))freeze(x);Object.freeze(v);}return v;};
const measure=()=>{const q=visualViewport;return measurePrivateBootView({w:innerWidth,h:innerHeight,dpr:devicePixelRatio,visual:q?[q.width,q.height,q.scale,q.offsetLeft,q.offsetTop]:[innerWidth,innerHeight,1,0,0]});};
const VERT=`#version 300 es
void main(){vec2 p=vec2(float((gl_VertexID<<1)&2),float(gl_VertexID&2));gl_Position=vec4(p*2.0-1.0,0.0,1.0);}`;
const FRAG=`#version 300 es
precision highp float;
precision highp int;
uniform highp sampler2D uAtlas;
uniform vec4 uQuad;
uniform vec2 uViewport;
uniform vec4 uLumaClamp;
uniform vec4 uChromaClamp;
uniform int uEdge;
out vec4 color;
vec2 uvPlane(vec2 p,vec2 size,vec4 limits){
 vec2 uv=(vec2(2054.0,721.0)+clamp(p,vec2(0.0),size-1.0)+0.5)/vec2(3695.0,3340.0);
 return clamp(uv,limits.xy,limits.zw);
}
void main(){
 vec2 backing=vec2(gl_FragCoord.x,uViewport.y-gl_FragCoord.y);
 vec2 p=(backing-uQuad.xy)*vec2(1344.0,756.0)/uQuad.zw-0.5;
 if(uEdge==1){int i=int(gl_FragCoord.x);p=vec2((i&1)==0?-100.0:1443.0,(i&2)==0?-100.0:855.0);}
 float y=1.16438356*(texture(uAtlas,uvPlane(p,vec2(1344.0,756.0),uLumaClamp)).r*255.0-16.0);
 vec2 uv=texture(uAtlas,uvPlane(p*0.5-0.25,vec2(672.0,378.0),uChromaClamp)).gb*255.0-128.0;
 color=vec4(clamp(vec3(y+1.596027*uv.y,y-.391762*uv.x-.812968*uv.y,y+2.01723214*uv.x)/255.0,0.0,1.0),1.0);
}`;
function encode(data,w,h){
 const c=document.createElement("canvas");c.width=w;c.height=h;const g=c.getContext("2d",{alpha:false}),out=new Uint8ClampedArray(data.length);
 for(let y=0;y<h;y++)out.set(data.subarray((h-1-y)*w*4,(h-y)*w*4),y*w*4);
 g.putImageData(new ImageData(out,w,h),0,0);return c.toDataURL("image/png").split(",")[1];
}
function program(gl){
 const compile=(kind,text)=>{const s=gl.createShader(kind);need(s,"shader allocation");gl.shaderSource(s,text);gl.compileShader(s);if(!gl.getShaderParameter(s,gl.COMPILE_STATUS)){const log=gl.getShaderInfoLog(s);gl.deleteShader(s);throw Error(log);}return s;};
 let a=null,b=null,p=null;
 try{a=compile(gl.VERTEX_SHADER,VERT);b=compile(gl.FRAGMENT_SHADER,FRAG);p=gl.createProgram();need(p,"program");gl.attachShader(p,a);gl.attachShader(p,b);gl.linkProgram(p);need(gl.getProgramParameter(p,gl.LINK_STATUS),gl.getProgramInfoLog(p));const result=p;p=null;return result;}
 finally{if(a)gl.deleteShader(a);if(b)gl.deleteShader(b);if(p)gl.deleteProgram(p);}
}
export function runPrivatePackedSkyShader(token,{softwareCorrectness=false}={}){
 need(["127.0.0.1","localhost","::1","[::1]"].includes(location.hostname)&&new URLSearchParams(location.search).get("diagnostic")==="sky-only","loopback private diagnostic");
 const lease=claimPrivatePackedSkyShaderLease(token),m=measure(),v=m.view;
 const scope=createNativeScenePlan(lease.map).filter(s=>s.kind==="plate"||s.kind==="hook"&&s.id==="sky");
 const compiled=compileScopedNativeScene(lease.map,{scopePlan:scope,textureSizes:lease.sizes,capabilities:["sprite"],maxCommands:10});
 const commands=freeze(compiled.compose(F({revision:0}),v).commands);need(commands.length===10,"exact original ten root sequence");
 const slot=PACKED_SKY_PROBE.slot,atlas={locations:new Map([["sky",slot]]),pages:[{width:3695,height:3340},{width:1910,height:2846}],pixels:17777160};
 const plan=planHeldPackedSkyRoot({commands,view:v,atlas});need(validateHeldPackedSkyRoot(plan,commands),"canonical original sky root");
 const canvas=document.createElement("canvas");canvas.width=v.width;canvas.height=v.height;
 const gl=canvas.getContext("webgl2",{alpha:false,premultipliedAlpha:false,preserveDrawingBuffer:true,antialias:false,depth:false,stencil:false});
 need(gl&&gl instanceof WebGL2RenderingContext&&!gl.isContextLost(),"no live WebGL2");
 const info=gl.getExtension("WEBGL_debug_renderer_info");need(info,"unknown renderer identity");
 const renderer=gl.getParameter(info.UNMASKED_RENDERER_WEBGL);need(typeof renderer==="string"&&renderer.length>0,"unknown renderer");
 const sw=/SwiftShader|software|llvmpipe|Basic Render/i.test(renderer);need(softwareCorrectness?/SwiftShader/i.test(renderer):!sw,"renderer preflight mode mismatch");
 need(gl.getParameter(gl.MAX_TEXTURE_SIZE)>=3695&&gl.getShaderPrecisionFormat(gl.FRAGMENT_SHADER,gl.HIGH_FLOAT).precision>=23,"atlas/highp prerequisite");
 const guard=()=>{lease.assertActive();need(!document.hidden&&measure().key===m.key&&!gl.isContextLost()&&gl.getError()===gl.NO_ERROR&&!gl.isContextLost()&&validateHeldPackedSkyRoot(plan,commands),"source/view/GL guard");};
 const keys=["UNPACK_ALIGNMENT","UNPACK_ROW_LENGTH","UNPACK_IMAGE_HEIGHT","UNPACK_SKIP_PIXELS","UNPACK_SKIP_ROWS","UNPACK_SKIP_IMAGES","UNPACK_FLIP_Y_WEBGL","UNPACK_PREMULTIPLY_ALPHA_WEBGL","UNPACK_COLORSPACE_CONVERSION_WEBGL","PACK_ALIGNMENT","PACK_ROW_LENGTH","PACK_SKIP_PIXELS","PACK_SKIP_ROWS"];
 let tex=null,p=null,vao=null,saved=null,rawPNG=null,edges=null,loss=false,restored=false,uploads=0,sentinelBytes=0,draws=0,drawComplete=false;
 try{
  guard();const active=gl.getParameter(gl.ACTIVE_TEXTURE),unpack=gl.getParameter(gl.PIXEL_UNPACK_BUFFER_BINDING),pack=gl.getParameter(gl.PIXEL_PACK_BUFFER_BINDING),program0=gl.getParameter(gl.CURRENT_PROGRAM),vao0=gl.getParameter(gl.VERTEX_ARRAY_BINDING),viewport=gl.getParameter(gl.VIEWPORT),blend=gl.isEnabled(gl.BLEND),dither=gl.isEnabled(gl.DITHER),pixels=keys.map(k=>[gl[k],gl.getParameter(gl[k])]);
  gl.activeTexture(gl.TEXTURE0);saved={active,unpack,pack,program0,vao0,viewport,blend,dither,pixels,binding:gl.getParameter(gl.TEXTURE_BINDING_2D)};
  gl.bindBuffer(gl.PIXEL_UNPACK_BUFFER,null);gl.bindBuffer(gl.PIXEL_PACK_BUFFER,null);
  for(const k of keys)gl.pixelStorei(gl[k],k==="UNPACK_ALIGNMENT"||k==="PACK_ALIGNMENT"?1:k==="UNPACK_COLORSPACE_CONVERSION_WEBGL"?gl.NONE:k==="UNPACK_FLIP_Y_WEBGL"||k==="UNPACK_PREMULTIPLY_ALPHA_WEBGL"?false:0);
  gl.disable(gl.BLEND);gl.disable(gl.DITHER);tex=gl.createTexture();need(tex,"atlas page");gl.bindTexture(gl.TEXTURE_2D,tex);for(const k of [gl.TEXTURE_MIN_FILTER,gl.TEXTURE_MAG_FILTER])gl.texParameteri(gl.TEXTURE_2D,k,gl.LINEAR);for(const k of [gl.TEXTURE_WRAP_S,gl.TEXTURE_WRAP_T])gl.texParameteri(gl.TEXTURE_2D,k,gl.CLAMP_TO_EDGE);
  gl.texImage2D(gl.TEXTURE_2D,0,gl.RGBA8,3695,3340,0,gl.RGBA,gl.UNSIGNED_BYTE,null);guard();
  // Vivid sentinel in the original 2-pixel padding, not a new slot/texture.
  for(const [x,y,w,h] of [[2052,719,1348,2],[2052,1477,1348,2],[2052,721,2,756],[3398,721,2,756]]){
   const b=new Uint8Array(w*h*4);for(let i=0;i<b.length;i+=4)b.set([255,0,255,255],i);gl.texSubImage2D(gl.TEXTURE_2D,0,x,y,w,h,gl.RGBA,gl.UNSIGNED_BYTE,b);sentinelBytes+=b.byteLength;uploads++;guard();
  }
  need(lease.consume(raw=>{need(raw instanceof Uint8Array&&raw.byteLength===4064256,"typed RAW bytes");gl.texSubImage2D(gl.TEXTURE_2D,0,2054,721,1344,756,gl.RGBA,gl.UNSIGNED_BYTE,raw);uploads++;return true;})===true,"RAW upload");guard();
  p=program(gl);vao=gl.createVertexArray();need(vao,"VAO");gl.bindVertexArray(vao);gl.useProgram(p);
  const uniform=n=>{const u=gl.getUniformLocation(p,n);need(u!==null,"shader ABI "+n);return u;};
  const q=commands[0].quad,[sx,sy,dx,dy]=v.projection;gl.uniform1i(uniform("uAtlas"),0);gl.uniform4f(uniform("uQuad"),q[0]*sx+dx,q[1]*sy+dy,(q[2]-q[0])*sx,(q[5]-q[1])*sy);gl.uniform2f(uniform("uViewport"),v.width,v.height);
  gl.uniform4fv(uniform("uLumaClamp"),plan.inwardF32SamplerBounds.luma);gl.uniform4fv(uniform("uChromaClamp"),plan.inwardF32SamplerBounds.chroma);const mode=uniform("uEdge");
  gl.viewport(0,0,v.width,v.height);gl.uniform1i(mode,0);gl.drawArrays(gl.TRIANGLES,0,3);draws++;guard();
  const rgba=new Uint8Array(v.width*v.height*4);gl.readPixels(0,0,v.width,v.height,gl.RGBA,gl.UNSIGNED_BYTE,rgba);guard();rawPNG=encode(rgba,v.width,v.height);
  gl.viewport(0,0,4,1);gl.uniform1i(mode,1);gl.drawArrays(gl.TRIANGLES,0,3);draws++;guard();const edgeData=new Uint8Array(16);gl.readPixels(0,0,4,1,gl.RGBA,gl.UNSIGNED_BYTE,edgeData);guard();edges=[...edgeData];drawComplete=true;
 }finally{
  if(vao)gl.deleteVertexArray(vao);if(p)gl.deleteProgram(p);if(tex)gl.deleteTexture(tex);
  if(saved&&!gl.isContextLost()){
   for(const [k,value] of saved.pixels)gl.pixelStorei(k,value);
   gl.bindBuffer(gl.PIXEL_UNPACK_BUFFER,saved.unpack);gl.bindBuffer(gl.PIXEL_PACK_BUFFER,saved.pack);gl.useProgram(saved.program0);gl.bindVertexArray(saved.vao0);gl.viewport(...saved.viewport);saved.blend?gl.enable(gl.BLEND):gl.disable(gl.BLEND);saved.dither?gl.enable(gl.DITHER):gl.disable(gl.DITHER);
   gl.activeTexture(gl.TEXTURE0);gl.bindTexture(gl.TEXTURE_2D,saved.binding);const bindingRestored=gl.getParameter(gl.TEXTURE_BINDING_2D)===saved.binding;gl.activeTexture(saved.active);
   restored=bindingRestored&&saved.pixels.every(([k,value])=>gl.getParameter(k)===value)&&gl.getParameter(gl.PIXEL_UNPACK_BUFFER_BINDING)===saved.unpack&&gl.getParameter(gl.PIXEL_PACK_BUFFER_BINDING)===saved.pack&&gl.isEnabled(gl.BLEND)===saved.blend&&gl.isEnabled(gl.DITHER)===saved.dither&&gl.getParameter(gl.ACTIVE_TEXTURE)===saved.active&&gl.getParameter(gl.CURRENT_PROGRAM)===saved.program0&&gl.getParameter(gl.VERTEX_ARRAY_BINDING)===saved.vao0&&[...gl.getParameter(gl.VIEWPORT)].every((x,i)=>x===saved.viewport[i])&&gl.getError()===gl.NO_ERROR;
  }
  if(!drawComplete||!restored){try{gl.getExtension("WEBGL_lose_context")?.loseContext();}catch{}canvas.width=canvas.height=1;}
 }
 need(rawPNG&&edges&&restored,"actual draw/read/state restoration");guard();
 const extension=gl.getExtension("WEBGL_lose_context");if(extension){extension.loseContext();loss=gl.isContextLost();}
 canvas.width=canvas.height=1;
 return F({skyOnly:true,fullWorld:false,releaseQualified:false,softwareCorrectness,renderer,view:v,commands,rawPNG,edges,restored,lossAfterRetirement:loss,atlasPagePixels:3695*3340,atlasPagesAllocated:1,atlasSlot:[2054,721,1344,756],rawBytes:4064256,sentinelBytes,uploads,draws,readbacks:2,physicalDeviceVerified:false,performanceMeasured:false});
}
