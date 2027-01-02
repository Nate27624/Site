// Test-only independent whole-source blend from exact raw original DOM endpoint snapshots.
import {createSceneProgram} from "../../src/engine/render/scene-v2/gpu-backend.js";
const W=716,H=427,rect=[811/1.5-28,76/1.5-53,W/1.5,H/1.5],halo=[[205,310,269,372],[415,310,479,372]];
export async function loadRoofProof(root){
 const get=async name=>{const i=new Image();i.src=root+name;await i.decode();if(i.naturalWidth!==W||i.naturalHeight!==H)throw Error("Original roof proof image dimensions "+name);const c=new OffscreenCanvas(W,H),g=c.getContext("2d",{willReadFrequently:true});g.drawImage(i,0,0);return g.getImageData(0,0,W,H).data;};
 const [mask,canonical,a,b,c,d]=await Promise.all(["mask.png","canonical.png","source-0-0.52.png","source-0-0.6.png","source-4000-0.52.png","source-4000-0.6.png"].map(get));
 return {mask,canonical,ends:[a,b,c,d]};
}
const prem=(p,i,k)=>k===3?p[i+3]:Math.round(p[i+k]*p[i+3]/255);
export function sourceRoofState(state){
 const node=document.createElement("i");node.style.cssText="position:absolute;visibility:hidden;pointer-events:none";document.body.append(node);
 const a=node.animate([{opacity:.94},{opacity:1}],{duration:4000,easing:"ease-in-out",direction:"alternate",iterations:Infinity});a.pause();a.currentTime=state.t*1000;
 const mix=state.reduced?1:(+getComputedStyle(node).opacity-.94)/.06;a.cancel();node.remove();
 return {mix,rail:[(.56+.04*Math.sin(state.t+670)-.52)/.08,(.56+.04*Math.sin(state.t+810)-.52)/.08]};
}
export function drawRoofReference(gl,state,p,w,h,proof){
 const m=sourceRoofState(state);if(Math.abs(m.mix-state.mix)>1e-5||m.rail.some((v,i)=>Math.abs(v-state.rail[i])>1e-10))throw Error("Original browser CSS easing/rail receipt mismatch "+JSON.stringify({m,state}));
 const rgba=new Uint8ClampedArray(proof.canonical),[a,b,c,d]=proof.ends;
 for(let y=0;y<H;y++)for(let x=0;x<W;x++){const i=(y*W+x)*4;if(!proof.mask[i])continue;const n=halo.findIndex(r=>r[0]<=x&&x<r[2]&&r[1]<=y&&y<r[3]),t=n<0?0:m.rail[n];const q=[];
 for(let k=0;k<4;k++){const lo=prem(a,i,k)*(1-t)+prem(b,i,k)*t,hi=prem(c,i,k)*(1-t)+prem(d,i,k)*t;q[k]=Math.round(lo*(1-m.mix)+hi*m.mix);}
 rgba[i+3]=q[3];for(let k=0;k<3;k++)rgba[i+k]=q[3]?Math.round(q[k]*255/q[3]):0;}
 const vert=`#version 300 es
 precision highp float;uniform vec4 r;uniform vec2 sz;out vec2 uv;void main(){int n=gl_VertexID;uv=vec2(n==1||n==4||n==5?1.:0.,n==2||n==3||n==5?1.:0.);vec2 p=r.xy+uv*r.zw;gl_Position=vec4(p/sz*vec2(2.,-2.)+vec2(-1.,1.),0.,1.);}`,frag=`#version 300 es
 precision highp float;uniform sampler2D tex;in vec2 uv;out vec4 color;void main(){color=texture(tex,uv);}`;
 const pr=createSceneProgram(gl,vert,frag),vao=gl.createVertexArray(),tex=gl.createTexture();const pc=gl.getParameter(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL),flip=gl.getParameter(gl.UNPACK_FLIP_Y_WEBGL);
 try{gl.activeTexture(gl.TEXTURE0);gl.bindTexture(gl.TEXTURE_2D,tex);gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_MIN_FILTER,gl.LINEAR);gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_MAG_FILTER,gl.LINEAR);gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_WRAP_S,gl.CLAMP_TO_EDGE);gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_WRAP_T,gl.CLAMP_TO_EDGE);gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL,true);gl.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL,false);gl.texImage2D(gl.TEXTURE_2D,0,gl.RGBA8,gl.RGBA,gl.UNSIGNED_BYTE,new ImageData(rgba,W,H));
 gl.useProgram(pr);gl.bindVertexArray(vao);gl.uniform1i(gl.getUniformLocation(pr,"tex"),0);gl.uniform2f(gl.getUniformLocation(pr,"sz"),w,h);gl.uniform4f(gl.getUniformLocation(pr,"r"),p[2]+rect[0]*p[0],p[3]+rect[1]*p[1],rect[2]*p[0],rect[3]*p[1]);gl.drawArrays(gl.TRIANGLES,0,6);
 }finally{gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL,pc);gl.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL,flip);gl.deleteTexture(tex);gl.deleteVertexArray(vao);gl.deleteProgram(pr);}
}
export function compareRoofFrames(actual,reference,baseline,replay,w,h,p,proof){
 const hist=new Uint32Array(256),[sx,sy,ox,oy]=p;let outside=0,outsideMask=0,referenceOutside=0,replayDiff=0,changed=0,count=0,total=0,peak=0,peakAt=null,above10=0;
 for(let yy=0;yy<h;yy++)for(let xx=0;xx<w;xx++){const x=((xx+.5-ox)/sx-rect[0])*1.5,y=((yy+.5-oy)/sy-rect[1])*1.5,i=((h-1-yy)*w+xx)*4;
 const inCrop=x>=50&&x<=673&&y>=-1&&y<=404;
 let source=false;if(inCrop)for(let b=Math.max(0,Math.floor(y)-2);b<=Math.min(H-1,Math.ceil(y)+2)&&!source;b++)for(let a=Math.max(0,Math.floor(x)-2);a<=Math.min(W-1,Math.ceil(x)+2);a++)if(proof.mask[(b*W+a)*4]){source=true;break;}
 let any=false;
 for(let k=0;k<4;k++){const j=i+k,d=Math.abs(actual[j]-reference[j]);if(actual[j]!==replay[j])replayDiff++;
 if(!inCrop){if(actual[j]!==baseline[j])outside++;if(actual[j]!==reference[j])referenceOutside++;}
 if(!source&&actual[j]!==baseline[j])outsideMask++;
 if(source){hist[d]++;count++;total+=d;if(d>peak){peak=d;peakAt={screen:[xx,yy],source:[x,y],channel:k,actual:actual[j],reference:reference[j],baseline:baseline[j]};}above10+=Number(d>10);if(actual[j]!==baseline[j])any=true;}}
 changed+=any;}
 let p95=0,n=0;for(let j=0;j<256;j++){n+=hist[j];if(n>=count*.95){p95=j;break;}}
 const mean=total/Math.max(count,1);
 return {pixels:count/4,changed,outside,outsideMask,referenceOutside,replayDiff,mean,p95,peak,peakAt,above10,pass:count>0&&changed>0&&outside===0&&outsideMask===0&&referenceOutside===0&&replayDiff===0&&mean<=.8&&p95<=3&&peak<=10};
}
