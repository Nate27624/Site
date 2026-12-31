import {defineAuthoredSplit} from '../../engine/render/authored-split-paint.js';
import {createHaloMotion} from '../../engine/render/radial-light.js';
import { bindDrawRegistration } from "../../engine/render/room-drawing.js";

export function registerStudyWall({registerSprite,registerArt,getContext,bakeLight,
 chestShape,contact,cut,gleam,groundStain,halo,oval,path,pivot,ramp,star,ink,cyan}) {
 const {sin,cos,PI}=Math,tau=2*PI;
 let g;
 const enter=context=>{g=context;};
 const sprite=bindDrawRegistration(registerSprite,3,getContext,enter);
 const art=bindDrawRegistration(registerArt,4,getContext,enter);
 const bakedGroundLight=(w,h,paint)=>bakeLight(w,h,()=>{
  const old=g;g=getContext();try{paint()}finally{g=old}
 });
// The utility bay follows the two planes beneath the upper terrace.
function deskLanternSwing(age,strength){
 const t=Math.max(0,Math.min(1,age/1.55));
 return strength*sin(t*3*PI)*sin(t*PI)**2;
}
const sconce=defineAuthoredSplit(()=>{
 // The backplate is fixed to the stone face; only the lamp swings on the hook.
 g.fillStyle=ramp(1102,341,1111,348,'#321f25','#9c6035','#553025');
 g.fill(new Path2D('M1102 339L1110 336V348L1102 351Z'));
 path('#3d2422',3.4,1107,342,1109,345,1107,352);
 path('#d28a46',.95,1107,341,1109,345,1107,350);
},(t,a)=>{
 pivot(1107,352,deskLanternSwing(a,.045),()=>{
  cut('M1104 348H1110V355L1122 363 1120 390 1107 397 1094 392 1093 364 1104 355Z');
  gleam(1107,377,39,t);
 });
});
art('study-lamp','Desk lantern',[893,237,48,56],[1063,326,88,103],sconce);
art('desk-lamp','Corner lantern',[1096,283,74,87],[1400,379,87,105],defineAuthoredSplit(()=>{
 // A stationary chain takes the load; the lantern moves about its loop.
 path('#422b2c',2.8,1444,392,1444,408);
 for(let y=395;y<408;y+=4)path('#bf864b',.9,1443,y,1445,y+1.2);
},(t,a)=>{
 pivot(1444,409,deskLanternSwing(a,.058),()=>{
  cut('M1440.5 411Q1439.5 404 1445 406L1446.5 411 1445 415 1457.5 422 1456 447.5 1443 455.5 1428.5 450 1428 422 1440.5 415Z');
  gleam(1443,435,43,t);
 });
}));
// The near faces follow the two wings of the walnut top. Keep their soft
// floor-of-shadow on the same desk plane, with a narrow actual contact edge.
const deskRightKeys='M1264.5 464.5L1279.5 455 1323.5 465 1312 474Z';
const deskMouse='M1321.5 473Q1326 462.5 1332.5 466.5Q1335.5 471.5 1325.5 475.5Z';
const rightDeskContact=bakedGroundLight(86,24,()=>{
 g.translate(-1254,-452);
 groundStain(1294,465,30,9,.225,[[0,'#59332783'],[.7,'#59332752'],[1,'#59332700']]);
 groundStain(1328,472,8,4,-.34,[[0,'#5933279b'],[.65,'#59332750'],[1,'#59332700']]);
 g.fillStyle='#543428b7';
 g.fill(new Path2D('M1264.5 464.5L1312 474 1323.5 465 1323 468 1311.7 477 1264.5 467Z'));
});
art('desk-keys','Keyboard and mouse',[994,352,60,18],[1254,452,86,24],defineAuthoredSplit(()=>{
 rightDeskContact(1254,452);
 cut(deskRightKeys+' '+deskMouse);
 path('#714d41',.85,1265.5,466.8,1311.5,475.8,1322.9,467.2);
 path('#b0dad682',.72,1266.3,463.8,1280.3,456,1314,463.7);
},(t,a)=>{
 if(a<1)halo(1268+30*a,462+5*a,4,'#98faff',.54);
}));
// Exclusive source silhouettes: the page edges belong to their own book, not the wall.
const studyBookCuts=[
 [1139,382,0,'M1139 354L1142 352 1156 353 1165 356 1165 384 1159 386 1139 382Z'],
 [1165,384,.17,'M1149 352L1150 350 1159 350 1169 352 1172 354 1171 382 1165 384V356Z'],
 [1171,382,.24,'M1159 349L1161 346 1169 346 1179 348 1181 350 1181 378 1171 382V354Z'],
 [1181,378,.29,'M1168 346L1176 341 1187 343 1189 346V375L1181 378V350Z'],
 [1189,375,.33,'M1175 342L1180 338 1193 339 1198 342V372L1189 375V346Z'],
 [1198,372,.37,'M1185 338L1190 336 1203 337 1205 340V369L1198 372V342Z'],
 [1205,369,.39,'M1199 337L1204 337 1210 339V367L1205 369Z'],
 [1210,367,.43,'M1209 350L1213 348 1219 350V364L1210 367Z']
];
const studyBookScale=.32;
const studyBookMotion={down:false,start:-10,poses:studyBookCuts.map(()=>0),from:studyBookCuts.map(()=>0)};
const studyBookRest='M1139 380.5V354L1148.5 351.5 1149 348.5 1159 346.5 1160.5 343 1174 341 1177 338.5 1196 337 1208.5 340 1208.5 348 1219 349 1219 366 1159 386 1139 384Z';
art('study-books','Study bookshelf',[893,251,115,65],[1127,316,133,79],(t,a)=>{
 const {down,start,from,poses}=studyBookMotion,age=t-start;
 const fixed=!down&&age>1.22;
 if(fixed)cut(studyBookRest);
 else for(let i=studyBookCuts.length-1;i>=0;i--){
  const [x,y,lean,d]=studyBookCuts[i];
  // The ripple travels from the far end toward the heavy near-side bookend.
  const u=Math.min(1,Math.max(0,(age-(down?7-i:i)*.082)/(down?.38:.55)));
  const impact=Math.min(1,u/.76);
  const k=down?impact**2-.045*sin(PI*Math.max(0,u-.76)/.24):1-(1-u)**3;
  const angle=poses[i]=from[i]*(1-k)-(down?lean:0)*k;
  // Flatten the shelf slope, rotate about the planted edge, then project onto the wall.
  g.save();g.translate(x,y);g.transform(1,-studyBookScale,0,1,0,0);
  g.rotate(angle);g.transform(1,studyBookScale,0,1,0,0);g.translate(-x,-y);
  cut(d);g.restore();
 }
 if(fixed)poses.fill(0);
 // The shelf lip is foreground: covers stay behind it in every pose.
 cut('M1132 383L1139 382 1159 385 1226 365 1226 371.5 1159 394.5 1132 389Z');
 if(a<1.35)halo(1192,361,23,'#ffcf72',.26*sin(a*PI/1.35));
});
const deskMugContact=bakedGroundLight(43,67,()=>{
 g.translate(-1331,-413);
 groundStain(1354,474,15,5,.20,[[0,'#70402b86'],[.55,'#7143295b'],[1,'#70402b00']]);
 groundStain(1347,476.5,10,3,.08,[[0,'#56332bca'],[.6,'#5a362980'],[1,'#70402b00']]);
});
art('desk-mug','Steaming desk mug',[1065,328,28,45],[1331,413,43,67],defineAuthoredSplit(()=>{
 deskMugContact(1331,413);
 cut('M1338 455.5C1338 449.5 1354.5 450.5 1355 455.5L1355 459.5Q1363 459 1359.5 467L1355.5 468.5 1355 475.5Q1347 480.5 1338.5 475Z M1355 461.5L1355.5 466Q1360.5 462.5 1355 461.5Z');
},(t,a)=>{
 for(let j=0;j<18;j++){
  const f=(j/18+t*.37)%1;
  g.globalAlpha=.105*sin(f*PI);oval(1346+sin(t*2-f*6)*4,452-f*(27+8*Math.exp(-a)),2+3*f,3,'#fff1df');
 }
}));
// Project the door onto the study's receding brick face. Rotate the wheel
// in its own plane so its rim stays seated in the bronze socket.
sprite('wall-vault','Study • brass vault',[1205,310,94,145],(t,a)=>{
 g.save();g.translate(43,78);g.transform(.73,-.32,0,1,0,0);
 const ink='#301a26',brass=ramp(-20,-32,16,30,'#a15029','#ffdc84','#ce702e','#743020','#f3a643');
 function plate(d,fill,stroke=ink,w=1.6){
  const p=new Path2D(d);g.fillStyle=fill;g.fill(p);g.strokeStyle=stroke;g.lineWidth=w;g.stroke(p);
 }
 const arch='M-46 48V-24A46 46 0 0 1 46 -24V48Z';
 plate(arch,'#271723');
 for(let j=0;j<9;j++){
  g.save();g.translate(0,-24);g.rotate((j-4)*PI/9);
  plate('M-8 -46L8 -46 6 -36H-6Z',ramp(0,-46,0,-36,'#efb373','#a45a41','#663331'));
  g.restore();
 }
 for(const side of [-1,1]){
  g.save();g.scale(side,1);
  for(let j=0;j<4;j++){
   g.save();g.translate(36,-24+j*18);
   plate('M0 0H10V18H0Z',ramp(0,0,10,16,'#c97f51','#794033','#593036'));
   path('#e2a263',.9,1,1,9,1);g.restore();
  }
  g.restore();
 }
 plate('M-35 43V-24A35 35 0 0 1 35 -24V43Z',ramp(-35,-28,35,28,'#48252b','#865043','#482533','#2c1b28'),'#b96a3a');
 for(let x=-24;x<=24;x+=12)path('#321b25',1,x,-30,x,42);
 plate('M-47 43H46L51 48V53H-42L-47 49Z','#63332c');
 path('#ffbe65',2,-44,44,45,44,49,48,-41,48);
 for(const y of [-16,23]){
  plate('M-38 '+y+'h16v8h-16Z',brass);
  path('#281924',8,-35,y-2,-35,y+10);path('#bd6732',5,-35,y-2,-35,y+10);path('#ffd188',1.4,-36,y-2,-36,y+9);
 }
 g.translate(2,5);
 oval(0,2,33,33,'#231526');
 oval(0,0,32,32,brass,ink,2);
 oval(0,0,26,26,ramp(0,-27,0,26,'#291826','#733528','#321c28'),'#51221d',2);
 for(let i=0;i<12;i++){
  const x=29*cos(i*PI/6),y=29*sin(i*PI/6);
  oval(x,y,1.6,1.6,'#663022',ink,.6);oval(x-.4,y-.5,.9,.8,'#ffdb86');
 }
 const turn=Math.min(1,a/1.45),glint=sin(PI*turn);
 g.save();g.rotate(tau*turn*turn*(3-2*turn));
 for(let i=0;i<8;i++){
  g.rotate(PI/4);path('#2c1521',6,0,0,0,-20);path('#d47731',3.6,0,0,0,-20);path('#ffdc87',1,-1,-5,-1,-19);
 }
 g.restore();
 oval(0,0,20,20,null,ink,7);oval(0,0,20,20,null,brass,4.5);
 oval(0,0,9,9,brass,ink,1.8);oval(0,0,5,5,'#743022','#ffe094',1);
 star(0,0,3.5,'#ffdf8c');halo(0,0,22,'#ffa126',.18+.43*glint);
 if(glint>0)star(20*cos(turn*tau),20*sin(turn*tau),4*glint,'#fff5b7');
 g.restore();
});
// A narrow lapis chest with separate drawer fronts, feet and crystal.
const chestBox=[1152,417,61,72];
sprite('crystal-cabinet','Study • lapis cabinet',chestBox,()=>{
 contact(31,59,30,9);
 for(const [x,y] of [[15,59],[38,63],[49,59]])contact(x,y,7,2.4);
 for(const [x,y] of [[15,55],[38,59],[49,55]]){
  g.save();g.translate(x,y);chestShape('M-2 -3H2V3L0 5 -2 4Z','#a75a32');
  path('#ffce70',1,-1,2,1,2);g.restore();
 }
 chestShape('M12 18L40 22 52 18V54L40 59 12 55Z','#271d39');
 chestShape('M40 22L52 18V54L40 59Z',ramp(40,0,52,0,'#39447d','#19213c'));
 for(const y of [22,37,53])path('#c18343',1.7,13,y,40,y+4,51,y);
 for(const x of [13,40,51])path('#e9a652',1.6,x,x===40?24:20,x,x===40?58:54);
 chestShape('M9 16L23 11 54 15V19L40 24 9 20Z','#98502e');
 chestShape('M9 16L23 11 54 15 40 20Z',ramp(15,12,44,18,'#f1aa5a','#b76948','#ffd48a'));
 path('#ffe39c',1,10,17,40,21,53,16);
 contact(31,16,15,4);
});
for(let i=0;i<2;i++){
 sprite('cabinet-drawer-'+i,'Study • '+(i?'lower':'upper')+' drawer',chestBox,(t,a)=>{
  const p=a<1.9?sin(PI*Math.min(1,a/.55,(1.9-a)/.64)/2):0;
  g.translate(15,23+i*15);
  if(p>0){
   g.save();g.transform(1,0,-.86*p,.37*p,0,0);
   chestShape('M0 0L23 3V13L0 10Z','#482639');
   path('#eebe78',1.2,3,5,15,7);g.restore();
   chestShape('M23 3v12l'+(-8*p)+' '+(4*p)+'v-12Z','#874834');
  }
  g.translate(-8*p,4*p);
  chestShape('M0 0L23 3V15L0 12Z',ramp(0,0,0,15,'#6983b8','#38488a','#182855'));
  path('#a3bbec',.7,1,1,22,4);oval(11,8,3.3,1.7,'#cc8034','#462035');
  path('#ffed9e',1,9,7.4,12,7.9);
 });
}
art('cabinet-globe','Study • starlight globe',[1153,388,60,94],[1394,457,95,147],defineAuthoredSplit(()=>{
 cut('M1426.5 522L1431.5 522 1431.5 511Q1421 507 1429.5 502.5L1432.5 501.5C1416 485 1431.5 471 1443.5 471C1460.5 470.5 1469 490.5 1455.5 501Q1470 505.5 1457.5 511L1458 520 1464.5 522 1464.5 528.5 1451 534 1426.5 530Z');
},(t,a)=>{
 halo(1443,494,27,'#c395ff',.28+.45*Math.exp(-a));
 for(let i=0;i<6;i++)star(1442+13*sin(t*.47+i),489+10*cos(t*.8+i*3),1.1+.6*sin(t*2+i),cyan);
}));

 return {toggleBooks(now){
  studyBookMotion.from=studyBookMotion.poses.slice();
  studyBookMotion.down=!studyBookMotion.down;studyBookMotion.start=now;
 }};
}

