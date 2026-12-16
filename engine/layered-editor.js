(()=>{
if(!document.documentElement.classList.contains('layered-home'))return;
const $=id=>document.getElementById(id),stage=$('layered-stage'),reduce=matchMedia('(prefers-reduced-motion: reduce)');
const controls=$('layered-monitor-motion').parentElement,objects=[],defaults=stage.realmDefaults={};
const {sin,cos,PI}=Math,tau=2*PI,ink='#301930',gold='#ffe58a',cyan='#a5fbff';
let g;
function toggle(id,label){
 const l=document.createElement('label'),b=document.createElement('input');
 b.type='checkbox';b.checked=true;b.id='layered-'+id+'-toggle';l.append(b,' '+label);controls.before(l);return b;
}
const motion=toggle('realm-motion','Observatory and room animations');
function sprite(id,label,box,draw,host=null){
 const c=document.createElement('canvas'),[x,y,w,h]=box;
 c.width=w*2;c.height=h*2;c.setAttribute('aria-hidden','true');
 c.style.cssText='position:absolute;pointer-events:none';
 const parent=host&&$('layered-'+host);
 let enabled;
 if(parent){
  parent.after(c);
  function follow(){
   for(const k of ['left','top','width','height','transform','transformOrigin','zIndex'])c.style[k]=parent.style[k];
  }
  new MutationObserver(follow).observe(parent,{attributes:true,attributeFilter:['style']});follow();
 }else{
  defaults[id]=box;c.id='layered-'+id;c.className='realm-sprite';stage.append(c);
  $('layout-object').append(new Option(label,id));enabled=toggle(id,label);
 }
 objects.push({id,c,w,h,enabled,parent,draw,at:-100,ctx:c.getContext('2d')});
}
function oval(x,y,w,h,fill,stroke=null,l=1){
 g.beginPath();g.ellipse(x,y,w,h,0,0,tau);
 if(fill){g.fillStyle=fill;g.fill()}
 if(stroke){g.strokeStyle=stroke;g.lineWidth=l;g.stroke()}
}
function path(color,width,...p){
 g.beginPath();for(let i=0;i<p.length;i+=2)g.lineTo(p[i],p[i+1]);
 g.strokeStyle=color;g.lineWidth=width;g.stroke();
}
function ramp(x,y,u,v,...colors){
 const a=g.createLinearGradient(x,y,u,v);colors.forEach((c,i)=>a.addColorStop(i/(colors.length-1),c));return a;
}
function halo(x,y,r,color,a=1){
 const grad=g.createRadialGradient(x,y,0,x,y,r);grad.addColorStop(0,color);grad.addColorStop(1,color+'00');
 g.save();g.globalAlpha*=a;g.fillStyle=grad;g.fillRect(x-r,y-r,r*2,r*2);g.restore();
}
function star(x,y,r,c){
 g.save();g.translate(x,y);g.fillStyle=c;
 g.beginPath();for(let j=0;j<8;j++){const d=j%2?r*.23:r;g.lineTo(d*cos(j*PI/4),d*sin(j*PI/4)*1.38)}g.fill();g.restore();
}
// All of these sprites use contours in the original, unscaled 1670 x 941 concept.
const atlas=new Image(),paths=new Map();
atlas.src='assets/layered/realm-concept.webp';
let ready=false;
atlas.decode().then(()=>{ready=true;paused=false;$('layered-greenhouse').style.opacity='0'}).catch(e=>console.error('Realm artwork unavailable',e));
function cut(d){
 if(!paths.has(d))paths.set(d,new Path2D(d));
 g.save();g.clip(paths.get(d));g.drawImage(atlas,0,0);g.restore();
}
function pivot(x,y,angle,paint){
 g.save();g.translate(x,y);g.rotate(angle);g.translate(-x,-y);paint();g.restore();
}
function art(id,label,box,source,draw){
 const [x,y,w,h]=source;
 sprite(id,label,box,(t,a)=>{
  if(!ready)return;
  g.scale(box[2]/w,box[3]/h);g.translate(-x,-y);draw(t,a);
 });
}
function gleam(x,y,r,t){
 halo(x,y,r,'#ffb535',.28+.025*sin(t));halo(x,y,r*.37,'#fffacb',.23);
}
art('windmill','Rooftop windmill',[56,1,91,119],[126,-4,110,144],(t,a)=>{
 cut('M177 53L185 53 187 114 191 116 190 122 172 123 173 116 176 114Z');
 pivot(181,51,t*.56-tau*Math.exp(-a),()=>cut('M179 53Q164 31 164 9Q173 3 181 44L184 48Q204 45 223 58Q221 66 185 54L179 58Q165 77 148 82Q145 72 173 51Z'));
});
// The far rim is obscured in the painting. Reuse its visible violet tile
// texture around the entire ellipse, then inlay the brass markings.
art('star-dial','Observatory floor dial',[640,293,195,80],[0,0,312,112],(t,a)=>{
 g.save();g.translate(156,56);g.scale(1,.318);
 oval(0,0,149,149,'#4b25463b','#552238',2);
 g.save();g.beginPath();g.arc(0,0,148,0,tau);g.arc(0,0,120,0,tau,true);g.clip();
 for(let i=0;i<48;i++){
  g.rotate(tau/48);
  g.drawImage(atlas,865+(i%4)*9,410,10,5,-11,118,22,33);
  g.fillStyle='#40295497';g.fillRect(-11,118,22,33);
  path('#52293d',1.8,0,120,0,149);
  path('#ffce8188',1,1.7,121,1.7,149);
 }
 g.restore();
 for(const r of [120,145])oval(0,0,r,r,null,'#66343b',3);
 oval(0,0,138,138,null,'#dc8738',4);oval(0,0,139,139,null,'#ffdc86',2);
 for(let i=0;i<24;i++){
  g.rotate(PI/12);path('#ffd376',1.7,0,124,0,i%3?130:138);
  if(i%3===0){oval(0,139,3.8,5,gold);halo(0,139,13,'#ffb338',.45+.23*sin(t+i)+.3*Math.exp(-a))}
 }
 g.restore();
});
art('orrery','Celestial orrery',[613,0,252,232],[807,0,296,274],(t,a)=>{
 cut('M948 0H962L959 9 963 16 958 25 961 35Q990 54 961 75L963 82 958 91 961 105 959 151 964 159 961 174 949 174 946 157 951 146 951 111 947 102 951 92 947 79 950 75Q919 53 949 35L951 28 946 18 951 10Z M950 239H960V255L964 261 955 268 947 260 952 254Z');
 const spin=t*.095-tau*Math.exp(-a*1.05);
 const rings=[[121,23,-.34,5.28,1010,141,21],[85,48,.21,3.32,893,186,17],[74,31,-.18,.7,1024,217,12]];
 function arc([r,b,tilt,phase,sx,sy,radius],i,front){
  g.save();g.translate(955,201);g.rotate(tilt);
  g.beginPath();g.ellipse(0,0,r,b,0,front?0:PI,front?PI:tau);
  g.strokeStyle='#d36120aa';g.lineWidth=3.3;g.stroke();
  g.strokeStyle='#ffdf74';g.lineWidth=1.35;g.stroke();
  const angle=phase+spin*(i+1);
  if((sin(angle)>=0)===front){
   g.translate(r*cos(angle),b*sin(angle));g.rotate(-tilt);
   halo(0,0,radius*1.65,'#ffab43',.32);
   g.save();g.beginPath();g.arc(0,0,radius,0,tau);g.clip();g.drawImage(atlas,-sx,-sy);g.restore();
   if(!i){g.rotate(-.32);g.beginPath();g.ellipse(0,0,32,6,0,0,PI);g.strokeStyle=gold;g.stroke()}
  }
  g.restore();
 }
 rings.forEach((o,i)=>arc(o,i,false));
 halo(955,210,78,'#ff9224',.64);
 cut('M948 169L964 169 963 180C1003 193 988 245 955 244C916 244 911 189 947 180Z');
 gleam(955,212,36,t);
 rings.forEach((o,i)=>arc(o,i,true));
 for(let i=0;i<20;i++)star(955+106*cos(i*5.9+t*.09),202+43*sin(i*2.2+t*.09),1.6+sin(t+i),gold);
});
art('star-projector','Star projector',[660,232,152,120],[865,253,180,148],(t,a)=>{
 oval(951,370,74,23,'#401d3480');
 // Mirror the unobstructed brass end where reference foliage crosses the rim.
 g.save();g.translate(1902,0);g.scale(-1,1);cut('M885 352Q886 344 906 338L906 382 885 374Z');g.restore();
 cut('M886 352Q890 330 949 328Q1009 327 1017 347L1010 355 1001 361 1000 379Q950 393 885 374Z');
 halo(952,344,48,'#51eeff',.48);
 g.save();g.translate(0,2*sin(t)-6*Math.exp(-a));g.globalAlpha=.85;
 cut('M905 272L1021 271 1021 329 905 324Z');
 g.globalCompositeOperation='lighter';path('#7bffff8a',1.3,906,274+(t*8)%49,1020,274+(t*8)%49);
 for(let i=0;i<3;i++)star(924+i*34+9*cos(t+i),300+10*sin(t+i),2,cyan);
 g.restore();
});
art('tea-table','Cherry tree tea table',[160,452,134,91],[210,573,166,112],(t,a)=>{
 oval(295,660,66,12,'#38193255');
 cut('M218 615L285 596 369 614 369 629 357 632 357 658 345 663 340 639 294 654 293 678 280 680 276 656 241 646 241 663 229 662 227 640 218 636Z');
 cut('M250 615L255 594 272 591 276 602 284 594 292 581 297 597 311 594 319 609 314 618 284 624Z');
 for(const [x,y] of [[276,607],[293,596],[307,604]]){
  const flicker=.9+.065*sin(t*3+x)+.04*sin(t*5+y);
  halo(x,y,18+6*Math.exp(-a),'#ff9325',.46*flicker);
  oval(x+.5*sin(t*4+x),y,1.4,3*flicker,'#fffddb');
 }
});
function terraceLight(t,a){
 oval(224,699,18,5,'#49222768');
 cut('M220 644L227 644 230 652 243 660 241 668 239 693 243 698 227 707 204 701 205 694 204 669 201 664 219 652Z');
 gleam(223,678,41,t);halo(221,695,38,'#ffb74d',.19+.34*Math.exp(-a));
}
art('pond-lamp','Pond lantern',[42,457,69,84],[183,620,82,100],terraceLight);
art('stair-lamp','Stair lantern',[639,400,71,87],[183,620,82,100],terraceLight);
art('observatory-library','Observatory bookcase',[534,168,69,143],[667,177,83,177],(t,a)=>{
 oval(705,342,34,7,'#37253a55');
 cut('M677 246L735 231 736 335 680 350Z');
 pivot(706,237,.012*sin(t*.86)+.035*sin(a*6)*Math.exp(-a),()=>cut('M680 245L684 226 674 218 681 202 695 206 696 193 703 201 714 187 727 188 722 198 735 202 738 215 731 217 731 234Z'));
});
art('brass-scope','Brass telescope',[566,199,142,150],[772,216,148,178],(t,a)=>{
 oval(846,376,33,7,'#3c192958');
 cut('M838 286L855 283 853 302 858 311 875 376 868 379 855 331 851 342 850 384 843 385 842 340 834 342 822 378 815 377 835 311 832 307 840 301Z');
 pivot(845,289,-.31*sin(PI*Math.min(1,a/3))+.014*sin(t*.53),()=>{
  cut('M798 295L821 286 824 279 853 266 858 259 872 254 873 249Q891 245 891 269L885 277 870 284 860 285 835 296 827 295 804 306Z');
  halo(884,259,14,'#ffcf77',.3);star(885,257,1+4*Math.exp(-a),'#fff9dd');
 });
});
// Derive all glasshouse pieces from a single registration. Only the leaves and
// pendants move. Frame posts and the terrace edge stay fixed across seams.
const gardenParts=new Set();
function gardenPart(id,name,rect,draw){
 const [x,y,w,h]=rect;
 const px=u=>Math.round(957+(u-1200)*.824),py=v=>Math.round(82+(v-103)*.824);
 gardenParts.add(id);
 art(id,name,[px(x),py(y),px(x+w)-px(x),py(y+h)-py(y)],rect,draw);
}
const arch='M1221 296L1221 209Q1226 170 1290 151L1292 137 1300 147 1311 130 1316 141 1331 132 1334 145 1356 141 1363 127 1371 132 1373 119 1383 124 1390 114 1396 122 1408 117 1409 132 1423 128 1425 143 1469 152 1473 135 1483 146 1493 132 1494 144 1513 150 1505 157 1521 168 1517 175Q1549 196 1549 217L1549 308 1454 340Z';
const leftBed='M1222 307V267L1230 262 1235 243 1254 251 1253 234 1266 239 1277 228 1290 235 1301 224 1310 231 1324 228 1333 235 1346 232 1355 245 1359 263 1370 266 1370 325Z';
const rightBed='M1370 325V266L1381 257 1385 242 1398 248 1403 238 1411 243 1422 243 1427 253 1441 249 1454 258 1468 251 1478 257 1490 245 1500 254 1516 239 1523 252 1548 247 1548 307 1454 341Z';
const pendants=[[1372,223,'M1369 189H1375V205L1384 211 1384 232 1372 239 1359 233 1359 212 1369 205Z'],[1395,208,'M1392 164H1398V192L1408 200 1407 221 1395 228 1383 221 1383 199 1392 192Z'],[1439,221,'M1437 197H1441V202L1452 210 1451 231 1439 239 1426 233 1426 210 1437 202Z']];
gardenPart('garden-glass','Greenhouse glass and roof',[1215,110,340,238],(t,a)=>{
 g.save();g.clip(new Path2D(arch));
 g.fillStyle=ramp(0,172,0,321,'#454268ba','#71513cbb','#422e3c');g.fillRect(1215,110,340,238);
 // Knock out the independently movable pendants and beds.
 g.clip(new Path2D('M1200 100H1560V350H1200Z '+[leftBed,rightBed,...pendants.map(p=>p[2])].join(' ')),'evenodd');
 g.drawImage(atlas,0,0);g.restore();
 const f=Math.min(a/1.2,1);
 if(f<1){g.save();g.clip(new Path2D(arch));g.globalAlpha=.2*sin(f*PI);path('#fff8cd',16,1190+460*f,114,1100+460*f,306);g.restore()}
});
gardenPart('garden-lamps','Greenhouse lanterns',[1346,159,125,100],(t,a)=>{
 for(const [x,y,d] of pendants)pivot(x,185,.009*sin(t*.65+x)+.085*sin(6*a)*Math.exp(-a),()=>{cut(d);gleam(x,y,34,t+x)});
});
function bed(d,x,y,t,a){
 cut(d);
 gleam(x,y,25,t);
 for(let j=0;j<6;j++){
  const p=(t*.078+j*.381)%1;
  g.globalAlpha=.55*sin(p*PI);star(x+51*sin(j*3.8+t*.21),y+17-p*51,1.4+Math.exp(-a)*3,gold);
 }
}
gardenPart('tomato-bed','Tomato planter',[1220,222,151,105],(t,a)=>bed(leftBed,1307,273,t,a));
gardenPart('herb-bed','Greenhouse window box',[1369,235,183,111],(t,a)=>bed(rightBed,1444,274,t+1,a));
gardenPart('garden-vines','Trailing vines and garden rail',[1205,258,383,177],(t,a)=>{
 cut('M1211 282L1224 282 1224 293 1366 307 1451 321 1545 290 1545 276 1556 275 1556 290 1570 286 1572 305 1455 350 1211 314Z');
 const wave=.012*sin(t*.8)+.037*Math.exp(-a)*sin(5*a);
 pivot(1367,328,wave,()=>cut('M1330 322L1356 313 1376 324 1404 319 1425 334 1421 376 1416 353 1407 377 1401 356 1395 364 1383 341 1374 356 1364 344 1355 371 1348 344 1338 352Z'));
 pivot(1539,306,-wave,()=>cut('M1522 303L1528 287 1542 278 1546 268 1558 274 1564 266 1578 278 1583 302 1574 308 1566 343 1556 316 1545 350 1542 324 1533 331Z'));
});
art('lab-core','Lab reactor',[782,543,132,142],[977,676,155,164],(t,a)=>{
 oval(1053,809,69,18,'#201d3e65');
 cut('M989 798L1004 783 1009 772 1022 764 1025 715 1031 704 1040 700 1040 689 1066 689 1069 700 1082 707 1086 760 1097 767 1104 783 1119 798 1115 810Q1058 847 990 811Z');
 halo(1054,747,65,'#2fe5ff',.38+.4*Math.exp(-a));
 g.globalCompositeOperation='lighter';
 for(let j=0;j<22;j++){
  const f=(j*.618+t*.32+Math.exp(-a))%1;
  g.globalAlpha=sin(f*PI);oval(1054+sin(j*32+f*4)*16,763-f*46,1.15,1.8,cyan);
 }
});
art('server-rack','Server rack',[709,563,88,109],[884,690,106,144],(t,a)=>{
 cut('M894 753L913 744 923 748 923 737 941 729 963 736 963 795 920 817 895 826Z');
 for(let j=0;j<12;j++){
  const x=910+(j%3)*21,y=767+Math.floor(j/3)*12-j%3*10;
  if(sin(j*5+t*1.9+Math.exp(-a)*5)>.2)halo(x,y,4,j%2?'#00efff':'#ffae25',.87);
 }
});
function sconce(t,a){
 pivot(1107,352,.05*sin(a*6)*Math.exp(-a),()=>{
  cut('M1104 348H1110V355L1122 363 1120 390 1107 397 1094 392 1093 364 1104 355Z');
  gleam(1107,377,45,t);
 });
}
art('study-lamp','Desk lantern',[858,273,74,87],[1063,326,88,103],sconce);
art('desk-lamp','Corner lantern',[1090,289,78,92],[1400,379,87,105],(t,a)=>{
 pivot(1444,409,.05*sin(a*6)*Math.exp(-a),()=>{
  cut('M1440 401L1448 402 1449 411 1459 419 1458 447 1443 455 1428 448 1427 420 1439 411Z');
  gleam(1443,435,43,t);
 });
});
art('desk-keys','Keyboard and mouse',[963,366,67,21],[1254,452,86,24],(t,a)=>{
 cut('M1267 455L1311 462 1297 473 1257 465Z M1315 467Q1327 460 1334 470L1327 475 1311 473Z');
 if(a<1)halo(1268+30*a,462+5*a,5,'#98faff',.65);
});
art('study-books','Study bookshelf',[907,267,97,65],[1127,316,112,79],(t,a)=>{
 cut('M1132 385L1139 383 1139 357 1145 355 1146 350 1158 352 1173 344 1185 342 1193 347 1204 340 1217 347 1218 368 1226 365 1228 374 1143 395 1133 390Z');
 if(a<1.7)halo(1198,362,27,'#ffcf72',.5*sin(a*PI/1.7));
});
art('desk-mug','Steaming desk mug',[1066,349,34,53],[1331,413,43,67],(t,a)=>{
 oval(1349,474,12,4,'#321b3570');
 cut('M1337 453Q1343 448 1355 452L1357 458Q1368 457 1363 469L1356 471 1355 477Q1347 481 1337 476Z');
 for(let j=0;j<18;j++){
  const f=(j/18+t*.37)%1;
  g.globalAlpha=.105*sin(f*PI);oval(1346+sin(t*2-f*6)*4,452-f*(27+8*Math.exp(-a)),2+3*f,3,'#fff1df');
 }
});
art('crystal-cabinet','Starlight cabinet',[1123,358,75,115],[1394,457,95,147],(t,a)=>{
 oval(1442,587,37,10,'#35203e66');
 cut('M1407 536L1430 529 1422 523 1424 504Q1403 476 1437 466Q1471 464 1463 500L1457 510 1461 526 1473 530 1474 582 1456 596 1408 588Z');
 halo(1443,494,27,'#c395ff',.28+.45*Math.exp(-a));
 for(let i=0;i<6;i++)star(1442+13*sin(t*.47+i),489+10*cos(t*.8+i*3),1.1+.6*sin(t*2+i),cyan);
});
art('lab-displays','Lab instrument screens',[890,551,112,74],[1105,678,167,110],(t,a)=>{
 cut('M1115 687L1161 693 1160 725 1115 718Z M1170 707L1216 716 1216 751 1170 742Z M1221 720L1264 728 1264 765 1221 756Z M1109 736L1146 741 1146 772 1109 767Z');
 for(const [x,y] of [[1119,690],[1174,711],[1224,724],[1112,740]]){
  const f=(t*.25+x*.03+Math.exp(-a))%1;
  path('#6defff69',1.25,x,y+f*20,x+30,y+5+f*20);halo(x+14,y+12,24,'#57dcff',.18);
 }
});
art('lab-bench','Lab bench and equipment',[899,616,141,93],[1106,757,193,125],(t,a)=>{
 oval(1197,857,74,14,'#231b3c66');
 cut('M1118 814L1143 800 1144 795 1157 798 1168 789 1165 773 1179 772 1184 790 1195 792 1195 784 1211 778 1242 784 1242 805 1253 808 1260 797 1276 796 1292 811 1283 819 1284 834 1268 840 1255 862 1222 875 1180 866 1168 874 1120 866Z');
 halo(1226,803,12,'#ffb53d',.4+.35*sin(t*1.8));if(a<2)star(1169,778,5*sin(a*PI/2),cyan);
});
art('lab-lamp','Lab lantern',[993,567,62,78],[1254,717,80,101],(t,a)=>{
 pivot(1295,749,.07*sin(6*a)*Math.exp(-a),()=>{
  cut('M1290 750H1298V756L1308 761 1307 787 1295 792 1283 785 1282 762 1291 756Z');
  gleam(1295,775,36,t);
 });
});
art('terrace-fern','Terrace fern',[622,419,61,63],[817,465,78,89],(t,a)=>{
 oval(850,542,23,6,'#27132766');
 cut('M828 516L875 512 873 529 866 548 842 549 832 540Z');
 pivot(850,522,.015*sin(t*.8)+.08*sin(a*7)*Math.exp(-a),()=>cut('M828 520L822 505 833 506 825 490 839 494 845 482 852 493 859 480 873 479 865 496 879 490 884 503 876 501 885 516 868 510 867 520Z'));
});
sprite('table-light','',[0,0,300,216],(t,a)=>{
 halo(164,58,58,'#49eeff',.24+.42*Math.exp(-a));
 for(let i=0;i<3;i++)oval(164,43,Math.abs(39*cos(t*.55+i*PI/3)),39,null,'#d2ffffbf',1.55);
 for(let i=0;i<2;i++){
  const x=i?239:74;
  for(let k=0;k<19;k++){
   const f=(k/19+t*.36+i*.35)%1;
   oval(x+sin(f*7-t*2)*5,62-f*48,2+4*f,4,'rgba(255,247,237,'+.14*sin(f*PI)+')');
  }
 }
},'coffee-table');
sprite('water','',[0,0,330,230],(t,a)=>{
 g.save();g.clip(new Path2D('M59 62Q128 19 235 52L235 89Q153 113 64 77Z'));
 for(let j=0;j<25;j++){
  const x=80+(j*37)%152+4*sin(t+j),y=48+j*13%48;
  path('rgba(171,255,255,'+(.18+.15*sin(j+t*2))+')',1,x,y,x+6,y-.6);
 }
 for(const [x,y] of [[128,65],[180,79],[155,56]]){
  const f=(t*.42+x*.21)%1;oval(x,y,4+f*20,2+f*7,null,'rgba(195,255,255,'+.54*(1-f)+')');
 }
 if(a<2)oval(161,74,45*a,18*a,null,'rgba(255,255,255,'+(1-a/2)+')',1.4);
 g.restore();
 for(let i=0;i<20;i++){
  const f=(t*(.49+i%4*.035)+i*.618)%1,x=186+i*1.98+sin(t*2+i)*1.2,y=103+f*126;
  path('rgba(211,255,255,'+.7*sin(f*PI)+')',1+i%2,x-6*(1-f)**12,y,x,y+7+f*15);
 }
},'koi-pond');
sprite('petals','',[0,0,260,241],(t,a)=>{
 for(let i=0;i<20;i++){
  if(i>7&&a>3)break;
  const f=i>7?Math.min(1,a/2.6):((t*.11+i*.62)%1);
  g.globalAlpha=sin(f*PI);g.save();g.translate(25+i*31%190+18*sin(i+5*f),54+i%3*13+f*149);g.rotate(t+i);oval(0,0,3,1.5,'#ffd4ec');g.restore();
 }
},'blossom-tree');
sprite('thruster','',[0,0,473,166],(t,a)=>{
 g.translate(274,79);g.rotate(-.23);
 for(let j=0;j<12;j++){
  const f=(t*.65+j*.618)%1;
  g.globalAlpha=sin(f*PI);path(j%2?'#94faff':'#c282ff',1.5,-f*219,6*sin(j),-f*219-18,6*sin(j));
 }
 halo(-12,0,36,'#73f7ff',.6+.35*Math.exp(-a));
},'rocket');
let time=0,last=-1,paused=false;
function frame(ms){
 requestAnimationFrame(frame);
 if(ms-last<40)return;
 const editing=stage.classList.contains('layout-editing');
 const freeze=editing||reduce.matches||!motion.checked;
 const raw=stage.dataset.foundation==='raw'&&!$('layered-house').hidden;
 if(!freeze)time+=Math.min(.12,(ms-last)/1000);
 last=ms;
 for(const o of objects){
  const {id,c,w,h,parent}=o;
  const hidden=!raw||(parent?parent.hidden||freeze:!o.enabled.checked)||
   (gardenParts.has(id)&&$('layered-greenhouse').hidden);
  const wasHidden=c.hidden;
  if(hidden!==wasHidden)c.hidden=hidden;
  if(hidden||(paused&&freeze&&!wasHidden))continue;
  g=o.ctx;g.setTransform(2,0,0,2,0,0);g.clearRect(0,0,w,h);g.save();
  g.lineJoin='round';g.lineCap='round';o.draw(time,time-o.at);g.restore();
 }
 paused=freeze;
}
stage.addEventListener('click',e=>{
 if(stage.classList.contains('layout-editing')||e.target.closest('button,details,input,select')||!motion.checked||reduce.matches)return;
 const matches=objects.filter(o=>{
  if(o.c.hidden)return false;
  const r=o.c.getBoundingClientRect();
  if(e.clientX<r.left||e.clientX>r.right||e.clientY<r.top||e.clientY>r.bottom)return false;
  if(o.parent)return true;
  const angle=-parseFloat(o.c.style.transform.match(/-?[\d.]+/)?.[0]||0)*PI/180;
  const x=e.clientX-r.left-r.width/2,y=e.clientY-r.top-r.height/2;
  const u=(x*cos(angle)-y*sin(angle))/o.c.offsetWidth+.5,v=(x*sin(angle)+y*cos(angle))/o.c.offsetHeight+.5;
  return u>=0&&u<=1&&v>=0&&v<=1&&o.ctx.getImageData(Math.floor(u*o.c.width)-6,Math.floor(v*o.c.height)-6,13,13).data.some((a,i)=>i%4===3&&a>20);
 }).sort((a,b)=>Number(b.c.style.zIndex)-Number(a.c.style.zIndex));
 if(matches.length)matches[0].at=time;
});
requestAnimationFrame(frame);
})();

