import {registerVisualSurface,notifyVisualPaint} from '../../engine/render/visual-paint-signal.js';
import {canvas2D} from "../../engine/render/canvas-context.js";
import {runtimeOptions} from '../../app/runtime-options.js';
import {sceneV2Profile} from '../../engine/render/scene-v2/profile.js';
import {deskClamp,deskMix} from "../motion/math.js";
const deskHomeYaw=-.72;
// One continuous projected chair model with the original painted upholstery.
// A live rider query determines foreground visibility without owning seat state.
export function newDeskModel(chair,{stage,getRider}){
 const canvas=document.createElement('canvas'),foreground=document.createElement('canvas');
 canvas.id='desk-chair-pose';foreground.id='desk-chair-foreground';registerVisualSurface(canvas);registerVisualSurface(foreground);
 // Allow corners of the chair to swing beyond the still sprite's box.
 // This keeps the top and both armrests from being cut off mid-turn.
 const padX=13,padTop=15,paddedWidth=80+2*padX,paddedHeight=92+padTop;
 // The projected upholstery is identical. Match its raster to the scene
 // target instead of drawing a large 3x model to downsample to a tiny chair.
 const density=sceneV2Profile(runtimeOptions.batch)?.fastDepth?1.5:3;
 for(const layer of [canvas,foreground]){
  layer.width=Math.round(paddedWidth*density);layer.height=Math.round(paddedHeight*density);
  layer.setAttribute('aria-hidden','true');
  Object.assign(layer.style,{position:'absolute',pointerEvents:'none'});
 }
 chair.after(canvas);stage.append(foreground);
 const sync=()=>{
  for(const layer of [canvas,foreground]){
   const {left,top,width,height,transform}=chair.style;
   layer.style.left=`calc(${left} - (${width}) * ${padX/80})`;
   layer.style.top=`calc(${top} - (${height}) * ${padTop/92})`;
   layer.style.width=`calc((${width}) * ${paddedWidth/80})`;
   layer.style.height=`calc((${height}) * ${paddedHeight/92})`;
   layer.style.transform=transform;
   // Remain centered on the same pivot when the layout editor rotates it.
   layer.style.transformOrigin=`50% ${(padTop+46)*100/paddedHeight}%`;
  }
  canvas.style.zIndex=chair.style.zIndex;
  foreground.style.zIndex='2147483647';
  canvas.hidden=chair.hidden;foreground.hidden=chair.hidden||!getRider()?.occlude;
 };
 new MutationObserver(sync).observe(chair,{attributes:true,attributeFilter:['style','hidden']});sync();
 const rear=canvas2D(canvas),front=canvas2D(foreground);
 for(const context of [rear,front]){context.scale(density,density);context.translate(padX,padTop);context.lineJoin='round'}
 let ctx=rear;
 // Unskew the chair's painted panels once into surface maps. A tiny
 // square from the cushion won't carry the lip highlight or worn leather
 // through a turn, and repeating one swatch on each face draws false seams.
 const originalW=chair.naturalWidth,originalH=chair.naturalHeight;
 const atlas=document.createElement('canvas');atlas.width=originalW;atlas.height=originalH;
 const atlasCtx=canvas2D(atlas,{willReadFrequently:true});atlasCtx.drawImage(chair,0,0);
 const pigment=atlasCtx.getImageData(0,0,originalW,originalH).data;
 function unskew(rows,w=96,h=96){
  const tile=document.createElement('canvas');tile.width=w;tile.height=h;
  const painter=canvas2D(tile),data=painter.createImageData(w,h);
  for(let y=0;y<h;y++){
   const v=(y+.5)/h;
   let n=1;while(n<rows.length-1&&v>rows[n][0])n++;
   const [v0,l0,t0,r0,b0]=rows[n-1],[v1,l1,t1,r1,b1]=rows[n];
   const f=deskClamp((v-v0)/(v1-v0)),l=deskMix(l0,l1,f),r=deskMix(r0,r1,f);
   const t=deskMix(t0,t1,f),b=deskMix(b0,b1,f);
   for(let x=0;x<w;x++){
    const u=(x+.5)/w;
    const sx=Math.round(deskMix(l,r,u)),sy=Math.round(deskMix(t,b,u));
    const a=(sy*originalW+sx)*4,d=(y*w+x)*4;
    for(let c=0;c<3;c++)data.data[d+c]=pigment[a+c];
    data.data[d+3]=255;
   }
  }
  painter.putImageData(data,0,0);return tile;
 }
 // Rows are picked in native sprite coordinates. The rear map omits the
 // painted-in arm attachment, which already turns on its own geometry.
 const cushionSurface=unskew([
  [0,73,156,103,151],[.21,62,162,112,155],[.52,61,176,119,172],
  [.77,61,186,138,186],[1,71,197,133,197]]);
 const shellSurface=unskew([
  [0,151,36,249,25],[.16,149,43,254,32],[.34,143,61,249,55],
  [.61,132,91,241,92],[.81,130,113,233,113],[1,127,127,233,125]]);
 const frontLeather=unskew([
  [0,67,163,113,153],[.18,68,164,112,155],[.43,67,170,119,161],
  [.67,69,181,122,173],[.87,73,188,126,185],[1,76,194,131,192]]);
 const leatherWelt=unskew([
  [0,127,80,140,57],[.38,124,95,137,79],[.74,121,112,132,97],
  [1,119,131,128,115]],96,24);
 const backRoll=unskew([
  [0,151,31,252,24],[.31,146,42,250,27],[.79,139,62,248,33],[1,139,68,246,37]],96,24);
 const seatRoll=unskew([
  [0,68,213,137,220],[.55,70,206,140,212],
  [.86,73,196,133,198],[1,71,189,132,191]],96,24);
 const darkTrim=unskew([
  [0,70,225,134,228],[.42,69,220,136,226],[1,67,211,137,217]],96,24);
 const armTrim=unskew([
  [0,23,122,80,130],[.32,20,123,84,132],[.79,21,130,83,138],[1,24,134,81,140]],48,32);
 const armSteel=unskew([
  [0,46,148,57,147],[.43,46,159,61,163],[1,49,200,62,207]],20,48);
 const backBracket=unskew([
  [0,193,134,211,129],[.15,191,145,212,140],[.43,191,159,210,157],
  [.78,186,187,207,183],[1,179,210,200,213]],25,64);
 function paint(yaw,rider){
  const sn=Math.sin(yaw),cs=Math.cos(yaw),faces=[];
  // Match the original painted chair's shoulder span and seat height
  // in world space, not with a silhouette keyed to the current angle.
  const point=([x,y,h])=>[38.3+1.29*(x*cs-y*sn),47.3+.43*(x*sn+y*cs)-h];
  const depth=([x,y,h])=>x*sn+y*cs+h*.24;
  const shape=(coords,material,base,origin,ux,uy,shade=0,span=null,depthBias=0)=>{
   faces.push({coords,material,base,origin,ux,uy,shade,span,
    depth:coords.reduce((s,p)=>s+depth(p),0)/coords.length+depthBias});
  };
  function edge(p,q,r,s,material,tint,shade,span){
   shape([p,q,s,r],material,tint,p,q,r,shade,span);
  }
  const smoothLoop=pts=>pts.flatMap(([x,y],i)=>{
   const [u,v]=pts[(i+1)%pts.length];
   return [[.81*x+.19*u,.81*y+.19*v],[.19*x+.81*u,.19*y+.81*v]];
  });
  const rim=smoothLoop([[-20,-12],[-17,-17],[-9,-19],[10,-19],[17,-16],[20,-11],
   [20,8],[17,13],[10,16],[-9,16],[-17,13],[-20,8]]);
  const low=rim.map(([x,y])=>[x*.94,y*.94,-4]),mid=rim.map(([x,y])=>[x,y,1]),
   upper=rim.map(([x,y])=>[x*.95,y*.93,4]);
  for(let i=0;i<rim.length;i++){
   const j=(i+1)%rim.length,side=(rim[i][0]+rim[j][0])/40;
   edge(low[i],low[j],mid[i],mid[j],darkTrim,'#382b3e',.04+side*.055,[i/rim.length,(i+1)/rim.length]);
   edge(mid[i],mid[j],upper[i],upper[j],seatRoll,'#853d47',.04+side*.055,[i/rim.length,(i+1)/rim.length]);
  }
  shape(upper,cushionSurface,'#b74a48',[-21,-20,4],[21,-20,4],[-21,17,4]);
  const outside=smoothLoop([[-17,5],[-19,11],[-20,34],[-19,42],[-16,47],[-12,49],[13,49],
   [16,46],[20,40],[20,23],[18,11],[14,5],[9,3],[-8,3]]);
  const inset=smoothLoop([[-16,8],[-17,13],[-18,34],[-17,41],[-15,45],[-11,47],[12,47],
   [15,44],[18,39],[18,23],[16,12],[12,8],[8,6],[-7,6]]);
  const back=(pts,d)=>pts.map(([x,h])=>[x,12+.25*h+d,h]);
  const padded=back(outside,1),outer=back(inset,4),inner=back(inset,-3);
  const backCorners=(d)=>[[-20,12+.25*50+d,50],[20,12+.25*50+d,50],[-20,12+.25*3+d,3]];
  for(let i=0;i<outside.length;i++){
   const j=(i+1)%outside.length,h=(outside[i][1]+outside[j][1])/98;
   const span=[i/outside.length,(i+1)/outside.length];
   edge(inner[i],inner[j],padded[i],padded[j],leatherWelt,'#873f49',h>0.7?-.018:.10,span);
   edge(padded[i],padded[j],outer[i],outer[j],backRoll,'#5e3e56',h>0.7?-.025:.09,span);
  }
  // Draw the visible face only; both are painted from the original textile
  // highlights and the thin bevel occupies a real three-dimensional width.
  if(cs+.43*sn*.25>=0){
   shape(outer,shellSurface,'#57445d',...backCorners(4));
   // The original back has an exposed dark lift bracket and a painted
   // silver shoulder. Model that part as a narrow curved back fitting,
   // separate from the armrest and visible on the same half-turn.
   const bracket=(x,h)=>[x,16.5+.25*h,h];
   const spine=[[5,-4],[11,-4],[14,1],[14.8,20],[14,23],[11,24],
    [7.5,23.4],[6,21.6],[6.2,7], [5,2]];
   shape(spine.map(([x,h])=>bracket(x,h)),backBracket,'#463646',
    bracket(4,25),bracket(15.6,25),bracket(4,-5),.02,null,18);
  }else shape(inner,frontLeather,'#aa4745',...backCorners(-3),.085);
  for(const x of [-20,20]){
   const postY=-2, l=x-1.6,r=x+1.6;
   const post=(h,d)=>[[l,postY-2+d,h],[r,postY-2+d,h],[r,postY+2+d,h],[l,postY+2+d,h]];
   const bottom=post(-1,4),top=post(17.5,0);
   for(let i=0;i<4;i++){
    const j=(i+1)%4;
    edge(bottom[i],bottom[j],top[i],top[j],armSteel,'#463a47',i===1?.14:0);
   }
   const pad=(h)=>[[x-2.8,-11,h],[x+2.8,-11,h],[x+4,-8,h],[x+4,5,h],
    [x+2.8,8,h],[x-2.8,8,h],[x-4,5,h],[x-4,-8,h]];
   const bot=pad(16.4),cap=pad(19.2);
   for(let i=0;i<cap.length;i++){
    const j=(i+1)%cap.length;
    edge(bot[i],bot[j],cap[i],cap[j],darkTrim,'#503a43',.08);
   }
   shape(cap,armTrim,'#947364',[x-4,-11,19.2],[x+4,-11,19.2],[x-4,8,19.2]);
  }
  for(const {coords,material,base,origin,ux,uy,shade,span} of faces.sort((a,b)=>a.depth-b.depth)){
   ctx=rider&&coords.reduce((sum,p)=>sum+p[0]*sn+p[1]*cs,0)/coords.length>7?front:rear;
   const points=coords.map(point),[o,u,v]=[origin,ux,uy].map(point);
   const [ax,ay]=[u[0]-o[0],u[1]-o[1]], [bx,by]=[v[0]-o[0],v[1]-o[1]];
   ctx.beginPath();points.forEach(([x,y],i)=>i?ctx.lineTo(x,y):ctx.moveTo(x,y));ctx.closePath();
   // A subpixel mesh weld stops the rug showing through antialiased faces.
   ctx.lineWidth=.24;ctx.strokeStyle=base;ctx.stroke();
   ctx.fillStyle=base;ctx.fill();
   if(Math.abs(ax*by-ay*bx)>.095){
    ctx.save();ctx.clip();
    ctx.transform(ax,ay,bx,by,o[0],o[1]);
    const u0=span?span[0]:0,u1=span?span[1]:1;
    // Wrap one continuous strip around the lip rather than restarting
    // the same square of texture on every segment of the rounded edge.
    ctx.drawImage(material,u0*material.width,0,(u1-u0)*material.width,material.height,0,0,1,1);
    if(shade){ctx.fillStyle=shade>0?'rgba(35,22,38,'+shade+')':'rgba(251,165,103,'+(-shade)+')';ctx.fillRect(0,0,1,1)}
    ctx.restore();
   }
  }
 }
 // Idle, landing, swivel and settle all use the same projected
 // geometry. No angle can swap in an alternate painted rest frame.
 let paintedAngle=null,paintedRider=null;
 return {canvas,draw(angle,rider=false){
  if(paintedAngle===angle&&paintedRider===rider)return;
  paintedAngle=angle;paintedRider=rider;
  rear.clearRect(-padX,-padTop,paddedWidth,paddedHeight);front.clearRect(-padX,-padTop,paddedWidth,paddedHeight);
  rear.drawImage(chair,0,originalH*.635,originalW,originalH*.365,0,58.42,80,33.58);
  foreground.hidden=chair.hidden||!rider;
  paint(Math.atan2(Math.sin(angle),Math.cos(angle))+deskHomeYaw,rider);notifyVisualPaint(canvas);notifyVisualPaint(foreground);
 }};
}
