import { createPrinterJob } from "./printer.js";
import { bindDrawRegistration } from "../../engine/render/room-drawing.js";

// Workshop artwork and its real-time print job. The compositor still controls
// paint scheduling and registration order; the workshop owns its own state.
export function registerWorkshop({registerSprite, registerAddition, getContext, setContext, requestRepaint,
 accents, motion, reduce, lookup, contact, halo, oval, path, ramp, pivot}) {
 const {sin,cos,PI}=Math,tau=2*PI;
 const $=lookup,paths=new Map();
 let g;
 const enter=context=>{g=context;};
 const sprite=bindDrawRegistration(registerSprite,3,getContext,enter);
 const addition=bindDrawRegistration(registerAddition,5,getContext,enter);
// Workshop parts use coordinates relative to the reference's lower-right crop.
// Keep the masks separate so a moving part never carries wall or floor pixels.
function labPart(id,label,box,rect,outline,animate,prepare){
 const [x,y,w,h]=rect;
 let part;
 sprite(id,label,box,(t,a)=>{
  if(!accents.naturalWidth)return;
  if(!part){
   part=document.createElement('canvas');part.width=w;part.height=h;
   const c=part.getContext('2d');
   c.translate(-x,-y);c.clip(new Path2D(outline),'evenodd');
   c.filter='saturate(83%) brightness(102%)';
   c.drawImage(accents,-880,-630);c.filter='none';
   if(prepare)prepare(c);
  }
  g.save();g.scale(box[2]/w,box[3]/h);g.translate(-x,-y);
  const paint=()=>g.drawImage(part,x,y);
  if(animate)animate(t,a,paint);else paint();
  g.restore();
 });
}
sprite('lab-lining','Workshop • slate brickwork',[680,510,510,177],()=>{
 g.translate(-680,-510);
 // Slate is laid and lit in wall space. Keep the dividing corner dark,
 // the sawn ridges a little uneven, and the amber light local to the cell rack.
 function brick(d,x,y,slope,width){
  g.save();g.clip(new Path2D(d));g.translate(x,y);g.transform(1,slope,0,1,0,0);
  g.fillStyle='#221e2d';g.fillRect(0,0,width,170);
  for(let j=0;j<12;j++)for(let i=-1;i*32<width;i++){
   const seed=(i*79+j*43+917)%59;
   const l=i*32+(j%2)*15.7+(seed%5-2)*.43,h=j*14+(seed%3-1)*.4,w=30.7;
   const slab=new Path2D(`M${l+1.6} ${h+.65}L${l+w-2.7} ${h+.18}L${l+w} ${h+1.55}L${l+w-.32} ${h+11.9}L${l+w-2.1} ${h+13.2}L${l+1.4} ${h+12.85}L${l+.3} ${h+11.45}L${l+.45} ${h+2}Z`);
   g.fillStyle=j%3===0?ramp(l,h,l+3,h+13,'#575061','#454051','#353041'):
    seed%3===0?ramp(l,h,l+3,h+13,'#534b53','#403b48','#332e3b'):
    ramp(l,h,l+3,h+13,'#4b485a','#38384a','#2c293a');
   g.fill(slab);
   path('#a6929d38',.65,l+2.2,h+1.25,l+9,h+1,l+19,h+.86,l+w-2.8,h+1.03);
   g.save();g.clip(slab);
   for(let k=0;k<19;k++){
    const q=l+1+(seed+k*47)%280/10,r=h+.8+(seed*3+k*29)%111/10;
    g.fillStyle=k%3?'#27283b35':'#beaba020';
    g.fillRect(q,r,.6+k%8*.28,.47+k%3*.25);
   }
   path('#23233534',.65,l+7,h+9.6,l+12,h+8.9,l+21,h+9.5);
   g.restore();
  }
  g.fillStyle=ramp(0,0,0,28,'#151021ed','#1915267a','#21182a00');g.fillRect(0,0,width,28);
  g.restore();
 }
 brick('M687 648L777 537 798 530V619L687 665Z',685,575,-.404,115);
 brick('M798 530L1055 591V677L798 619Z',797,529,.239,260);
 brick('M1078 584L1150 549V630L1078 665Z',1077,584,-.485,76);
 for(const [x,y,u,v] of [[692,660,798,617],[798,617,1054,674],[1079,661,1149,628]]){
  path('#211624',6,x,y,u,v);path('#745052',1.4,x,y-3,u,v-3);
 }
 const conduit=[799,542,851,554,860,551,1035,592,1041,597,1041,618];
 path('#1c1526',4, ...conduit);
 path('#71514a',1.5,...conduit);
 path('#bc89603b',.75,800,541,851,553,860,550,1036,592);
 for(const [x,y] of [[823,547],[973,578],[1020,588]]){
  path('#39303e',4,x,y-2,x-1,y+2);path('#b78461',1.2,x,y-2,x-1,y+2);
 }
 // Screen leads share the copper conduit and meet the tabletop below.
 path('#161623',3,938,596,938,616,945,623,945,633);
 path('#715952',.8,937,598,937,617,944,624,944,633);
 for(const [x,y] of [[938,613],[945,628]]){
  path('#241d2a',2.75,x-2,y,x+2,y+.7);path('#af8765',.8,x-2,y-.6,x+2,y+.1);
 }
 // The blueprint and cell rack reflect off the stone, not the workshop air.
 g.save();g.clip(new Path2D('M798 530L1055 591V677L798 619Z'));
 halo(901,590,54,'#3478c7',.24);halo(824,572,44,'#f39855',.30);
 halo(848,619,36,'#f4ac68',.23);
 g.fillStyle=ramp(799,0,814,0,'#171526ac','#20182a00');g.fillRect(798,535,16,96);
 g.restore();
 // A small copper pot and fern are restored from the workroom concept.
 // The foot sits on the back apron: the rack and the mailbox layer in
 // front of it, and the stair fascia protects the leaves at the top.
 if(accents.naturalWidth){
  contact(727,654,13,3.8);
  g.save();g.translate(705.7,558.8);g.scale(.69,.53);
  const leaf=new Path2D('M8 143Q17 139 25 140Q23 133 17 131Q24 129 29 135L31 123 34 118 36 111 42 108 37 114 35 121 37 126 39 120 43 117 51 118 44 120 40 125 37 133 42 132Q50 128 58 134Q52 134 45 136L41 139Q49 139 55 148L57 153 50 148 43 146 39 146 35 151 34 158 40 154 45 155 49 160 46 162 44 171 39 176 26 179 20 175 16 166 13 162 13 158 19 154 23 154 26 157 27 151 25 145 21 143 17 146 11 148 4 149Z');
  g.clip(leaf);
  g.filter='saturate(.76) brightness(.84)';
  g.drawImage(accents,-880,-630);
  g.restore();
 }

});
function paintWorkshopMat(){
 const rim=new Path2D('M9 42L96 2 280 41 190 89Z');
 // The bound edge sits on the tile rather than reading as a raised panel.
 path('#24182730',4,10,44,191,93,279,44);
 g.fillStyle='#231727';g.fill(new Path2D('M8 44L96 3 281 42 191 92Z'));
 g.save();g.clip(rim);
 g.fillStyle=ramp(60,12,99,92,'#241e39','#493453','#583b51','#35283f');g.fill(rim);
 // Weave and embroidery are painted once in the floor plane, not in screen space.
 const project=(u,v)=>[9+87*v+181*u+3*u*v,42-40*v+47*u-8*u*v];
 const stitch=(color,width,points)=>path(color,width,...points.flatMap(([u,v])=>project(u,v)));
 for(const [offset,step,color] of [[0,3,'#1c152e40'],[1,3,'#e5a28f22'],[2,3,'#e5a28f22']]){
  g.strokeStyle=color;g.lineWidth=.5;g.beginPath();
  for(let i=offset;i<1700;i+=step){
   const u=(i*151%1709)/1709,v=(i*541%1699)/1699;
   g.moveTo(...project(u,v));g.lineTo(...project(u+.008+i%4*.004,v));
  }
  g.stroke();
 }
 for(const [inset,color,width] of [[.045,'#bd7858',1.6],[.078,'#e8bc77',.9],[.112,'#8f5969',.65]]){
  const v=inset*1.57;
  stitch(color,width,[[inset,v],[1-inset,v],[1-inset,1-v],[inset,1-v],[inset,v]]);
 }
 for(let k=0;k<4;k++){
  const u=k===0||k===3?.155:.845,v=k<2?.23:.77;
  const sign=k===0||k===3?1:-1,side=k<2?1:-1;
  for(const [reach,c] of [[.109,'#d5a06a'],[.075,'#a4656a']])
   stitch(c,.75,[[u,v+side*reach],[u+sign*reach*.65,v+side*reach],[u+sign*reach*.65,v],[u+sign*reach,v],[u+sign*reach,v-side*reach*.5]]);
  stitch('#e9bb7c',.65,[[u-.014,v],[u,v-.041],[u+.014,v],[u,v+.041],[u-.014,v]]);
 }
 for(const [u,v] of [[.34,.34],[.53,.47],[.72,.60]]){
  stitch('#b886752e',.9,[[u-.10,v],[u,v-.18],[u+.10,v],[u,v+.18],[u-.10,v]]);
 }
 g.restore();
 // The fringe threads follow the side edge and pick up the warm apron light.
 g.strokeStyle='#695062';g.lineWidth=.9;g.stroke(rim);
 for(let i=2;i<57;i++){
  const u=i/59,[x,y]=project(u,0),len=.9+(i*19%6)*.31;
  path(i%4===0?'#b7846d92':'#4e3a4cb9',.53,x,y,x-.12*len,y+len);
 }
}
let workshopMat;
sprite('lab-mat','Workshop • woven floor rug',[761,632,285,96],()=>{
 if(!workshopMat){
  workshopMat=document.createElement('canvas');workshopMat.width=570;workshopMat.height=192;
  const previous=g;g=workshopMat.getContext('2d');setContext(g);g.scale(2,2);
  g.lineCap=g.lineJoin='round';
  try{paintWorkshopMat()}finally{g=previous;setContext(g)}
 }
 g.drawImage(workshopMat,0,0,285,96);
});
labPart('server-rack','Workshop • twin servers',[715,541,98,126],[19,29,124,168],
 'M41 90L62 71 86 76 87 180 59 193 42 188Z M80 48L108 35 135 40 135 160 101 176 87 171 87 76 80 74Z',
 (t,a,paint)=>{
  // Two separate bases meet the stone at different depths.
  contact(64,188,28,8);contact(112,169,30,8);
  paint();
  for(let i=0;i<12;i++){
   const x=i%2?67+(i%3)*5:110+(i%3)*6,y=(i%2?99:70)+Math.floor(i/2)*13-(x-(i%2?64:106))*.36;
   halo(x,y,3.2,'#68e7df',.11+.11*sin(t*2+i*5)+.25*Math.exp(-a));
  }
 },c=>{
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
 (t,a,paint)=>{
  // Small angled brackets anchor the cell rack to the same slate wall.
  path('#201c26',3.5,151,78,151,91,158,83);
  path('#775a4c',1.15,151,83,151,90,156,84);
  path('#201c26',3.2,188,88,188,101,194,94);
  path('#846357',1.15,188,93,188,100,193,95);
  paint();halo(171,55,32,'#ff9b46',.17+.27*Math.exp(-a));
 });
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
 (t,a,paint)=>{
  paint();
  const phase=t*.16%1,y=39+phase*54;
  g.save();g.clip(labDisplayGlass);
  g.globalAlpha=sin(PI*phase)**2;
  path('#69eaff54',.85,218,y,301,y+18);
  g.globalAlpha=1;
  halo(259,74,37,'#4acdc7',.10+.21*labPulse(a,1.35));g.restore();
 },c=>{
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
 (t,a,paint)=>{
  paint();
  // The sweep keeps its phase; touching the gauge just gives the mounted
  // needle a small kick before it settles back to the measured position.
  const q=t*.5+.76*labPulse(a,1.25),x=327+8.6*cos(q),y=98+11*sin(q)+1.9*cos(q);
  path('#23495c',1.55,327,98,x,y);
  path('#93faffae',.77,327,98,x,y);
  oval(327,98,1.1,1.1,'#cbffff');
 });
// Miniature filament prints in the original chamber's glass aperture.
function printShape(d,fill,stroke='#1f203d',line=.8){
 if(!paths.has(d))paths.set(d,new Path2D(d));
 const p=paths.get(d);g.fillStyle=fill;g.fill(p);
 if(stroke){g.lineWidth=line;g.strokeStyle=stroke;g.stroke(p)}
}
const workshopPrints=[
 ['Robot',23,10,'#8de6df',()=>{
  printShape('M-8-15L3-18 9-14 8-5 2-2-9-5Z','#5cb8b8');
  printShape('M-8-15L2-13 9-14 3-18Z','#bcf1e6');
  printShape('M2-13L9-14 8-5 2-2Z','#3a8b9d');
  printShape('M-8-13L2-11V-6L-8-8Z','#244262');
  path('#d3fff1',1.4,-5,-10,-4.5,-9.8,-1,-9,-.5,-8.8);
  path('#a1e6d5',.9,0,-16,0,-21,3,-22);oval(3,-22,1.4,1.4,'#ffd799');
  printShape('M-8-5L2-2 7-3 6 0-1 2-9 0Z','#55969a');
 }],
 ['Rocket',26,9,'#fbd5a4',()=>{
  printShape('M-5-8Q-6-16-1-22L1-26Q8-20 7-8L6-5 0-3-5-5Z','#f6ca9f');
  printShape('M1-26Q8-20 7-8L6-5 3-5 3-17Z','#ce926d',null);
  printShape('M-3-19L1-26 5-21 6-18 1-17Z','#f08f74');
  printShape('M-5-11L-9-4V0L-4-3-1-6 2-5 7 0 8-4 6-11 4-7 0-6Z','#d86966');
  oval(.5,-14,2.7,3.3,'#385b80','#ffe5bf',.85);
 }],
 ['Koi',18,15,'#ffbc88',()=>{
  printShape('M-13-11Q-8-16-1-14Q5-14 8-9L14-14 13-8 16-5 8-5Q4 0-3-1Q-10-2-13-7Z','#f3b474');
  printShape('M-10-10L-7-14-2-14Q4-13 1-10L-4-8Z','#fcdfb5',null);
  printShape('M-6-10Q-3-14 1-14L4-10Q2-6-3-7Z','#e97d58',null);
  printShape('M-1-7L3-4 0-2-4-3Z','#f9d2a2',null);
  oval(-9,-9,.85,.85,'#312039');
  oval(-1,0,5.2,1.8,'#5d7f9b','#283758',.65);
 }],
 ['Planter',24,10,'#bae0aa',()=>{
  printShape('M-7-10L7-10 5 0 0 2-5 0Z','#e59577');
  oval(0,-10,7.7,2.8,'#645064','#ffc197',1);
  printShape('M-1-10L-5-17-10-19-10-15-4-11-2-10-3-20 1-24 4-21 2-13 6-18 10-19 9-14 3-10Z','#a2d391');
  path('#d7eda8',.85,-1,-10,1,-20);path('#6d9f86',.9,0,-10,7,-16);
 }],
 ['Gem',25,11,'#dec6ff',()=>{
  printShape('M-10-12L-4-22 1-25 8-19 11-9 5 0-5 0Z','#ad91e5');
  printShape('M1-25L4-16 8-19Z','#e5cdff',null);
  printShape('M-10-12L-5-13 4-16 1-25-4-22Z','#d2a9f2',null);
  printShape('M4-16L8-19 11-9 5 0Z','#796abe',null);
  path('#f7e1ff',1,-5,-13,4,-16,4,-4);
 }],
 ['Planet',25,13,'#b5c0ff',()=>{
  printShape('M-1.6-8H1.6L2.6-2 4 0 0 2-4 0-2.6-2Z','#7590bb');
  oval(0,-14,8,9,ramp(-6,-22,6,-6,'#b7d3ff','#7a96e7','#5568a3'),'#344575',.85);
  g.save();g.rotate(-.27);oval(3.6,-13.5,13,3.2,null,'#eec896',1.8);g.restore();
  oval(-3,-16,1.5,2.7,'#c5d9eb');
 }]
];
const printerJob=createPrinterJob({getItem:key=>localStorage.getItem(key),setItem:(key,value)=>localStorage.setItem(key,value)},workshopPrints.length);
const printerWindow=new Path2D('M352 110L404 122V157L352 146Z');
labPart('lab-core','Workshop • 3D printer',[975,577,81,105],[340,69,106,148],
 'M345 98L375 84 375 76 435 88 435 98 440 100 440 110 437 112 437 197 411 212 345 196Z',
 (t,a,paint)=>{
  paint();
  const {index,progress,remaining}=printerJob(),still=reduce.matches||!motion.checked;
  const [name,height,width,color,model]=workshopPrints[index];
  const done=progress===1,steps=height*1.4|0,layer=done?steps:Math.max(1,Math.floor(progress*steps));
  const printer=$('layered-lab-core');
  if(printer.dataset.printModel!==name){
   printer.dataset.printModel=name;
  }
  if(printer.dataset.printLayer!==String(layer))printer.dataset.printLayer=layer;
  const state=done?'complete':'printing';
  if(printer.dataset.printState!==state)printer.dataset.printState=state;
  if(!printerStatus.hidden)renderPrintStatus(name,progress,remaining);
  const label='3D printer status: '+name+(done?' finished':' printing');
  if(printer.getAttribute('aria-label')!==label)printer.setAttribute('aria-label',label);
  g.save();g.clip(printerWindow);
  g.fillStyle=ramp(352,108,400,160,'#202748','#171e3f','#384f8a');g.fillRect(351,109,55,50);
  // Rails, print bed, and cooler reflections remain behind the filament.
  path('#617ab28c',1.45,356,114,356,143);path('#7b98dba8',1,401,122,401,154);
  printShape('M356 143L379 136 402 144 396 154 369 149 356 146Z','#334967','#627da5');
  printShape('M357 143L379 136 402 144 392 151 368 148Z','#657d9d','#8998b8',.65);
  for(let i=0;i<4;i++)path('#9cb8cd42',.4,361+i*3,144+i*.8,380+i*4,138+i*1.45);
  const x=379,y=146,reveal=layer/steps*height;
  if(layer){
   g.save();g.translate(x,y);
   if(!done){
    g.beginPath();g.rect(-18,-reveal,36,reveal+4);g.clip();
   }
   model();
   g.restore();
  }
  const headX=done?397:still?x:x+width*.58*sin(t*tau*.62);
  const headY=done?126:Math.max(124,y-reveal-1.6);
  const barY=headY-3.7-(headX-356)*.13;
  path('#242e54',2.9,356,barY,401,barY+5.85);
  path('#91abc7',.9,356,barY-.45,401,barY+5.4);
  oval(headX,headY-3.3,3.2,2.15,'#272a47','#a0b6d1',.6);
  path(done?'#7696bb':color,1.35,headX,headY-3,headX,headY);
  if(!done){
   halo(headX,headY,5.2,color,.5);oval(headX,headY,.7,.62,'#fff3d1');
  }
  path('#a5b9fa20',1.2,353,111,353,146,404,154);
  g.restore();
  path('#242345',2.3,361,160,396,169);
  path('#6392c3',.7,361,160.4,396,169.4);
  if(layer){
   const dx=35*layer/steps;path(color,.75,361,160.2,361+dx,160.2+dx*9/35);
  }
  for(let j=0;j<3;j++)oval(399+j*4,187+j*.85,.9,.65,j===0?(done?'#b3efc3':'#ffba75'):'#7fd8c7');
 });
const printerControl=$('layered-lab-core');
printerControl.tabIndex=0;
printerControl.removeAttribute('aria-hidden');
printerControl.setAttribute('role','button');
printerControl.setAttribute('aria-label','3D printer status');
printerControl.setAttribute('aria-expanded','false');
printerControl.setAttribute('aria-controls','printer-status');
const printerStatus=document.createElement('output');
printerStatus.id='printer-status';printerStatus.hidden=true;
printerStatus.style.cssText='position:fixed;z-index:1040;pointer-events:none;padding:8px 11px;border:1px solid #88b6ae;border-radius:8px;background:#173142;color:#fff0cb;font:600 12px/1.3 system-ui,sans-serif;box-shadow:0 5px 18px #10152ca0;white-space:nowrap;max-width:calc(100vw - 20px)';
document.body.append(printerStatus);
let printerStatusTimer;
function renderPrintStatus(name,progress,remaining){
 const pct=Math.floor(progress*100);
 const detail=remaining===0?'finished · on the plate':Math.ceil(remaining/60_000)+' min left';
 const value=name+' · '+pct+'% · '+detail;
 if(printerStatus.value!==value)printerStatus.value=value;
}
function closePrinterStatus(){
 clearTimeout(printerStatusTimer);printerStatus.hidden=true;
 printerControl.setAttribute('aria-expanded','false');
}
function togglePrinterStatus(){
 if(!printerStatus.hidden){closePrinterStatus();return}
 const {index,progress,remaining}=printerJob();
 renderPrintStatus(workshopPrints[index][0],progress,remaining);
 printerStatus.hidden=false;
 printerControl.setAttribute('aria-expanded','true');
 const r=printerControl.getBoundingClientRect(), box=printerStatus.getBoundingClientRect();
 printerStatus.style.left=Math.max(10,Math.min(innerWidth-box.width-10,r.left+(r.width-box.width)*.5))+'px';
 printerStatus.style.top=Math.max(8,r.top-box.height-7)+'px';
 printerStatusTimer=setTimeout(closePrinterStatus,5500);
 requestRepaint();
}
printerControl.addEventListener('keydown',event=>{
 if(event.key==='Escape'){closePrinterStatus();return}
 if(event.repeat||(event.key!=='Enter'&&event.key!==' '))return;
 event.preventDefault();event.stopPropagation();togglePrinterStatus();
});
window.addEventListener('resize',closePrinterStatus,{passive:true});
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
 (t,a,paint)=>{paint();if(a<1.4)halo(270,178,22,'#ffb55c',.25*sin(PI*a/1.4))},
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
 (t,a,paint)=>{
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
  halo(212,135,8,'#ffc874',.24+.13*labPulse(a,.95));
  halo(324,156,6,'#3ce6ff',.32+.11*sin(t*2)+.22*labPulse(a,1.16));
 });
labPart('lab-ivy','Workshop • hanging fern',[1077,580,26,57],[451,61,40,89],
 'M454 72L466 65 477 63 489 66 483 73 489 80 481 82 487 91 481 92 486 105 479 101 481 113 477 114 480 126 474 120 469 131 466 119 461 141 456 136 458 118 453 121 456 109 451 104 456 96 452 89 459 83Z',
 (t,a,paint)=>pivot(469,67,.017*sin(t*.8)+.09*sin(a*5)*Math.exp(-a),paint));
// Keep the same projection and axle but leave space for rotated teeth.
const labWheelScale=[62/90,83/108];
labPart('lab-gear','Workshop • copper flywheel',
 [1091-4*labWheelScale[0],550-6*labWheelScale[1],98*labWheelScale[0],119*labWheelScale[1]],[484,23,98,119],
 'M496 88L504 85 504 78 497 75 497 66 507 65 510 59 504 51 512 45 519 51 526 47 526 37 538 35 538 45 544 45 549 38 558 41 555 49 560 55 567 53 571 61 565 66 565 74 573 76 572 85 564 87 561 95 566 103 559 111 553 105 546 111 546 123 536 128 533 117 527 117 523 130 514 129 515 116 510 111 503 119 497 113 503 102 502 97 495 98Z',
 (t,a,paint)=>{
  oval(531,86,36,45,'#1c121ec7');
  oval(534,82,28,35,'#332734','#624b4a',1.4);
  path('#a07b5d',1,526,50,536,48,549,55);
  for(const [x,y] of [[531,48],[553,66],[547,106],[522,112],[509,86]])oval(x,y,1.6,1.85,'#b79472','#30252d',.7);
  g.save();g.translate(534,82);g.transform(.8,-.25,0,1,0,0);
  g.rotate(tau*(.5-.5*cos(PI*Math.min(1,a/2.25))));
  g.transform(1.25,.3125,0,1,0,0);g.translate(-534,-82);paint();g.restore();
 });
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
