import {canvas2D} from "../../engine/render/canvas-context.js";
import {warpDomeCrown} from "./dome-crown-warp.js";
import {bindDrawRegistration} from "../../engine/render/room-drawing.js";
import {domeAxis} from "./observatory-geometry.js";

export function registerObservatoryRoof({registerSprite,getContext,lookup,stage,getAccents,getVisual,requestRepaint,
 cut,halo,oval,path,ramp,star}) {
 const $=lookup,{sin}=Math;
 let g,accents;
 const enter=context=>{g=context;accents=getAccents();};
 const sprite=bindDrawRegistration(registerSprite,3,getContext,enter);
let domeCache;
sprite('dome-lights','Observatory • brass ribs and starlight',[515,0,473,280],(t,a)=>{
 if($('layered-dome').hidden)return;
 if(a>2&&domeCache){g.drawImage(domeCache,0,0,473,280);return;}
 g.translate(-515,0);
 const roof=new Path2D('M553 264V140Q574 38 669 0H848Q941 47 955 142V228L826 250Q694 237 553 264Z');
 g.save();g.clip(roof);
 g.fillStyle=ramp(0,0,0,270,'#10093526','#1009417a','#1209318a');g.fillRect(515,0,473,280);
 for(let i=1;i<=147;i++){
  const x=545+(i*173.73)%425,y=(i*53.283)%261;
  g.globalAlpha=.55+.21*sin(t*.81+i);
  if(i%13)oval(x,y,.65,.65,i%2?'#a1dcff':'#ffd6ff');
  else{halo(x,y,10,'#694dff',.7);star(x,y,2.6,'#e6faff')}
 }
 g.restore();
 for(const [i,d] of [
  'M551 133Q573 41 669 -1','M851 -1Q939 43 956 135',
  'M580 75Q757 18 936 76','M555 140Q750 82 954 140',
  'M607 225V138Q619 40 692 -1','M673 219V115Q685 31 729 -1',
  'M798 -1Q837 36 843 116V226','M851 -1Q902 50 908 136V207'
 ].entries()){
  const rib=new Path2D(d);
  g.strokeStyle='#ff7b2845';g.lineWidth=3.4;g.stroke(rib);
  g.strokeStyle=i<2?'#ffb056':'#ffb35799';g.lineWidth=i<2?1.7:1;g.stroke(rib);
  g.save();g.setLineDash([3,22]);g.lineDashOffset=-Math.min(a,2)*50;
  g.strokeStyle='#fff1b5';g.lineWidth=1.45;g.stroke(rib);g.restore();
 }
 // Fade the extra lamp highlights into the crown instead of clipping
 // a bright horizontal band at the old top of the dome.
 g.save();g.globalCompositeOperation='destination-in';g.globalAlpha=1;
 const lightFade=g.createLinearGradient(0,0,0,15);
 lightFade.addColorStop(0,'transparent');lightFade.addColorStop(1,'white');
 g.fillStyle=lightFade;g.fillRect(515,0,473,280);g.restore();
 if(a>2&&!domeCache){
  domeCache=document.createElement('canvas');domeCache.width=g.canvas.width;domeCache.height=g.canvas.height;canvas2D(domeCache).drawImage(g.canvas,0,0);
  // If the scheduler painted the static cap before this illumination
  // source was ready, invalidate that sampled join exactly once.
  const crown=getVisual('dome-crown');
  if(crown&&Number.isFinite(crown.painted)){
   crown.painted=NaN;crown.settled=false;crown.next=0;requestRepaint();
  }
 }
});
// Continue the registered dome image itself over the crop. Sampling its
// glass and brass together keeps the widths, colors and spacing of every
// existing rib at the join, rather than tracing a new set of spokes.
sprite('dome-crown','Observatory • complete arch',[606,-42,310,52],()=>{
 const dome=$('layered-dome');
 if(!dome?.naturalWidth||dome.hidden)return;
 const inset=606,w=310,roof=document.createElement('canvas');
 roof.width=w*2;roof.height=24;
 const r=canvas2D(roof);
 r.scale(2,2);r.translate(-inset,0);
 const box=dome.getBoundingClientRect(),view=stage.getBoundingClientRect();
 const left=(box.left-view.left)*1344/view.width,width=box.width*1344/view.width;
 r.drawImage(dome,left,0,width,756);
 if(domeCache)r.drawImage(domeCache,515,0,473,280);
 g.translate(-inset,42);
 // The pure art-space warp is independent of rendering contexts and can
 // be verified byte-for-byte without opening the entire scene.
 const spanW=620,spanH=104;
 const source=r.getImageData(0,0,spanW,roof.height).data;
 const cap=document.createElement('canvas');cap.width=spanW;cap.height=spanH;
 const draw=canvas2D(cap),pixels=draw.createImageData(spanW,spanH);
 warpDomeCrown(source,pixels.data);
 draw.putImageData(pixels,0,0);g.drawImage(cap,inset,-42,w,52);
 // The chain loads a crown yoke, not the glazing. The yoke spreads
 // its weight out to the paired arches through the riveted saddle plates.
 g.save();g.translate(domeAxis,0);
 const rear=new Path2D('M-56-24Q0-39 56-24');
 g.lineCap='round';g.lineWidth=4.8;g.strokeStyle='#3d2738';g.stroke(rear);
 g.lineWidth=2.65;g.strokeStyle='#97614d';g.stroke(rear);
 for(const side of [-1,1]){
  g.save();g.scale(side,1);
  const strut=new Path2D('M3-33L28-27 47-24');
  g.lineWidth=5;g.strokeStyle='#463043';g.stroke(strut);
  g.lineWidth=2.65;g.strokeStyle='#b87b55';g.stroke(strut);
  path('#ecc2949e',.68,4,-34.2,27,-28.2,46,-25.2);
  const plate=new Path2D('M40-26L48-29 55-26 54-21 46-20 40-23Z');
  g.fillStyle=ramp(45,-29,49,-20,'#c28862','#916049','#503243');g.fill(plate);
  g.strokeStyle='#482c3c';g.lineWidth=.72;g.stroke(plate);
  oval(45.3,-24,1.3,1.0,'#e5bb88','#523843',.45);
  oval(51,-24.6,1.15,.9,'#ddab7a','#523843',.45);
  g.restore();
 }
 const front=new Path2D('M-54-24Q0-16 54-24');
 g.lineWidth=4.5;g.strokeStyle='#493143';g.stroke(front);
 g.lineWidth=2.5;g.strokeStyle='#ac704f';g.stroke(front);
 path('#e6b482a8',.62,-35,-22.3,-17,-20.8,0,-20.25,17,-20.8,35,-22.3);
 g.restore();
 // The dome crown, hanging chain, rings and floor dial share one axis.
 // Copy the chain across the cut with a short overlap behind the rig.
 if(accents.naturalWidth){
  for(let y=-34;y<2;y+=.5){
   const t=Math.max(0,-y/34),w=12*.805*(1-.18*t*t);
   const sourceY=Math.min(42.65,Math.abs(y+.25)/.805);
   g.globalAlpha=y<0?1:Math.max(0,1-y/2);
   g.drawImage(accents,916,sourceY,12,.68,domeAxis-w/2,y,w,.56);
  }
  g.globalAlpha=1;
 }
 // The paired ceiling members close around an octagonal forged hub.
 g.save();g.translate(domeAxis,-32.6);
 const hub=new Path2D('M-7.1-1.1L-4.6-4.4H4.6L7.1-1.1V1.4L4.25 4.35H-4.25L-7.1 1.4Z');
 g.fillStyle=ramp(0,-4.4,0,4.5,'#dfa576','#ab704d','#69443f');g.fill(hub);
 g.strokeStyle='#4a3040';g.lineWidth=.95;g.stroke(hub);
 path('#efd3a0',.73,-4.4,-3.4,4.3,-3.4,6.15,-1.0);
 for(const x of [-4.25,4.25])oval(x,.5,1.0,.9,'#d9aa74','#684642',.45);
 // Riveted gussets connect the hub to the rib-facing sides of the yoke.
 for(const side of [-1,1]){
  g.save();g.scale(side,1);
  const gusset=new Path2D('M5.5-1L17 2.7 26 6.2 16.2 5.9 6.2 2.8Z');
  g.fillStyle=ramp(10,0,14,6,'#ad744e','#5f3d38');g.fill(gusset);
  g.strokeStyle='#4a3040';g.lineWidth=.58;g.stroke(gusset);
  path('#dfab7175',.58,8,.45,17,3.4,22,5.1);
  oval(13.5,3.25,.75,.63,'#deb07b','#583837',.42);g.restore();
 }
 oval(0,3.8,2.4,1.45,'#986347','#51333a',.68);
 g.restore();
});
// An interior collar and paired raking braces tie the crown eye into real
// ribs lower down, where the load path is visible even at normal zoom.
sprite('dome-harness','Observatory • structural brass harness',[630,-31,248,79],()=>{
 if($('layered-dome').hidden)return;
 g.translate(124,31);
 const metal=(d,body,edge)=>{const p=new Path2D(d);g.fillStyle=body;g.fill(p);g.lineWidth=.83;g.strokeStyle=edge;g.stroke(p)};
 const bronze=ramp(0,-10,0,32,'#bd8855','#7b5041','#402c3a');
 for(const side of [-1,1]){
  g.save();g.scale(side,1);
  // A wide foot wraps the outer glazing rib at the collar; the slender
  // reinforcement tracks inward to the raised central mounting block.
  metal('M5-26L12-26 71 8 105 22 103 28 68 15 7-19Z',bronze,'#4b3040');
  path('#e3b17d9c',.86,11,-24,70,10,102,23.5);
  for(const [x,y,len] of [[18,-20,9],[36,-10,13],[59,3,7],[82,16,12]]){
   path('#f0b17f4c',.38,x,y+.6,x+len,y+len*.52+.6);
   path('#3829383f',.42,x-1,y+2.9,x+len-2,y+len*.52+2.9);
  }
  path('#2d2239a0',.95,9,-20,68,14,101,27);
  metal('M100 18L107 20 110 27 106 31 100 29 98 23Z',
   ramp(100,18,107,31,'#d9ae79','#94634c','#453044'),'#523345');
  for(const [x,y] of [[102,22],[106,26]])oval(x,y,1.1,1.15,'#e0b683','#573941',.5);
  // Short return ties join the inner rib instead of ending in the glass.
  metal('M67 11L62 25 55 25 63 8Z',ramp(61,7,61,25,'#b48059','#5a3b42'),'#503543');
  metal('M52 23L61 21 65 27 60 30 53 29Z',bronze,'#4b3040');
  oval(59,25.1,.95,1.05,'#d4ab7b','#52383f',.44);
  g.restore();
 }
 const collar=new Path2D('M-105 25Q0 40 105 25L105 30Q0 47-105 30Z');
 g.fillStyle=ramp(0,25,0,41,'#9e6b4e','#8f5c48','#4b3541');g.fill(collar);
 g.strokeStyle='#4b3141';g.lineWidth=.72;g.stroke(collar);
 const face=new Path2D('M-101 26Q0 41 101 26');
 g.strokeStyle='#dbaa7e9c';g.lineWidth=.88;g.stroke(face);
 for(const x of [-93,-72,-53,-31,-12,19,39,57,77]){
  const y=34-8*(x/101)**2;
  path('#d9a37b60',.38,x,y,x+7,y-1.05*x/101);
  path('#48293858',.4,x+1,y+2,x+11,y+1-1.2*x/101);
 }
 metal('M-11-29L-7-32H7L11-29V-20L6-16H-6L-11-20Z',
  ramp(0,-32,0,-16,'#d7ac77','#986648','#47313a'),'#4d3441');
 path('#e4bd879b',.9,-7,-30,7,-30,9,-27);
 for(const x of [-7,7])oval(x,-23,1.15,1.15,'#e0b888','#58383f',.51);
 oval(0,-20.4,3.0,2.1,'#512f29','#d3a271',.85);
});
 return {hasCache:()=>!!domeCache};
}
