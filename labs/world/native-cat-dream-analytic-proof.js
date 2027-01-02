import {createOriginalCatDreamAnalyticGpu} from "./native-cat-dream-analytic-probe.js";
import {drawCatSleepMarks} from "../../src/rooms/lounge/cat-sleep.js";
function metrics(a,b,w,h){
 let totalA=0,totalB=0,min=0,max=0,ax=0,ay=0,bx=0,by=0,abs=0,union=0,peak=0;
 for(let y=0;y<h;y++)for(let x=0;x<w;x++){
  const i=(y*w+x)*4,A=a[i+3],B=b[i+3];totalA+=A;totalB+=B;min+=Math.min(A,B);max+=Math.max(A,B);ax+=x*A;ay+=y*A;bx+=x*B;by+=y*B;
  if(A||B){union++;for(let k=0;k<4;k++){const d=Math.abs(a[i+k]-b[i+k]);abs+=d;peak=Math.max(peak,d);}}
 }
 return {alphaReference:totalA,alphaCandidate:totalB,alphaOverlap:max?min/max:1,alphaRatio:totalA?totalB/totalA:totalB?null:1,centroidDistance:totalA&&totalB?Math.hypot(ax/totalA-bx/totalB,ay/totalA-by/totalB):totalA||totalB?null:0,unionPixels:union,meanAbsolute:union?abs/(union*4):0,peak};
}

window.runCatDreamAnalytic=()=>{
 const rows=[];
 for(const [sx,sy,fx,fy] of [[1,1,0,0],[1.206186,1.205336,.43,.79],[.65,.65,.25,.5]])for(const n of [2,4,8]){
  const w=Math.ceil(sx*48)+6,h=Math.ceil(sy*55)+6,ox=3+fx,oy=3+fy,gpu=new OffscreenCanvas(w,h),g=gpu.getContext("webgl2",{alpha:true,antialias:false,depth:false,stencil:false,preserveDrawingBuffer:true,failIfMajorPerformanceCaveat:false});
  if(!g)throw Error("actual WebGL2 unavailable");
  const ext=g.getExtension("WEBGL_debug_renderer_info"),renderer=String(g.getParameter(ext.UNMASKED_RENDERER_WEBGL));if(!/swiftshader/i.test(renderer))throw Error("explicit software correctness only");
  const owner=createOriginalCatDreamAnalyticGpu(g,{samples:n});
  try{
   for(const state of [{t:.15,still:false,petting:false},{t:.84,still:false,petting:false},{t:1.43,still:false,petting:false},{t:2.7,still:false,petting:false},{t:1.43,still:false,petting:true},{t:0,still:true,petting:false},...Array.from({length:36},(_,i)=>({t:i*.1,still:false,petting:i%2===1}))]){
    const source=new OffscreenCanvas(w,h),c=source.getContext("2d",{alpha:true,colorSpace:"srgb"});c.setTransform(sx,0,0,sy,ox,oy);drawCatSleepMarks(c,state.t,state);
    const raw=c.getImageData(0,0,w,h).data,expected=new Uint8Array(raw.length);
    for(let i=0;i<raw.length;i+=4){for(let k=0;k<3;k++)expected[i+k]=Math.round(raw[i+k]*raw[i+3]/255);expected[i+3]=raw[i+3];}
    const projection=[sx,sy,ox-461*sx,oy-338*sy],cmd={state:{time:state.t,still:state.still,petting:state.petting}};
    g.viewport(0,0,w,h);g.clearColor(0,0,0,0);g.clear(g.COLOR_BUFFER_BIT);g.enable(g.BLEND);g.blendFunc(g.ONE,g.ONE_MINUS_SRC_ALPHA);owner.prepare(cmd,projection);owner.sample(cmd,w,h);
    const pix=new Uint8Array(w*h*4),actual=new Uint8Array(pix.length);g.readPixels(0,0,w,h,g.RGBA,g.UNSIGNED_BYTE,pix);if(g.getError()!==g.NO_ERROR)throw Error("actual GPU proof readback");
    for(let y=0;y<h;y++)actual.set(pix.subarray((h-1-y)*w*4,(h-y)*w*4),y*w*4);
    let outside=0;for(let y=0;y<h;y++)for(let x=0;x<w;x++)if((x<ox-1||y<oy-1||x>ox+48*sx+1||y>oy+55*sy+1)&&actual[(y*w+x)*4+3])outside++;
    const m=metrics(expected,actual,w,h);rows.push({samples:n,scale:[sx,sy],fraction:[fx,fy],state,outside,...m});
   }
  }finally{owner.dispose();g.getExtension("WEBGL_lose_context")?.loseContext();}
 }
 return rows;
};
