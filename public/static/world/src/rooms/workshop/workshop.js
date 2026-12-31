import {createAuthoredEffectController} from '../../engine/render/authored-effect-controller.js';
import {notifyVisualPaint} from '../../engine/render/visual-paint-signal.js';
import {runtimeOptions} from '../../app/runtime-options.js';
import {canvas2D} from "../../engine/render/canvas-context.js";
import {paintWorkshopLining,paintWorkshopMat} from './workshop-static-art.js';
import {registerWorkshopPrinter} from './workshop-printer-view.js';
import { bindDrawRegistration } from "../../engine/render/room-drawing.js";

// Workshop artwork and its real-time print job. The compositor still controls
// paint scheduling and registration order; the workshop owns its own state.
export function registerWorkshop({registerSprite, registerAddition, getContext, setContext, requestRepaint,
 accents, motion, reduce, lookup, contact, halo, oval, path, ramp, pivot}) {
 const {sin,cos,PI}=Math,tau=2*PI;
 let g;
 const enter=context=>{g=context;};
 const sprite=bindDrawRegistration(registerSprite,3,getContext,enter);
 const addition=bindDrawRegistration(registerAddition,5,getContext,enter);
// Workshop parts use coordinates relative to the reference's lower-right crop.
// Keep the masks separate so a moving part never carries wall or floor pixels.
function labPart(id,label,box,rect,outline,animate,prepare){
 const [x,y,w,h]=rect;
 let part,source,last,controller;
 const split=animate&&typeof animate==='object';
 const diagnostic=split&&runtimeOptions.measure==='workshop-bodies';
 const effectRoute=split&&runtimeOptions.surface==='offline-static-effects';
 // Same painter order for the normal route; the presentation owner can
 // switch a split source only after its offline body and foreground art
 // are ready. No new draw loop, frame clock or per-frame PNG encoding.
 const render=(phase,now,age,capture=false)=>{
  g.save();g.scale(box[2]/w,box[3]/h);g.translate(-x,-y);
  const paint=()=>g.drawImage(part,x,y);
  try{
   if(split){if(phase!=='effect')animate.body(now,age,paint);if(phase!=='body')animate.effect(now,age,paint,{capture});}
   else if(animate)animate(now,age,paint);else paint();
  }finally{g.restore();}
 };
 function repaintFrame(target,phase){
  if(!last)throw Error('Workshop source frame unavailable');
  const previous=g,previousContext=getContext(),ctx=canvas2D(target);
  ctx.save();ctx.resetTransform();ctx.clearRect(0,0,target.width,target.height);
  ctx.setTransform(last.matrix);ctx.lineJoin='round';ctx.lineCap='round';g=ctx;setContext(ctx);
  try{render(phase,last.time,last.age,true);}
  finally{ctx.restore();g=previous;setContext(previousContext);}
 }
 function attach(){
  source=lookup('layered-'+id);
  if(diagnostic)source.workshopSplitCapture=()=>{
   const layer=phase=>{const out=document.createElement('canvas');out.width=source.width;out.height=source.height;repaintFrame(out,phase);return out.toDataURL('image/png');};
   return {body:layer('body'),effect:layer('effect'),time:last.time,age:last.age};
  };
  if(effectRoute){
   controller=createAuthoredEffectController({source,repaint:phase=>repaintFrame(source,phase),createCanvas:()=>document.createElement('canvas'),
    context:canvas=>canvas2D(canvas,{willReadFrequently:true}),notify:notifyVisualPaint,onFailure:error=>source.dispatchEvent(new CustomEvent('workshop-effect-failure',{detail:String(error)}))});
   source.workshopEffectController=controller;
  }
 }
 sprite(id,label,box,(t,a)=>{
  if(!accents.naturalWidth)return;
  if(!part){
   part=document.createElement('canvas');part.width=w;part.height=h;
   const c=canvas2D(part);
   c.translate(-x,-y);c.clip(new Path2D(outline),'evenodd');
   c.filter='saturate(83%) brightness(102%)';
   c.drawImage(accents,-880,-630);c.filter='none';
   if(prepare)prepare(c);
  }

  if(diagnostic||effectRoute){if(!source)attach();last={matrix:g.getTransform(),time:t,age:a};}
  render(controller?.phase()??'both',t,a);controller?.painted();
 });
}
sprite('lab-lining','Workshop • slate brickwork',[680,510,510,177],
 ()=>paintWorkshopLining(g,{accents,contact,halo,path,ramp}));
let workshopMat;
sprite('lab-mat','Workshop • woven floor rug',[761,632,285,96],()=>{
 if(!workshopMat){
  workshopMat=document.createElement('canvas');workshopMat.width=570;workshopMat.height=192;
  const previous=g;g=canvas2D(workshopMat);setContext(g);g.scale(2,2);
  g.lineCap=g.lineJoin='round';
  try{paintWorkshopMat(g,{path,ramp})}finally{g=previous;setContext(g)}
 }
 g.drawImage(workshopMat,0,0,285,96);
});
labPart('server-rack','Workshop • twin servers',[715,541,98,126],[19,29,124,168],
 'M41 90L62 71 86 76 87 180 59 193 42 188Z M80 48L108 35 135 40 135 160 101 176 87 171 87 76 80 74Z',
 {body:(t,a,paint)=>{
  // Two separate bases meet the stone at different depths.
  contact(64,188,28,8);contact(112,169,30,8);paint();
 },effect:(t,a)=>{
  for(let i=0;i<12;i++){
   const x=i%2?67+(i%3)*5:110+(i%3)*6,y=(i%2?99:70)+Math.floor(i/2)*13-(x-(i%2?64:106))*.36;
   halo(x,y,3.2,'#68e7df',.11+.11*sin(t*2+i*5)+.25*Math.exp(-a));
  }
 }},c=>{
  function casing(d,fill,stroke,width=1){
   const shape=new Path2D(d);c.fillStyle=fill;c.fill(shape);
   if(stroke){c.strokeStyle=stroke;c.lineWidth=width;c.stroke(shape)}
  }
  const steel=c.createLinearGradient(42,0,62,0);
  steel.addColorStop(0,'#191725');steel.addColorStop(.8,'#323448');steel.addColorStop(1,'#464057');
  c.fillStyle=steel;c.fillRect(41,92,18,98);
  // Fabricated steel, not a black rectangle: grille, cover seam and worn lip.
  casing('M43 98L57 101V177L43 174Z','#2b2b3e','#1b1a2b',.85);
  c.strokeStyle='#6355657f';c.lineWidth=.73;
  c.stroke(new Path2D('M44 99L56 102V172'));
  for(let y=103;y<173;y+=3){
   c.fillStyle=y%2?'#25233435':'#ab959917';
   c.fillRect(44,y,12,.61);
  }
  casing('M42 182L60 189 85 177 85 181 59 193 42 188Z','#272436','#151523');
  casing('M88 166L102 171 134 156 134 161 101 175 88 171Z','#333044','#181825');
  c.strokeStyle='#a08b8c79';c.lineWidth=.65;
  for(const d of ['M43 181L59 188 85 176','M89 164L102 170 133 155','M61 77L84 80','M108 42L133 44'])c.stroke(new Path2D(d));
  c.strokeStyle='#211d2c';c.lineWidth=1;
  for(let row=0;row<7;row++)c.stroke(new Path2D(`M45 ${112+row*3}l9 3`));
  for(const [x,y] of [[57,187],[77,180],[100,170],[129,158]]){
   c.fillStyle='#b79a88';c.fillRect(x,y,1.55,.84);
  }
 });
labPart('lab-shelf','Workshop • amber cell rack',[804,540,62,68],[130,15,79,89],
 'M135 37L141 29 155 22 173 26 180 24 198 33 202 47 197 61 199 69 194 91 188 95 183 90 147 83 145 73 141 84 138 72 140 60 134 51 139 45Z',
 {body:(t,a,paint)=>{
  // Small angled brackets anchor the cell rack to the same slate wall.
  path('#201c26',3.5,151,78,151,91,158,83);
  path('#775a4c',1.15,151,83,151,90,156,84);
  path('#201c26',3.2,188,88,188,101,194,94);
  path('#846357',1.15,188,93,188,100,193,95);
  paint();
 },effect:(t,a)=>halo(171,55,32,'#ff9b46',.17+.27*Math.exp(-a))});
labPart('lab-vials','Workshop • plant cabinet',[807,587,55,76],[132,86,68,95],
 'M135 115L148 110 148 95 153 87 162 91 161 109 168 110 167 99 175 90 184 98 182 108 198 113 198 120 194 122 194 158 170 170 139 162 139 121 135 120Z');
// Glints are impulses, not a reset of the running simulation. Ease a touch
// response in as well as out, so an object does not flash white on click.
function labPulse(a,duration){
 if(a<=0||a>=duration)return 0;
 return sin(PI*a/duration)**2;
}
const labDisplayGlass=new Path2D('M216 33L304 51V117L216 98Z');
labPart('lab-displays','Workshop • robot blueprint',[863,543,93,86],[203,22,115,111],
 'M212 28L308 48 308 123 212 101Z',
 {body:(t,a,paint)=>paint(),effect:(t,a)=>{
  const phase=t*.16%1,y=39+phase*54;
  g.save();g.clip(labDisplayGlass);
  g.globalAlpha=sin(PI*phase)**2;
  path('#69eaff54',.85,218,y,301,y+18);
  g.globalAlpha=1;
  halo(259,74,37,'#4acdc7',.10+.21*labPulse(a,1.35));g.restore();
 }},c=>{
  // Recessed matte bezel and mounting screws; the existing blueprint stays legible.
  c.strokeStyle='#202231';c.lineWidth=3;
  c.stroke(new Path2D('M213 29L307 49V122L213 100Z'));
  c.strokeStyle='#97969d';c.lineWidth=.64;
  c.stroke(new Path2D('M213 29L307 49M213 29V100'));
  c.fillStyle='#b99779';
  for(const [x,y] of [[213,32],[303,51],[213,98],[303,119]])c.fillRect(x,y,1.25,1.25);
 });
labPart('lab-scope','Workshop • telemetry',[949,576,31,46],[308,69,40,58],
 'M311 72L345 79 345 124 311 116Z',
 {body:(t,a,paint)=>paint(),effect:(t,a)=>{
  // The sweep keeps its phase; touching the gauge just gives the mounted
  // needle a small kick before it settles back to the measured position.
  const q=t*.5+.76*labPulse(a,1.25),x=327+8.6*cos(q),y=98+11*sin(q)+1.9*cos(q);
  path('#23495c',1.55,327,98,x,y);
  path('#93faffae',.77,327,98,x,y);
  oval(327,98,1.1,1.1,'#cbffff');
 }});
const {togglePrinterStatus}=registerWorkshopPrinter({labPart,getContext,lookup,motion,reduce,requestRepaint,halo,oval,path,ramp});
labPart('lab-bin','Workshop • parts bin',[1034,636,22,42],[418,160,28,54],
 'M421 168L432 163 442 168 442 206 432 211 421 207Z',
 (t,a,paint)=>{contact(431.5,210,12,3);paint()},c=>{
  // Inset drawer pulls identify these as parts bins rather than a painted tower.
  for(const y of [176,187,198]){
   c.strokeStyle='#292436';c.lineWidth=2.4;c.stroke(new Path2D(`M424 ${y}l5 2`));
   c.strokeStyle='#dfa785';c.lineWidth=.7;c.stroke(new Path2D(`M424 ${y-.65}l5 2`));
  }
 });
sprite('lab-shadow','Workshop • table shadow',[808,643,210,76],()=>{
 // Cast shadow fades across the rug, feet get tighter contact separately.
 g.save();g.translate(98,42);g.rotate(.105);g.scale(1,.26);
 const shadow=g.createRadialGradient(0,0,27,0,0,91);
 shadow.addColorStop(0,'#1d152a85');shadow.addColorStop(.65,'#1d152a54');shadow.addColorStop(1,'#1d152a00');
 oval(0,0,91,91,shadow);g.restore();
 for(const [x,y,w] of [[40,44,12],[130,64,14],[176,46,10]])oval(x,y,w,3.1,'#1e152a85');
});
// All bench pieces share one projection. Repair the timber under the moving dog.
function benchPart(id,label,rect,d,animate,prepare){
 const [x,y,w,h]=rect;
 labPart(id,label,[700+x*.8,523+y*.75,w*.8,h*.75],rect,d,animate,prepare);
}
benchPart('lab-drawers','Workshop • tool drawers',[184,182,161,61],
 'M191 192L205 185 238 193 238 218 222 225 191 217Z M235 205L253 197 290 205 290 226 267 237 235 231Z M300 206L323 195 342 200 342 220 317 232 301 229Z');
benchPart('lab-bench','Workshop • oak workbench',[165,141,203,109],
 'M171 168L231 146 309 156 359 169 360 177 353 181 353 216 346 220 341 218 341 186 301 204 301 238 295 243 288 240 288 205 189 181 189 212 183 216 177 214 177 178 171 176Z',
 {body:(t,a,paint)=>paint(),effect:(t,a)=>{if(a<1.4)halo(270,178,22,'#ffb55c',.25*sin(PI*a/1.4))}},
 c=>{
  const top=new Path2D('M172 168L231 146 309 156 358 169 295 198Z');
  const fascia=new Path2D('M172 168L294 198 358 169V177L296 205 172 176Z');
  c.save();c.clip(fascia);
  const trim=c.createLinearGradient(168,174,353,190);
  trim.addColorStop(0,'#72442f');trim.addColorStop(.36,'#a26643');
  trim.addColorStop(.68,'#624138');trim.addColorStop(1,'#8c5737');
  c.fillStyle=trim;c.fill(fascia);
  c.strokeStyle='#c4996857';c.lineWidth=.68;
  for(const d of ['M173 171L294 201 356 173','M176 174L290 202','M299 203L354 177'])c.stroke(new Path2D(d));
  c.restore();
  const pt=(u,v)=>[172+123*u+59*v+5*u*v,168+30*u-22*v-7*u*v];
  const curve=(v,bend=0)=>{
   const [x,y]=pt(0,v),[a,b]=pt(.33,v+bend),[d,e]=pt(.67,v-bend),[u,w]=pt(1,v);
   c.beginPath();c.moveTo(x,y);c.bezierCurveTo(a,b,d,e,u,w);
  };
  c.save();c.clip(top);
  const oak=c.createLinearGradient(182,155,307,194);
  oak.addColorStop(0,'#b77b50');oak.addColorStop(.41,'#c9945d');
  oak.addColorStop(.72,'#bb8557');oak.addColorStop(1,'#ce9e6c');
  c.fillStyle=oak;c.fill(top);
  // End-grain edges are sawn along planks in the table plane.
  for(const [v,lift] of [[.22,.011],[.51,-.01],[.77,.015]]){
   curve(v,lift);c.strokeStyle='#70483263';c.lineWidth=.86;c.stroke();
   curve(v+.021,lift);c.strokeStyle='#f0cc9957';c.lineWidth=.54;c.stroke();
  }
  for(let i=0;i<212;i++){
   const u=(i*401%985)/985,v=(i*357%991)/991;
   const [x,y]=pt(u,v),[k,l]=pt(Math.min(1,u+.021+(i%13)*.004),v+.01*sin(i));
   c.beginPath();c.moveTo(x,y);c.quadraticCurveTo((k+x)/2,(l+y)/2+.4*sin(i*4),k,l);
   c.strokeStyle=i%4?'#76482b31':'#ffe6ba55';c.lineWidth=i%7===0?.72:.37;c.stroke();
  }
  // Hand-polished front edge. The cool back wall and amber task lamp have
  // separate footprints on the work surface; neither recolors the room.
  c.strokeStyle='#f4ca8d';c.lineWidth=1.35;c.stroke(top);
  const pool=c.createRadialGradient(222,169,0,222,170,50);
  pool.addColorStop(0,'#ffdc9c9e');pool.addColorStop(.47,'#ffd7944c');pool.addColorStop(1,'#f6bd7300');
  c.fillStyle=pool;c.fill(top);
  const blue=c.createRadialGradient(317,156,0,317,156,44);
  blue.addColorStop(0,'#83c0e447');blue.addColorStop(1,'#77b7db00');
  c.fillStyle=blue;c.fill(top);
  for(const [u,v] of [[.06,.13],[.94,.13],[.90,.88]]){
   const [x,y]=pt(u,v);
   c.fillStyle='#664338';c.fillRect(x-.85,y-.6,1.8,1.28);
   c.fillStyle='#e1b583';c.fillRect(x-.6,y-.65,1.11,.51);
  }
  c.restore();
  // Stitched edge, grounding pad, and lower-right seam define the service zone.
  const pad=new Path2D('M274 184L317 166 343 173 300 192Z');
  c.fillStyle='#273639';c.fill(new Path2D('M272 184L317 165 345 173 300 194Z'));
  c.save();c.clip(pad);
  const mat=c.createLinearGradient(297,167,312,191);
  mat.addColorStop(0,'#50696b');mat.addColorStop(1,'#365153');
  c.fillStyle=mat;c.fill(pad);
  c.strokeStyle='#73817c9e';c.lineWidth=.65;c.stroke(new Path2D('M277 184L317 168 338 174 300 190Z'));
  c.strokeStyle='#253f436d';c.stroke(new Path2D('M285 187L328 171M294 189L337 173'));
  for(let i=0;i<65;i++){
   c.fillStyle=i%3?'#263d4035':'#9cbdb135';c.fillRect(274+(i*23)%69,167+(i*11)%26,.85,.45);
  }
  c.restore();
 });
benchPart('lab-tools','Workshop • task lamp and instruments',[175,110,169,88],
 'M193 151L212 153 212 167 202 170 193 167Z M256 181L264 176 268 178 260 183Z M277 178L294 171 312 175 312 184 295 191 277 187Z M308 168V146L318 141 319 134 322 133 323 142 334 145 334 169 324 174Z M321 184L326 180 329 181 326 185Z',
 {body:(t,a,paint)=>{
  contact(189,164,14,3);
  oval(290,185,13,2.9,'#29303370');oval(324,172,9.5,3.2,'#34282d69');
  paint();
  // Feet and hinge are aligned to the same projected oak as the dog.
  oval(191,162,9,3.9,'#4b2931','#311c27',1);
  oval(191,161,8,2.5,ramp(185,159,196,162,'#a7613c','#f0b571','#8a4835'),'#57302b',.85);
  path('#422435',3.4,190,160,185,136,199,125);
  path('#c48659',1.6,190,159,185,136,199,125);
  oval(185,136,1.95,1.95,'#dcaa6c','#583033',.65);
  oval(198.8,125.1,2.6,2.1,'#e5ab67','#5d3435',.8);
  const shade=new Path2D('M197 126Q200 120 206 123L216 129Q217 132 212 136L207 139Q205 139 201 136L195 131Q194 128 197 126Z');
  g.fillStyle=ramp(200,123,209,137,'#b78356','#e6af71','#784938');g.fill(shade);
  g.strokeStyle='#4e2e31';g.lineWidth=.9;g.stroke(shade);
  const lip=new Path2D('M206 137Q206 133 216 129Q217 132 212 136Q208 139 206 137Z');
  g.fillStyle=ramp(212,130,208,137,'#e4b374','#fff0b7','#ffda8f');g.fill(lip);
  g.strokeStyle='#b98552';g.lineWidth=.56;g.stroke(lip);
  path('#ffe4a8',.72,199,125,204,124,211,128);
 },effect:(t,a)=>{
  halo(212,135,8,'#ffc874',.24+.13*labPulse(a,.95));
  halo(324,156,6,'#3ce6ff',.32+.11*sin(t*2)+.22*labPulse(a,1.16));
 }});
labPart('lab-ivy','Workshop • hanging fern',[1077,580,26,57],[451,61,40,89],
 'M454 72L466 65 477 63 489 66 483 73 489 80 481 82 487 91 481 92 486 105 479 101 481 113 477 114 480 126 474 120 469 131 466 119 461 141 456 136 458 118 453 121 456 109 451 104 456 96 452 89 459 83Z',
 (t,a,paint)=>pivot(469,67,.017*sin(t*.8)+.09*sin(a*5)*Math.exp(-a),paint));
// Keep the same projection and axle but leave space for rotated teeth.
const labWheelScale=[62/90,83/108];
labPart('lab-gear','Workshop • copper flywheel',
 [1091-4*labWheelScale[0],550-6*labWheelScale[1],98*labWheelScale[0],119*labWheelScale[1]],[484,23,98,119],
 'M496 88L504 85 504 78 497 75 497 66 507 65 510 59 504 51 512 45 519 51 526 47 526 37 538 35 538 45 544 45 549 38 558 41 555 49 560 55 567 53 571 61 565 66 565 74 573 76 572 85 564 87 561 95 566 103 559 111 553 105 546 111 546 123 536 128 533 117 527 117 523 130 514 129 515 116 510 111 503 119 497 113 503 102 502 97 495 98Z',
 {body:(t,a,paint)=>{
  oval(531,86,36,45,'#1c121ec7');
  oval(534,82,28,35,'#332734','#624b4a',1.4);
  path('#a07b5d',1,526,50,536,48,549,55);
  for(const [x,y] of [[531,48],[553,66],[547,106],[522,112],[509,86]])oval(x,y,1.6,1.85,'#b79472','#30252d',.7);
 },effect:(t,a,paint)=>{
  g.save();g.translate(534,82);g.transform(.8,-.25,0,1,0,0);
  g.rotate(tau*(.5-.5*cos(PI*Math.min(1,a/2.25))));
  g.transform(1.25,.3125,0,1,0,0);g.translate(-534,-82);paint();g.restore();
 }});
labPart('lab-planter','Workshop • side planter',[1074,606,49,56],[454,126,65,66],
 'M457 148L466 140 480 145 474 135 480 131 492 138 494 134 506 131 514 135 503 139 498 148 509 143 516 149 505 148 496 156 500 164 497 169 496 183 489 187 476 187 471 181 470 169 466 162 472 158 466 149Z');
addition('lab-puppy','Workshop robot dog',[867.2,609.25,64,48.75],[1089,745,80,65],
 'M1094 769L1101 759L1103 753L1109 751L1112 754L1120 751L1125 756Q1142 751 1152 758Q1160 748 1165 759L1162 761L1158 757L1155 761L1159 771L1158 778L1164 792L1162 798L1156 798L1151 784L1146 784L1142 792L1136 791L1137 782L1132 783L1128 803L1123 808L1118 805L1121 781L1115 780L1106 801L1098 802L1097 797L1106 780Q1092 781 1094 769Z',
 (t,a,w,h)=>{
  // One clear motion: anticipation, hop, then a soft, foot-planted landing.
  // All three envelopes start/end at rest, even at a deferred paint.
  const jump=Math.max(0,Math.min(1,(a-.15)/.56));
  const hop=16*jump*jump*(1-jump)*(1-jump);
  const tuck=labPulse(a,.15),land=labPulse(a-.71,.20);
  const compression=tuck*.05+land*.065;
  g.save();
  g.globalAlpha=1-.42*hop;
  oval(32,38.5,24+hop*1.1,4.1+.6*hop,'#54322d52');
  g.globalAlpha=(1-hop)**3;
  for(const [x,y,w] of [[9.7,41.8,4.6],[27,46.2,5.3],[41.1,34.8,3.6],[55.3,39.4,3.9]])
   oval(x,y,w+.7*land,1.25+.25*land,'#41273178');
  g.restore();
  g.translate(32,45-8.4*hop);g.rotate(.058*hop*cos(PI*jump));
  g.scale(1+compression*.38,1-compression+.011*sin(2.8*t));g.translate(-32,-45);
 });
 return {togglePrinterStatus};
}
