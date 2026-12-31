import {createPrinterJob} from './printer.js';

// Model artwork and the status UI belong to the printer. The existing job
// clock/storage contract remains authoritative, and the workshop registers
// the same source exactly once at its authored location.
export function registerWorkshopPrinter({labPart,getContext,lookup,motion,reduce,requestRepaint,halo,oval,path,ramp,pathFactory=d=>new Path2D(d),jobStorage=null,jobClock=null,modelPainter=null,preclippedModelPainter=null}){
 const $=lookup,{sin,PI}=Math,tau=2*PI,paths=new Map();let g;
 if(modelPainter&&preclippedModelPainter)throw Error('Conflicting printer model painters');
// Miniature filament prints in the original chamber's glass aperture.
function printShape(d,fill,stroke='#1f203d',line=.8){
 if(!paths.has(d))paths.set(d,pathFactory(d));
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
const printerJob=createPrinterJob(jobStorage??{getItem:key=>localStorage.getItem(key),setItem:(key,value)=>localStorage.setItem(key,value)},workshopPrints.length);
const readPrinterFrame=()=>jobClock?printerJob(jobClock()):printerJob();
let lastPrinterFrame=null;
const printerWindow=pathFactory('M352 110L404 122V157L352 146Z');
// Same literal original model path under its progressive reveal. Shared by
// native painter and the offline source-layer authoring fixture.
function paintModelLayer(index,layer,steps,height,done,override=null){
 const reveal=layer/steps*height;
 g.save();g.translate(379,146);
 if(!done){g.beginPath();g.rect(-18,-reveal,36,reveal+4);g.clip()}
 if(override)override(index,g);else workshopPrints[index][4]();
 g.restore();
}
labPart('lab-core','Workshop • 3D printer',[975,577,81,105],[340,69,106,148],
 'M345 98L375 84 375 76 435 88 435 98 440 100 440 110 437 112 437 197 411 212 345 196Z',
 {body:(t,a,paint)=>{
  g=getContext();paint();
  g.save();g.clip(printerWindow);
  g.fillStyle=ramp(352,108,400,160,'#202748','#171e3f','#384f8a');g.fillRect(351,109,55,50);
  // Chamber, rails, print bed and cooler reflections are stationary.
  path('#617ab28c',1.45,356,114,356,143);path('#7b98dba8',1,401,122,401,154);
  printShape('M356 143L379 136 402 144 396 154 369 149 356 146Z','#334967','#627da5');
  printShape('M357 143L379 136 402 144 392 151 368 148Z','#657d9d','#8998b8',.65);
  for(let i=0;i<4;i++)path('#9cb8cd42',.4,361+i*3,144+i*.8,380+i*4,138+i*1.45);
  g.restore();
  // Status track and two constant lamps lie outside the chamber.
  path('#242345',2.3,361,160,396,169);
  path('#6392c3',.7,361,160.4,396,169.4);
  for(let j=1;j<3;j++)oval(399+j*4,187+j*.85,.9,.65,'#7fd8c7');
 },effect:(t,a,paint,{capture=false,frame=null,updateUI=true}={})=>{
  g=getContext();
  // Capture the exact authored frame rather than advancing the time/storage
  // model or mutating UI while generating offline proof layers.
  const current=capture?lastPrinterFrame:(frame??readPrinterFrame());
  if(!current)throw Error('Printer frame unavailable');
  if(!capture)lastPrinterFrame=current;
  const {index,progress,remaining}=current,still=reduce.matches||!motion.checked;
  const [name,height,width,color,model]=workshopPrints[index];
  const done=progress===1,steps=height*1.4|0,layer=done?steps:Math.max(1,Math.floor(progress*steps));
  if(!capture&&updateUI)updatePrinterStatus(current);
  // A preclipped immutable source model is already clipped by the original
  // chamber and reveal. Paint it exactly once BEFORE the moving-head clip.
  if(layer&&preclippedModelPainter)preclippedModelPainter({index,layer,steps,done},g);
  g.save();g.clip(printerWindow);
  const x=379,y=146,reveal=layer/steps*height;
  if(layer&&!preclippedModelPainter)paintModelLayer(index,layer,steps,height,done,modelPainter);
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
  // This reflection is in front of the moving parts, so keep its tiny
  // stroke in the effect rather than baking it behind the print head.
  path('#a5b9fa20',1.2,353,111,353,146,404,154);
  g.restore();
  if(layer){
   const dx=35*layer/steps;path(color,.75,361,160.2,361+dx,160.2+dx*9/35);
  }
  oval(399,187,.9,.65,done?'#b3efc3':'#ffba75');
 }});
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
// Shared original UI update is also used when GPU target revision is unchanged.
function updatePrinterStatus({index,progress,remaining}){
 const [name,height]=workshopPrints[index],done=progress===1,steps=height*1.4|0,layer=done?steps:Math.max(1,Math.floor(progress*steps));
   const printer=$('layered-lab-core');
   if(printer.dataset.printModel!==name)printer.dataset.printModel=name;
   if(printer.dataset.printLayer!==String(layer))printer.dataset.printLayer=layer;
   const state=done?'complete':'printing';
   if(printer.dataset.printState!==state)printer.dataset.printState=state;
   if(!printerStatus.hidden)renderPrintStatus(name,progress,remaining);
   const label='3D printer status: '+name+(done?' finished':' printing');
   if(printer.getAttribute('aria-label')!==label)printer.setAttribute('aria-label',label);
}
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
 const {index,progress,remaining}=readPrinterFrame();
 renderPrintStatus(workshopPrints[index][0],progress,remaining);
 printerStatus.hidden=false;
 printerControl.setAttribute('aria-expanded','true');
 const r=printerControl.getBoundingClientRect(), box=printerStatus.getBoundingClientRect();
 printerStatus.style.left=Math.max(10,Math.min(innerWidth-box.width-10,r.left+(r.width-box.width)*.5))+'px';
 printerStatus.style.top=Math.max(8,r.top-box.height-7)+'px';
 printerStatusTimer=setTimeout(closePrinterStatus,5500);
 requestRepaint();
}
function keydownPrinter(event){
 if(event.key==='Escape'){closePrinterStatus();return}
 if(event.repeat||(event.key!=='Enter'&&event.key!==' '))return;
 event.preventDefault();event.stopPropagation();togglePrinterStatus();
}
printerControl.addEventListener('keydown',keydownPrinter);
window.addEventListener('resize',closePrinterStatus,{passive:true});
 return {togglePrinterStatus,readPrinterFrame,updatePrinterStatus,describePrinterFrame({index,progress}){
  const [name,height,width,color]=workshopPrints[index],done=progress===1,steps=height*1.4|0,layer=done?steps:Math.max(1,Math.floor(progress*steps));
  return {name,height,width,color,done,steps,layer};
 },dispose(){closePrinterStatus();printerControl.removeEventListener("keydown",keydownPrinter);window.removeEventListener("resize",closePrinterStatus);printerStatus.remove()},captureModelLayer(index,layer){
  if(!Number.isInteger(index)||index<0||index>=workshopPrints.length)throw Error('Invalid native printer model');
  const height=workshopPrints[index][1],steps=height*1.4|0;
  if(!Number.isInteger(layer)||layer<1||layer>steps)throw Error('Invalid native printer layer');
  g=getContext();g.save();g.clip(printerWindow);paintModelLayer(index,layer,steps,height,layer===steps);g.restore();
 },paintModel(index){
  if(!Number.isInteger(index)||index<0||index>=workshopPrints.length)throw Error("Invalid native printer model");
  g=getContext();workshopPrints[index][4]();
 }};
}