export function registerStudyDeskDetails({registerArt,getContext,bakeLight,cut,groundStain,halo,path}) {
 const {sin,PI}=Math;
 let g;
 const enter=context=>{g=context;};
 const art=bindDrawRegistration(registerArt,4,getContext,enter);
 const bakedGroundLight=(w,h,paint)=>bakeLight(w,h,()=>{
  const old=g;g=getContext();try{paint()}finally{g=old}
 });
art('gallery-print','Study • butterfly print',[863,328,38,35],[1074,395,54,59],(t,a)=>{
 cut('M1078 410L1119 397.5 1123.5 399 1123.5 437 1082 450.5 1078 449.5Z');
});
art('hanging-pot','Study • hanging garden',[1004,271,39,39],[1230,340,46,47],(t,a)=>{
 g.translate(1.1*sin(t*.69),0);cut('M1236 346L1249 349.5 1269.5 351.5 1268 371 1264 367.5 1260.5 381 1249.5 383 1242 380 1240 375.5 1237.5 380 1236.5 370.5 1240 363Z');
});
const leftDeskContact=bakedGroundLight(57,22,()=>{
 g.translate(-1157,-455);
 groundStain(1186,467,25,6,-.32,[[0,'#57362c96'],[.65,'#57362c57'],[1,'#57362c00']]);
 g.fillStyle='#5c3a2dcc';
 g.fill(new Path2D('M1160 470L1175.5 474.5 1210 462.5 1209.5 464.5 1176 476.2 1160 472.2Z'));
});
art('desk-keyboard-left','Study • second keyboard',[932,352,32,13],[1157,455,57,22],defineAuthoredSplit(()=>{
 leftDeskContact(1157,455);
 cut('M1160 470L1194.5 457.5 1210 462.5 1175.5 474.5Z');
 path('#876250',.7,1160.8,471.8,1176,475.8,1209.4,464.1);
},(t,a)=>{
 if(a<.7)halo(1182+14*a,467-5*a,2.9,'#99eeff',.38*sin(PI*a/.7));
}));
}

