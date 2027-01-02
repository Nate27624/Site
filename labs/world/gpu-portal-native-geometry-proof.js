import {createGpuResidentPortalPrototype as candidate} from "./gpu-portal-resident-prototype.js";
import {createGpuResidentPortalPrototype as reference} from "./gpu-portal-geometry-reference-private.js";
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

function pixels(gl,owner,t,pull){
 owner.draw(t,pull);const raw=new Uint8Array(W*H*4),out=new Uint8Array(raw.length);gl.readPixels(0,0,W,H,gl.RGBA,gl.UNSIGNED_BYTE,raw);
 if(gl.getError()!==gl.NO_ERROR||gl.isContextLost())throw Error("readback");
 for(let y=0;y<H;y++)out.set(raw.subarray((H-1-y)*W*4,(H-y)*W*4),y*W*4);return out;
}
function delta(a,z){let peak=0,count=0,total=0;for(let i=0;i<a.length;i++){const d=Math.abs(a[i]-z[i]);if(d)count++;peak=Math.max(peak,d);total+=d;}return {peak,changedBytes:count,mean:total/a.length};}
window.runPortalGpuProof=async()=>{
 const cv=new OffscreenCanvas(W,H),gl=cv.getContext("webgl2",{alpha:true,depth:false,stencil:false,antialias:false,preserveDrawingBuffer:true});
 if(!gl)throw Error("Actual WebGL2 unavailable");const ext=gl.getExtension("WEBGL_debug_renderer_info"),renderer=ext&&gl.getParameter(ext.UNMASKED_RENDERER_WEBGL);if(!/swiftshader/i.test(renderer??""))throw Error("Software qualification only");
 const old=reference(gl),next=candidate(gl),rows=[],images=[],samples=[],timingExt=gl.getExtension("EXT_disjoint_timer_query_webgl2");
 const times=[[0,0],[.4,0],[1.1,0],[5.75,0],[17.17,.35],[31.3,.95]];
 for(let i=0;i<36;i++)times.push([i*1.719+.031,(i%11)/10]);
 for(const t of [120,720.9,3600.79,21600.17])times.push([t,.58]);
 try{
  for(let i=0;i<times.length;i++){
   const [t,pull]=times[i],a=pixels(gl,old,t,pull),z=pixels(gl,next,t,pull),d=delta(a,z),previous=metrics(a,z);
   let authored=null;if(i<6){const expected=original(t,pull);authored=metrics(expected,z);images.push({t,pull,source:await png(expected),gpu:await png(z)});}
   rows.push({t,pull,...d,previous,authored,pass:previous.meanAbs<=2&&previous.p95MaxChannel<=16&&previous.alphaOverlap>=.98&&previous.outside<=12&&(!authored||(authored.meanAbs<=8&&authored.p95MaxChannel<=35&&authored.alphaOverlap>=.98&&authored.outside<=12))});
  }
  for(let i=0;i<5;i++){old.draw(1+i*.03,.5);next.draw(1+i*.03,.5);}gl.finish();
  for(const arm of ["base","patch","patch","base","patch","base","base","patch"]){
   const owner=arm==="base"?old:next,frames=12;gl.finish();
   const query=timingExt&&gl.createQuery();if(query)gl.beginQuery(timingExt.TIME_ELAPSED_EXT,query);
   const t=performance.now();for(let i=0;i<frames;i++)owner.draw(29+i/60,.35);gl.finish();const completeMs=performance.now()-t;
   if(query)gl.endQuery(timingExt.TIME_ELAPSED_EXT);gl.finish();
   let gpuMs=null;if(query){for(let i=0;i<40&&!gl.getQueryParameter(query,gl.QUERY_RESULT_AVAILABLE);i++)await new Promise(r=>setTimeout(r,5));if(gl.getQueryParameter(query,gl.QUERY_RESULT_AVAILABLE)&&!gl.getParameter(timingExt.GPU_DISJOINT_EXT))gpuMs=gl.getQueryParameter(query,gl.QUERY_RESULT)/1e6;gl.deleteQuery(query);}
   samples.push({arm,frames,completeMs,perFrame:completeMs/frames,gpuMs});if(gl.getError()!==gl.NO_ERROR||gl.isContextLost())throw Error("benchmark GL");
  }
  return {renderer,uniformLimit:gl.getParameter(gl.MAX_FRAGMENT_UNIFORM_VECTORS),rows,samples,images,resources:{base:old.snapshot(),patch:next.snapshot()},scope:"isolated hosted software GL completion; no physical GPU performance claim",pass:rows.every(x=>x.pass)&&next.snapshot().perFramePixelUploads===0};
 }finally{next.dispose();old.dispose();gl.getExtension("WEBGL_lose_context")?.loseContext();}
};
