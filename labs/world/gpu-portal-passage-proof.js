import {createPortalPassageGpu,PASSAGE_SIZE} from "./gpu-portal-passage.js";
import {drawNativePassage,passagePose} from "./native-portal-passage-art.js";
const [W,H]=PASSAGE_SIZE;
window.comparePassage=()=>{
 const arena=new OffscreenCanvas(W,H),g=arena.getContext("2d",{alpha:true,willReadFrequently:true,colorSpace:"srgb"});
 const cv=new OffscreenCanvas(1,1),gl=cv.getContext("webgl2",{alpha:true,antialias:false,depth:false,stencil:false,preserveDrawingBuffer:true,failIfMajorPerformanceCaveat:false});if(!gl)throw Error("WebGL2 unavailable");
 const ext=gl.getExtension("WEBGL_debug_renderer_info"),renderer=ext&&gl.getParameter(ext.UNMASKED_RENDERER_WEBGL);if(!/swiftshader/i.test(renderer))throw Error("Explicit software-only witness required");
 const owner=createPortalPassageGpu(gl),rows=[];
 try{
  for(const [age,wall,center] of [[.816,10.816,[454.984375,265.71875]],[1,11,[454.984375,265.71875]],[1.7,11.7,[454.984375,265.71875]],[2.46,12.46,[454.91938761685407,265.70774789241267]],[2.822,12.822,[454.91938761685407,265.70774789241267]],[3.399,13.399,[454.91938761685407,265.70774789241267]]]){
   const pose=passagePose(age,center);if(!owner.prepare(pose,wall))throw Error("Passage did not prepare");
   const {framebuffer}=owner.debugTarget();gl.bindFramebuffer(gl.FRAMEBUFFER,framebuffer);const gpu=new Uint8Array(W*H*4);gl.readPixels(0,0,W,H,gl.RGBA,gl.UNSIGNED_BYTE,gpu);if(gl.getError()!==gl.NO_ERROR)throw Error("Readback failed");
   g.resetTransform();g.clearRect(0,0,W,H);drawNativePassage(g,pose,wall);const src=g.getImageData(0,0,W,H).data,errors=new Uint32Array(256);let sum=0,union=0,overlap=0,inside=0,outside=0,alphaSumA=0,alphaSumB=0,peak=0,pixelsA=0,pixelsB=0;
   let am=[W,H,0,0],bm=[W,H,0,0];
   for(let y=0;y<H;y++)for(let x=0;x<W;x++){
    const i=(y*W+x)*4,j=((H-1-y)*W+x)*4,a=src[i+3],b=gpu[j+3];if(a){pixelsA++;am=[Math.min(am[0],x),Math.min(am[1],y),Math.max(am[2],x+1),Math.max(am[3],y+1)];}if(b){pixelsB++;bm=[Math.min(bm[0],x),Math.min(bm[1],y),Math.max(bm[2],x+1),Math.max(bm[3],y+1)];}
    if(!a&&!b)continue;union++;if(a&&b)overlap++;alphaSumA+=a;alphaSumB+=b;let max=0;
    for(let c=0;c<4;c++){const v=c===3?a:Math.round(src[i+c]*a/255),d=Math.abs(v-gpu[j+c]);sum+=d;max=Math.max(max,d);}errors[max]++;peak=Math.max(peak,max);
    if(a>12&&b>12)inside++;if(a===0&&b>12)outside++;
   }
   let at=0,p95=0;for(let k=0;k<errors.length;k++){at+=errors[k];if(at>=union*.95){p95=k;break;}}
   const alphaIoU=overlap/union,mean=sum/(union*4),ratio=alphaSumB/alphaSumA;
   const pass=mean<=3&&p95<=18&&alphaIoU>=.97&&ratio>=.985&&ratio<=1.015&&bm.every((v,k)=>Math.abs(v-am[k])<=2);
   rows.push({age,wall,center,mean,p95,peak,alphaIoU,ratio,pixelsA,pixelsB,inside,outside,boundsReference:am,boundsGpu:bm,pass});
   // Display same phase source and GPU for independent visible inspection.
   const left=document.createElement("canvas"),right=document.createElement("canvas");left.width=right.width=W;left.height=right.height=H;left.getContext("2d").drawImage(arena,0,0);const rgba=new Uint8ClampedArray(W*H*4);
   for(let y=0;y<H;y++)for(let x=0;x<W;x++){const i=(y*W+x)*4,j=((H-1-y)*W+x)*4,a=gpu[j+3];rgba[i+3]=a;for(let c=0;c<3;c++)rgba[i+c]=a?Math.min(255,Math.round(gpu[j+c]*255/a)):0;}
   right.getContext("2d").putImageData(new ImageData(rgba,W,H),0,0);left.id="src-"+age;right.id="gpu-"+age;document.body.append(left,right);
  }
  const before=owner.snapshot();owner.prepare(null,15);const after=owner.snapshot();return {renderer,rows,before,after,pass:rows.every(r=>r.pass)&&before.draws===rows.length&&before.perFramePixelUploads>0&&before.maxCpuPixels<=20000&&before.perFramePixelUploads===before.maxCpuPixels&&after.residentPixels===0&&after.releases===1};
 }finally{owner.dispose();}
};
