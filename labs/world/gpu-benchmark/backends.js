import {autoDetectRenderer,Container,Sprite,Texture} from 'pixi.js';
function trackUpload(gl){
 let calls=0,ms=0;
 for(const key of ["texImage2D","texSubImage2D","texStorage2D","compressedTexImage2D","compressedTexSubImage2D"]){
  const original=gl[key];if(typeof original!=="function")continue;
  gl[key]=function(...args){const t=performance.now();const r=Reflect.apply(original,gl,args);calls++;ms+=performance.now()-t;return r};
 }
 return {take(){const row={calls,ms};calls=ms=0;return row}};
}
function gpuLabel(gl){const ext=gl.getExtension("WEBGL_debug_renderer_info");return ext?gl.getParameter(ext.UNMASKED_RENDERER_WEBGL):gl.getParameter(gl.RENDERER);}
export function canvasBackend(canvas){
 let g=canvas.getContext("2d",{alpha:false});return {name:"canvas2d",resize(w,h){canvas.width=w;canvas.height=h;},render(cmds){g.resetTransform();g.fillStyle="#101829";g.fillRect(0,0,canvas.width,canvas.height);for(const c of cmds)g.drawImage(c.image,...c.rect);return {uploads:0,pixels:0};},park(){canvas.width=canvas.height=1;}};
}
export function glBackend(canvas,manual=false){
 const gl=canvas.getContext("webgl2",{alpha:false,antialias:false,preserveDrawingBuffer:manual,premultipliedAlpha:true});if(!gl)throw Error("WebGL2 unavailable");const track=trackUpload(gl);
 function shader(type,s){const p=gl.createShader(type);gl.shaderSource(p,s);gl.compileShader(p);if(!gl.getShaderParameter(p,gl.COMPILE_STATUS))throw Error(gl.getShaderInfoLog(p));return p}
 const v=shader(gl.VERTEX_SHADER,`#version 300 es
 in vec2 pos;uniform vec4 rect;uniform vec2 viewport;out vec2 uv;void main(){uv=pos;vec2 q=(rect.xy+pos*rect.zw)/viewport;gl_Position=vec4(q.x*2.-1.,1.-q.y*2.,0.,1.);}`);
 const f=shader(gl.FRAGMENT_SHADER,`#version 300 es
 precision highp float;uniform sampler2D tex;in vec2 uv;out vec4 c;void main(){c=texture(tex,uv);}`);
 const p=gl.createProgram();gl.attachShader(p,v);gl.attachShader(p,f);gl.linkProgram(p);if(!gl.getProgramParameter(p,gl.LINK_STATUS))throw Error(gl.getProgramInfoLog(p));gl.useProgram(p);
 const b=gl.createBuffer();gl.bindBuffer(gl.ARRAY_BUFFER,b);gl.bufferData(gl.ARRAY_BUFFER,new Float32Array([0,0,1,0,0,1,1,1]),gl.STATIC_DRAW);const a=gl.getAttribLocation(p,"pos");gl.enableVertexAttribArray(a);gl.vertexAttribPointer(a,2,gl.FLOAT,false,0,0);
 const rect=gl.getUniformLocation(p,"rect"),view=gl.getUniformLocation(p,"viewport"),cache=new Map();
 gl.enable(gl.BLEND);gl.blendFunc(gl.ONE,gl.ONE_MINUS_SRC_ALPHA);gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL,true);
 let lost=false;canvas.addEventListener("webglcontextlost",e=>{e.preventDefault();lost=true;});
 return {name:"native-webgl2",renderer:gpuLabel(gl),resize(w,h){canvas.width=w;canvas.height=h;gl.viewport(0,0,w,h);},render(cmds){
  if(lost||gl.isContextLost())throw Error('WebGL context lost');gl.clearColor(16/255,24/255,41/255,1);gl.clear(gl.COLOR_BUFFER_BIT);gl.uniform2f(view,canvas.width,canvas.height);
  let uploads=0,pixels=0;
  for(const c of cmds){let t=cache.get(c.id);const w=c.image.width,h=c.image.height;if(!t){t={tex:gl.createTexture(),w:0,h:0};cache.set(c.id,t);}gl.bindTexture(gl.TEXTURE_2D,t.tex);
   if(c.dynamic||t.w!==w||t.h!==h){if(t.w!==w||t.h!==h){gl.texImage2D(gl.TEXTURE_2D,0,gl.RGBA,gl.RGBA,gl.UNSIGNED_BYTE,c.image);t.w=w;t.h=h;gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_MIN_FILTER,gl.LINEAR);gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_MAG_FILTER,gl.LINEAR);gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_WRAP_S,gl.CLAMP_TO_EDGE);gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_WRAP_T,gl.CLAMP_TO_EDGE);}else gl.texSubImage2D(gl.TEXTURE_2D,0,0,0,gl.RGBA,gl.UNSIGNED_BYTE,c.image);uploads++;pixels+=w*h;}
   gl.uniform4f(rect,...c.rect);gl.drawArrays(gl.TRIANGLE_STRIP,0,4);
  }return {uploads,pixels,...track.take()};},
 memory(){return {logicalTexturePixels:[...cache.values()].reduce((n,x)=>n+x.w*x.h,0),textures:cache.size};},check(){if(gl.getError()!==gl.NO_ERROR)throw Error("native GL error");},park(){for(const t of cache.values())gl.deleteTexture(t.tex);cache.clear();canvas.width=canvas.height=1;gl.viewport(0,0,1,1);}
 };
}
export async function pixiBackend(canvas,manual=false){
 const renderer=await autoDetectRenderer({canvas,preference:"webgl",width:1,height:1,resolution:1,autoDensity:false,background:"#101829",backgroundAlpha:1,antialias:false,preserveDrawingBuffer:manual});
 if(!renderer.gl)throw Error("Pixi did not select WebGL");const stage=new Container(),cache=new Map(),track=trackUpload(renderer.gl);
 return {name:"pixi8.24-webgl",renderer:gpuLabel(renderer.gl),resize(w,h){renderer.resize(w,h,1);},render(cmds){
  stage.removeChildren();let uploads=0,pixels=0;
  for(const c of cmds){let entry=cache.get(c.id);let w=c.image.width,h=c.image.height;if(!entry||entry.w!==w||entry.h!==h){if(entry){entry.sprite.destroy();entry.texture.destroy(true);}const texture=Texture.from(c.image,true);entry={texture,sprite:new Sprite(texture),w,h};cache.set(c.id,entry);uploads++;pixels+=w*h;}
   else if(c.dynamic){entry.texture.source.update();uploads++;pixels+=w*h;}
   const [x,y,a,b]=c.rect;entry.sprite.position.set(x,y);entry.sprite.width=a;entry.sprite.height=b;stage.addChild(entry.sprite);
  }renderer.render({container:stage});return {uploads,pixels,...track.take()};},
 memory(){return {logicalTexturePixels:[...cache.values()].reduce((n,x)=>n+x.w*x.h,0),textures:cache.size};},
 park(){stage.removeChildren();for(const e of cache.values()){e.sprite.destroy();e.texture.destroy(true);}cache.clear();renderer.resize(1,1,1);}
 };
}
