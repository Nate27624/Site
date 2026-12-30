// Pinned native screen painters from 465a3e04 src/rooms/study/monitor-motion.js.
// No scene scheduler, DOM overlay or independently advancing time.
const sourceWidth=514,sourceHeight=191;
export const monitorRegions=Object.freeze([[50,54,79,91],[205,24,86,85],[373,36,85,88]].map(Object.freeze));
export const monitorBox=Object.freeze([907,301,177,66]);
export function monitorHit(x,y){
 const [l,t,w,h]=monitorBox,u=(x-l)/w,v=(y-t)/h;
 const contains=([a,b,c,d])=>x>=a&&x<=a+c&&y>=b&&y<=b+d;
 return (u>=.05&&u<=.94&&v>=.08&&v<=.73)||contains([994,352,60,18])||contains([932,352,32,13]);
}
export function createMonitorMotion(im,{makeCanvas=(w,h)=>typeof OffscreenCanvas==='function'?new OffscreenCanvas(w,h):Object.assign(document.createElement('canvas'),{width:w,height:h})}={}){
 let ctx,activation=-10,lastKey=null,lastStill=null,surface=null,rev=0,force=true;
 const kx=sourceWidth/771,ky=sourceHeight/287;
 const rect=(x,y,w,h,color)=>{ctx.fillStyle=color;ctx.fillRect(x,y,w,h)};
 const cyan='#52efff',ice='#d5faff',pink='#ff819d';
 const smooth=x=>{const p=Math.max(0,Math.min(1,x));return p*p*(3-2*p)};
 const chartFrame=new Path2D('M0 -94H112V3H0Z');
 const terminalFrame=new Path2D('M311 39H433V159H311Z');
 const mascotFrame=new Path2D('M562 57H683V183H562Z');
 const chartGradients=new WeakMap();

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

 const allDraws=[chart,terminal,mascot];
 const worldRects=monitorRegions.map(([x,y,w,h])=>[monitorBox[0]+x*monitorBox[2]/sourceWidth,monitorBox[1]+y*monitorBox[3]/sourceHeight,w*monitorBox[2]/sourceWidth,h*monitorBox[3]/sourceHeight]);
 const damage=worldRects.map(([x,y,w,h])=>[x-1,y-1,w+2,h+2]);
 // Use the exact original source-space raster. Rasterizing translated
 // independent contexts can alter antialias at the edge of chart bars.
 // One tiny offscreen buffer is active only while this tab is visible;
 // submit only the three disjoint screen support crops to the renderer.
 function release(){if(surface)surface.width=surface.height=1;surface=null;lastKey=null;force=true;}
 function update(t,still){
  const key=Math.floor(t*15);
  const changed=force||lastStill!==still||(!still&&lastKey!==key);
  if(!changed)return [];
  const modeChanged=lastStill!==still;
  lastStill=still;lastKey=key;force=false;
  if(still){if(surface)release();force=false;lastKey=key;lastStill=still;return modeChanged?damage:[];}
  if(!surface)surface=makeCanvas(sourceWidth,sourceHeight);
  const age=Math.max(0,t-activation),response=age<1.4?smooth(age/.16)*(1-smooth((age-.16)/1.24)):0;
  const pose={t,response};
  const context=surface.getContext("2d",{alpha:true});if(!context)throw Error("Missing monitor canvas context");
  paintSurface(context,[0,0,sourceWidth,sourceHeight],allDraws,pose);
  rev++;return damage;
 }
 function paint(target,dirty){
  if(!surface||lastStill)return 0;
  let draws=0;
  for(let i=0;i<monitorRegions.length;i++){
   const [x,y,w,h]=worldRects[i];
   if(dirty&&!dirty.some(([l,t,dw,dh])=>x<l+dw&&x+w>l&&y<t+dh&&y+h>t))continue;
   target.drawImage(surface,...monitorRegions[i],x,y,w,h);draws++;
  }
  return draws;
 }
 return {update,paint,release,activate(t){activation=t;force=true;},snapshot:()=>({revision:rev,activation,still:lastStill,surfaces:surface?1:0,pixels:surface?sourceWidth*sourceHeight:0,submittedPixels:monitorRegions.reduce((n,r)=>n+r[2]*r[3],0)})};
}
