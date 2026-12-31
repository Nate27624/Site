// Test-only synthetic genuine Canvas Path2D versus the actual local GPU owner.
// No production route, no CPU pixel transfers inside native rendering.
import {createNativeTargetOwner} from "./gpu-native-target-owner.js";
import {createLinearShapeGpuProgram} from "./gpu-native-shapes.js";
import {createNativeStencilScopes} from "./gpu-native-stencil-scopes.js";
import {drawScopedCommands} from "./gpu-scoped-command-pass.js";
const check=(ok,why)=>{if(!ok)throw Error(why)};
check(location.protocol==="http:"&&location.hostname==="127.0.0.1"&&new URLSearchParams(location.search).get("diagnostic")==="1","Loopback-only local AA correctness fixture");
const W=64,H=48,identity=[1,0,0,1,0,0];
const quad=(m,[x,y,w,h])=>[x,y,x+w,y,x,y+h,x+w,y+h].map((v,i,q)=>i%2===0?m[0]*v+m[2]*q[i+1]+m[4]:m[1]*q[i-1]+m[3]*v+m[5]);
const polygon=(m,box)=>{const q=quad(m,box);return [[q[0],q[1]],[q[2],q[3]],[q[6],q[7]],[q[4],q[5]]]};
const clip=points=>({kind:"clip-push",scope:{intersection:[points]}});
const pop=()=>({kind:"clip-pop"});
const fill=(m,rect,color,alpha=1)=>{
 const [x,y,w,h]=rect,grad=typeof color==="object"?color:null;
 return {kind:"shape",shape:grad?"linear":"rect",rect,radius:0,stroke:0,matrix:m,quad:quad(m,[x-1,y-1,w+2,h+2]),color:grad?null:color,alpha,gradient:grad,clip:null};
};
const fractional=polygon(identity,[4.23,5.37,37.51,28.42]);
const shear=[.92,-.31,.18,1.02,12.35,19.1];
const skewed=polygon(shear,[0,-10.2,39.35,26.73]);
const single=[clip(fractional),fill(identity,[0,0,W,H],"#52efff"),pop()];
const overlap=[clip(fractional),fill(identity,[0,0,W,H],"#52efff"),fill(identity,[0,0,W,H],"#52efff"),pop()];
const chart=[clip(skewed),fill(shear,[0,-10.2,39.35,26.73],{start:[0,-10.2],end:[0,16.53],stops:[[0,"#314d79"],[1,"#23608a"]]}),
 ...Array.from({length:5},(_,i)=>fill(shear,[0,-8+i*4.4,39,.7],"#85edff35")),
 ...Array.from({length:7},(_,i)=>fill(shear,[2+i*5,-6+i*.7,3.3+i*.06,20-i*.6],"#65fcff",.83)),pop()];
