import {createGpuMonitorRaster,gpuMonitorInstances} from "./native-resident-monitor-raster.js";
import {createMonitorMotion,monitorRegions} from "./monitor-motion.js";
const W=514,H=191,N=W*H*4,need=(v,m)=>{if(!v)throw Error(m);};
const phases=[[0,-10],[.067,-10],[.433,-10],[.96,-10],[1.34,-10],[2.61,-10],[4.9,-10],[7.35,-10],[12.2,-10],[5.08,5],[5.2,5],[5.6,5],[6.38,5],[10.04,10],[16.249,16.1]];
const canvas=document.createElement("canvas");canvas.width=W;canvas.height=H;document.body.append(canvas);
const gl=canvas.getContext("webgl2",{alpha:true,antialias:false,depth:false,stencil:false,preserveDrawingBuffer:true,failIfMajorPerformanceCaveat:false});need(gl,"WebGL2");
const ext=gl.getExtension("WEBGL_debug_renderer_info");need(/swiftshader/i.test(gl.getParameter(ext.UNMASKED_RENDERER_WEBGL)),"actual software");
const image=await createImageBitmap(await (await fetch("./desk-monitors.webp")).blob(),{premultiplyAlpha:"premultiply",colorSpaceConversion:"default"});
let boundedCanvas;const original=createMonitorMotion(image,{makeCanvas(w,h){boundedCanvas=new OffscreenCanvas(w,h);return boundedCanvas;}});
const owner=createGpuMonitorRaster(gl,image),fb=gl.createFramebuffer(),target=gl.createTexture(),ref=gl.createTexture();
const setTexture=t=>{gl.activeTexture(gl.TEXTURE0);gl.bindTexture(gl.TEXTURE_2D,t);for(const k of [gl.TEXTURE_MIN_FILTER,gl.TEXTURE_MAG_FILTER])gl.texParameteri(gl.TEXTURE_2D,k,gl.NEAREST);};
const sentinel=new Uint8Array(N);for(let i=0;i<N;i+=4)sentinel.set([13,29,47,255],i);
function clearTarget(){setTexture(target);gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL,false);gl.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL,false);gl.texImage2D(gl.TEXTURE_2D,0,gl.RGBA8,W,H,0,gl.RGBA,gl.UNSIGNED_BYTE,sentinel);}
function read(t){gl.bindFramebuffer(gl.FRAMEBUFFER,fb);gl.framebufferTexture2D(gl.FRAMEBUFFER,gl.COLOR_ATTACHMENT0,gl.TEXTURE_2D,t,0);need(gl.checkFramebufferStatus(gl.FRAMEBUFFER)===gl.FRAMEBUFFER_COMPLETE,"read FBO");const a=new Uint8Array(N);gl.readPixels(0,0,W,H,gl.RGBA,gl.UNSIGNED_BYTE,a);gl.bindFramebuffer(gl.FRAMEBUFFER,null);need(gl.getError()===gl.NO_ERROR,"actual draw error");return a;}
const rows=[];
for(const [t,a] of phases){
 original.activate(a);original.update(t,false);need(boundedCanvas?.width===W,"exact original surface");
 setTexture(ref);gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL,true);gl.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL,true);gl.texImage2D(gl.TEXTURE_2D,0,gl.RGBA8,gl.RGBA,gl.UNSIGNED_BYTE,boundedCanvas);gl.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL,false);
 const exact=read(ref);owner.detach();clearTarget();owner.render(target,t,a);const actual=read(target);
 let outside=0,metrics=[];
 for(const [x,y,w,h] of monitorRegions){
  const hs=new Uint32Array(256),pc=new Uint32Array(256);let sum=0,changed=0,alpha=0,max=0;
  for(let j=y;j<y+h;j++)for(let i=x;i<x+w;i++){const k=((H-1-j)*W+i)*4;let pm=0;for(let q=0;q<4;q++){const d=Math.abs(actual[k+q]-exact[k+q]);hs[d]++;sum+=d;pm=Math.max(pm,d);if(q===3)alpha=Math.max(alpha,d);}pc[pm]++;if(pm)changed++;max=Math.max(max,pm);}
  let p95=0,num=0;for(let i=0;i<256;i++){num+=pc[i];if(num>=w*h*.95){p95=i;break;}}
  metrics.push({crop:[x,y,w,h],mean:sum/(w*h*4),pixelMaxP95:p95,max,changed,alphaMax:alpha,over12:pc.slice(13).reduce((a,b)=>a+b,0)});
 }
 for(let j=0;j<H;j++)for(let i=0;i<W;i++){if(monitorRegions.some(([x,y,w,h])=>i>=x&&i<x+w&&j>=y&&j<y+h))continue;const k=((H-1-j)*W+i)*4;if(actual[k]!==13||actual[k+1]!==29||actual[k+2]!==47||actual[k+3]!==255)outside++;}
 let row={t,activation:a,metrics,outside,draws:owner.snapshot(),instances:gpuMonitorInstances(t,a).count};rows.push(row);console.log(JSON.stringify(row));
 // Preserve sample data for independent visual diagnostics/edge correction.
 if(t===0||t===5.2){const dump=z=>{const c=new OffscreenCanvas(W,H),g=c.getContext("2d");const d=new ImageData(W,H);for(let y=0;y<H;y++)for(let x=0;x<W;x++){const i=((H-1-y)*W+x)*4,j=(y*W+x)*4,a=z[i+3];for(let k=0;k<3;k++)d.data[j+k]=a?Math.min(255,Math.round(z[i+k]*255/a)):0;d.data[j+3]=a;}g.putImageData(d,0,0);return c.convertToBlob();};const aa=await dump(actual),bb=await dump(exact);window.__imageReceipts??=[];for(const [label,blob] of [["actual",aa],["literal",bb]]){let arr=new Uint8Array(await blob.arrayBuffer()),b64="";for(let i=0;i<arr.length;i+=8192)b64+=String.fromCharCode(...arr.subarray(i,i+8192));window.__imageReceipts.push({label,t,png:btoa(b64)});}}
}
window.__result={rows,pass:rows.every(r=>r.outside===0&&r.metrics.every(q=>q.mean<=1.5&&q.pixelMaxP95<=6)),owner:owner.snapshot(),renderer:gl.getParameter(ext.UNMASKED_RENDERER_WEBGL)};
owner.dispose();original.release();image.close();gl.deleteTexture(target);gl.deleteTexture(ref);gl.deleteFramebuffer(fb);
