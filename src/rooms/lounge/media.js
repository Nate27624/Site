import {mediaConsolePath,mediaConsoleRect} from '../../engine/render/prepared-cutout-art.js';
export const tableLightDirtyRect=Object.freeze([50,0,225,120]);
import {drawCatSleepMarks,sleepBreath} from './cat-sleep.js';
import {runtimeOptions} from '../../app/runtime-options.js';
import { bindDrawRegistration } from "../../engine/render/room-drawing.js";

// Media cabinet art, stateful CRT playback and beanbag/cat visuals.
// Registration remains in the original compositor order. The canvas is
// provided at paint time by the shared renderer; it is never a global.
export function registerLoungeMedia({registerSprite, registerAddition, getContext,
 stage, motion, reduce, contact, halo, oval, path, ramp, groundStain, clockNow=()=>performance.now(),pathFactory=d=>d===undefined?new Path2D():new Path2D(d),shotRandom=Math.random}) {
 const {sin,cos,PI}=Math;
 let g;
 const enter=context=>{g=context;};
 const sprite=bindDrawRegistration(registerSprite,3,getContext,enter);
 const addition=bindDrawRegistration(registerAddition,5,getContext,enter);
// A lit corner between the cherry canopy and the speaker.
sprite('console-shadow','Lounge • console contact',[178,414,166,89],()=>{
 g.save();g.translate(79,51);g.rotate(-.24);
 contact(0,0,69,13);contact(0,-2,55,6);g.restore();
 for(const [x,y] of [[28,60],[55,72],[132,50]])contact(x,y,7,3);
 halo(40,43,45,'#ed9450',.095)
});
addition('media-console','Lounge • stereo cabinet',[199,377,121,116],mediaConsoleRect,
 mediaConsolePath,
 (t,a)=>{g.translate(0,.35*Math.exp(-a*3)*sin(a*9))});
// Keep the CRT bezel from the reference. This little cabin is painted only
// inside the angled glass and samples the room clock, with no media requests.
const crtGlass=pathFactory('M4 10L50 1V36L4 48Z');
const pinsInRack=[
 [23,16],[21,14.5],[25,14.5],[19,13],[23,13],[27,13],
 [17,11.7],[21,11.7],[25,11.7],[29,11.7]
];
const fullRack=(1<<pinsInRack.length)-1;
const only=(...is)=>is.reduce((mask,i)=>mask|(1<<i),0);
const bowlingFrames=[
 [{before:fullRack,down:fullRack,aim:23,label:'STRIKE!'}],
 [{before:fullRack,down:fullRack^only(6,7),aim:25,label:'8 PINS'},
  {before:only(6,7),down:only(6,7),aim:19,label:'SPARE!'}],
 [{before:fullRack,down:0,aim:37,label:'GUTTER'},
  {before:fullRack,down:only(0,1,2,4,5,8),aim:26,label:'6 PINS'}],
 [{before:fullRack,down:fullRack^only(9),aim:22,label:'9 PINS'},
  {before:only(9),down:0,aim:21,label:'OPEN'}]
];
let bowlingStart,shotPlan=[];
function wiiShot(now){
 if(bowlingStart!==stage.wiiStartedAt||!shotPlan.length){
  bowlingStart=stage.wiiStartedAt;
  const order=bowlingFrames.slice();
  for(let i=order.length-1;i>0;i--){
   const j=Math.floor(shotRandom()*(i+1));[order[i],order[j]]=[order[j],order[i]];
  }
  shotPlan=order.flat();
 }
 const active=motion.checked&&!reduce.matches;
 const elapsed=Math.max(0,now-bowlingStart)/4400;
 return {shot:shotPlan[active?Math.floor(elapsed)%shotPlan.length:0],phase:active?elapsed%1:.12};
}
if(runtimeOptions.debug==='1')stage.wiiShot=wiiShot;
function paintWiiBoot(now){
 const f=Math.max(0,Math.min(1,(now-stage.wiiBootAt)/1380));
 g.fillStyle=ramp(0,0,40,37,'#10223d','#205572','#173448');g.fillRect(-1,-1,48,41);
 for(let y=2;y<37;y+=3){
  g.globalAlpha=.09;path('#abe9ef',.55,0,y,46,y);
 }
 g.globalAlpha=1;
 oval(23,17,17,12,'#8edcf020');
 const lift=(1-Math.min(1,f*4))*2.2;
 g.font='bold 14px sans-serif';g.textAlign='center';g.fillStyle='#e3fcff';
 g.fillText('Wii',23,21+lift);
 g.font='bold 4.2px monospace';g.fillStyle='#bceffc';
 g.fillText('READING DISC',23,27.5);
 g.fillStyle='#0b2239';g.fillRect(9,30,28,2.5);
 g.fillStyle='#78dce9';g.fillRect(9.5,30.55,27*Math.min(1,f*1.1),1.4);
}
function paintWiiBowling(now){
 const {shot,phase}=wiiShot(now);
 const clamp=n=>Math.max(0,Math.min(1,n));
 const roll=clamp((phase-.21)/.43),hit=clamp((phase-.64)/.20);
 const gutter=shot.aim>32;
 g.fillStyle='#183f63';g.fillRect(-1,-1,48,41);
 g.fillStyle='#127796';g.fillRect(0,8,46,5);
 g.fillStyle='#b77b56';g.fill(pathFactory('M15 10H31L46 38H0Z'));
 g.fillStyle='#e9b678';g.fill(pathFactory('M16 10H30L41 38H5Z'));
 for(const x of [17,20,23,26,29])path('#a96748a6',.55,x,11,23+(x-23)*3,38);
 path('#e4f2c0a0',.65,16,10,5,38);path('#e4f2c0a0',.65,30,10,41,38);
 g.fillStyle='#b7f7fa';g.font='bold 4.8px monospace';g.fillText('Wii',2,5.6);
 g.fillStyle='#fcf6d6';g.fillText(hit>.48?shot.label:'BOWLING',16,5.6);
 const rollDistance=roll*roll,follow=clamp(hit/.64),carry=follow*(2-follow);
 // Continue past the front pin into the rack or gutter; fade behind the
 // back sweep instead of blinking the ball out at first contact.
 function drawBall(){
  if(follow>=1)return;
  const x=gutter?23+14*rollDistance+3*sin(rollDistance*PI)+2.5*carry
    :19.5+(shot.aim-19.5)*rollDistance+sin(rollDistance*PI)*1.6+(shot.aim-23)*carry*.30;
  const y=34-19*rollDistance-6.5*carry,r=3.25-2.24*rollDistance-.34*carry;
  g.save();g.globalAlpha=1-follow*follow;
  oval(x+.6,y+1,r,Math.max(.45,r*.34),'#5336637d');
  oval(x,y,r,r,'#5143a7','#292657',.45);
  oval(x-r*.3,y-r*.37,r*.48,r*.36,'#9a98ef');
  oval(x+.45*r,y-r*.28,.57*r,.44*r,'#302751');
  g.restore();
 }
 if(hit>0)drawBall();
 for(let i=pinsInRack.length-1;i>=0;i--){
  if(!(shot.before&(1<<i)))continue;
  const [x,y]=pinsInRack[i],falls=!!(shot.down&(1<<i));
  if(falls&&hit>=1)continue;
  const tumble=falls?Math.max(0,(hit-(i%4)*.035))**.88:0;
  const dx=(x===23?(i%2?-1:1):Math.sign(x-23))*(2.2+i%3)*tumble;
  g.save();g.translate(x+dx,y-(3.9+i%3)*tumble+3*tumble*tumble);
  g.rotate(dx*.39);g.globalAlpha=1-tumble*tumble;
  g.fillStyle='#fff4d7';g.fill(pathFactory('M-.8 1.25Q-1.2 .2-.39-.85V-2.2Q0-2.7 .39-2.2V-.85Q1.2 .2 .8 1.25Z'));
  path('#b94765',.5,-.42,-1.1,.42,-1.1);g.restore();
 }
 if(hit===0)drawBall();
 if(hit>.48&&(shot.label==='STRIKE!'||shot.label==='SPARE!')){
  for(const [i,x] of [9,13,32,36,40].entries()){
   const y=13-6*hit+i%2*3;g.fillStyle=i%2?'#ffc26d':'#baf7ff';
   g.fillRect(x,y,1.1,1.6);
  }
 }
}
// All three layers share the opening's perspective. The mask keeps the
// console art behind the original cabinet posts and the front shelf lip.
const consoleBay=pathFactory('M238.4 459.6L306 440.1L305.5 457.4L240 476.1Z');
function inConsoleBay(){
 g.translate(-236,-437);
 g.clip(consoleBay);
}
sprite('lounge-media-bay','Lounge • cabinet shelf interior',[236,437,73,42],()=>{
 inConsoleBay();
 g.fillStyle=ramp(264,450,267,475,'#2c1a28','#42282d','#523037');g.fillRect(236,437,73,42);
 g.fillStyle='#633e35';g.fill(pathFactory('M234 472L301 453L308 457L237 477Z'));
 path('#92654b',.7,239,475.2,305.5,456.8);
 path('#271622b3',1.9,238.2,460,305.8,440.5);
 path('#a76b4645',.55,240,463,305,444.3);
});
// Project a small solid into the shelf: depth moves back/right, along the
// same vanishing edge as the cabinet. Build the top and side independently
// so their seams, highlights, vents and contact shadows carry that depth.
function consoleFace(color,points){
 const outline=pathFactory();
 points.forEach(([x,y],i)=>i?outline.lineTo(x,y):outline.moveTo(x,y));
 outline.closePath();g.fillStyle=color;g.fill(outline);
}
function consoleShell(w,h,dx,dy,[front,top,side,edge]){
 consoleFace('#24131d86',[[-1,1],[w+2,1.2],[w+dx+1,dy+.1],[dx,dy+.5]]);
 consoleFace('#1f131ee5',[[.25,-.3],[w,-.25],[w+dx,dy-.5],[dx,dy-.7]]);
 consoleFace(side,[[w,-h],[w+dx,-h+dy],[w+dx,dy-.5],[w,-.55]]);
 consoleFace(top,[[0,-h],[dx,-h+dy],[w+dx,-h+dy],[w,-h]]);
 consoleFace(front,[[0,-h],[w,-h],[w,-.55],[w-.8,0],[.65,0],[0,-.65]]);
 path(edge,.63,.5,-h+.15,w-.15,-h+.15,w+dx-.45,-h+dy+.16);
 path('#584c66af',.58,w,-h+.35,w,-.72,w+dx-.3,dy-.67);
 path('#241b2a6d',.55,1,-.28,w-1,-.28);
}
sprite('lounge-wii-console','Lounge • Wii',[236,437,73,42],()=>{
 inConsoleBay();g.translate(242.7,469.9);g.transform(1,-.29,0,1,0,0);
 consoleShell(22,6.7,9.4,-3.1,[
  ramp(0,-7,0,1,'#eeeaf1','#cfcada','#a59fb5'),
  ramp(4,-10,25,-4,'#e6deeb','#bdb7cf','#a8a6bd'),
  ramp(22,-6,31,-9,'#6f728e','#555872'),'#ffebf3'
 ]);
 // Top bevel and small indented slots on the rear side, not the face.
 path('#f1e2e891',.58,2,-7.15,9.8,-9.45,29.2,-9.45);
 for(let i=0;i<5;i++){const x=23.2+i*1.5,y=-3.4-(x-22)*.33;
  path('#34364e',.6,x,y,x,y+1.4)}
 path('#716a80',.55,2,-1.45,4.3,-1.45);
 path('#565775',.95,7,-3.4,20,-3.4);path('#83cfea',.7,13.3,-2.92,19.8,-2.92);
 oval(2.65,-4,.72,.69,'#8cadb2','#63768b',.45);
});
sprite('lounge-snes-console','Lounge • Super Nintendo',[236,437,73,42],()=>{
 inConsoleBay();g.translate(275.3,460.15);g.transform(1,-.29,0,1,0,0);
 consoleShell(19,5.9,9.45,-3.45,[
  ramp(0,-6,0,1,'#c7bbd0','#aa9db6','#877690'),
  ramp(2,-11,24,-5,'#d0c7d5','#bdb0c7','#a89db7'),
  ramp(19,-5,28,-8,'#74637f','#51445e'),'#e5d9e6'
 ]);
 // A stepped upper case makes this console chunkier than the slim Wii.
 consoleFace('#8c7b9b',[[3.7,-6.05],[17.2,-6.05],[23.1,-8.28],[9.6,-8.25]]);
 consoleFace('#bdb2c7',[[3.7,-6.75],[17.2,-6.75],[23.1,-8.98],[9.6,-8.95]]);
 path('#d9c7df',.55,4,-6.75,17.1,-6.75,22.7,-8.92);
 path('#514957',.9,10.9,-8.65,20,-8.65);
 path('#796096',1.3,5.2,-6.75,7.65,-6.75);
 path('#9c79b9',1.1,13.7,-6.75,16,-6.75);
 for(let i=0;i<4;i++){const x=21+i*1.45,y=-3.2-(x-19)*.35;
  path('#473951',.65,x,y,x,y+1.35)}
 path('#51445c',.88,4.6,-2.65,7.1,-2.65);path('#51445c',.88,10,-2.65,12.5,-2.65);
 oval(2.05,-2.05,.56,.48,'#d49087');
});
sprite('mountain-screen','Lounge • fireside television',[239,386,55,50],t=>{
 g.save();g.clip(crtGlass);g.transform(1,-.21,0,1,4,10);
 if(stage.dataset.loungeTv==='off'){
  g.fillStyle=ramp(3,0,33,39,'#34303b','#201e2b','#1c1a25','#22202a');g.fillRect(-1,-1,48,41);
  g.fillStyle=ramp(0,0,29,18,'#a297a533','#7e738d17','#71607e00');
  g.fill(pathFactory('M0 0H35L0 24Z'));
  path('#b9a0a448',.54,1,1.3,44,1.3);
  g.restore();return;
 }
 const now=clockNow(),frozen=!motion.checked||reduce.matches;
 const playing=stage.dataset.loungeWii==='playing';
 if(stage.wiiBootAt!=null&&(!playing||now<stage.wiiStartedAt)&&!frozen){paintWiiBoot(now);g.restore();return}
 if(playing){paintWiiBowling(now);g.restore();return}
 // Close-up: a dark firebox frames the flames without competing with them.
 g.fillStyle=ramp(0,1,46,39,'#392026','#211521','#301824');g.fillRect(-1,-1,48,41);
 for(let y=2;y<31;y+=4.8){
  path('#70403848',.45,0,y,46,y);
  for(let x=-3+(Math.floor(y/4)%2)*5;x<46;x+=10)path('#73504849',.42,x,y,x,y+4.8);
 }
 g.fillStyle=ramp(0,28,0,39,'#512a2b','#261923','#4e2b2a');
 g.fillRect(0,28,46,12);
 halo(23,29,28,'#f86b27',.55+.035*sin(t*1.4));
 halo(23,23,25,'#c53b24',.24+.025*sin(t*1.08+1));
 // Ash and little ember beds between the crossed logs.
 for(let i=0;i<35;i++){
  const x=3+(i*17.23)%40,y=30+(i*7.81)%6;
  g.fillStyle=i%5?'#6b3731':'#ad5740';
  g.fillRect(x,y,.63+i%3*.42,.38+i%2*.43);
 }
 function tongue(x,base,w,h,lean,colors){
  const flame=pathFactory();
  flame.moveTo(x-w,base);
  flame.bezierCurveTo(x-w*1.22,base-h*.36,x+lean*.63-w*.25,base-h*.55,x+lean,base-h);
  flame.bezierCurveTo(x+lean+w*.63,base-h*.69,x+w*.27,base-h*.46,x+w*.78,base-h*.32);
  flame.bezierCurveTo(x+w*1.08,base-h*.14,x+w*.82,base-h*.06,x+w,base);
  flame.closePath();
  g.fillStyle=ramp(x,base,x+lean,base-h,...colors);g.fill(flame);
 }
 // A few broad, slow flames bend and breathe at different rates.
 tongue(13.5,31,9.5,24+2.7*sin(t*1.8),-4+2.7*sin(t*2.05),
  ['#e64c22','#ec692a','#b74623bd','#9e3d3408']);
 tongue(31.5,31.8,10.2,24+2.4*sin(t*1.51+1),5+2.2*cos(t*1.72),
  ['#f36a26','#eb7427','#e3682dc2','#a33f2908']);
 tongue(22.7,32.2,10.4,29.5+2.5*sin(t*1.44+2),-2+2.8*sin(t*1.74+.45),
  ['#f3872c','#ffaf4a','#fc8d3ed8','#de541b16']);
 tongue(18.6,31.6,6.7,18+2.05*sin(t*2.12+1),-2.9+sin(t*2.25),
  ['#ffc951','#ffc360','#ffa44dab','#f4722a15']);
 tongue(29.1,32,6.9,20.2+1.8*sin(t*1.86+3),3.7+1.6*cos(t*1.55),
  ['#ffc345','#ffd374','#ffb3519c','#fc8c4411']);
 tongue(23.7,31.7,5.4,19+1.7*cos(t*2.2),-.35+sin(t*1.7),
  ['#fff2a3','#ffde80','#ffd771b8','#ffaf4111']);
 for(const [x,y,a,w] of [[8.5,30.7,-.11,23],[21,34.8,-.13,19.5],[11,36.1,.06,18]]){
  g.save();g.translate(x,y);g.rotate(a);
  g.fillStyle=ramp(0,-2,0,3,'#af5633','#64372c','#392327');g.fillRect(0,-1.7,w,4);
  oval(w, .3,2.05,2.15,'#9c553e','#d3884a',.47);
  oval(w+.13,.18,1.12,1.22,'#733a32','#d18554',.4);
  path('#e87c40b8',.63,1,-1.1,w*.7,-1.42,w-2,-1.2);
  path('#42252d',.58,2,.35,6.2,.08,11,.65,w-2,.28);g.restore();
 }
 for(let i=0;i<14;i++){
  const x=4.1+(i*13.53)%37,y=32.2+(i*3.7)%6;
  g.globalAlpha=.4+.28*sin(t*2.15+i*1.81);
  g.fillStyle=i%3?'#ed6738':'#ffbd53';g.fillRect(x,y,.75+i%4*.38,.55+i%2*.42);
 }
 for(let i=0;i<8;i++){
  const f=(t*(.20+i*.011)+i*.241)%1;
  const x=11+(i*7.1)%23+3.2*sin(f*3.7+i),y=32-f*(24+i%4);
  g.globalAlpha=sin(f*PI)**1.3*.92;
  g.fillStyle=i%3?'#ff9b53':'#ffdd89';
  g.fillRect(x,y,.47+i%3*.24,.53+i%2*.42);
 }
 g.globalAlpha=1;
 for(let y=1;y<40;y+=2.8){g.fillStyle='#35182b25';g.fillRect(0,y,46,.31)}
 path('#efad7766',.48,1,1.4,44,1.4);
 g.restore();
});
sprite('lounge-beanbag','Lounge • black beanbag',[294,441,81,59],()=>{
 contact(43,51,35,7);contact(46,51,25,4);
 // One continuous fabric shell. The back is taller on the rug side and
 // the seat falls toward the TV, without an outlined bowl or a cutout.
 const cover=pathFactory('M10 33Q10 24 19 20Q25 17 31 15C39 10 41 7 50 7Q60 6 65 15Q67 21 71 26Q76 32 75 41Q74 47 64 51Q53 55 34 52Q17 51 12 44Q8 40 10 33Z');
 g.save();g.clip(cover);
 g.fillStyle=ramp(28,11,44,54,'#514954','#43404b','#38333e','#2c2833','#231f2c');
 g.fillRect(0,0,81,59);
 groundStain(52,16,25,22,-.28,[[0,'#81707f84'],[.53,'#7566754c'],[1,'#76677800']]);
 // Soft warm fill on the side facing the CRT and tree lantern.
 groundStain(16,29,23,14,-.40,[[0,'#a86c5080'],[.5,'#8d63553c'],[1,'#76574200']]);
 groundStain(36,24,19,10,-.27,[[0,'#29243175'],[.5,'#312b373a'],[1,'#312b3700']]);
 groundStain(58,41,22,11,.17,[[0,'#66566e55'],[.51,'#63546b38'],[1,'#65556d00']]);
 groundStain(33,33,22,11,.12,[[0,'#64556439'],[.54,'#5f4f6324'],[1,'#5f506400']]);
 // Short fabric creases near the edge, fading into the body.
 groundStain(20,35,12,2,.34,[[0,'#201b2a58'],[1,'#201b2a00']]);
 groundStain(62,32,8,1.8,-.53,[[0,'#211c2a62'],[1,'#211c2a00']]);
 for(let i=0;i<220;i++){
  const x=8+i*23.719%68,y=5+i*13.677%49;
  g.fillStyle=i%3?'#a89bad16':'#0e0a162e';
  g.fillRect(x,y,.68+(i%3)*.25,.57+i%2*.2);
 }
 g.restore();
 g.lineWidth=1.1;g.strokeStyle='#1b1723';g.stroke(cover);
 function seam(outline,color,width){
  g.lineWidth=width;g.strokeStyle=color;g.stroke(pathFactory(outline));
 }
 seam('M12 34Q15 42 27 45Q48 54 65 47Q72 44 74 41','#15111d9f',1.15);
 seam('M13 34Q16 40 28 44Q48 51 65 46','#95808756',.68);
 seam('M44 11Q53 8 59 13Q62 15 63 18','#b09aa266',.77);
 seam('M66 22Q69 26 70 31','#a7959d40',.67);
});
addition('napping-cat','Sleeping ginger cat',[429,365,58,30],[547,473,76,37],
 'M551 501Q549 486 560 480Q569 473 585 479L591 481L595 477L600 481L606 479L610 487L613 495L620 497L619 501L610 501Q605 507 591 503L584 504Q582 509 575 505Q570 509 565 504Q554 505 551 501Z',
 (t,a,w,h)=>{
  oval(w*.48,h*.83,w*.43,3,'#48152866');
  const pet=stage.dataset.loungePet;
  const lift=!pet&&a<2?sin(a*PI/2)**2:0;
  const purr=pet&&!reduce.matches ? .012*(1+sin(t*7)):0;
  g.translate(w*.5,h*.86);g.rotate(-.045*lift);
  const breath=reduce.matches||!motion.checked?0:sleepBreath(t);
  g.scale(1+.008*breath,1+.034*breath+.13*lift+purr);g.translate(-w*.5,-h*.86)
 });
// Keep the cat's body canvas and exact hit silhouette unchanged. Sleep marks
// occupy a tiny independent plane above the nose, never a selectable target.
sprite('cat-dreams','Cat • sleepy snoring',[461,338,48,55],t=>{
 const cat=document.getElementById('layered-napping-cat');
 if(!cat||cat.hidden)return;
 drawCatSleepMarks(g,t,{still:reduce.matches||!motion.checked,petting:!!stage.dataset.loungePet});
});
return {wiiShot};
}

