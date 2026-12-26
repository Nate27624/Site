// Optional WebGL2 presentation of exact source canvases in device pixels.
// Sources remain authoritative for input, depth and editor ownership.
// A lost/unsupported context falls back to the original independent layers.
export function createGpuBatchSurface(canvas,members,box,onLost){
 const gl=canvas.getContext('webgl2',{alpha:true,premultipliedAlpha:true,antialias:false,
  depth:false,stencil:false,preserveDrawingBuffer:true});
 if(!gl)return null;
 let disposed=false,program=null,buffer=null,vao=null;
 const textures=new Map();
 function dispose(){
  if(disposed)return;disposed=true;canvas.removeEventListener('webglcontextlost',lost);
  for(const {texture} of textures.values())gl.deleteTexture(texture);
  textures.clear();if(buffer)gl.deleteBuffer(buffer);if(vao)gl.deleteVertexArray(vao);if(program)gl.deleteProgram(program);
  if(!gl.isContextLost())gl.getExtension('WEBGL_lose_context')?.loseContext();
 }
 function lost(event){event.preventDefault();if(!disposed)onLost();}
 function shader(type,source){
  const s=gl.createShader(type);gl.shaderSource(s,source);gl.compileShader(s);
  if(!gl.getShaderParameter(s,gl.COMPILE_STATUS)){const message=gl.getShaderInfoLog(s);gl.deleteShader(s);throw Error(message);}
  return s;
 }
 try{
  const vs=shader(gl.VERTEX_SHADER,`#version 300 es
   in vec2 aCorner;uniform vec4 uRect;uniform vec2 uSurface;out vec2 vUV;
   void main(){vec2 pixel=uRect.xy+aCorner*uRect.zw;gl_Position=vec4(pixel.x/uSurface.x*2.0-1.0,1.0-pixel.y/uSurface.y*2.0,0.0,1.0);vUV=aCorner;}`);
  const fs=shader(gl.FRAGMENT_SHADER,`#version 300 es
   precision highp float;in vec2 vUV;uniform sampler2D uImage;out vec4 outColor;
   void main(){outColor=texture(uImage,vUV);}`);
  program=gl.createProgram();gl.attachShader(program,vs);gl.attachShader(program,fs);gl.linkProgram(program);
  gl.deleteShader(vs);gl.deleteShader(fs);
  if(!gl.getProgramParameter(program,gl.LINK_STATUS))throw Error(gl.getProgramInfoLog(program));
  gl.useProgram(program);vao=gl.createVertexArray();gl.bindVertexArray(vao);
  buffer=gl.createBuffer();gl.bindBuffer(gl.ARRAY_BUFFER,buffer);
  gl.bufferData(gl.ARRAY_BUFFER,new Float32Array([0,0,1,0,0,1,0,1,1,0,1,1]),gl.STATIC_DRAW);
  const corner=gl.getAttribLocation(program,'aCorner');gl.enableVertexAttribArray(corner);gl.vertexAttribPointer(corner,2,gl.FLOAT,false,0,0);
  gl.uniform2f(gl.getUniformLocation(program,'uSurface'),canvas.width,canvas.height);
  gl.uniform1i(gl.getUniformLocation(program,'uImage'),0);const rect=gl.getUniformLocation(program,'uRect');
  gl.viewport(0,0,canvas.width,canvas.height);gl.clearColor(0,0,0,0);gl.enable(gl.BLEND);
  gl.blendFunc(gl.ONE,gl.ONE_MINUS_SRC_ALPHA);gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL,true);
  gl.pixelStorei(gl.UNPACK_COLORSPACE_CONVERSION_WEBGL,gl.NONE);
  gl.activeTexture(gl.TEXTURE0);
  let uploads=0,draws=0,uploadedPixels=0;
  function upload(member){
   let entry=textures.get(member.o.c),source=member.o.c;
   if(!entry){
    const texture=gl.createTexture();entry={texture,width:0,height:0};textures.set(source,entry);gl.bindTexture(gl.TEXTURE_2D,texture);
    const sampling=member.imageRendering==='pixelated'||member.imageRendering==='crisp-edges'?gl.NEAREST:gl.LINEAR;
    gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_MIN_FILTER,sampling);gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_MAG_FILTER,sampling);
    gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_WRAP_S,gl.CLAMP_TO_EDGE);gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_WRAP_T,gl.CLAMP_TO_EDGE);
   }else gl.bindTexture(gl.TEXTURE_2D,entry.texture);
   if(entry.width!==source.width||entry.height!==source.height){
    gl.texImage2D(gl.TEXTURE_2D,0,gl.RGBA,gl.RGBA,gl.UNSIGNED_BYTE,source);entry.width=source.width;entry.height=source.height;
    if(gl.getError()!==gl.NO_ERROR)throw Error('GPU source upload failed');
   }else gl.texSubImage2D(gl.TEXTURE_2D,0,0,0,gl.RGBA,gl.UNSIGNED_BYTE,source);
   uploads++;uploadedPixels+=source.width*source.height;
  }
  function draw(region,dirtySources){
   if(disposed||gl.isContextLost())return false;
   try{
   for(const m of members)if(!textures.has(m.o.c)||dirtySources?.has(m.o.c))upload(m);
   const x=region.x-box.x,y=region.y-box.y,w=region.w,h=region.h;
   gl.enable(gl.SCISSOR_TEST);gl.scissor(x,canvas.height-y-h,w,h);gl.clear(gl.COLOR_BUFFER_BIT);
   for(const m of members){
    const a=m.box;
    if(a.x>=region.x+w||a.y>=region.y+h||a.x+a.w<=region.x||a.y+a.h<=region.y)continue;
    gl.bindTexture(gl.TEXTURE_2D,textures.get(m.o.c).texture);gl.uniform4f(rect,a.x-box.x,a.y-box.y,a.w,a.h);gl.drawArrays(gl.TRIANGLES,0,6);draws++;
   }
   gl.disable(gl.SCISSOR_TEST);gl.flush();return !gl.isContextLost();
   }catch{return false;}
  }
  canvas.addEventListener('webglcontextlost',lost);
  return {draw,dispose,stats:()=>({uploads,draws,uploadedPixels})};
 }catch{dispose();return null;}
}
