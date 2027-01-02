// Literal original deterministic sleep paths rendered directly in a bounded GPU quad.
// No per-frame CPU raster or texture upload; same source pose, stroke order and alpha.
import {sleepMarkPose} from "../../src/rooms/lounge/cat-sleep.js";
import {createSceneProgram} from "../../src/engine/render/scene-v2/gpu-backend.js";
const BOX=[461,338,48,55],need=(v,m)=>{if(!v)throw Error("Original GPU cat dreams: "+m);};
const vert=`#version 300 es
precision highp float;uniform vec4 uRect;uniform vec2 uTarget;out vec2 vPhys;
void main(){int n=gl_VertexID;vec2 q=vec2(n==1||n==4||n==5?1.:0.,n==2||n==3||n==5?1.:0.);vPhys=uRect.xy+q*uRect.zw;gl_Position=vec4(vPhys/uTarget*vec2(2.,-2.)+vec2(-1.,1.),0.,1.);}`;
const frag=`#version 300 es
precision highp float;uniform vec4 uMarks[3];uniform vec3 uAngles;uniform vec4 uProjection;uniform vec3 uBreath;uniform float uStrength;uniform int uSamples;in vec2 vPhys;out vec4 color;
float segment(vec2 p,vec2 a,vec2 b){vec2 d=b-a;float k=clamp(dot(p-a,d)/max(dot(d,d),1e-8),0.,1.);return length(p-a-k*d);}
float glyphDistance(vec2 p,float size){vec2 a=vec2(-.42,-.36)*size,b=vec2(.40,-.36)*size,c=vec2(-.36,.37)*size,d=vec2(.44,.37)*size;return min(min(segment(p,a,b),segment(p,b,c)),segment(p,c,d));}
float curve(vec2 p,vec2 a,vec2 b,vec2 c){vec2 last=a;float dist=1e5;for(int i=1;i<=10;i++){float t=float(i)/10.;vec2 q=(1.-t)*(1.-t)*a+2.*(1.-t)*t*b+t*t*c;dist=min(dist,segment(p,last,q));last=q;}return dist;}
vec4 layer(vec3 rgb,float a){return vec4(rgb*a,a);}
vec4 over(vec4 dst,vec4 src){return src+dst*(1.-src.a);}
vec2 sampleOffset(int x,int y){return (vec2(float(x)+.5,float(y)+.5)/float(uSamples)-.5)/uProjection.xy;}
void main(){
 vec2 base=(vPhys-uProjection.zw)/uProjection.xy-vec2(461.,338.);
 vec4 outColor=vec4(0.);
 float inv=1./float(uSamples*uSamples);
 if(uBreath.z>0.){
  vec2 origin=vec2(19.+7.*uBreath.x,49.-3.*uBreath.x),scale=vec2(1.+.6*uBreath.x,1.+.4*uBreath.x);vec2 center=(base-origin)/scale;
  if(all(lessThan(abs(center),vec2(7.,5.)))){float coverage=0.;
   for(int j=0;j<8;j++){if(j>=uSamples)break;for(int i=0;i<8;i++){if(i>=uSamples)break;vec2 p=center+sampleOffset(i,j)/scale;
    float d=min(curve(p,vec2(-1.,-2.),vec2(2.,-4.),vec2(4.,-1.8)),curve(p,vec2(0.,.4),vec2(3.,-.4),vec2(5.,.8)));coverage+=float(d<=.325);}}
   outColor=layer(vec3(233.,227.,206.)/255.,coverage*inv*uBreath.z);
  }
 }
 for(int k=0;k<3;k++){
  vec4 m=uMarks[k];if(m.w<=0.)continue;vec2 center=base-m.xy;float co=cos(uAngles[k]),si=sin(uAngles[k]);mat2 rot=mat2(co,-si,si,co);
  if(any(greaterThan(abs(center),vec2(m.z*.65+2.))))continue;
  vec2 cov=vec2(0.);
  for(int j=0;j<8;j++){if(j>=uSamples)break;for(int i=0;i<8;i++){if(i>=uSamples)break;
    float d=glyphDistance(rot*(center+sampleOffset(i,j)),m.z);cov+=vec2(float(d<=.925),float(d<=.525));}}
  cov*=inv*m.w*uStrength;
  outColor=over(outColor,layer(vec3(73.,57.,81.)/255.,cov.x));outColor=over(outColor,layer(vec3(255.,240.,212.)/255.,cov.y));
 }
 color=outColor;
}`;
export function createOriginalCatDreamAnalyticGpu(gl,{samples=4,hidden=()=>false}={}){
 let program=null,vao=null,prepared=null,closed=false,draws=0;
 function dispose(){if(closed)return;closed=true;prepared=null;if(vao)gl.deleteVertexArray(vao);if(program)gl.deleteProgram(program);}
 try{
  need([2,4,8].includes(samples),"bounded coverage grid");program=createSceneProgram(gl,vert,frag);vao=gl.createVertexArray();need(program&&vao,"program");
  const U=Object.fromEntries(["uRect","uTarget","uMarks[0]","uAngles","uProjection","uBreath","uStrength","uSamples"].map(k=>[k,gl.getUniformLocation(program,k)]));need(Object.values(U).every(Boolean),"ABI");
  function prepare(c,p){
   need(!closed&&!hidden()&&c?.state&&Number.isFinite(c.state.time)&&p?.length===4&&p.every(Number.isFinite)&&p[0]>0&&p[1]>0,"visible source command");
   const {time,still,petting}=c.state,[sx,sy,ox,oy]=p,[x,y,w,h]=BOX,l=Math.floor(x*sx+ox)-2,t=Math.floor(y*sy+oy)-2,r=Math.ceil((x+w)*sx+ox)+2,b=Math.ceil((y+h)*sy+oy)+2;
   const strength=petting?.4:.91,pct=((time%3.6+3.6)%3.6)/.95,breath=(!still&&pct<1)?Math.sin(Math.PI*pct)*strength*.58:0;
   const marks=Array.from({length:3},(_,i)=>still?(i===0?{x:17,y:23,size:7,alpha:.72,angle:-.08}:null):sleepMarkPose(time,i));
   prepared={c,p:[...p],rect:[l,t,r-l,b-t],marks:marks.flatMap(m=>m?[m.x,m.y,m.size,m.alpha]:[0,0,0,0]),angles:marks.map(m=>m?.angle??0),breath:[pct,0,breath],strength};
   return true;
  }
  function sample(c,w,h){
   need(!closed&&!hidden()&&prepared?.c===c&&Number.isFinite(w)&&Number.isFinite(h),"current ordered source");
   const a=prepared;gl.useProgram(program);gl.bindVertexArray(vao);gl.uniform4fv(U.uRect,a.rect);gl.uniform2f(U.uTarget,w,h);gl.uniform4fv(U["uMarks[0]"],a.marks);gl.uniform3fv(U.uAngles,a.angles);gl.uniform4fv(U.uProjection,a.p);gl.uniform3fv(U.uBreath,a.breath);gl.uniform1f(U.uStrength,a.strength);gl.uniform1i(U.uSamples,samples);gl.drawArrays(gl.TRIANGLES,0,6);
   need(!gl.isContextLost()&&gl.getError()===gl.NO_ERROR,"ordered original dream sample");draws++;
  }
  return Object.freeze({prepare,sample,park(){prepared=null;},dispose,snapshot:()=>({draws,uploads:0,allocatedPixels:0,closed,samples})});
 }catch(e){dispose();throw e;}
}
