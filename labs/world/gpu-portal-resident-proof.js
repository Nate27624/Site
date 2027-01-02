import {createGpuResidentPortalPrototype} from "./gpu-portal-resident-prototype.js";
import {paintPortalOpening} from "./native-portal-opening-owner.js";
const W=111,H=239,PATH="M21 179V76C21 49 39 31 58 29C77 28 89 44 89 69V165Z";
const src=new OffscreenCanvas(185,300),c=src.getContext("2d",{alpha:true}),path=new Path2D(PATH);
function original(t,pull){
 c.resetTransform();c.clearRect(0,0,185,300);c.setTransform(1,0,0,1,-828,-315);paintPortalOpening(c,path,t,pull);
 const a=c.getImageData(36,44,W,H).data,b=new Uint8Array(a.length);
 for(let i=0;i<a.length;i+=4){for(let k=0;k<3;k++)b[i+k]=Math.round(a[i+k]*a[i+3]/255);b[i+3]=a[i+3];}return b;
}
function metrics(a,b){
 let total=0,union=0,peak=0,amin=0,amax=0,outside=0;const hist=new Uint32Array(256);
 for(let i=0;i<a.length;i+=4){
  amin+=Math.min(a[i+3],b[i+3]);amax+=Math.max(a[i+3],b[i+3]);if(!a[i+3]&&b[i+3]>8)outside++;
  if(a[i+3]||b[i+3]){union++;let q=0;for(let k=0;k<4;k++){const d=Math.abs(a[i+k]-b[i+k]);q=Math.max(q,d);total+=d;}hist[q]++;peak=Math.max(peak,q);}
 }
 let q=0,n=0;for(;q<256;q++){n+=hist[q];if(n>=union*.95)break;}
 return {meanAbs:total/(4*union),peak,p95MaxChannel:q,alphaOverlap:amin/amax,outside,union};
}
function png(bytes){const out=new OffscreenCanvas(W,H),g=out.getContext("2d"),d=new Uint8ClampedArray(bytes.length);for(let i=0;i<bytes.length;i+=4){for(let j=0;j<3;j++)d[i+j]=bytes[i+3]?Math.min(255,Math.round(255*bytes[i+j]/bytes[i+3])):0;d[i+3]=bytes[i+3];}g.putImageData(new ImageData(d,W,H),0,0);return out.convertToBlob({type:"image/png"}).then(async b=>{const v=new Uint8Array(await b.arrayBuffer());let s="";for(let i=0;i<v.length;i+=8192)s+=String.fromCharCode(...v.subarray(i,i+8192));return btoa(s);});}
window.runPortalGpuProof=async()=>{
 const cv=new OffscreenCanvas(W,H),gl=cv.getContext("webgl2",{alpha:true,depth:false,stencil:false,antialias:false,preserveDrawingBuffer:true});
 if(!gl)throw Error("Actual WebGL2 unavailable");const ext=gl.getExtension("WEBGL_debug_renderer_info"),renderer=ext&&gl.getParameter(ext.UNMASKED_RENDERER_WEBGL);if(!/swiftshader/i.test(renderer??""))throw Error("Software qualification only");
 const prototype=createGpuResidentPortalPrototype(gl),rows=[],images=[];
 try{
  for(const [t,pull]of [[0,0],[.4,0],[1.1,0],[5.75,0],[17.17,.35],[31.3,.95]]){
   prototype.draw(t,pull);const raw=new Uint8Array(W*H*4),actual=new Uint8Array(raw.length);gl.readPixels(0,0,W,H,gl.RGBA,gl.UNSIGNED_BYTE,raw);
   if(gl.getError()!==gl.NO_ERROR)throw Error("Portal proof texture read");
   for(let y=0;y<H;y++)actual.set(raw.subarray((H-1-y)*W*4,(H-y)*W*4),y*W*4);
   const expected=original(t,pull),m=metrics(expected,actual);rows.push({t,pull,...m,pass:m.meanAbs<=8&&m.p95MaxChannel<=35&&m.alphaOverlap>=.98&&m.outside<=12});
   images.push({t,pull,source:await png(expected),gpu:await png(actual)});
  }
  return {renderer,rows,images,resources:prototype.snapshot(),scope:"isolated prototype only; no normal product or physical GPU FPS claim",pass:rows.every(x=>x.pass)&&prototype.snapshot().perFramePixelUploads===0};
 }finally{prototype.dispose();gl.getExtension("WEBGL_lose_context")?.loseContext();}
};