export function registerLoungeBooks({registerArt,contact,cut}) {
 const art=registerArt;
art('lounge-books','Lounge • stacked novels',[619,425,52,43],[778,510,67,55],(t,a)=>{
 contact(806,551,28,6);cut('M786.5 524.5L807 519 826.5 524 826 532 829 534 827.5 539 830 541 829.5 549 809 555.5 784.5 549.5 785 542.5 787 541 786 537 787.5 532.5 785.5 529.5Z');
});
}

// Pure original table-light artwork. Both native room and GPU owner retain
// these exact source-local motions and lifted-mug suppression.
export function drawLoungeTableConstellation(g,t,a,{cyan,gold,path,halo,star}){
 const {sin,cos,PI}=Math;
 // Draw a small revolving constellation above the table on activation.
 if(a<3.6){
  const f=a/3.6,open=Math.min(1,a/.48,(3.6-a)/.8);
  g.save();g.globalAlpha=open;
  let prev;
  for(let j=0;j<9;j++){
   const phase=j*.79+f*3.2,r=38+open*(42+10*sin(j*7));
   const x=164+r*cos(phase),y=43+(.32*r)*sin(phase)-7*cos(phase);
   if(prev)path('#92e5ffcb',1.7,...prev,x,y);
   halo(x,y,10,'#6beaff',.7);star(x,y,j%3?3.5:5,j%3?cyan:gold);prev=[x,y];
  }
  g.restore();
 }
}
export function drawLoungeTableIdle(g,t,a,{halo,oval},liftedMug=null){
 const {sin,cos,PI}=Math;
 halo(164,58,58,'#49eeff',.24+.42*Math.exp(-a));
 for(let i=0;i<3;i++)oval(164,43,Math.abs(39*cos(t*.55+i*PI/3)),39,null,'#d2ffffbf',1.55);
 for(let i=0;i<2;i++){
  if(liftedMug===(i?'right':'left'))continue;
  const x=i?239:74;
  for(let k=0;k<19;k++){
   const f=(k/19+t*.36+i*.35)%1;
   oval(x+sin(f*7-t*2)*5,62-f*48,2+4*f,4,'rgba(255,247,237,'+.14*sin(f*PI)+')');
  }
 }
}
export function drawLoungeTableLight(g,t,a,helpers,liftedMug=null){
 drawLoungeTableConstellation(g,t,a,helpers);drawLoungeTableIdle(g,t,a,helpers,liftedMug);
}
export function registerLoungeTable({registerSprite,getContext,stage,cyan,gold,path,halo,star,oval}) {
 let g;
 const enter=context=>{g=context;};
 const sprite=bindDrawRegistration(registerSprite,3,getContext,enter);
 sprite('table-light','',[0,0,300,216],(t,a)=>drawLoungeTableLight(g,t,a,{cyan,gold,path,halo,star,oval},stage.dataset.loungeLiftedMug),'coffee-table',{dirtyRect:tableLightDirtyRect});
}
