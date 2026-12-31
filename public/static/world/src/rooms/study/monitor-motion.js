import {requestSceneFrame,cancelSceneFrame} from '../../engine/animation/frame-dispatcher.js';
import {registerVisualSurface,notifyVisualPaint,registerVisualComposite,notifyVisualCompositeTransform} from '../../engine/render/visual-paint-signal.js';
import {runtimeOptions} from '../../app/runtime-options.js';
import {sceneV2Profile} from '../../engine/render/scene-v2/profile.js';
import {sceneInputPriority} from '../../engine/render/scene-v2/input-budget.js';
import {canvas2D} from "../../engine/render/canvas-context.js";
// Original 514×191 backing; all three screen clips fit this pixel union.
export const monitorInkDirtyRect=Object.freeze([50,23,408,123]);
// All three authored screen clips are disconnected in source space. The
// transparent gaps never need a texture write, including during typing.
export const monitorInkDirtyRegions=Object.freeze([[50,54,79,91],[205,24,86,85],[373,36,85,88]].map(Object.freeze));
// Animate the emissive surfaces, not the monitor frame or the desk.
// The smaller backing still carries nearly three samples per scene pixel.
export function mountStudyMonitorMotion({stage,lookup,reducedMotion}){
 const $=lookup,profile=sceneV2Profile(runtimeOptions.batch);
 const im=$('layered-desk-monitors'),toggle=$('layered-monitor-motion');
 const overlay=document.createElement('canvas');
 overlay.id='layered-desk-monitor-ink';registerVisualSurface(overlay);overlay.width=514;overlay.height=191;overlay.hidden=true;
 overlay.setAttribute('aria-hidden','true');
 const nativeCtx=canvas2D(overlay);
 if(!nativeCtx)return;
 let ctx=nativeCtx;
 im.after(overlay);
 const kx=overlay.width/771,ky=overlay.height/287;
 const rect=(x,y,w,h,color)=>{ctx.fillStyle=color;ctx.fillRect(x,y,w,h)};
 const cyan='#52efff',ice='#d5faff',pink='#ff819d';
 const smooth=x=>{const p=Math.max(0,Math.min(1,x));return p*p*(3-2*p)};
 const chartFrame=new Path2D('M0 -94H112V3H0Z');
 const terminalFrame=new Path2D('M311 39H433V159H311Z');
 const mascotFrame=new Path2D('M562 57H683V183H562Z');
 const animationMs=1000/15;
 let timer=null,sessionTime=0,activation=-10,
  previousTick=-Infinity,lastPaint=-Infinity,lastResponse=-Infinity;
 const now=()=>sessionTime;
 const chartGradients=new WeakMap();
 let direct=false,priming=false,patches=null,revision=0,nativePaints=0,patchPaints=0,lastPose=null;
 const usePatches=profile?.monitorPatches===true;
 
 function chart(t,response){
  ctx.save();
  ctx.transform(1,-.31,0,1,78,212);ctx.clip(chartFrame);
  if(!chartGradients.has(ctx)){
   const chartBG=ctx.createLinearGradient(0,-94,0,0);
   chartBG.addColorStop(0,'#314d79');chartBG.addColorStop(1,'#23608a');
   const chartFill=ctx.createLinearGradient(0,-85,0,0);
   chartFill.addColorStop(0,'#65fcff');chartFill.addColorStop(1,'#26bfe7');
   chartGradients.set(ctx,{chartBG,chartFill});
  }
  const {chartBG,chartFill}=chartGradients.get(ctx);
  rect(0,-94,112,97,chartBG);
  for(let y=-80;y<0;y+=20)rect(0,y,112,1,'#85edff35');
  for(let i=0;i<12;i++){
   const h=44+19*Math.sin(1.65*t-i*.76)+12*Math.sin(2.7*t+i*2.3)+8*Math.cos(t+i)+response*(7+3*Math.cos(i));
   rect(3+i*9,-h-1,9,h+1,'#3bdaff36');
   rect(4+i*9,-h,7,h,chartFill);rect(4+i*9,-h,7,3,cyan);
  }
  ctx.restore();
 }
 const lines=[[0,18,46],[8,27,14,25],[8,10,38],[16,18,29,14],[8,9],[0,32,12],[8,16,48],[16,23,16,11],[16,35],[8,7],[0,13,61],[0,24,11,24]];
 function terminal(t,response){
  ctx.save();ctx.clip(terminalFrame);
  rect(311,39,122,120,'#304d76');
  const step=t/1.34,line=Math.floor(step),fraction=step-line;
  // The line finishes typing before the rack advances. A full line at
  // offset -9 becomes the same line at offset 0 on the next cycle.
  const shift=9*smooth((fraction-.72)/.28);
  for(let row=0;row<12;row++){
   const n=line+row,[indent,...parts]=lines[n%lines.length];
   let x=315+indent,y=46+row*9-shift;
   let budget=row===11?Math.floor(smooth(fraction/.70)*parts.reduce((a,b)=>a+b,0)):Infinity;
   for(let j=0;j<parts.length;j++){
    const w=Math.min(parts[j],budget);
    if(w<=0)break;
    rect(x,y,w,4,[cyan,ice,'#99bddf',pink,ice][(n+2*j)%5]);
    x+=w+4;budget-=w;
   }
   if(row===11&&(response>.08||Math.floor(t*2.5)%2===0)){
    ctx.globalAlpha=1-.5*smooth((fraction-.72)/.28);rect(x,y-2,5,8,ice);ctx.globalAlpha=1;
   }
  }
  if(response>.06){ctx.globalAlpha=response*.33;rect(312,40,120,2,cyan);ctx.globalAlpha=1}
  ctx.restore();
 }
 function mascot(t){
  const dy=3.2*Math.sin(t*2.1);
  ctx.save();ctx.clip(mascotFrame);
  rect(562,57,121,126,'#304b73');
  ctx.save();ctx.translate(0,dy);
  ctx.drawImage(im,562,64,121,113,562,64,121,113);
  if(t%4.9<.17||t%7.3<.12){
   for(const [x,y] of [[596,116],[632,122]]){
    rect(x-8,y-10,17,20,'#e2f7ff');rect(x-7,y+2,14,4,'#153c5b');
   }
  }
  ctx.restore();
  const elapsed=t-activation,p=elapsed<1?elapsed*.40:(t%5.4)/5.4;
  if(p<.42){
   ctx.save();ctx.globalAlpha=Math.min(1,p*20,(.42-p)*12);
   ctx.translate(666,91-p*82);
   rect(0,0,6,4,pink);rect(10,0,6,4,pink);rect(0,4,16,5,pink);
   rect(3,9,10,3,pink);rect(6,12,4,3,pink);ctx.restore();
  }
  ctx.restore();
 }
 function paintSurface(target,box,draws,pose){
  const previous=ctx;ctx=target;
  try{
   const [x,y,w,h]=box;
   ctx.setTransform(1,0,0,1,0,0);ctx.clearRect(0,0,w,h);
   // Same authored pixel grid; translating by an integer preserves the
   // antialias and clip origin of each disconnected monitor screen.
   ctx.setTransform(kx,0,0,ky,-x,-y);
   for(const draw of draws)draw(pose.t,pose.response);
  }finally{ctx=previous;}
 }
 const nativeBox=[0,0,overlay.width,overlay.height],allDraws=[chart,terminal,mascot];
 function makePatches(){
  if(patches)return patches;
  patches=monitorInkDirtyRegions.map((box,i)=>{
   const source=document.createElement('canvas');source.width=box[2];source.height=box[3];
   const pen=canvas2D(source);if(!pen)throw Error('Monitor patch context unavailable');
   const [x,y,w,h]=box,quad=[x/overlay.width,y/overlay.height,(x+w)/overlay.width,y/overlay.height,x/overlay.width,(y+h)/overlay.height,(x+w)/overlay.width,(y+h)/overlay.height];
   return {box,pen,draws:[allDraws[i]],part:{id:['chart','terminal','mascot'][i],source,quad:()=>quad,update:()=>revision}};
  });
  if(lastPose)for(const p of patches)paintSurface(p.pen,p.box,p.draws,lastPose);
  return patches;
 }
 function nativePaint(pose){
  paintSurface(nativeCtx,nativeBox,allDraws,pose);nativePaints++;
  if(priming){for(const p of makePatches())paintSurface(p.pen,p.box,p.draws,pose);revision++;}
  notifyVisualPaint(overlay,monitorInkDirtyRegions);
 }
 function paint(){
  const t=now(),age=t-activation,response=age<1.4?smooth(age/.16)*(1-smooth((age-.16)/1.24)):0;
  const pose=lastPose={t,response};
  if(direct){for(const p of makePatches())paintSurface(p.pen,p.box,p.draws,pose);revision++;patchPaints++;notifyVisualCompositeTransform(overlay);}
  else nativePaint(pose);
  const phase=response>.025?'typing':'idle';
  if(overlay.dataset.deskActivity!==phase)overlay.dataset.deskActivity=phase;
 }
 if(usePatches){
  registerVisualComposite(overlay,{
   parts:()=>{priming=true;return makePatches().map(p=>p.part);},frame:()=>revision,setActive(active){
    priming=false;
    if(direct===active)return;direct=active;
    if(!active&&lastPose&&!overlay.hidden)nativePaint(lastPose);
   }
  });
  overlay.monitorPatchStats=()=>({active:direct,revision,nativePaints,patchPaints,pixels:patches?.reduce((n,p)=>n+p.box[2]*p.box[3],0)??0,fullPixels:overlay.width*overlay.height});
  if(runtimeOptions.debug==='1')overlay.monitorPatchProof=()=>{
   if(!lastPose||!patches)return null;
   const original=document.createElement('canvas'),assembled=document.createElement('canvas');
   for(const c of [original,assembled]){c.width=overlay.width;c.height=overlay.height;}
   const a=canvas2D(original,{willReadFrequently:true}),b=canvas2D(assembled,{willReadFrequently:true});
   paintSurface(a,nativeBox,allDraws,lastPose);
   for(const p of patches)b.drawImage(p.part.source,p.box[0],p.box[1]);
   const x=a.getImageData(0,0,original.width,original.height).data,y=b.getImageData(0,0,assembled.width,assembled.height).data;
   let sum=0,max=0,changed=0,alpha=0;
   for(let i=0;i<x.length;i+=4){
    let peak=Math.abs(x[i+3]-y[i+3]);alpha=Math.max(alpha,peak);
    for(let j=0;j<3;j++)peak=Math.max(peak,Math.abs(Math.round(x[i+j]*x[i+3]/255)-Math.round(y[i+j]*y[i+3]/255)));
    if(peak)changed++;sum+=peak;max=Math.max(max,peak);
   }
   return {mean:sum/(x.length/4),max,changed,alpha,pixels:x.length/4};
  };
 }
 function tick(ms){
  timer=requestSceneFrame(tick);
  const priority=sceneInputPriority(stage,profile,ms);
  // Frame timestamps can precede the performance.now() used to mount
  // the monitor. Integrate a monotonic active clock instead of moving a
  // wall-clock origin forward during holds; its phase can never go negative.
  const dt=Math.min(100,Math.max(0,ms-previousTick));
  previousTick=Math.max(previousTick,ms);
  if(!profile?.ambientContinuity&&priority.holdAmbient&&ms-lastResponse>1500)return;
  sessionTime+=dt/1000;
  const period=profile?.priority&&ms-lastResponse>1500?(profile.ambientContinuity&&priority.holdAmbient?200:100):animationMs;
  if(ms-lastPaint>=period-.4){lastPaint=ms;paint();}
 }
 function sync(){
  const active=toggle.checked&&!reducedMotion.matches&&!document.hidden&&!im.hidden&&im.complete&&im.naturalWidth===771;
  overlay.hidden=!active;
  if(!active){
   if(timer!==null){cancelSceneFrame(timer);timer=null}
   return;
  }
  const style=getComputedStyle(im);
  Object.assign(overlay.style,{position:'absolute',pointerEvents:'none',zIndex:style.zIndex,
   left:im.style.left||'68.3779761905%',top:im.style.top||'43.9153439153%',
   width:im.style.width||'11.1607142857%',height:im.style.height||'7.4074074074%',
   transform:im.style.transform,transformOrigin:im.style.transformOrigin||'50% 50%'});
  if(timer===null){previousTick=performance.now();lastPaint=previousTick;timer=requestSceneFrame(tick);paint()}
 }
 function respond(){if(timer!==null){lastResponse=performance.now();activation=now();paint()}}
 stage.addEventListener('study-keyboard',respond);
 stage.addEventListener('click',event=>{
  if(overlay.hidden||stage.classList.contains('layout-editing')||event.target.closest('button,details,input,select'))return;
  const b=im.getBoundingClientRect(),u=(event.clientX-b.left)/b.width,v=(event.clientY-b.top)/b.height;
  if(u>=.05&&u<=.94&&v>=.08&&v<=.73)respond();
 });
 new MutationObserver(sync).observe(im,{attributes:true,attributeFilter:['hidden','style']});
 im.addEventListener('load',sync);toggle.addEventListener('input',sync);
 reducedMotion.addEventListener('change',sync);document.addEventListener('visibilitychange',sync);
 sync();
}
