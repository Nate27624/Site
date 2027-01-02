// Proof-only independent original active Canvas painter/compositor; never in normal package.
import {registerObservatoryRoof} from "../../src/rooms/observatory/observatory-roof.js";
import {paintRadialHalo} from "../../src/engine/render/radial-light.js";
import {createSceneProgram} from "../../src/engine/render/scene-v2/gpu-backend.js";
const W=716,H=427,SW=473,SH=280;
export async function loadRibReference(base){const ims=await Promise.all(["lower.png","upper-0.52.png","upper-0.6.png"].map(async n=>{let im=new Image();im.src=new URL(n,base).href;await im.decode();if(im.naturalWidth!==W||im.naturalHeight!==H)throw Error("Original active matte image geometry");return im;}));return ims;}
function canvas(w,h){const c=document.createElement("canvas");c.width=w;c.height=h;return [c,c.getContext("2d",{alpha:true,colorSpace:"srgb",willReadFrequently:true})];}
function originalSource(t,a){const [c,g]=canvas(SW,SH);let draw=null;
 const oval=(x,y,w,h,fill,stroke=null,l=1)=>{g.beginPath();g.ellipse(x,y,w,h,0,0,Math.PI*2);if(fill){g.fillStyle=fill;g.fill()}if(stroke){g.strokeStyle=stroke;g.lineWidth=l;g.stroke()}};
 const star=(x,y,r,c)=>{g.save();g.translate(x,y);g.fillStyle=c;g.beginPath();for(let j=0;j<8;j++){const d=j%2?r*.23:r;g.lineTo(d*Math.cos(j*Math.PI/4),d*Math.sin(j*Math.PI/4)*1.38)}g.fill();g.restore()};
 const ramp=(x,y,u,v,...colors)=>{const a=g.createLinearGradient(x,y,u,v);colors.forEach((c,i)=>a.addColorStop(i/(colors.length-1),c));return a};
 registerObservatoryRoof({registerSprite:(id,label,box,cb)=>{if(id==="dome-lights")draw=cb;},getContext:()=>g,lookup:()=>({hidden:false}),stage:null,getAccents:()=>null,getVisual:()=>null,requestRepaint:()=>{},cut:null,halo:(...q)=>paintRadialHalo(g,...q),oval,path:null,ramp,star});
 g.save();g.lineJoin=g.lineCap="round";draw(t,a);g.restore();return c;}
