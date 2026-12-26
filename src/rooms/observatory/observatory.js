import { bindDrawRegistration } from "../../engine/render/room-drawing.js";

const domeAxis=754;
// Four registration passes keep the original compositor insertion order.
export function registerObservatoryRoof({registerSprite,getContext,lookup,stage,getAccents,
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
 if(a>2&&!domeCache){domeCache=document.createElement('canvas');domeCache.width=g.canvas.width;domeCache.height=g.canvas.height;domeCache.getContext('2d').drawImage(g.canvas,0,0);}
});
// Continue the registered dome image itself over the crop. Sampling its
// glass and brass together keeps the widths, colors and spacing of every
// existing rib at the join, rather than tracing a new set of spokes.
sprite('dome-crown','Observatory • complete arch',[606,-42,310,52],()=>{
 const dome=$('layered-dome');
 if(!dome?.naturalWidth||dome.hidden)return;
 const inset=606,w=310,roof=document.createElement('canvas');
 roof.width=w*2;roof.height=24;
 const r=roof.getContext('2d');
 r.scale(2,2);r.translate(-inset,0);
 const box=dome.getBoundingClientRect(),view=stage.getBoundingClientRect();
 const left=(box.left-view.left)*1344/view.width,width=box.width*1344/view.width;
 r.drawImage(dome,left,0,width,756);
 if(domeCache)r.drawImage(domeCache,515,0,473,280);
 g.translate(-inset,42);
 // Use the rising tangents of the actual ribs at the cut, not a
 // uniform squeeze. The correction has zero slope at the crown and its
 // value is zero at the join, where it supplies the measured slope.
 const ribEdges=[
  [606,1.98],[632,2.02],[652,1.90],[666,1.82],[686,1.51],
  [726,1.02],[742,.32],[756,-.13],[799,-.91],[839,-1.32],
  [856,-1.86],[878,-1.96],[894,-1.78],[916,-1.74]
 ];
 const riseHeight=38,density=2,spanW=w*density,spanH=104;
 const source=r.getImageData(0,0,spanW,roof.height).data;
 const cap=document.createElement('canvas');cap.width=spanW;cap.height=spanH;
 const draw=cap.getContext('2d'),pixels=draw.createImageData(spanW,spanH);
 const rx0=ribEdges.map(([x])=>x);
 // Build one continuous surface, not individually filtered strips. The
 // first rows below the cut register on top of the same source pixels
 // and fade behind the old dome, leaving no subpixel gap on resize.
 for(let iy=0;iy<spanH;iy++){
  const y=(iy+.5)/density-42;
  if(y< -riseHeight||y>=6)continue;
  const u=Math.max(0,-y/riseHeight),span=Math.sqrt(1-u),bend=riseHeight*u*(1-u)**2;
  const anchors=y>=0?rx0:ribEdges.map(([x,slope])=>
    domeAxis+(x-domeAxis)*span+(slope-(domeAxis-x)/(2*riseHeight))*bend
  );
  // Keep the warp tangent at the join. The independent highlights
  // fade above, so the first texel here carries the natural brass.
  const sy=Math.max(0,iy-84);
  const opacity=y<0?1:(1-y/6)**1.6;
  let seg=0;
  for(let ix=0;ix<spanW;ix++){
   const x=inset+(ix+.5)/density;
   while(seg+1<anchors.length&&x>=anchors[seg+1])seg++;
   if(seg+1>=anchors.length||x<anchors[seg])continue;
   const u=(x-anchors[seg])/(anchors[seg+1]-anchors[seg]);
   const sx=(rx0[seg]+(rx0[seg+1]-rx0[seg])*u-inset)*2-.5;
   const l=Math.max(0,Math.min(spanW-1,Math.floor(sx))),r=Math.min(l+1,spanW-1);
   const f=Math.max(0,Math.min(1,sx-l)),i=(sy*spanW+l)*4,j=(sy*spanW+r)*4,o=(iy*spanW+ix)*4;
   const a=source[i+3]*(1-f),b=source[j+3]*f,total=a+b;
   if(total<=0)continue;
   for(let k=0;k<3;k++)pixels.data[o+k]=(source[i+k]*a+source[j+k]*b)/total;
   pixels.data[o+3]=total*opacity;
  }
 }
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

export function registerObservatoryInstruments({registerSprite,getContext,lookup,getAccents,
 reduce,gold,contact,gleam,halo,oval,ramp,star,cacheTimber,timberBeam,timberPost,paintTimberBeam}) {
 const $=lookup,{sin,cos,PI}=Math,tau=2*PI;
 let g,accents;
 const enter=context=>{g=context;accents=getAccents();};
 const sprite=bindDrawRegistration(registerSprite,3,getContext,enter);
 const staticTimber=(box,paint)=>cacheTimber(box,()=>{
  const previous=g;g=getContext();try{paint()}finally{g=previous}
 });
// The curved rear railing keeps its lower, foreshortened height and lanterns.
$('layered-terrace-fence').style.opacity='0';
const observatoryFoot=x=>250+.00057*(x-745)**2;
function observatoryBeamY(x){
 const t=(x-552)/293,u=1-t;
 return 247*u*u+428*u*t+232*t*t;
}
const observatoryBeam=timberBeam(
 Array.from({length:15},(_,i)=>{const x=552+i*293/14;return [x,observatoryBeamY(x)]}),0,.91
);
const observatoryRailBox=[543,193,312,90],observatoryRailLights=[670,810];
const paintObservatoryRail=staticTimber(observatoryRailBox,()=>{
 for(let i=0;i<11;i++){
  const x=558+28*i,y=observatoryFoot(x),top=observatoryBeamY(x);
  if(observatoryRailLights.includes(x))continue;
  timberPost(x,y,top,{scale:.88});
 }
 paintTimberBeam(observatoryBeam);
 for(const x of observatoryRailLights){
  const y=observatoryFoot(x),top=observatoryBeamY(x);
  timberPost(x,y,top,{major:true,scale:.78,height:y-top+5});
 }
});
sprite('observatory-rail','Observatory • curved balustrade',observatoryRailBox,(t,a)=>{
 g.translate(-543,-193);
 paintObservatoryRail();
 for(const x of observatoryRailLights){
  const top=observatoryBeamY(x);
  halo(x,top-4,19,'#ff8719',.56+.04*sin(t+x));star(x,top-5,4.4,'#fff6af');
 }
});
const starDialBox=[domeAxis-119,255,238,112];
// Left silhouette of the study partition in the 1344 × 756 house plate:
// beveled cap, then the slightly angled upright. Clip only the dial so the
// original timber remains intact and nothing else changes depth.
const starDialFromBehindWall=new Path2D();
const dialWallEdge=[[816,251],[823.5,260],[824.5,268.5],[824.5,278.5],
 [831.5,284],[832.0,297],[832.8,313],[833.2,331],[833.8,357],[834,378]];
for(const [i,[x,y]] of [[620,243],...dialWallEdge,[620,380]].entries()){
 if(i)starDialFromBehindWall.lineTo(x-starDialBox[0],y-starDialBox[1]);
 else starDialFromBehindWall.moveTo(x-starDialBox[0],y-starDialBox[1]);
}
starDialFromBehindWall.closePath();
const dialShadow=new Path2D();
dialWallEdge.forEach(([x,y],i)=>dialShadow[i?'lineTo':'moveTo'](x-starDialBox[0],y-starDialBox[1]));
sprite('star-dial','Observatory • luminous floor dial',starDialBox,(t,a)=>{
 if(!accents.naturalWidth)return;
 g.clip(starDialFromBehindWall);
 g.save();g.translate(119,47);g.scale(.806,.805);
 contact(0,29,118,33);contact(0,40,106,15);
 // Contact darkens against the wall, reinforcing the occlusion without
 // relocating the plinth or painting over the stone upright.
 const againstWall=ramp(69,0,111,0,'#211b3000','#211b304e');
 halo(0,19,76,'#176fff',.25);
 g.save();
 g.clip(new Path2D('M-113 1C-113 -43 109 -41 112 1L112 16C109 67 -112 67 -113 16Z'));
 g.drawImage(accents,802,338,234,98,-117,-37,234,98);g.restore();
 g.save();g.clip(new Path2D('M-113 1C-113 -43 109 -41 112 1L112 16C109 67 -112 67 -113 16Z'));
 g.fillStyle=againstWall;g.fillRect(70,-38,44,99);g.restore();
 for(let j=0;j<9;j++){
  const f=j*PI/10+PI/10;
  halo(110*cos(f),17+33*sin(f),9,j===4?'#ff8320':'#3acaff',.42+.17*sin(t*1.25+j));
 }
 const f=(t*.23)%1;
 g.globalAlpha=.55*(1-f);oval(0,0,10+56*f,3+15*f,null,'#75fbff',1.4);
 g.restore();
 // The wall intercepts direct floor light and casts a soft stripe over
 // the farmost hardware. The narrow core follows the beveled wall edge.
 for(const [w,c] of [[16,'#2a203b13'],[9,'#291d3527'],[4,'#21172c3b']]){
  const falloff=g.createLinearGradient(0,18,0,98);
  falloff.addColorStop(0,'#21172c00');falloff.addColorStop(.28,c);
  falloff.addColorStop(.64,c);falloff.addColorStop(1,'#21172c00');
  g.lineWidth=w;g.strokeStyle=falloff;g.stroke(dialShadow);
 }
});
// Each click contributes one complete turn starting at rest. Even another
// click mid-turn adds a smooth increment rather than resetting a planet.
const orreryTurns=[];
function orrerySweep(t){
 while(orreryTurns.length&&t-orreryTurns[0]>=3.15)orreryTurns.shift();
 return orreryTurns.reduce((sum,at)=>{
  const p=Math.max(0,(t-at)/3.15);
  return sum+tau*p*p*(3-2*p);
 },0);
}
// The dial, sun, and beam share the brass crown's world-space axis.
sprite('orrery','Celestial orrery',[domeAxis-113,0,226,229],(t,a)=>{
 if(!accents.naturalWidth)return;
 g.translate(113,0);g.scale(.805,.805);
 function sample(d){
  g.save();g.clip(new Path2D(d),'evenodd');g.drawImage(accents,878,0,88,257,-44,0,88,257);g.restore();
 }
 sample('M-6 0H6V44C23 48 26 78 7 85L6 166H-6V85C-26 78 -23 48 -6 44Z M-5 53Q-20 65 -5 78Z M5 53Q20 65 5 78Z');
 halo(0,66,34,'#ff7623',.36);
 const sweep=orrerySweep(t);
 function orbit(i,front){
  const tilt=i ? .105 : -.235,r=i?117:111,b=i?42:35;
  g.save();g.translate(0,174);g.rotate(tilt);
  g.beginPath();g.ellipse(0,0,r,b,0,front?0:PI,front?PI:tau);
  for(const [w,c] of [[5,'#ff601e36'],[2.6,'#dd6416'],[1.3,'#ffe46e']]){
   g.lineWidth=w;g.strokeStyle=c;g.stroke();
  }
  const angle=(i?.86:5.52)+t*.085*(i?1.45:1)+sweep;
  if((sin(angle)>=0)===front){
   g.translate(r*cos(angle),b*sin(angle));g.rotate(-tilt);
   const radius=i?14.6:16.6;
   halo(0,0,30,i?'#ff901f':'#bd79ff',.48);
   g.beginPath();g.arc(0,0,radius,0,tau);g.clip();
   g.drawImage(accents,(i?993:992)-18,(i?214:152)-18,36,36,-18,-18,36,36);
  }
  g.restore();
 }
 orbit(0,false);orbit(1,false);
 halo(0,189,90,'#ff7729',.62);
 sample('M-6 155H6Q24 159 33 181Q47 187 33 194Q30 215 6 223L5 255H-5L-6 223Q-30 216 -33 194Q-48 187 -33 181Q-29 163 -6 155Z');
 gleam(0,187,42,t);
 orbit(1,true);orbit(0,true);
 for(let i=0;i<11;i++)star(108*cos(i*5.9+t*.08),174+48*sin(i*2.2+t*.09),1.15+.65*sin(t+i),gold);
});
sprite('star-beam','Observatory • starlight column',[domeAxis-42,192,84,137],(t,a)=>{
 const flare=Math.exp(-a*2);
 g.translate(42,110);
 // A warm contact at the brass tip ionizes into the blue column. Both
 // the outer sheath and narrow core soften into the coupler at the top.
 const emission=new Path2D('M0 -102C4 -96 3 -89 5 -83L11 0H-11L-5 -83C-3 -89 -4 -96 0 -102Z');
 const glow=ramp(-11,0,11,0,'#1264ff00','#218fff58','#7ce9ffc0','#218fff58','#1264ff00');
 g.save();g.clip(emission);g.fillStyle=glow;g.fillRect(-11,-103,22,103);g.restore();
 const conductor=ramp(0,-102,0,-77,'#ffc98100','#ffdb98','#8eefff','#f4ffff');
 const connection=new Path2D('M0 -101V0');
 g.strokeStyle=conductor;g.lineWidth=1.55+flare*.9;g.stroke(connection);
 halo(0,-97,8,'#ffb64a',.26);
 halo(0,-93,9,'#59ceff',.19);
 for(let i=0;i<26;i++){
  const f=(i*.618+t*.15+flare*.1)%1;
  g.globalAlpha=sin(PI*f)*.85;
  const x=sin(i*44+t*.48)*(3+(1-f)*16);
  star(x,-94*f,.6+(i%5)*.22,'#aafaff');
 }
 g.globalAlpha=1;halo(0,0,27,'#1eeaff',.56+.32*flare);
 oval(0,0,8,2.6,'#e2ffff');
});
 return {activateOrrery:now=>orreryTurns.push(now)};
}

export function registerObservatoryProjector({registerArt,getContext,setContext,lookup,
 chart,cyan,halo,path,ramp,star}) {
 const $=lookup,{sin,cos}=Math;
 let g;
 const enter=context=>{g=context;};
 const art=bindDrawRegistration(registerArt,4,getContext,enter);
// One transform in the editor, two depth planes during play.
const glass=document.createElement('canvas');
glass.width=304;glass.height=240;glass.setAttribute('aria-hidden','true');
const glassPen=glass.getContext('2d');
art('star-projector','Star projector',[663,232,152,120],[865,253,180,148],(t,a)=>{
 // Keep the transparent chart in its original depth plane.
 const reveal=Math.exp(-a*.9);
 halo(954,316,35,'#56ebff',.08+.28*reveal);
 const base=g;
 g=glassPen;setContext(g);g.setTransform(1,0,0,1,0,0);g.clearRect(0,0,304,240);
 g.save();g.setTransform(base.getTransform());g.globalAlpha=.48+.52*reveal;g.translate(-8,1.4*sin(t)-5*Math.exp(-a));
 g.fillStyle=ramp(0,270,0,327,'#32bdff4f','#1465c788','#285fb15e');
 g.fillRect(906,272,114,54);
 g.globalCompositeOperation='lighter';
 g.drawImage(chart,906,272);
 path('#7bffff70',.65,906,274+(t*7)%50,1020,274+(t*7)%50);
 for(let i=0;i<3;i++)star(924+i*34+9*cos(t+i),300+10*sin(t+i),1.6,cyan);
 g.restore();g=base;setContext(g);
});
const projector=$('layered-star-projector');
projector.after(glass);
function syncGlass(){
 glass.style.cssText=projector.style.cssText;
 glass.style.pointerEvents='none';
 glass.hidden=projector.hidden;
}
glass.className='chart-glass';
new MutationObserver(syncGlass).observe(projector,{attributes:true,attributeFilter:['style','hidden']});syncGlass();
}

export function registerObservatoryTelescope({registerArt,getContext,contact,cut,halo,oval,path,pivot,star}) {
 const {sin,PI}=Math;
 let g;
 const enter=context=>{g=context;};
 const art=bindDrawRegistration(registerArt,4,getContext,enter);
art('brass-scope','Brass telescope',[607,177,105,135],[772,216,148,178],(t,a)=>{
 const feet=[[818,375],[847,382],[871,375]];
 g.save();g.translate(846,378);g.rotate(-.15);contact(0,1,41,8.2);g.restore();
 for(const [x,y] of feet){
  g.save();g.translate(x,y);g.rotate(-.31);g.scale(1,.48);contact(-7,1,17,5.8);g.restore();
  contact(x,y+.5,5.5,2.7);
 }
 // The four struts surround actual openings in the stand.
 cut('M826.8 347.6L843.6 342.4 843.6 346.2 827.2 350.6Z M848.6 342.4L863.8 347.6 863.8 350.4 848.6 346.2Z M827 350.2L845.2 354.4 845.2 357.8 826.8 353.2Z M848.8 354.6L864.6 350.2 864.6 353.2 848.8 357.8Z');
 cut('M836.4 313.2L840 314.4 829.4 349.2 828.2 353 820.6 372.8Q821 377.8 815.2 376L815.2 373.2 823 352.4 823.6 348.6Z M843 315L848.6 315.2 849.4 353 849.6 357.4 850 375.6Q852 382.6 846.4 383Q842.8 382.4 843.6 376.4L843.8 357 842.8 352.2Z M850 314.6L854.4 314 866.6 348 867.6 352.4 874.4 371.4Q875.6 376.8 869.8 376L867.6 374.4 861.6 353.6 860.6 349.8Z');
 cut('M837.6 294.2L849 287Q853.2 289 852.6 296.4L850.2 299.8 851.6 304.8Q856.8 306 854.8 313.2Q847.2 317 835.2 313Q832.2 307 839.8 305.2L840.8 299.8Z');
 for(const [x,y] of feet){
  oval(x,y+.1,3.25,1.45,'#402b36','#2c222f',.4);
  oval(x,y-.5,2.95,1.05,'#9c735b');
  path('#c49a7170',.58,x-2.3,y-.9,x+.7,y-1.15);
 }
 const focus=sin(PI*Math.min(1,a/3.3));
 pivot(845,293,-.34*focus*focus+.004*sin(t*.53),()=>{
  cut('M799.8 300L809.8 294 812 291 814.4 290.2 816.8 285.2 820.6 281.6 823 281.4 828.8 278 831.6 274.6 842.6 269.2 847.8 265.2 852.6 262.8 856.8 262.2 867 255.4Q869 247.8 875.4 248C886.4 249 895.2 269.2 886.2 275.2L882 278 879.6 276.2 866.2 283 862 283.4 858.6 286 853.4 287.8 839.2 294.6 835.6 294.2 829.8 296.8 824.6 297.2 818.6 300.2 810.4 301 802.4 304.4Z');
  halo(884,259,12,'#b2ddff',.15+.13*focus);
  star(885,257,.7+2.9*focus,'#e7f7ff');
 });
});
 }