(()=>{if(!document.documentElement.classList.contains('layered-home'))return;
const $=id=>document.getElementById(id),stage=$('layered-stage'),button=$('layout-edit-toggle'),panel=$('layout-editor'),selector=$('layout-object'),lock=$('layout-lock'),message=$('layout-message');
const W=1344,H=756,KEY='personalrealm.raw-furniture.layout.v1',defaults={...stage.realmDefaults,...($('layered-kitchen')?{kitchen:[27,0,523,424]}:{}),"sofa":[289,342,340,146],"rug":[305,434,350,114],"coffee-table":[412,419,130,94],"workstation":[857,341,284,121],"desk-monitors":[919,332,150,56],"desk-chair":[969,400,49,67],"potted-plant":[1210,391,64,72],"blossom-tree":[42,335,190,176],"koi-pond":[55,520,255,178],"stair-rail-left":[497,476,190,236],"stair-rail-right":[658,472,150,211],"terrace-fence":[520,195,330,137],"rocket":[900,40,250,88]},ids=Object.keys(defaults),fields=['x','y','w','h'].map(k=>$('layout-'+k));
const clone=o=>JSON.parse(JSON.stringify(o)),clamp=(v,l,h)=>Math.max(l,Math.min(h,v));
const angleField=$('layout-angle'),normalize=a=>Number.isFinite(a)?((Math.round(a)+180)%360+360)%360-180:0;
const zeroAngles=()=>Object.fromEntries(ids.map(id=>[id,0]));
// Back-to-front. The architecture anchors are fixed relative to each other,
// but editable objects can cross them (e.g. behind the house).
const defaultOrder=['dome','rocket','house','greenhouse',...($('layered-kitchen')?['kitchen']:[]),'rug','rails','player-fx','sofa','workstation','coffee-table','desk-monitors','desk-chair','potted-plant','blossom-tree','koi-pond','terrace-fence',...Object.keys(stage.realmDefaults||{}),'stair-rail-left','stair-rail-right'];
const anchors=defaultOrder.filter(id=>!ids.includes(id));
const anchorNames={dome:'Observatory dome',house:'House architecture',greenhouse:'Greenhouse',rails:'Legacy rail overlay', 'player-fx':'Floor shadows / effects'};
function normalizeOrder(input){
 if(!Array.isArray(input))return [...defaultOrder];
 const order=[...new Set(input.filter(id=>defaultOrder.includes(id)))];
 const fixed=order.filter(id=>anchors.includes(id));
 if(fixed.some((id,i)=>i&&anchors.indexOf(id)<anchors.indexOf(fixed[i-1])))return [...defaultOrder];
 for(const id of defaultOrder)if(!order.includes(id)){
  const after=defaultOrder.slice(defaultOrder.indexOf(id)+1).find(n=>order.includes(n));
  order.splice(after?order.indexOf(after):order.length,0,id);
 }
 return order;
}
function moveLayer(order,id,to){
 const result=[...order],from=result.indexOf(id);
 if(from<0||(!ids.includes(id)&&!isPart(id)))return result;
 result.splice(from,1);result.splice(clamp(to,0,result.length),0,id);return result;
}
function resetLayer(order,id,defaultOrder){
 const next=order.filter(n=>n!==id),rank=defaultOrder.indexOf(id);
 const after=next.find(n=>defaultOrder.indexOf(n)>rank);
 next.splice(after?next.indexOf(after):next.length,0,id);return next;
}
let boxes=clone(defaults),rotations=zeroAngles(),layerOrder=[...defaultOrder],history=[],editing=false,drag=null;
// Sprite rectangles live in the kitchen's 900 x 730 coordinates. This keeps
// their offsets intact when the entire room moves, turns or changes size.
const partMap=new Map(),partIds=[],isPart=id=>partMap.has(id);
let partOrder=[],partRoot=null,savedKitchen=null;
const sceneOnly=obj=>Object.fromEntries(ids.map(id=>[id,obj[id]]));
function kitchenPacket(){
 if(!partRoot)return savedKitchen;
 const objects={},angles={};
 for(const id of partIds){
  const name=partMap.get(id).id;
  if(boxes[id].some((v,i)=>v!==defaults[id][i]))objects[name]=boxes[id];
  if(rotations[id])angles[name]=rotations[id];
 }
 return {canvas:[900,730],objects,rotations:angles,layerOrder:partOrder.map(id=>partMap.get(id).id)};
}
function localBox(b){
 if(!Array.isArray(b)||b.length!==4||!b.every(Number.isFinite))return null;
 const [x,y,w,h]=b.map(Math.round);
 return [clamp(x,-3600,3600),clamp(y,-3000,3000),clamp(w,1,2400),clamp(h,1,2000)];
}
function initParts(rig){
 if(partRoot||!rig?.root)return;
 partRoot=rig.root;
 let group;
 for(const p of rig.parts){
  const id='kitchen/'+p.id;
  partIds.push(id);partMap.set(id,p);
  defaults[id]=[p.x,p.y,p.w,p.h];
  boxes[id]=localBox(savedKitchen?.objects?.[p.id])||[...defaults[id]];
  rotations[id]=normalize(savedKitchen?.rotations?.[p.id]);
  if(!group||group.label!=='Kitchen · '+p.group){
   group=document.createElement('optgroup');group.label='Kitchen · '+p.group;selector.append(group);
  }
  group.append(new Option(p.id.replaceAll('-',' '),id));
  p.alphaMask=p.sprite.getContext('2d').getImageData(0,0,p.w,p.h).data;
 }
 const order=Array.isArray(savedKitchen?.layerOrder)?savedKitchen.layerOrder:[];
 partOrder=[...new Set([...order.map(n=>'kitchen/'+n).filter(isPart),...partIds])];
 for(const prev of history){
  for(const id of partIds){prev.boxes[id]=[...boxes[id]];prev.rotations[id]=rotations[id]}
  prev.partOrder=[...partOrder];
 }
 partRoot.addEventListener('kitchen-visibility',()=>{if(isPart(selector.value))sync()});
 sync();
}
function localPoint([x,y]){
 const [l,t,w,h]=boxes.kitchen,a=-rotations.kitchen*Math.PI/180,c=Math.cos(a),s=Math.sin(a);
 x-=l+w/2;y-=t+h/2;
 return [450+(x*c-y*s)*900/w,365+(x*s+y*c)*730/h];
}
function pickPart(pt){
 if(!partRoot||$('layered-kitchen').hidden)return null;
 const [x,y]=localPoint(pt);
 for(let i=partOrder.length-1;i>=0;i--){
  const id=partOrder[i],p=partMap.get(id);if(!p.visible)continue;
  const [l,t,w,h]=boxes[id],dx=x-l-w/2,dy=y-t-h/2,a=-rotations[id]*Math.PI/180;
  const u=Math.floor(((dx*Math.cos(a)-dy*Math.sin(a))/w+.5)*p.w);
  const v=Math.floor(((dx*Math.sin(a)+dy*Math.cos(a))/h+.5)*p.h);
  if(u>=0&&v>=0&&u<p.w&&v<p.h&&p.alphaMask[(v*p.w+u)*4+3]>28)return id;
 }
 return null;
}
function placePart(el,b,a){
 const [x,y,w,h]=b;
 Object.assign(el.style,{position:'absolute',left:x/9+'%',top:y/7.3+'%',width:w/9+'%',height:h/7.3+'%',transformOrigin:'50% 50%',transform:'rotate('+a+'deg)'});
}
function hidden(id){return isPart(id)?$('layered-kitchen').hidden||!partMap.get(id).visible:$('layered-'+id).hidden}
function activeOrder(){return isPart(selector.value)?partOrder:layerOrder}
const snapshot=()=>({partOrder:[...partOrder],boxes:clone(boxes),rotations:clone(rotations),layerOrder:[...layerOrder]});
function clean(a){if(!Array.isArray(a)||a.length!==4||!a.every(Number.isFinite))return null;const w=clamp(Math.round(a[2]),12,W),h=clamp(Math.round(a[3]),12,H);return [clamp(Math.round(a[0]),0,W-w),clamp(Math.round(a[1]),0,H-h),w,h]}
let storageOK=true;
try{const saved=JSON.parse(localStorage.getItem(KEY)||'null');if(saved?.version===1&&saved.foundation==='raw'&&saved.canvas?.[0]===W&&saved.canvas?.[1]===H){// Retire test placements once, preserving unrelated furniture and a recovery copy.
const backup=KEY+'.before-kitchen-50';
if(!saved.kitchenMotion&&!localStorage.getItem(backup)&&saved.kitchenSprites){
 localStorage.setItem(backup,JSON.stringify(saved));
 saved.kitchenSprites=null;
 if(saved.objects)delete saved.objects.kitchen;
 if(saved.rotations)delete saved.rotations.kitchen;
 if(Array.isArray(saved.layerOrder))saved.layerOrder=resetLayer(saved.layerOrder,'kitchen',defaultOrder);
 localStorage.setItem(KEY,JSON.stringify(saved));
}
savedKitchen=saved.kitchenSprites||null;layerOrder=normalizeOrder(saved.layerOrder);for(const id of ids){const v=clean(saved.objects?.[id]);
const former={'study-books':[895,267,97,65],'desk-mug':[1054,356,34,53],'garden-lamps':[1043,125,137,100],'tomato-bed':[971,177,134,98],'herb-bed':[1084,190,117,96],'orrery':[627,0,252,232],'brass-scope':[562,199,142,150],'potted-plant':[1145,362,55,62],'desk-keys':[937,367,70,21],'lab-core':[780,535,140,148]};
if(former[id]&&v?.every((n,i)=>n===former[id][i])&&!saved.rotations?.[id]&&!saved.realmArt)continue;
const prior63={'study-books':[895,267,97,65],'desk-mug':[1054,356,34,53],'desk-keys':[960,370,70,21],'brass-scope':[580,191,124,149]};
if(saved.realmArt===63&&prior63[id]&&v?.every((n,i)=>n===prior63[id][i])&&!saved.rotations?.[id])continue;
rotations[id]=normalize(saved.rotations?.[id]);if(v){if(id==='workstation'&&saved.deskAsset!=='desk-v25'){const dh=Math.round(v[2]*406/953);boxes[id]=clean([v[0],v[1]+v[3]-dh,v[2],dh])}else if(id==='blossom-tree'&&saved.treeAsset!=='tree-v30'){if(v.every((n,i)=>n===[55,390,175,147][i]))boxes[id]=[...defaults[id]];else{const nh=Math.round(v[2]*241/260);boxes[id]=clean([v[0],v[1]+v[3]-nh,v[2],nh])}}else boxes[id]=v}}const b=defaults.workstation,q=boxes.workstation,sx=q[2]/b[2],sy=q[3]/b[3];for(const id of ['desk-monitors','desk-chair'])if(!clean(saved.objects?.[id])){const a=defaults[id];boxes[id]=clean([q[0]+(a[0]-b[0])*sx,q[1]+(a[1]-b[1])*sy,a[2]*sx,a[3]*sy])}}}catch(e){storageOK=false}
for(const id of ids){const im=$('layered-'+id);im.dataset.layoutId=id;im.draggable=false}
stage.tabIndex=-1;
const outline=document.createElement('div');outline.id='layout-selection';outline.hidden=true;outline.setAttribute('aria-hidden','true');
const handle=document.createElement('span');handle.id='layout-resize';const rotateHandle=document.createElement('span');rotateHandle.id='layout-rotate';outline.append(handle,rotateHandle);stage.append(outline);
function packet(){return {version:1,realmArt:64,kitchenMotion:50,foundation:'raw',canvas:[W,H],deskAsset:'desk-v25',treeAsset:'tree-v30',objects:sceneOnly(boxes),rotations:sceneOnly(rotations),kitchenSprites:kitchenPacket(),layerOrder:[...layerOrder]}}
function save(){try{localStorage.setItem(KEY,JSON.stringify(packet()));storageOK=true}catch(e){storageOK=false}message.textContent=storageOK?'Saved in this browser. Export to share.':'Browser storage unavailable; export to keep your layout.'}
function place(el,b,a){const [x,y,w,h]=b;Object.assign(el.style,{left:x/W*100+'%',top:y/H*100+'%',width:w/W*100+'%',height:h/H*100+'%',transformOrigin:'50% 50%',transform:`rotate(${a}deg)`})}
const layerList=$('layout-layer-list');
function applyLayers(){
 const raw=stage.dataset.foundation==='raw';
 for(const [index,id] of layerOrder.entries()){
  const el=$('layered-'+id);if(el)el.style.zIndex=raw?String((index+1)*10):'';
 }
}
let lastStack="";
function syncLayers(){
 applyLayers();
 const selected=selector.value,order=activeOrder(),key=selected+'|'+order.join(',');
 if(key===lastStack)return;lastStack=key;
 $('layout-layer-controls').querySelector('p').textContent=isPart(selected)?'Front to back within the kitchen. Choose Kitchen and portal to move the whole room.':'Top = front. Move objects across other objects or the fixed architecture layers.';
 layerList.replaceChildren(...[...order].reverse().map(id=>{
  const opt=document.createElement('option');opt.value=id;
  const label=Array.from(selector.options).find(o=>o.value===id)?.text||anchorNames[id]||id;
  opt.textContent=label+(anchors.includes(id)?' (fixed)':'');opt.disabled=anchors.includes(id);return opt;
 }));
 layerList.value=selected;
 const rank=order.indexOf(selected);
 $('layout-layer-status').textContent='Layer '+(order.length-rank)+' of '+order.length+' (front to back)';
 for(const id of ['layout-layer-front','layout-layer-forward'])$(id).disabled=rank===order.length-1;
 for(const id of ['layout-layer-back','layout-layer-backward'])$(id).disabled=rank===0;
}
function sync(){syncLayers();for(const id of ids)place($('layered-'+id),boxes[id],rotations[id]);const part=isPart(selector.value);
 if(partRoot){
  place(partRoot,boxes.kitchen,rotations.kitchen);
  for(const [index,id] of partOrder.entries()){
   const el=partMap.get(id).sprite;
   placePart(el,boxes[id],rotations[id]);el.style.zIndex=index+1;
  }
 }
 const host=part?partRoot:stage;
 if(outline.parentNode!==host)host.append(outline);
 fields.forEach((field,i)=>{
  field.min=part?[-3600,-3000,1,1][i]:i<2?0:12;
  field.max=part?[3600,3000,2400,2000][i]:i%2?H:W;
 });
 const b=boxes[selector.value];fields.forEach((f,i)=>f.value=b[i]);angleField.value=rotations[selector.value];(part?placePart:place)(outline,b,rotations[selector.value]);outline.dataset.label=selector.options[selector.selectedIndex].text+' · '+b[2]+' × '+b[3]+' · '+rotations[selector.value]+'°';outline.hidden=!editing||hidden(selector.value);stage.dispatchEvent(new CustomEvent('layered-layout-change',{detail:{...sceneOnly(boxes),rotations:sceneOnly(rotations),layerOrder:[...layerOrder]}}));$('layout-undo').disabled=!history.length}
function checkpoint(before){if(JSON.stringify(before)===JSON.stringify(snapshot()))return;history.push(before);if(history.length>50)history.shift();sync();save()}
function update(id,b,commit=true){const next=isPart(id)?localBox(b):clean(b);if(!next)return;const before=snapshot();boxes[id]=next;sync();if(commit)checkpoint(before)}
function rotate(id,a,commit=true){const before=snapshot();rotations[id]=normalize(a);sync();if(commit)checkpoint(before)}
function setEditing(on){if(on&&(stage.dataset.foundation!=='raw'||$('layered-house').hidden)){message.textContent='Select raw architecture first.';return}if(drag)finishDrag();editing=on;panel.hidden=!on;button.setAttribute('aria-pressed',String(on));button.textContent=on?'Exit layout editor':'Edit layout';stage.classList.toggle('layout-editing',on);stage.classList.remove('player-active');stage.dispatchEvent(new Event('layered-edit-mode'));sync();if(on){$('layered-tools').open=false;selector.focus();message.textContent=storageOK?'Changes save locally.':'Export to keep changes.'}}
function point(e){const r=stage.getBoundingClientRect();return [(e.clientX-r.left)*W/r.width,(e.clientY-r.top)*H/r.height]}
function finishDrag(){if(!drag)return;const before=drag.before,id=drag.pointer;drag=null;delete outline.dataset.rotating;stage.classList.remove('layout-dragging');if(stage.hasPointerCapture(id))stage.releasePointerCapture(id);checkpoint(before)}
function changeLayer(target){
 const before=snapshot();if(isPart(selector.value))partOrder=moveLayer(partOrder,selector.value,target);else layerOrder=moveLayer(layerOrder,selector.value,target);checkpoint(before);
}
layerList.onchange=()=>{if(ids.includes(layerList.value)||isPart(layerList.value)){selector.value=layerList.value;sync()}};
$('layout-layer-front').onclick=()=>changeLayer(activeOrder().length-1);
$('layout-layer-forward').onclick=()=>changeLayer(activeOrder().indexOf(selector.value)+1);
$('layout-layer-backward').onclick=()=>changeLayer(activeOrder().indexOf(selector.value)-1);
$('layout-layer-back').onclick=()=>changeLayer(0);
button.onclick=()=>setEditing(!editing);$('layout-done').onclick=()=>setEditing(false);selector.onchange=()=>{sync();stage.focus({preventScroll:true})};
stage.addEventListener('pointerdown',e=>{
 if(!editing||e.button!==0||drag)return;
 const resizing=e.target===handle,rotating=e.target===rotateHandle,pt=point(e);
 let id=resizing||rotating?selector.value:e.target.dataset?.layoutId;
 if(!resizing&&!rotating&&partRoot){
  const hit=pickPart(pt);
  if(hit&&(id==='kitchen'||!id||layerOrder.indexOf(id)<layerOrder.indexOf('kitchen')||selector.value===hit))id=e.altKey?'kitchen':hit;
 }
 if((!ids.includes(id)&&!isPart(id))||hidden(id))return;
 e.preventDefault();stage.focus({preventScroll:true});selector.value=id;sync();
 drag={id,pointer:e.pointerId,start:isPart(id)?localPoint(pt):pt,box:[...boxes[id]],before:snapshot(),resize:resizing,rotating,angle:rotations[id]};
 if(rotating)outline.dataset.rotating='true';
 stage.setPointerCapture(e.pointerId);stage.classList.add('layout-dragging')
});
stage.addEventListener('pointermove',e=>{
 if(!drag||e.pointerId!==drag.pointer)return;
 const part=isPart(drag.id),min=part?1:12,maxW=part?2400:W,maxH=part?2000:H;
 const [x,y]=part?localPoint(point(e)):point(e),dx=x-drag.start[0],dy=y-drag.start[1],b=[...drag.box],r=drag.angle*Math.PI/180,c=Math.cos(r),s=Math.sin(r);
 if(drag.rotating){const cx=b[0]+b[2]/2,cy=b[1]+b[3]/2,start=Math.atan2(drag.start[1]-cy,drag.start[0]-cx),end=Math.atan2(y-cy,x-cx);let a=drag.angle+(end-start)*180/Math.PI;if(e.shiftKey)a=Math.round(a/15)*15;rotate(drag.id,a,false);return}
 if(drag.resize){const u=c*dx+s*dy,v=-s*dx+c*dy,ow=b[2],oh=b[3];if(lock.checked){const factor=clamp(1+(Math.abs(u/ow)>=Math.abs(v/oh)?u/ow:v/oh),Math.max(min/ow,min/oh),Math.min(maxW/ow,maxH/oh));b[2]*=factor;b[3]*=factor}else{b[2]=clamp(ow+u,min,maxW);b[3]=clamp(oh+v,min,maxH)}const dw=(b[2]-ow)/2,dh=(b[3]-oh)/2;b[0]+=c*dw-s*dh-dw;b[1]+=s*dw+c*dh-dh
 }else{b[0]+=dx;b[1]+=dy}update(drag.id,b,false)
});
for(const event of ['pointerup','pointercancel','lostpointercapture'])stage.addEventListener(event,e=>{if(drag&&e.pointerId===drag.pointer)finishDrag()});
fields.forEach((field,i)=>field.addEventListener('change',()=>{const b=[...boxes[selector.value]],v=field.valueAsNumber;if(!Number.isFinite(v)){sync();return}if(lock.checked&&i>=2){const part=isPart(selector.value),m=part?1:12,ratio=clamp(v/b[i],Math.max(m/b[2],m/b[3]),Math.min((part?2400:W-b[0])/b[2],(part?2000:H-b[1])/b[3]));b[2]*=ratio;b[3]*=ratio}else b[i]=v;update(selector.value,b)}));
angleField.addEventListener('change',()=>{if(Number.isFinite(angleField.valueAsNumber))rotate(selector.value,angleField.valueAsNumber);else sync()});
$('layout-rotate-left').onclick=()=>rotate(selector.value,rotations[selector.value]-15);
$('layout-rotate-right').onclick=()=>rotate(selector.value,rotations[selector.value]+15);
$('layout-rotate-reset').onclick=()=>rotate(selector.value,0);
window.addEventListener('keydown',e=>{if(!editing)return;if(e.key==='Escape'){setEditing(false);e.preventDefault();return}if(e.target instanceof Element&&e.target.closest('input,select,textarea,button'))return;const key=e.key.toLowerCase();if(key==='q'||key==='e'){e.preventDefault();rotate(selector.value,rotations[selector.value]+(key==='q'?-1:1)*(e.shiftKey?15:1));return}const dir={ArrowLeft:[-1,0],ArrowRight:[1,0],ArrowUp:[0,-1],ArrowDown:[0,1]}[e.key];if(!dir)return;e.preventDefault();const b=[...boxes[selector.value]],step=e.shiftKey?10:1;b[0]+=dir[0]*step;b[1]+=dir[1]*step;update(selector.value,b)});
$('layout-undo').onclick=()=>{if(history.length){const prev=history.pop();boxes=prev.boxes;rotations=prev.rotations;layerOrder=prev.layerOrder;partOrder=prev.partOrder;sync();save()}};
$('layout-reset-object').onclick=()=>{const before=snapshot();boxes[selector.value]=[...defaults[selector.value]];rotations[selector.value]=0;if(isPart(selector.value))partOrder=resetLayer(partOrder,selector.value,partIds);else layerOrder=resetLayer(layerOrder,selector.value,defaultOrder);sync();checkpoint(before)};$('layout-reset').onclick=()=>{const before=snapshot();boxes=clone(defaults);rotations=zeroAngles();for(const id of partIds)rotations[id]=0;partOrder=[...partIds];layerOrder=[...defaultOrder];sync();checkpoint(before)};
$('layout-export').onclick=()=>{const blob=new Blob([JSON.stringify(packet(),null,2)],{type:'application/json'}),url=URL.createObjectURL(blob),a=document.createElement('a');a.href=url;a.download='personalrealm-layout.json';a.click();setTimeout(()=>URL.revokeObjectURL(url),1000);message.textContent='Layout exported. Send the JSON to make it the site default.'};
$('layered-house-select').addEventListener('change',()=>{if(editing)setEditing(false)});
const observer=new MutationObserver(()=>{applyLayers();outline.hidden=!editing||hidden(selector.value);button.disabled=stage.dataset.foundation!=='raw'||$('layered-house').hidden});observer.observe(stage,{attributes:true,attributeFilter:['data-foundation']});for(const id of [...ids,'house'])observer.observe($('layered-'+id),{attributes:true,attributeFilter:['hidden']});button.disabled=stage.dataset.foundation!=='raw'||$('layered-house').hidden;sync();
window.addEventListener('kitchen-ready',()=>initParts(window.kitchenRig),{once:true});
initParts(window.kitchenRig);
})();