const pm=(v,a)=>Math.round(v*a/255),mix=(a,b,k)=>a+(b-a)*k;
function referenceImage(state,art){
 const [lower,u0,u1]=art,[c,g]=canvas(W,H),[up,ug]=canvas(W,H),[hi,hg]=canvas(W,H);
 ug.drawImage(u0,0,0);hg.drawImage(u1,0,0);
 for(const [i,b] of [[0,[205,310,64,62]],[1,[415,310,64,62]]]){
  const a=ug.getImageData(...b),z=hg.getImageData(...b),r=ug.createImageData(b[2],b[3]),k=state.rail[i];
  for(let n=0;n<a.data.length;n+=4){const alpha=mix(a.data[n+3],z.data[n+3],k);r.data[n+3]=Math.round(alpha);
   for(let v=0;v<3;v++)r.data[n+v]=alpha?Math.round(mix(pm(a.data[n+v],a.data[n+3]),pm(z.data[n+v],z.data[n+3]),k)*255/alpha):0;}
  ug.putImageData(r,b[0],b[1]);
 }
 g.drawImage(lower,0,0);g.globalAlpha=.94+.06*state.mix;g.drawImage(originalSource(state.pose.t,state.pose.age),3.5,3.5,SW*1.5,SH*1.5);g.globalAlpha=1;g.drawImage(up,0,0);return c;
}
const refFrag=base=>base.replace("precision highp float;","precision highp float;precision highp int;").replace("void main(){","vec4 ambient(vec2 q){").replace("color=mix(a,b,uMix.x);}","return mix(a,b,uMix.x);}")+`
uniform highp usampler2D uMask;uniform sampler2D uRef;uniform vec4 uRect;uniform vec2 uSize;
int rank(ivec2 p){if(p.x<0||p.y<0||p.x>=716||p.y>=427)return 0;return int(texelFetch(uMask,p,0).r);}
vec4 ref(ivec2 p){return rank(p)>0?texelFetch(uRef,p,0):ambient(vec2(p)+.5);}
void main(){vec2 p=(vec2(gl_FragCoord.x,uSize.y-gl_FragCoord.y)-uRect.xy)/uRect.zw*vec2(716.,427.)-.5;ivec2 i=ivec2(floor(p));vec2 f=fract(p);ivec2 x=ivec2(1,0),y=ivec2(0,1);if(rank(i)+rank(i+x)+rank(i+y)+rank(i+x+y)==0){color=ambient(q);return;}color=mix(mix(ref(i),ref(i+x),f.x),mix(ref(i+y),ref(i+x+y),f.x),f.y);}`;
export function drawOriginalRibReference(gl,state,box,w,h,vert,frag,vao,base,pack,art){
 const program=createSceneProgram(gl,vert,refFrag(frag)),tex=gl.createTexture(),mask=gl.createTexture();if(!program||!tex||!mask)throw Error("Actual reference GPU source");
 const keys=[gl.UNPACK_ALIGNMENT,gl.UNPACK_FLIP_Y_WEBGL,gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL,gl.UNPACK_ROW_LENGTH,gl.UNPACK_SKIP_PIXELS,gl.UNPACK_SKIP_ROWS],save=keys.map(k=>gl.getParameter(k));
 try{
  for(const [i,k] of keys.entries())gl.pixelStorei(k,i===0?1:0);
  function bind(unit,t){gl.activeTexture(gl.TEXTURE0+unit);gl.bindTexture(gl.TEXTURE_2D,t);for(const k of [gl.TEXTURE_MIN_FILTER,gl.TEXTURE_MAG_FILTER])gl.texParameteri(gl.TEXTURE_2D,k,gl.NEAREST);for(const k of [gl.TEXTURE_WRAP_S,gl.TEXTURE_WRAP_T])gl.texParameteri(gl.TEXTURE_2D,k,gl.CLAMP_TO_EDGE);}
  bind(1,mask);gl.texImage2D(gl.TEXTURE_2D,0,gl.R16UI,W,H,0,gl.RED_INTEGER,gl.UNSIGNED_SHORT,pack.map);
  bind(2,tex);gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL,true);gl.texImage2D(gl.TEXTURE_2D,0,gl.RGBA8,gl.RGBA,gl.UNSIGNED_BYTE,referenceImage(state,art));
  gl.activeTexture(gl.TEXTURE0);gl.bindTexture(gl.TEXTURE_2D,base);gl.useProgram(program);gl.bindVertexArray(vao);
  const u=n=>gl.getUniformLocation(program,n);gl.uniform1i(u("uTexture"),0);gl.uniform1i(u("uMask"),1);gl.uniform1i(u("uRef"),2);gl.uniform2f(u("uSize"),w,h);gl.uniform4f(u("uRect"),...box);gl.uniform3f(u("uMix"),state.mix,...state.rail);gl.drawArrays(gl.TRIANGLES,0,6);
  if(gl.isContextLost()||gl.getError()!==gl.NO_ERROR)throw Error("Actual original reference draw");
 }finally{keys.forEach((k,i)=>gl.pixelStorei(k,save[i]));gl.activeTexture(gl.TEXTURE0);gl.deleteTexture(tex);gl.deleteTexture(mask);gl.deleteProgram(program);}
}
export function compareRibFrames(actual,ref,idle,replay,w,h,projection,pack){
 const [sx,sy,ox,oy]=projection,box=[ox+(811/1.5-28)*sx,oy+(76/1.5-53)*sy,716/1.5*sx,427/1.5*sy],rank=(x,y)=>x>=0&&y>=0&&x<716&&y<427?pack.map[y*716+x]:0;
 const hist=new Uint32Array(256);let outside=0,referenceOutside=0,replayDiff=0,actualChanged=0,referenceChanged=0,count=0,total=0,peak=0,peakAt=null,outsideAt=[];const fb=box.map(Math.fround),f=Math.fround,coord=(x,off,size,extent)=>f(f(f(f(x)-off)/size)*extent)-.5;
 for(let y=0;y<h;y++)for(let x=0;x<w;x++){
  const qx=coord(x+.5,fb[0],fb[2],716),qy=coord(y+.5,fb[1],fb[3],427),ix=Math.floor(qx),iy=Math.floor(qy),inside=rank(ix,iy)||rank(ix+1,iy)||rank(ix,iy+1)||rank(ix+1,iy+1),j=((h-1-y)*w+x)*4;
  let change=false,refChange=false;
  for(let k=0;k<4;k++){if(actual[j+k]!==replay[j+k])replayDiff++;if(!inside){if(actual[j+k]!==idle[j+k]){outside++;if(outsideAt.length<10)outsideAt.push({x,y,k,qx,qy,actual:actual[j+k],idle:idle[j+k],ref:ref[j+k]});}if(ref[j+k]!==idle[j+k])referenceOutside++;continue;}
   change||=actual[j+k]!==idle[j+k];refChange||=ref[j+k]!==idle[j+k];const d=Math.abs(actual[j+k]-ref[j+k]);hist[d]++;total+=d;count++;if(d>peak){peak=d;peakAt={x,y,k,actual:actual[j+k],ref:ref[j+k],idle:idle[j+k],source:[qx,qy]};}}
  actualChanged+=Number(change);referenceChanged+=Number(refChange);
 }
 let sum=0,p95=0;for(let d=0;d<256;d++){sum+=hist[d];if(sum>=count*.95){p95=d;break;}}
 const mean=total/count;return {outside,outsideAt,referenceOutside,replayDiff,actualChanged,referenceChanged,count,mean,p95,peak,peakAt,pass:count>0&&actualChanged>0&&referenceChanged>0&&outside===0&&referenceOutside===0&&replayDiff===0&&mean<=1.5&&p95<=2&&peak<=4};
}