const nested=[clip(skewed),fill(identity,[0,0,W,H],"#304b73"),clip(polygon(identity,[16.35,9.17,28.61,27.25])),fill(identity,[2.15,3.18,47.51,32.2],"#ff819d",.65),fill(shear,[2,-6,29.7,20.3],"#70ffb2",.8),pop(),pop()];
const primitive=[fill(identity,[8.37,5.19,16.32,17.57],"#52efff"),fill(shear,[2,-5.6,25.13,16.71],"#ff819d",.69),fill(identity,[5.1,22.23,41.47,.83],"#a2faff",.65)];
const cases=Object.freeze({single,overlap,chart,nested,primitive});
const modes=Object.freeze([["default",null],["msaa2",{mode:"msaa",samples:2}],["msaa4",{mode:"msaa",samples:4}],["ss2",{mode:"supersample",factor:2}],["ss4",{mode:"supersample",factor:4}],["ss8-diagnostic",{mode:"supersample",factor:8,diagnosticOnly:true}]]);
function reference(commands){
 const c=document.createElement("canvas");c.width=W;c.height=H;
 const ctx=c.getContext("2d",{alpha:true,willReadFrequently:true});check(ctx,"Canvas reference unavailable");
 let depth=0;
 for(const x of commands){
  if(x.kind==="clip-push"){
   ctx.save();depth++;ctx.setTransform(1,0,0,1,0,0);
   for(const points of x.scope.intersection){const path=new Path2D();for(const [i,p] of points.entries())i?path.lineTo(...p):path.moveTo(...p);path.closePath();ctx.clip(path);}
  }else if(x.kind==="clip-pop"){ctx.restore();depth--;}
  else{
   ctx.save();ctx.setTransform(...x.matrix);ctx.globalAlpha=x.alpha;
   if(x.gradient){const q=ctx.createLinearGradient(...x.gradient.start,...x.gradient.end);for(const [a,b] of x.gradient.stops)q.addColorStop(a,b);ctx.fillStyle=q;}
   else ctx.fillStyle=x.color;ctx.fillRect(...x.rect);ctx.restore();
  }
 }
 check(depth===0,"Synthetic clip imbalance");
 const straight=ctx.getImageData(0,0,W,H).data,raw=new Uint8Array(straight);
 for(let i=0;i<raw.length;i+=4)for(let j=0;j<3;j++)raw[i+j]=Math.round(raw[i+j]*raw[i+3]/255);
 c.width=c.height=1;return raw;
}
function readTarget(gl,owner,revision){
 const target=owner.borrow("test",revision);check(target.width===W&&target.height===H&&target.premultiplied,"Exact original local source target size");
 const f=gl.createFramebuffer();check(f,"Diagnostic readback FBO");
 try{gl.bindFramebuffer(gl.FRAMEBUFFER,f);gl.framebufferTexture2D(gl.FRAMEBUFFER,gl.COLOR_ATTACHMENT0,gl.TEXTURE_2D,target.texture,0);
  check(gl.checkFramebufferStatus(gl.FRAMEBUFFER)===gl.FRAMEBUFFER_COMPLETE,"Diagnostic framebuffer incomplete");
  const bottom=new Uint8Array(W*H*4),top=new Uint8Array(bottom.length);gl.readPixels(0,0,W,H,gl.RGBA,gl.UNSIGNED_BYTE,bottom);
  check(gl.getError()===gl.NO_ERROR,"Diagnostic GL read error");
  for(let y=0;y<H;y++)top.set(bottom.subarray((H-1-y)*W*4,(H-y)*W*4),y*W*4);
  return top;
 }finally{gl.bindFramebuffer(gl.FRAMEBUFFER,null);gl.deleteFramebuffer(f);}
}
function metrics(a,b){
 let rgbPeak=0,alphaPeak=0,over5=0,changed=0,total=0,alphaOver5=0;
 for(let i=0;i<a.length;i+=4){let p=0;
  for(let j=0;j<4;j++){const d=Math.abs(a[i+j]-b[i+j]);p=Math.max(p,d);if(j===3)alphaPeak=Math.max(alphaPeak,d);else rgbPeak=Math.max(rgbPeak,d);}
  total+=p;if(p)changed++;if(p>5)over5++;if(Math.abs(a[i+3]-b[i+3])>5)alphaOver5++;
 }
 return {rgbPeak,alphaPeak,changed,over5,alphaOver5,mean:total/(W*H),pass:Math.max(rgbPeak,alphaPeak)<=5};
}
function encode(bytes){return btoa(String.fromCharCode(...bytes));}
function restore(gl){gl.bindFramebuffer(gl.FRAMEBUFFER,null);gl.viewport(0,0,W,H);gl.disable(gl.SCISSOR_TEST);gl.disable(gl.STENCIL_TEST);gl.disable(gl.DEPTH_TEST);gl.colorMask(true,true,true,true);gl.enable(gl.BLEND);gl.blendFunc(gl.ONE,gl.ONE_MINUS_SRC_ALPHA);}
function local(gl,scopes,shapes,commands,params){
 const {width,height,projection,rect,stencil}=params;
 function drawFlat(batch){if(!batch.length)return 0;shapes.upload(batch,projection,width,height);shapes.draw(0,batch.length);return 1;}
 if(commands.some(c=>c.kind==="clip-push")){
  check(stencil,"Missing actual local stencil");drawScopedCommands(commands,{gl,scopes,width,height,projection,rect,drawFlat});
 }else drawFlat(commands);
}
window.runLocalCoverageFixture=()=>{
 const canvas=document.createElement("canvas");canvas.width=W;canvas.height=H;
 const gl=canvas.getContext("webgl2",{alpha:true,antialias:false,depth:false,stencil:true,premultipliedAlpha:true,preserveDrawingBuffer:false,failIfMajorPerformanceCaveat:false});
 check(gl,"Actual WebGL2 correctness context unavailable");const info=gl.getExtension("WEBGL_debug_renderer_info");
 const renderer=info?gl.getParameter(info.UNMASKED_RENDERER_WEBGL):"unknown";
 const ref=Object.fromEntries(Object.entries(cases).map(([k,v])=>[k,reference(v)])),results=[];
 let refOverlap=0;for(let i=3;i<ref.single.length;i+=4)if(ref.single[i]!==ref.overlap[i])refOverlap++;
 for(const [mode,coverage] of modes){
  let owner=null,scopes=null,shapes=null;const result={mode,coverage,supported:false,cases:[],error:null};
  try{
   owner=createNativeTargetOwner(gl,{test:{width:W,height:H,stencil:true,...(coverage?{coverage}:{})}},{allowDiagnosticCoverage:mode==="ss8-diagnostic"});
   scopes=createNativeStencilScopes(gl);shapes=createLinearShapeGpuProgram(gl,128);
   let revision=0;
   for(const [name,commands] of Object.entries(cases)){
    check(!document.hidden,"Hidden diagnostic frame");
    const group={kind:"native-target-group",key:"test",revision:++revision,commands,size:[W,H],source:[0,0,W,H],quad:[0,0,W,0,0,H,W,H],alpha:1,parentLocal:null};
    const input={renderLocal:(c,p)=>local(gl,scopes,shapes,c,p),restoreParent:()=>restore(gl)};
    const before=owner.snapshot();check(owner.prepare([group],input),"Native local AA prepare rejected");
    const output=readTarget(gl,owner,revision),after=owner.snapshot();
    check(after.builds===before.builds+1&&(!coverage||after.aaResolves===before.aaResolves+1),"Target must build/resolve once per revision");
    check(owner.prepare([group],input),"Native repeated revision rejected");const reused=owner.snapshot();
    check(reused.builds===after.builds&&reused.reuses===after.reuses+1&&(!coverage||reused.aaResolves===after.aaResolves),"Unexpected repeated target resolution");
    result.cases.push({name,metrics:metrics(ref[name],output),referenceRGBA:encode(ref[name]),nativeRGBA:encode(output)});
   }
   result.after=owner.snapshot();owner.park();result.parked=owner.snapshot();
   check(result.parked.targetCount===0&&result.parked.residentPixels===0&&(!coverage||result.parked.aaResidentBytes===0),"AA target not released");
   result.supported=true;
  }catch(e){result.error=String(e);}
  finally{owner?.dispose();scopes?.dispose();shapes?.dispose();restore(gl);}
  results.push(result);
 }
 return {scope:"Actual synthetic local target Canvas Path2D coverage correctness only",renderer,dimensions:[W,H],maxSamples:gl.getParameter(gl.MAX_SAMPLES),canvasOverlapDiffAlphaPixels:refOverlap,
  gate:{peakMaxRGBA:5},results,qualifiedModes:results.filter(x=>x.supported&&x.cases.length===Object.keys(cases).length&&x.cases.every(c=>c.metrics.pass)).map(x=>x.mode),performanceMeasured:false,releaseQualified:false};
};
