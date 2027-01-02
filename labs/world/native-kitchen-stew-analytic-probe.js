// Source-resolution analytical proposal. Exact author primitive equations;
// source raster acceptance remains required before integrating product.
import {createSceneProgram} from "../../src/engine/render/scene-v2/gpu-backend.js";
const VERT=`#version 300 es
void main(){vec2 p=gl_VertexID==0?vec2(-1,-1):gl_VertexID==1?vec2(3,-1):vec2(-1,3);gl_Position=vec4(p,0,1);}`;
const FRAG=`#version 300 es
precision highp float;uniform float uTime,uAge;
out vec4 color;
const float PI=3.141592653589793;
vec4 over(vec4 a,vec4 b){return a+b*(1.-a.a);}
vec4 paint(vec3 c,float a){return vec4(c*a,a);}
float distSeg(vec2 p,vec2 a,vec2 b){vec2 d=b-a;return length(p-a-d*clamp(dot(p-a,d)/max(dot(d,d),0.000001),0.,1.));}
vec2 steamPoint(int i,int j,float heat){float q=float(i)/28.,k=float(j);return vec2(401.+k*2.+q*(7.*sin(q*8.-uTime*1.7+k*.6)+2.),319.-q*(37.+heat*14.));}
void main(){
 vec2 p=vec2(365.+gl_FragCoord.x,355.-gl_FragCoord.y);
 float heat=uAge<2.?pow(sin(PI*uAge/2.),2.):0.;
 vec4 result=paint(vec3(255.,174.,56.)/255.,max(0.,1.-length(p-vec2(404.,324.))/24.)*(.23+.045*sin(4.*uTime)+heat*.26));
 // Exact original bubbles, rasterize coverage once per painter primitive.
 for(int i=0;i<5;i++){
  float k=float(i),q=mod(k*.2+uTime*.49,1.),a=sin(q*PI),rad=1.35*a;
  vec2 c=vec2(393.+k*5.+sin(uTime*4.+k),324.-q*(4.+heat*6.));
  if(length(p-c)>rad+1.)continue;
  float n=0.;
  for(int y=0;y<4;y++)for(int x=0;x<4;x++){
   vec2 d=(vec2(float(x),float(y))+.5)/4.-.5;n+=step(length(p+d-c),rad);
  }
  result=over(paint(vec3(255.,239.,166.)/255.,a*n/16.),result);
 }
 if(p.x>=390.&&p.x<=420.&&p.y>=265.&&p.y<=323.){
  for(int j=0;j<3;j++){
   float n=0.,width=(2.5+float(j))*.5;
   // Evaluate only local y-adjacent segments; preserve original joined path.
   float row=clamp((319.-p.y)*28./(37.+heat*14.),0.,27.);
   int lo=max(0,int(floor(row))-4),hi=min(26,int(ceil(row))+4);
   for(int y=0;y<4;y++)for(int x=0;x<4;x++){
    vec2 q=p+(vec2(float(x),float(y))+.5)/4.-.5;float sd=1e6;
    for(int i=0;i<27;i++){
     if(i<lo||i>hi)continue;
     sd=min(sd,distSeg(q,steamPoint(i,j,heat),steamPoint(i+1,j,heat)));
    }
    // Canvas line caps default butt; exclude line continuation beyond endpoints.
    vec2 a=steamPoint(0,j,heat),b=steamPoint(1,j,heat),c=steamPoint(26,j,heat),d=steamPoint(27,j,heat);
    float gate=step(0.,dot(q-a,b-a))*step(0.,dot(d-q,d-c));
    n+=step(sd,width)*gate;
   }
   result=over(paint(vec3(255.,243.,220.)/255.,(.11+.045*sin(uTime*2.+float(j)))*n/16.),result);
  }
 }
 color=result;
}`;
export function createStewAnalyticProbe(gl){
 const p=createSceneProgram(gl,VERT,FRAG),vao=gl.createVertexArray();
 const t=gl.getUniformLocation(p,"uTime"),a=gl.getUniformLocation(p,"uAge");
 if(!p||!vao||!t||!a)throw Error("Stew analytical source program");
 return Object.freeze({paint(time,age){gl.viewport(0,0,77,99);gl.disable(gl.BLEND);gl.disable(gl.SCISSOR_TEST);gl.disable(gl.STENCIL_TEST);gl.useProgram(p);gl.bindVertexArray(vao);gl.uniform1f(t,time);gl.uniform1f(a,age);gl.drawArrays(gl.TRIANGLES,0,3);},dispose(){gl.deleteVertexArray(vao);gl.deleteProgram(p);}});
}
