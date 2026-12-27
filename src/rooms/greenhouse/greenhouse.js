import {attachRetainedRoomMotion} from '../../engine/render/scene-v2/direct-motion.js';
import {runtimeOptions} from '../../app/runtime-options.js';
import {sceneV2Profile} from '../../engine/render/scene-v2/profile.js';
import {localPivotQuad} from '../../engine/render/scene-v2/direct-composite.js';
import {canvas2D} from "../../engine/render/canvas-context.js";
import { bindDrawRegistration } from "../../engine/render/room-drawing.js";

// Greenhouse is registered in two passes to preserve exact existing depth order.
export function registerGreenhouseStructure({registerArt,getContext,setContext,atlas,canopy,gold,
 cut,gleam,halo,oval,path,pivot,ramp,star,trimVine,
 cacheTimber,timberBeam,timberPost,paintTimberBeam}) {
 const {sin,PI}=Math;
 let g;
 const enter=context=>{g=context;};
 const art=bindDrawRegistration(registerArt,4,getContext,enter);
 // Static timber painting temporarily redirects the compositor's context to
 // its cached surface. Match that redirect for the local room drawing scope.
 const staticTimber=(box,paint)=>cacheTimber(box,()=>{
  const previous=g;g=getContext();
  try{paint()}finally{g=previous}
 });
// Derive all glasshouse pieces from a single registration. Only the leaves and
// pendants move. Frame posts and the terrace edge stay fixed across seams.
const gardenParts=new Set();
function gardenPart(id,name,rect,draw,options={}){
 const [x,y,w,h]=rect;
 const px=u=>Math.round(957+(u-1200)*.824),py=v=>Math.round(82+(v-103)*.824);
 gardenParts.add(id);
 const box=[px(x),py(y),px(x+w)-px(x),py(y+h)-py(y)];
 art(id,name,box,rect,draw);
 // Legacy art wrapper owns canonical geometry. Attach the motion descriptor
 // to that same registered surface, rather than changing the shared art API.
 if(options.retainedMotion&&sceneV2Profile(runtimeOptions.batch)?.directComposites){
  const c=document.getElementById('layered-'+id);
  if(c)try{attachRetainedRoomMotion({c,w:box[2],h:box[3],density:c.width/box[2]},options.retainedMotion);}catch(error){console.warn('Using native greenhouse motion',error);}
 }
}
const arch='M1221 296L1221 209Q1226 170 1290 151L1292 137 1300 147 1311 130 1316 141 1331 132 1334 145 1356 141 1363 127 1371 132 1373 119 1383 124 1390 114 1396 122 1408 117 1409 132 1423 128 1425 143 1469 152 1473 135 1483 146 1493 132 1494 144 1513 150 1505 157 1521 168 1517 175Q1549 196 1549 217L1549 308 1454 340Z';
const leftBed='M1222 307V267L1230 262 1235 243 1254 251 1253 234 1266 239 1277 228 1290 235 1301 224 1310 231 1324 228 1333 235 1346 232 1355 245 1359 263 1370 266 1370 325Z';
const rightBed='M1370 325V266L1381 257 1385 242 1398 248 1403 238 1411 243 1422 243 1427 253 1441 249 1454 258 1468 251 1478 257 1490 245 1500 254 1516 239 1523 252 1548 247 1548 307 1454 341Z';
const pendants=[
 {x:1394,y:164,l:34,cx:1395,cy:215,tilt:0,body:'M1394 197L1406 204 1406 228 1395 231 1384 228 1384 204Z'},
 {x:1440.5,y:187.7,l:20.3,cx:1441,cy:224,tilt:1.2,body:'M1441 208L1450 213 1450 235 1441 239 1431 235 1431 213Z'}
];
const lampKnockout=new Path2D('M1200 100H1560V350H1200Z '+[leftBed,rightBed,...pendants.map(p=>p.body)].join(' '));
let greenhousePane;
gardenPart('garden-glass','Greenhouse glass and roof',[1215,110,340,238],(t,a)=>{
 if(!greenhousePane){
  greenhousePane=document.createElement('canvas');greenhousePane.width=340*2;greenhousePane.height=238*2;
  const outer=g;g=canvas2D(greenhousePane);setContext(g);g.setTransform(2,0,0,2,-1215*2,-110*2);
  g.save();g.clip(new Path2D(arch));
  g.fillStyle=ramp(0,172,0,321,'#454268ba','#71513cbb','#422e3c');
  g.fill(new Path2D('M1225 211C1250 111 1505 116 1545 211L1545 305 1454 335 1225 295Z'));
  // Only bodies move away from the painted rib. Keep the original pane and
  // upper rail uninterrupted around each attachment.
  g.clip(lampKnockout,'evenodd');g.drawImage(canopy,1210,110);g.restore();g=outer;setContext(g);
 }
 g.drawImage(greenhousePane,1215,110,340,238);
 const f=Math.min(a/1.2,1);
 if(f<1){g.save();g.clip(new Path2D(arch));g.globalAlpha=.2*sin(f*PI);path('#fff8cd',16,1190+460*f,114,1100+460*f,306);g.restore()}
});
gardenPart('garden-lamps','Greenhouse lanterns',[1338,151,146,105],(t,a)=>{
 for(const [i,{x,y,l,cx,cy,tilt,body}] of pendants.entries()){
  // Distinct cord lengths have distinct, damped swing phases. The top pin
  // never moves; no ceiling gap or clipped shadow at either extreme.
  const swing=.019*sin(t*(.8+i*.105)+tilt)+.116*sin((5.8+i*.32)*a)*Math.exp(-a*1.85);
  oval(x,y+.1,2.35,1.35,'#745039','#4b3440',.66);
  oval(x-.34,y-.4,1.12,.48,'#e6b375');
  pivot(x,y,swing,()=>{
   path('#5f3e32',2.35,x,y,x,y+l+.75);
   path('#bc8658',.79,x-.38,y+.65,x-.38,y+l+.75);
   cut(body);
   const flicker=.92+.08*sin(t*1.31+i*.8);
   halo(cx,cy,23,'#ffb334',.25*flicker);
   halo(cx,cy+3,33,'#ff9c32',.13*flicker);
  });
 }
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
let gardenLeaves,gardenCornerLeaves;
const gardenRailPoints=[[1209,287],[1475,325],[1563,298]];
const gardenRailBeam=timberBeam(gardenRailPoints,0,1.13);
const gardenRailShoes=[[1225,318],[1256,325],[1290,331],[1322,336],[1359,342],[1397,347],[1434,354],[1510,345],[1535,336],[1558,327]];
function gardenBeamY(x){
 const [a,b]=x<=1475?gardenRailPoints.slice(0,2):gardenRailPoints.slice(1);
 return a[1]+(b[1]-a[1])*(x-a[0])/(b[0]-a[0]);
}
const gardenRailBox=[1205,258,383,177];
const paintGardenRail=staticTimber(gardenRailBox,()=>{
 for(const [x,y] of gardenRailShoes)timberPost(x,y,gardenBeamY(x),{scale:1.08});
 paintTimberBeam(gardenRailBeam);
 for(const [x,y] of [[1211,313],[1475,356],[1560,326]]){
  const top=gardenBeamY(x);
  timberPost(x,y,top,{major:true,scale:.92,height:y-top+5});
 }
});
function gardenVineWave(t,a){return .012*sin(t*.8)+.037*Math.exp(-a)*sin(5*a);}
let gardenMaterialRevision=0;
const gardenTimber=document.getElementById('layered-stair-rail-right');
for(const rail of [gardenTimber,document.getElementById('layered-stair-rail-left')])rail?.addEventListener('load',()=>gardenMaterialRevision++);
function retainedGardenVines(){
 let parts=null,revision=-1;
 return {revision:()=>gardenMaterialRevision,parts(){
  const next=gardenMaterialRevision;
  if(!gardenTimber?.complete||!gardenTimber.naturalWidth||!gardenLeaves||!gardenCornerLeaves)return null;
  if(!parts||next!==revision){
   revision=next;
   const [x,y,w,h]=gardenRailBox,rail=document.createElement('canvas');rail.width=w*2;rail.height=h*2;
   const previous=g,outer=getContext(),ctx=canvas2D(rail);g=ctx;setContext(ctx);ctx.setTransform(2,0,0,2,-x*2,-y*2);
   try{paintGardenRail();}finally{g=previous;setContext(outer);}
   parts=[
   {id:'rail',source:rail,quad:()=>[0,0,1,0,0,1,1,1]},
   {id:'middle-leaves',source:gardenLeaves,quad:wave=>localPivotQuad([1327,311,101,71],[1367,328],wave,gardenRailBox)},
   {id:'corner-leaves',source:gardenCornerLeaves,quad:wave=>localPivotQuad([1518,263,68,90],[1539,306],-wave,gardenRailBox)}
  ];}
  return parts;
 },frame:gardenVineWave};
}
gardenPart('garden-vines','Trailing vines and garden rail',gardenRailBox,(t,a)=>{
 paintGardenRail();
 const wave=gardenVineWave(t,a);
 if(!gardenLeaves){
  gardenLeaves=document.createElement('canvas');
  gardenLeaves.width=101;gardenLeaves.height=71;
  canvas2D(gardenLeaves).drawImage(atlas,1327,311,101,71,0,0,101,71);
  trimVine(gardenLeaves);
 }
 pivot(1367,328,wave,()=>g.drawImage(gardenLeaves,1327,311));
 if(!gardenCornerLeaves){
  gardenCornerLeaves=document.createElement('canvas');gardenCornerLeaves.width=68;gardenCornerLeaves.height=90;
  const ctx=canvas2D(gardenCornerLeaves);ctx.translate(-1518,-263);
  ctx.clip(new Path2D('M1522 303L1528 287 1542 278 1546 268 1558 274 1564 266 1578 278 1583 302 1574 308 1566 343 1556 316 1545 350 1542 324 1533 331Z'));
  ctx.drawImage(atlas,0,0);
  // Separate the hanging leaf silhouette from the orange ledge underneath.
  // Only the dangling section needs a key; retain warm gloss on top.
  const im=ctx.getImageData(0,40,68,50),rgba=im.data;
  for(let j=0;j<rgba.length;j+=4){
   const r=rgba[j],v=rgba[j+1],b=rgba[j+2],tone=v-.77*r;
   rgba[j+3]*=Math.min(1,Math.max(0,(tone+2)/13))*Math.min(1,Math.max(0,(v-b+2)/10));
  }
  ctx.putImageData(im,0,40);
 }
 pivot(1539,306,-wave,()=>g.drawImage(gardenCornerLeaves,1518,263));
},{retainedMotion:retainedGardenVines});
 return gardenParts;
}

export function registerGreenhouseFurniture({registerSprite,registerStudyPart,
 registerAddition,getContext,gardenParts,contact,groundStain,halo,path,pivot,ramp,star}) {
 const {sin,PI}=Math;
 let g;
 const enter=context=>{g=context;};
 const sprite=bindDrawRegistration(registerSprite,3,getContext,enter);
 const studyPart=bindDrawRegistration(registerStudyPart,5,getContext,enter,true);
 const addition=bindDrawRegistration(registerAddition,5,getContext,enter);
// The carpet, seat, table and flower bed all stand behind the foreground rail.
for(const id of ['garden-carpet','garden-table','tea-light','garden-blooms','garden-trail','reading-chair'])gardenParts.add(id);
sprite('garden-carpet','Greenhouse • berry carpet',[1048,203,150,77],()=>{
 const mat=new Path2D('M4 31L77 5 148 24 108 64 4 47Z');
 g.fillStyle=ramp(0,12,12,58,'#451e34','#89283c','#be344b');g.fill(mat);
 g.strokeStyle='#572338';g.lineWidth=1.6;g.stroke(mat);
 path('#fb936c',1.5,9,34,79,9,140,25,105,60,9,44,9,34);
 g.save();g.clip(mat);
 g.lineWidth=.36;g.strokeStyle='#e87b6459';
 for(let j=0;j<10;j++)for(let i=0;i<30;i++){
  const x=8+4.7*i,y=16+j*4.25+(i%2)*1.1;
  const length=1.0+(34*j+17*i)%7*.33;
  path((i+j)%5?'#ffad7d25':'#431c3743',.45,x,y,x+length,y-.4);
 }
 // The tabletop lantern warms only the nearby pile. The west side fades
 // naturally under the chair rather than flattening the rug's colours.
 groundStain(56,29,45,19,.06,[[0,'#ffca765c'],[.56,'#ffb05227'],[1,'#ffb05200']]);
 // The cold greenhouse glazing sits on the other side of the chair.
 groundStain(117,22,37,12,-.31,[[0,'#a2c3c825'],[1,'#8aafc600']]);
 contact(101,43,31,7);
 // Register the shadow to the separate chair's three visible feet.
 contact(77,48,12,4);contact(110,49,13,4);contact(126,34,7,3);
 g.restore();
});
studyPart('garden-table','Greenhouse • reading table',[1061,191,58,69],[292,187,72,67],
 'M299 215L324 209 331 207 357 212 358 218 353 221 353 240 348 242 347 223 333 226 333 245 327 246 327 226 308 223 308 242 302 242 302 221 299 219Z',
 (t,a,paint)=>{
  contact(330,242,31,5);paint();
  // Restore the tabletop underneath the separately lit lantern.
  g.fillStyle=ramp(316,211,339,221,'#b45a22','#ffc665','#c6692e');
  g.fill(new Path2D('M311 215L330 207 351 213 330 219Z'));
 });
studyPart('tea-light','Greenhouse • reading lantern',[1061,191,58,69],[292,187,72,67],
 'M321 214L322 209 323 208 323 199 320 197 327 192 328 189 330 189 331 193 338 197 337 199 336 208 339 212 337 214 330 216Z',
 (t,a,paint)=>{
  paint();halo(329,204,23,'#ffad32',.36+.02*sin(t*.94)+.46*Math.exp(-a));
  if(a<1.6)star(330,204-10*a,3*sin(PI*a/1.6),'#fff4ba');
 });
studyPart('garden-blooms','Greenhouse • pink cosmos',[1167,186,97,69],[416,166,144,86],
 'M419 239L422 231 432 232 424 225 430 221 442 224 438 213 445 211 450 217 456 203 465 213 475 211 476 204 485 205 481 195 490 198 499 191 502 182 509 191 516 176 520 181 517 193 531 188 527 197 543 199 532 207 550 214 539 217 527 214 518 225 493 232 466 242 444 247Z',
 (t,a,paint)=>pivot(484,236,.011*sin(.58*t)+.029*sin(4*a)*Math.exp(-1.45*a),paint));
studyPart('garden-trail','Greenhouse • trailing vines',[973,240,101,71],[206,236,124,91],
 'M216 244L232 243 239 248 254 248 260 253 273 251 288 258 302 254 322 262 320 269 313 265 317 279 313 276 309 306 305 302 303 282 299 273 294 268 285 272 278 263 273 273 277 284 271 298 274 310 268 322 263 305 266 282 260 277 257 294 250 310 246 294 249 275 239 266 232 277 231 291 225 312 220 295 224 272 216 267Z',
 (t,a,paint)=>pivot(264,252,.014*sin(.6*t+1.5)+.026*sin(a*6)*Math.exp(-a),paint));

addition('reading-chair','Greenhouse reading chair',[1108,178,74,78],[1381,234,90,96],
 'M1385 284L1387 270L1404 264Q1412 233 1446 238Q1466 238 1467 253L1466 305L1462 307L1460 283L1453 289L1447 317L1439 324L1402 323L1410 317L1412 301L1399 298L1395 306L1391 303L1394 294L1385 291Z',
 (t,a)=>{g.translate(0,2*Math.exp(-a*3)*sin(13*a))});
}
