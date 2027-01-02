import {createWorkshopEffectSources,paintWorkshopEffectReference,WORKSHOP_IDS,WORKSHOP_SPECS} from "./native-workshop-display-scope-gpu.js";
function premul(a){const b=new Uint8Array(a.length);for(let i=0;i<a.length;i+=4){for(let k=0;k<3;k++)b[i+k]=Math.round(a[i+k]*a[i+3]/255);b[i+3]=a[i+3];}return b;}
function metrics(a,b){let total=0,union=0,max=0,amin=0,amax=0,outside=0,changed=0;const hist=new Uint32Array(256);
 for(let i=0;i<a.length;i+=4){amin+=Math.min(a[i+3],b[i+3]);amax+=Math.max(a[i+3],b[i+3]);if(!a[i+3]&&b[i+3]>5)outside++;if(a[i+3]||b[i+3]){union++;let m=0;for(let k=0;k<4;k++){const d=Math.abs(a[i+k]-b[i+k]);m=Math.max(m,d);total+=d;changed+=Number(d>0);}hist[m]++;max=Math.max(max,m);}}
 let p95=0,n=0;for(;p95<256;p95++){n+=hist[p95];if(n>=union*.95)break;}
 return {meanAbs:total/(4*union),p95MaxChannel:p95,peak:max,alphaOverlap:amin/amax,outside,union,changed};
}
async function png(v,w,h){const c=new OffscreenCanvas(w,h),g=c.getContext("2d"),d=new Uint8ClampedArray(v.length);for(let i=0;i<v.length;i+=4){for(let k=0;k<3;k++)d[i+k]=v[i+3]?Math.min(255,Math.round(v[i+k]*255/v[i+3])):0;d[i+3]=v[i+3];}g.putImageData(new ImageData(d,w,h),0,0);const b=new Uint8Array(await (await c.convertToBlob({type:"image/png"})).arrayBuffer());let s="";for(let i=0;i<b.length;i+=8192)s+=String.fromCharCode(...b.subarray(i,i+8192));return btoa(s);}
window.runWorkshopSourceProof=async()=>{
 const canvas=new OffscreenCanvas(96,96),gl=canvas.getContext("webgl2",{alpha:true,depth:false,stencil:false,antialias:false,preserveDrawingBuffer:true});
 if(!gl)throw Error("WebGL2 unavailable");const ext=gl.getExtension("WEBGL_debug_renderer_info"),renderer=ext&&gl.getParameter(ext.UNMASKED_RENDERER_WEBGL);if(!/swiftshader/i.test(renderer??""))throw Error("Explicit software source comparison only");
 const gpu=createWorkshopEffectSources(gl),rows=[],images=[];
 try{
  for(const id of WORKSHOP_IDS){const [w,h]=WORKSHOP_SPECS[id].size;const c=new OffscreenCanvas(w,h),g=c.getContext("2d",{alpha:true,colorSpace:"srgb"});for(const [t,age]of [[0,100],[.2,.1],[1.15,.625],[2.9,.9],[4.2,1.35],[5.45,100],[6.3,100],[13.1,.5],[21.75,1.2],[57.3,100]]){
   g.resetTransform();g.clearRect(0,0,w,h);paintWorkshopEffectReference(g,id,t,age);
   const expected=premul(g.getImageData(0,0,w,h).data);const r=gpu.prepare(id,t,age);gl.bindFramebuffer(gl.FRAMEBUFFER,r.fbo);
   const raw=new Uint8Array(w*h*4),actual=new Uint8Array(raw.length);gl.readPixels(0,0,w,h,gl.RGBA,gl.UNSIGNED_BYTE,raw);
   if(gl.getError()!==gl.NO_ERROR)throw Error("Actual source read");for(let y=0;y<h;y++)actual.set(raw.subarray((h-1-y)*w*4,(h-y)*w*4),y*w*4);
   const m=metrics(expected,actual);rows.push({id,t,age,...m,pass:m.meanAbs<=4&&m.p95MaxChannel<=16&&m.alphaOverlap>=.88&&m.outside<=6});
   images.push({id,t,source:await png(expected,w,h),gpu:await png(actual,w,h)});
   const before=gpu.snapshot().draws;gpu.prepare(id,t,age);if(gpu.snapshot().draws!==before)throw Error("Unchanged source must not redraw");
  }}
  const res=gpu.snapshot();return {renderer,rows,images,resources:res,scope:"actual isolated original source and native GPU, no physical FPS claim",pass:rows.every(x=>x.pass)&&res.displayPixelUploads===0&&res.scopeUploads===10&&res.scopeUploadBytes===57040&&res.draws===20};
 }finally{gpu.dispose();gl.getExtension("WEBGL_lose_context")?.loseContext();}
};
