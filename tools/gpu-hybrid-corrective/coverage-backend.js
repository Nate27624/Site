/* Narrow native GPU correctness variant. No default backend or timing claim. */
function trackUpload(gl){
 let calls=0,ms=0;
 for(const key of ["texImage2D","texSubImage2D","texStorage2D","compressedTexImage2D","compressedTexSubImage2D"]){
  const original=gl[key];if(typeof original!=="function")continue;
  gl[key]=function(...args){const t=performance.now();const r=Reflect.apply(original,gl,args);calls++;ms+=performance.now()-t;return r};
 }
 return {take(){const row={calls,ms};calls=ms=0;return row}};
}
function gpuLabel(gl){const ext=gl.getExtension("WEBGL_debug_renderer_info");return ext?gl.getParameter(ext.UNMASKED_RENDERER_WEBGL):gl.getParameter(gl.RENDERER);}
export function coverageGlBackend(canvas,manual=false){
 const gl=canvas.getContext("webgl2",{alpha:false,antialias:false,preserveDrawingBuffer:manual,premultipliedAlpha:true});if(!gl)throw Error("WebGL2 unavailable");const track=trackUpload(gl);
 function shader(type,s){const p=gl.createShader(type);gl.shaderSource(p,s);gl.compileShader(p);if(!gl.getShaderParameter(p,gl.COMPILE_STATUS))throw Error(gl.getShaderInfoLog(p));return p}
 const v=shader(gl.VERTEX_SHADER,`#version 300 es
 in vec2 pos;uniform vec4 rect;uniform vec2 viewport;void main(){vec2 lo=floor(rect.xy),hi=ceil(rect.xy+rect.zw);vec2 q=mix(lo,hi,pos)/viewport;gl_Position=vec4(q.x*2.-1.,1.-q.y*2.,0.,1.);}`);
 const f=shader(gl.FRAGMENT_SHADER,`#version 300 es
 precision highp float;uniform sampler2D tex;uniform vec4 rect;uniform vec2 viewport;out vec4 c;
 void main(){vec2 px=vec2(gl_FragCoord.x,viewport.y-gl_FragCoord.y);
 vec2 coverage=clamp(min(px+vec2(.5),rect.xy+rect.zw)-max(px-vec2(.5),rect.xy),vec2(0.),vec2(1.));
 vec2 uv=(px-rect.xy)/rect.zw;
 c=texture(tex,uv)*(coverage.x*coverage.y);
 }`);
 const p=gl.createProgram();gl.attachShader(p,v);gl.attachShader(p,f);gl.linkProgram(p);if(!gl.getProgramParameter(p,gl.LINK_STATUS))throw Error(gl.getProgramInfoLog(p));gl.useProgram(p);
 const b=gl.createBuffer();gl.bindBuffer(gl.ARRAY_BUFFER,b);gl.bufferData(gl.ARRAY_BUFFER,new Float32Array([0,0,1,0,0,1,1,1]),gl.STATIC_DRAW);const a=gl.getAttribLocation(p,"pos");gl.enableVertexAttribArray(a);gl.vertexAttribPointer(a,2,gl.FLOAT,false,0,0);
 const rect=gl.getUniformLocation(p,"rect"),view=gl.getUniformLocation(p,"viewport"),cache=new Map();
 gl.enable(gl.BLEND);gl.blendFunc(gl.ONE,gl.ONE_MINUS_SRC_ALPHA);gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL,true);
 let lost=false;canvas.addEventListener("webglcontextlost",e=>{e.preventDefault();lost=true;});
 return {name:"native-webgl2-analytic-edge-coverage",renderer:gpuLabel(gl),resize(w,h){canvas.width=w;canvas.height=h;gl.viewport(0,0,w,h);},render(cmds){
  if(lost||gl.isContextLost())throw Error('WebGL context lost');gl.clearColor(16/255,24/255,41/255,1);gl.clear(gl.COLOR_BUFFER_BIT);gl.uniform2f(view,canvas.width,canvas.height);
  let uploads=0,pixels=0;
  for(const c of cmds){if(c.rect.length!==4||!c.rect.every(Number.isFinite)||c.rect[2]<=0||c.rect[3]<=0)throw Error("unsupported coverage rectangle");let t=cache.get(c.id);const w=c.image.width,h=c.image.height;if(!t){t={tex:gl.createTexture(),w:0,h:0};cache.set(c.id,t);}gl.bindTexture(gl.TEXTURE_2D,t.tex);
   if(c.dynamic||t.w!==w||t.h!==h){if(t.w!==w||t.h!==h){gl.texImage2D(gl.TEXTURE_2D,0,gl.RGBA,gl.RGBA,gl.UNSIGNED_BYTE,c.image);t.w=w;t.h=h;gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_MIN_FILTER,gl.LINEAR);gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_MAG_FILTER,gl.LINEAR);gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_WRAP_S,gl.CLAMP_TO_EDGE);gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_WRAP_T,gl.CLAMP_TO_EDGE);}else gl.texSubImage2D(gl.TEXTURE_2D,0,0,0,gl.RGBA,gl.UNSIGNED_BYTE,c.image);uploads++;pixels+=w*h;}
   gl.uniform4f(rect,...c.rect);gl.drawArrays(gl.TRIANGLE_STRIP,0,4);
  }return {uploads,pixels,...track.take()};},
 memory(){return {logicalTexturePixels:[...cache.values()].reduce((n,x)=>n+x.w*x.h,0),textures:cache.size};},check(){if(gl.getError()!==gl.NO_ERROR)throw Error("native GL error");},park(){for(const t of cache.values())gl.deleteTexture(t.tex);cache.clear();canvas.width=canvas.height=1;gl.viewport(0,0,1,1);}
 };
}
