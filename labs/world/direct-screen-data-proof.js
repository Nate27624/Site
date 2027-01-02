import {createMonitorMotion,monitorRegions} from "./monitor-motion.js";
import {createNativeLoungeMediaProvider} from "./native-lounge-media-provider.js";
import {planPersistentCRT} from "./native-persistent-screen-batch.js";
const need=(v,m)=>{if(!v)throw Error(m);};
const canvas=document.createElement("canvas");canvas.width=514;canvas.height=191;document.body.append(canvas);
const gl=canvas.getContext("webgl2",{alpha:true,antialias:false,depth:false,stencil:false,preserveDrawingBuffer:true,failIfMajorPerformanceCaveat:false});need(gl,"WebGL2");
const ext=gl.getExtension("WEBGL_debug_renderer_info");need(/swiftshader/i.test(gl.getParameter(ext.UNMASKED_RENDERER_WEBGL)),"actual software");
const image=await createImageBitmap(await (await fetch("./desk-monitors.webp")).blob(),{premultiplyAlpha:"premultiply",colorSpaceConversion:"default"});
const map=await (await fetch("./world.json")).json(),masks={};
for(const id of ["mountain-screen","lounge-wii-console","media-console"])masks[id]=new Uint8Array(await (await fetch("./"+id+"-hit.bin")).arrayBuffer());
let aCanvas,bCanvas;const makeCpu=(w,h)=>{const c=new OffscreenCanvas(w,h);c.getContext("2d",{alpha:true,colorSpace:"srgb",willReadFrequently:true});return c;};
const orig=createMonitorMotion(image,{makeCanvas(w,h){return aCanvas=new OffscreenCanvas(w,h);}});
const cpu=createMonitorMotion(image,{makeCanvas(w,h){return bCanvas=makeCpu(w,h);}});
const tex=gl.createTexture(),fb=gl.createFramebuffer();
function read(w,h){
 gl.bindFramebuffer(gl.FRAMEBUFFER,fb);gl.framebufferTexture2D(gl.FRAMEBUFFER,gl.COLOR_ATTACHMENT0,gl.TEXTURE_2D,tex,0);
 need(gl.checkFramebufferStatus(gl.FRAMEBUFFER)===gl.FRAMEBUFFER_COMPLETE,"read FBO");const a=new Uint8Array(w*h*4);gl.readPixels(0,0,w,h,gl.RGBA,gl.UNSIGNED_BYTE,a);gl.bindFramebuffer(gl.FRAMEBUFFER,null);need(gl.getError()===gl.NO_ERROR,"actual texture guard");return a;
}
function literal(c){gl.bindTexture(gl.TEXTURE_2D,tex);gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL,true);gl.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL,true);gl.texImage2D(gl.TEXTURE_2D,0,gl.RGBA8,gl.RGBA,gl.UNSIGNED_BYTE,c);return read(c.width,c.height);}
function direct(c){
 const w=c.width,h=c.height,src=c.getContext("2d").getImageData(0,0,w,h).data,dst=new Uint8Array(src.length);
 for(let y=0;y<h;y++)for(let x=0;x<w;x++){let a=(y*w+x)*4,b=((h-y-1)*w+x)*4,alpha=src[a+3];dst[b]=Math.floor((src[a]*alpha+127)/255);dst[b+1]=Math.floor((src[a+1]*alpha+127)/255);dst[b+2]=Math.floor((src[a+2]*alpha+127)/255);dst[b+3]=alpha;}
 gl.bindTexture(gl.TEXTURE_2D,tex);gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL,false);gl.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL,false);gl.texImage2D(gl.TEXTURE_2D,0,gl.RGBA8,w,h,0,gl.RGBA,gl.UNSIGNED_BYTE,dst);return read(w,h);
}
function compare(a,b,W,H,rect){
 const [x,y,w,h]=rect;let sum=0,hs=new Uint32Array(256),max=0,changed=0;
 for(let v=y;v<y+h;v++)for(let u=x;u<x+w;u++){const i=((H-1-v)*W+u)*4;let p=0;for(let k=0;k<4;k++){const d=Math.abs(a[i+k]-b[i+k]);sum+=d;p=Math.max(p,d);}hs[p]++;max=Math.max(max,p);if(p)changed++;}
 let p95=0,n=0;for(let i=0;i<256;i++){n+=hs[i];if(n>=w*h*.95){p95=i;break;}}
 return {mean:sum/(w*h*4),p95,max,changed,pixels:w*h};
}
const rows=[];
for(const [t,a] of [[0,-10],[.067,-10],[.433,-10],[1.34,-10],[4.9,-10],[7.35,-10],[12.2,-10],[5.08,5],[5.2,5],[5.6,5],[6.38,5]]){
 orig.activate(a);cpu.activate(a);orig.update(t,false);cpu.update(t,false);const aa=literal(aCanvas),bb=direct(bCanvas);
 const r={type:"monitor",t,a,metrics:monitorRegions.map(q=>compare(aa,bb,514,191,q))};rows.push(r);console.log(JSON.stringify(r));
}
let wii=null,stage=new EventTarget();stage.dataset={loungeTv:"on"};
let seed=42;const shotRandom=()=>((seed=Math.imul(seed,1664525)+1013904223>>>0)/4294967296);
const media=createNativeLoungeMediaProvider({map,masks,stage,controls:{setLoungeTv(){},toggleLoungeTv(){}},lounge:{wiiState:()=>wii},reduce:{matches:false},screenMode:"bounded-crt",shotRandom});
const cases=[["off",0,null],["fire",.067,null],["fire",1.1,null],["fire",3.33,null],["fire",7.7,null],["boot",11,{start:10,bootAt:10.88,readyAt:12.26,playing:false}],["boot",12,{start:10,bootAt:10.88,readyAt:12.26,playing:true}],...([12.31,13.5,14.7,16.6,17.2,20.55].map(t=>["bowling",t,{start:10,bootAt:10.88,readyAt:12.26,playing:true}]))];
for(const projection of [[.95,.95,20.3,10.5],[1.2,1.2,17.2,30.6],[.5,.5,5.1,4.2]]){
 const plan=planPersistentCRT(projection),[,,w,h]=plan.rect;
 for(const [kind,t,state] of cases){stage.dataset.loungeTv=kind==="off"?"off":"on";wii=state;const d=media.update({time:t,visible:true});need(d.revision.startsWith(kind+":"),"source phase "+d.revision);
  const orig=new OffscreenCanvas(w,h),cpu=makeCpu(w,h);
  for(const c of [orig,cpu]){const g=c.getContext("2d",{alpha:true,colorSpace:"srgb"});g.reset();g.setTransform(plan.local[0],0,0,plan.local[1],plan.local[2],plan.local[3]);d.paint(g);}
  const aa=literal(orig),bb=direct(cpu),r={type:"CRT",kind,t,projection,size:[w,h],metrics:[compare(aa,bb,w,h,[0,0,w,h])]};rows.push(r);console.log(JSON.stringify(r));
 }
}
window.__result={rows,pass:rows.every(r=>r.metrics.every(m=>m.mean<=1.5&&m.p95<=6)),renderer:gl.getParameter(ext.UNMASKED_RENDERER_WEBGL)};
media.dispose();orig.release();cpu.release();image.close();gl.deleteTexture(tex);gl.deleteFramebuffer(fb);
