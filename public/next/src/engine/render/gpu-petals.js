// Opt-in GPU experiment: one texture-free draw call for the tree's petals.
export function createRealmPetalGPU(source){
 const canvas=document.createElement('canvas');canvas.width=source.width;canvas.height=source.height;
 const gl=canvas.getContext('webgl',{alpha:true,premultipliedAlpha:true,antialias:false,depth:false,stencil:false});
 if(!gl)return null;
 function shader(type,code){const s=gl.createShader(type);gl.shaderSource(s,code);gl.compileShader(s);if(!gl.getShaderParameter(s,gl.COMPILE_STATUS))throw Error(gl.getShaderInfoLog(s));return s}
 try{
 const vs=shader(gl.VERTEX_SHADER,`attribute float i;uniform float t;uniform float age;varying float opacity;varying float angle;
 void main(){float f=i>7.0?min(1.0,age/2.6):fract(t*.11+i*.62);opacity=sin(f*3.14159265);if(i>7.0&&age>3.0)opacity=0.0;float x=25.0+mod(i*31.0,190.0)+18.0*sin(i+5.0*f);float y=54.0+mod(i,3.0)*13.0+f*149.0;gl_Position=vec4(x/130.0-1.0,1.0-y/120.5,0.,1.);gl_PointSize=14.0;angle=t+i;}`);
 const fs=shader(gl.FRAGMENT_SHADER,`precision mediump float;varying float opacity;varying float angle;void main(){vec2 p=(gl_PointCoord-.5)*7.0;float c=cos(angle),s=sin(angle);vec2 q=vec2(c*p.x-s*p.y,s*p.x+c*p.y);float d=length(q/vec2(3.,1.5));float a=(1.-smoothstep(.75,1.05,d))*opacity;gl_FragColor=vec4(vec3(1.,.831,.925)*a,a);}`);
 const program=gl.createProgram();gl.attachShader(program,vs);gl.attachShader(program,fs);gl.linkProgram(program);if(!gl.getProgramParameter(program,gl.LINK_STATUS))throw Error(gl.getProgramInfoLog(program));gl.useProgram(program);
 const buffer=gl.createBuffer();gl.bindBuffer(gl.ARRAY_BUFFER,buffer);gl.bufferData(gl.ARRAY_BUFFER,Float32Array.from({length:20},(_,i)=>i),gl.STATIC_DRAW);const loc=gl.getAttribLocation(program,'i');gl.enableVertexAttribArray(loc);gl.vertexAttribPointer(loc,1,gl.FLOAT,false,0,0);
 const t=gl.getUniformLocation(program,'t'),age=gl.getUniformLocation(program,'age');gl.enable(gl.BLEND);gl.blendFunc(gl.ONE,gl.ONE_MINUS_SRC_ALPHA);gl.clearColor(0,0,0,0);gl.viewport(0,0,canvas.width,canvas.height);
 source.after(canvas);let lost=false;function sync(){canvas.style.cssText=source.style.cssText;canvas.hidden=source.hidden||lost;source.style.visibility=lost?'':'hidden';canvas.style.visibility='visible'}
 const observer=new MutationObserver(()=>{canvas.style.cssText=source.style.cssText;canvas.style.visibility='visible';canvas.hidden=source.hidden||lost});observer.observe(source,{attributes:true,attributeFilter:['style','hidden']});sync();
 canvas.addEventListener('webglcontextlost',e=>{e.preventDefault();lost=true;observer.disconnect();canvas.hidden=true;source.style.visibility='';});
 return {get active(){return !lost},draw(time,a){gl.clear(gl.COLOR_BUFFER_BIT);gl.uniform1f(t,time);gl.uniform1f(age,a);gl.drawArrays(gl.POINTS,0,20)}};
 }catch(e){console.warn('GPU petal fallback',e);canvas.remove();return null}
}