export function registerStudyFloor({registerSprite,getContext,contact,groundStain,halo,path,ramp,star}) {
 const {sin,PI}=Math;
 let g;
 const enter=context=>{g=context;};
 const sprite=bindDrawRegistration(registerSprite,3,getContext,enter);
// Project the woven border onto the floor. Keep the chair's shadow above it.
sprite('study-rug','Study • rose runner',[860,403,254,100],()=>{
 g.save();g.translate(127,7);g.transform(.96,.314,-.92,.377,0,0);
 function border(inset,color,width){
  g.strokeStyle=color;g.lineWidth=width;g.strokeRect(inset,inset,118-2*inset,118-2*inset);
 }
 g.fillStyle='#3c1e32a6';g.fillRect(2,3,119,118);
 g.fillStyle=ramp(0,0,106,118,'#692746','#aa3152','#d73d65','#ae3053');
 g.fillRect(0,0,118,118);border(0,'#4b2136',1.8);border(2,'#ffac9a',1.6);
 border(5,'#f66978',1);border(14,'#ffb3a4',1.5);border(17,'#77253f',1);
 for(let i=0;i<4;i++){
  for(let j=0;j<10;j++){
   const x=9.5+j*11;
   path('#ffc5ac',1.45,x-3.6,9.5,x,6.2,x+3.6,9.5,x,12.6,x-3.6,9.5);
  }
  g.translate(118,0);g.rotate(PI/2);
 }
 for(let i=0;i<5;i++)for(let j=0;j<5;j++){
  const x=27+16*i,y=27+16*j;
  path('#e77680',1,x-7,y,x,y-7,x+7,y,x,y+7,x-7,y);
  star(x,y,2.3,'#ffb99f');
 }
 g.restore();
 // The left side sits beneath the desk; the right-hand sconce is the
 // warmer source. Restrict both to the actual weave instead of tinting
 // the entire study. The two sources fall off across different axes.
 g.save();g.clip(new Path2D('M127 7L240.3 44.1 131.8 88.6 18.4 51.5Z'));
 groundStain(120,25,108,28,.25,[[0,'#2019309c'],[.6,'#33243a55'],[1,'#33243a00']]);
 groundStain(202,51,70,31,-.36,[[0,'#ffb56b46'],[.55,'#db986a21'],[1,'#deb29400']]);
 groundStain(112,27,78,19,.35,[[0,'#8fbaff19'],[1,'#6faaff00']]);
 g.restore();
 contact(131,54,36,8);
 for(const [x,y] of [[108,47],[121,65],[140,65],[154,49]])contact(x,y,7,2.3);
});
const monitorHalos=[
 {id:'blue-center',x:126,y:62,r:64,color:'#41aaff',alpha:t=>.14+.014*sin(t*.66)},
 {id:'blue-right',x:193,y:65,r:51,color:'#3ecfff',alpha:.11},
 {id:'blue-left',x:68,y:67,r:53,color:'#38ceff',alpha:.11}
];
sprite('monitor-glow','Study • reflected screen light',[860,277,266,132],t=>{
 for(const h of monitorHalos)halo(h.x,h.y,h.r,h.color,typeof h.alpha==='function'?h.alpha(t):h.alpha);
},null,{retainedMotion:visual=>createHaloMotion(visual,[0,0,266,132],monitorHalos)});
}

export function registerStudyPlanter({registerStudyPart,getContext,bakeLight,groundStain,pivot}) {
 const {sin}=Math;
 let g;
 const enter=context=>{g=context;};
 const studyPart=bindDrawRegistration(registerStudyPart,5,getContext,enter);
 const bakedGroundLight=(w,h,paint)=>bakeLight(w,h,()=>{
  const old=g;g=getContext();try{paint()}finally{g=old}
 });
const deskPlanterContact=bakedGroundLight(26,38,()=>{
 g.translate(-282,-365);
 groundStain(296,398,11,4,.15,[[0,'#4d3428b3'],[.58,'#693a2c72'],[1,'#693a2c00']]);
});
studyPart('desk-succulent','Study • succulent',[1091,339,23,34],[282,365,26,38],
 'M287 382L283 374 290 378 289 371 292 373 294 378 297 368 300 371 298 377 305 374 304 378 299 382 304 383 303 396 294 400 287 397Z',
 (t,a,paint)=>{deskPlanterContact(282,365);pivot(295,398,.013*sin(t*.56)+.09*sin(6*a)*Math.exp(-2*a),paint)});
}

export function registerStudyEasel({registerAddition,getContext,bakeLight,contact,groundStain}) {
 const {sin,cos,PI}=Math;
 let g;
 const enter=context=>{g=context;};
 const addition=bindDrawRegistration(registerAddition,5,getContext,enter);
 const bakedGroundLight=(w,h,paint)=>bakeLight(w,h,()=>{
  const old=g;g=getContext();try{paint()}finally{g=old}
 });
const easelLight=bakedGroundLight(62,105,()=>{
 // The two feet are on different tile rows, not a single horizontal line.
 g.save();g.translate(22,99);g.rotate(.19);contact(0,0,21,4);g.restore();
 contact(6,97,6,2.4);contact(36,102,7,2.7);
});
const easelPainting=new Path2D('M19 10L56 16L48 57L9 51Z');
addition('portrait','Sunset easel',[1106,351,62,105],[1345,400,87,161],
 'M1350 480L1355 477L1370 410L1389 413L1392 403L1398 404L1397 414L1429 420L1415 493L1410 495L1404 493L1399 558L1394 557L1395 523L1362 517L1354 549L1348 547L1366 485L1350 483Z M1372 487L1396 492L1396 517L1365 511Z',
 (t,a,w,h,source)=>{
  easelLight();
  g.drawImage(source,0,0,w,h);
  // Stay on both feet. A short reflected glint moves over the paint, not
  // the wooden frame or the room behind it.
  if(a>0&&a<1.28){
   const p=a/1.28;
   g.save();g.clip(easelPainting);
   groundStain(10+43*p,43-25*p,16,6,-.24,[[0,'rgba(255,219,155,'+(.28*sin(PI*p))+')'],[1,'#ffdb9b00']]);
   g.restore();
  }
  return true;
 });


 }
