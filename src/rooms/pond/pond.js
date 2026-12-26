import {runtimeOptions} from '../../app/runtime-options.js';
import { assetUrl } from "../../app/asset-url.js";
import { bindDrawRegistration } from "../../engine/render/room-drawing.js";

// Pond bank, independent koi state, feeding and the authored falling-water
// ribbon. Room interaction state is private and scheduling stays in renderer.
export function registerPondWater({registerSprite,getContext,setContext,getVisual,
 getTime,requestRepaint,lookup,stage,motion,reduce,accents,gold,oval,path,ramp}) {
 const $=lookup,{sin,cos,PI}=Math;let g;
 const enter=context=>{g=context;};
 const sprite=bindDrawRegistration(registerSprite,3,getContext,enter);
// The bank, moving fish and falling sheet all use the same local coordinates.
const pool=$('layered-koi-pond');
const bank=document.createElement('canvas'),fish=[];
const pondPellets=[],pondNips=[],koiChase=[null,null],pondClaims=new Set();
const biteCount=[0,0];
// Pellets can float for a while. A koi can notice, turn, glide and linger
// over a bite without needing to sprint across the pond.
const koiFeeding={notice:.32,stagger:.36,topSpeed:32,turn:2.4,betweenBites:.72,rest:1.9,foodLife:28};
let pondToken=0,pondStep=0,pondQuietFeed=[],pondQuietTimer=0;
const lilyPads=document.createElement('canvas');
lilyPads.width=360;lilyPads.height=108;
// Cache leaf and flower silhouettes from the fish-free pond, in bank pixel space.
function prepareLilyPads(c){
 const ctx=lilyPads.getContext('2d'),w=lilyPads.width,h=lilyPads.height;
 const pixels=c.getImageData(160-15,666-605,w,h),d=pixels.data;
 const mask=new Uint8Array(w*h);
 for(let p=0;p<mask.length;p++){
  const r=d[p*4],green=d[p*4+1],b=d[p*4+2];
  if(green>b+3 || r>b+5 || (r>88 && r>b*.85 && green>60))mask[p]=1;
 }
 for(let p=w+1;p<mask.length-w-1;p++){
  if(mask[p])continue;
  const adjacent=mask[p-1]+mask[p+1]+mask[p-w]+mask[p+w];
  d[p*4+3]=adjacent>=2?255:adjacent?145:0;
 }
 ctx.putImageData(pixels,0,0)
}
bank.width=560;bank.height=320;
const pondStartup=new Image();
pondStartup.src=assetUrl('layered/pond-startup-v1.webp');
const lip=x=>689+.366*(x-54);
const waterShape=new Path2D('M76 683L202 684L242 675L391 670L508 697L516 730L477 756L414 767L354 781L292 763Z');
// Follow the waterline in screen space. Each slab recedes into the
// terrace, with its shallow face leaning into the water.
const rimFootprint=[
 [[420,554.5],[427,551.6],2.8],
 [[415.4,562],[424.4,559.4],5.1],
 [[411.2,569.8],[421.9,567.2],5],
 [[407.4,577.8],[419.2,575],4.5],
 [[404.2,584.2],[416.4,582.5],3.9],
 [[400.7,590],[411,589.7],2.2]
];
const rimSpace=[15,605,560/448,320/256,12,484];
const rimWaterFeet=rimFootprint.map(([[x,y],_,drop])=>[x-.65,y+drop]);
const rimSwatches=[
 {top:[[434,659],[453,663],[445,655]],face:[[434,661],[456,666],[434,669]]},
 {top:[[464,663.7],[478,667.4],[474,660.8]],face:[[465,667],[477,670],[465,673.8]]},
 {top:[[438,659.7],[453,663],[449,655.4]],face:[[437,662],[452,666],[437,669.6]]}
];
function rimPath(c,points){
 c.beginPath();
 points.forEach(([x,y],i)=>i?c.lineTo(x,y):c.moveTo(x,y));
 c.closePath();
}
function rimTexture(c,source,to){
 // Register the three source corners to the water-front, following edge and
 // inner/back corners, then clip out everything outside this stone face.
 const [[sx,sy],[tx,ty],[ux,uy]]=source,[a,b,,d]=to;
 const u=tx-sx,v=ty-sy,w=ux-sx,z=uy-sy,det=u*z-v*w;
 const X=b[0]-a[0],Y=b[1]-a[1],U=d[0]-a[0],V=d[1]-a[1];
 const m=(X*z-U*v)/det,n=(Y*z-V*v)/det,o=(U*u-X*w)/det,p=(V*u-Y*w)/det;
 c.save();rimPath(c,to);c.clip();
 c.transform(m,n,o,p,a[0]-m*sx-o*sy,a[1]-n*sx-p*sy);
 c.filter='saturate(69%) brightness(97%) contrast(93%)';
 c.drawImage(accents,0,0);c.restore();
}
function fitPondRim(c){
 const [u,v,sx,sy,x,y]=rimSpace;
 c.save();c.translate(u,v);c.scale(sx,sy);c.translate(-x,-y);
 for(let i=0;i<rimFootprint.length-1;i++){
  const [a,d]=rimFootprint[i],[b,e]=rimFootprint[i+1],f=rimWaterFeet[i],g=rimWaterFeet[i+1];
  const tex=rimSwatches[i%rimSwatches.length];
  c.beginPath();c.moveTo(d[0]-.3,d[1]+.2);c.lineTo(e[0]-.3,e[1]+.2);
  c.strokeStyle='#49374658';c.lineWidth=1.5;c.stroke();
  rimTexture(c,tex.face,[a,b,g,f]);
  rimTexture(c,tex.top,[a,b,e,d]);
  // Slightly broken bevels and dark recessed joints, like the far rim.
  c.lineCap='round';c.beginPath();c.moveTo(a[0]+.25,a[1]+.7);c.lineTo(b[0]+.15,b[1]-.75);
  c.strokeStyle='#dbcccda0';c.lineWidth=.75;c.stroke();
  c.beginPath();c.moveTo(e[0]-.45,e[1]+.18);c.lineTo(b[0],b[1]);c.lineTo(g[0],g[1]-.25);
  c.strokeStyle='#30283ca6';c.lineWidth=.95;c.stroke();
  c.beginPath();c.moveTo(f[0]+.1,f[1]-.1);c.lineTo(g[0]+.1,g[1]-.4);
  c.strokeStyle='#304e6780';c.lineWidth=.65;c.stroke();
 }
 // Low moss follows the top bevels, not the vertical water faces.
 // Staggering these patches softens the join from the round boulders to the coping.
 for(const [i,[x,y,w,h]] of [[347,526,4.8,1.9],[355,527,3.4,1.5],
    [366,528,3,1.3],[375,532,4.6,1.55],[390,537,3.4,1.2],[401,540,4.6,1.45],
    [413,545,3.6,1.3],[419,553,2.8,1.1],[420,559,3.1,1.2],[417,568,3.0,1.3],
    [413,576,2.7,1.15],[409,584,2.9,1.35]].entries()){
  c.fillStyle='#55563eb5';
  rimPath(c,[[x-w,y],[x-w*.53,y-h],[x+w*.21,y-h*.76],[x+w,y+.1],
   [x+w*.48,y+h],[x-w*.4,y+h*.7]]);
  c.fill();
  for(let j=0;j<9;j++){
   const dx=(((j*13+i*7)%19)/18-.5)*w*1.36,dy=(((j*11+i*3)%17)/16-.5)*h;
   c.fillStyle=['#899053c7','#acac69b3','#71814bdb','#b7aa738a'][j%4];
   c.fillRect(x+dx,y+dy,.55+(j%3)*.25,.55+(j%2)*.23);
  }
 }
 // The new shoots grow from the landward joints, leaving the stone tops
 // and water faces readable. All foliage is painted into the cached bank.
 for(const [x,y,scale,turn] of [[425.3,561.9,1.05,-.29],[422.4,567.9,.84,.36],[419.4,574.8,1.12,.17],[416.2,580.7,.85,-.39],[412.9,585.2,.99,-.23],[409.7,589.6,.57,.51]]){
  c.save();c.translate(x,y);c.rotate(turn);c.scale(scale,scale);
  const blades=[
   ['M0 0Q-3-4-6-3Q-5-1 0 0Z','#5d6841'],
   ['M0 0Q-4-7-6-6Q-5-3 0 0Z','#899154'],
   ['M0 0Q-1-6 0-8Q2-6 0 0Z','#697849'],
   ['M0 0Q1-7 4-7Q4-4 0 0Z','#a4a96a'],
   ['M0 0Q3-4 6-3Q4-.7 0 0Z','#697848'],
   ['M0 0Q3-2 5-1Q4 .8 0 0Z','#52613c']
  ];
  c.fillStyle='#49334072';c.beginPath();c.ellipse(.5,.5,4,1,0,0,2*Math.PI);c.fill();
  for(const [outline,color] of blades){c.fillStyle=color;c.fill(new Path2D(outline))}
  c.fillStyle='#c2bb78';c.fillRect(2.9,-6.2,1,.85);
  c.fillStyle='#ac836b';c.fillRect(-5,-4.7,.9,.78);
  c.restore();
 }
 c.restore();
}
// Keep moving water behind the stone face, including along the angled joint.
const pondWaterGap=new Path2D();
pondWaterGap.rect(0,0,1670,942);
const rimLoop=[...rimWaterFeet,...rimFootprint.map(([,land])=>land).reverse()];
rimLoop.forEach(([x,y],i)=>{
 const [u,v,sx,sy,rx,ry]=rimSpace;
 pondWaterGap[i?'lineTo':'moveTo'](u+(x-rx)*sx,v+(y-ry)*sy);
});
pondWaterGap.closePath();
function preparePool(){
 const c=bank.getContext('2d');
 // The bank retouch, lily cutouts, and koi cel geometry are invariant.
 // Restore the lossless bake and keep all movement/hit logic live.
 if(pondStartup.naturalWidth===560&&pondStartup.naturalHeight===448){
  c.drawImage(pondStartup,0,0,560,320,0,0,560,320);
  c.translate(-15,-605);
  lilyPads.getContext('2d').drawImage(pondStartup,0,340,360,108,0,0,360,108);
  for(const [top,width] of [[340,82],[387,88]]){
   const body=document.createElement('canvas');body.width=width;body.height=47;
   body.getContext('2d').drawImage(pondStartup,362,top,width,47,0,0,width,47);
   fish.push(body);
  }
  pool.style.opacity='0';
  return;
 }
 c.translate(-15,-605);
 const edge=new Path2D('M24 654L57 643L70 648L88 631L97 647L123 653L136 647L163 659L177 646L199 654L225 638L242 623L251 634L271 625L298 643L309 634L327 639L345 626L362 637L373 629L390 640L406 639L420 652L432 647L449 658L505 671L546 689L525 706L514 747L537 759L559 775L559 793L535 801L514 821L508 846L499 873L495 883L487 860L480 850L470 916L464 919L458 874L450 866L436 920L427 921L421 878L410 891L395 889L380 872L365 867L350 909L344 914L339 865L329 891L324 896L318 856L312 851L302 876L297 878L291 844L282 852L279 830L266 829L263 773L55 696L53 774L26 756Z');
 c.save();c.clip(edge);
 c.filter='saturate(69%) brightness(97%) contrast(93%)';c.drawImage(accents,0,0);c.filter='none';
 // Recover open water behind both koi. Preserve lily pads around their swim lanes.
 c.save();c.clip(waterShape);
 for(const [x,y] of [[354,710],[418,728]]){
  c.save();c.translate(x,y);c.rotate(-.29);c.scale(1,.44);
  const f=c.createRadialGradient(0,0,39,0,0,54);
  f.addColorStop(0,'#165779');f.addColorStop(1,'#16577900');
  c.fillStyle=f;c.fillRect(-55,-55,110,110);c.restore()
 }
 for(let j=0;j<235;j++){
  const x=303+((j*137)%161),y=682+(j*73)%68;
  if(Math.min(Math.hypot(x-354,2*(y-710)),Math.hypot(x-418,2*(y-728)))>47)continue;
  c.fillStyle=j%2?'#72c7cb30':'#0c305749';c.fillRect(x,y,j%7+1,1)
 }
 const tint=c.createLinearGradient(0,672,0,775);tint.addColorStop(0,'#122e49a0');tint.addColorStop(1,'#23989d44');
 c.fillStyle=tint;c.fillRect(45,663,500,120);c.restore();c.restore();
 // Suppress sky around the individual trailing leaves along the underside.
 const region=c.getImageData(0,0,560,320),d=region.data;
 for(let y=809;y<923;y++)for(let x=276;x<522;x++){
  const i=((y-605)*560+x-15)*4;
  if(y<835&&x>352&&x<410)continue;
  if(d[i+2]>d[i]*1.12&&d[i+2]>d[i+1]*1.2)d[i+3]=0
 }
 c.putImageData(region,0,0);
 // Draw separate saplings in the gap between the old tree roots and the new bank.
 function borderPlants(x,y,scale){
  c.save();c.translate(x,y);c.scale(scale,scale);c.translate(-307,-646);
  c.filter='saturate(75%)';
  c.clip(new Path2D('M243 653L246 642L254 641L249 633L263 636L261 627L267 632L276 626L276 631L287 629L283 636L295 640L307 638L312 630L320 634L327 623L337 626L341 618L348 625L359 624L355 631L368 636L365 641L383 636L388 644L375 658L349 664L324 658L303 662L277 654L258 666Z'));
  c.drawImage(accents,0,0);c.restore()
 }
 fitPondRim(c);
 borderPlants(137,645,1.05);borderPlants(78,647,.61);borderPlants(221,648,.55);
 borderPlants(524,701,.47);
 const paths=['M318 723Q321 711 340 704L355 693L354 700L374 699L388 690L385 700L391 709L376 707L358 721L361 727L344 725Q332 729 318 723Z',
 'M384 740Q387 724 406 719L419 710L417 717L439 715L452 706L449 717L455 725L439 723L419 740L424 744L410 742Q397 746 384 740Z'];
 for(const [i,x,y] of [[0,354,710],[1,419,727]]){
  const body=document.createElement('canvas');body.width=i===1?88:82;body.height=47;
  const ctx=body.getContext('2d');ctx.save();ctx.translate(41-x,23-y);ctx.clip(new Path2D(paths[i]));
  ctx.filter='saturate(82%)';ctx.drawImage(accents,0,0);ctx.restore();
  if(i===1){
   tintSapphireKoi(ctx,body.width,body.height);
   paintRibbonKoi(ctx);
  }
  fish.push(body);
 }
 prepareLilyPads(c);
 pool.style.opacity='0';requestRepaint()
}
function tintSapphireKoi(ctx,w,h){
 const im=ctx.getImageData(0,0,w,h),d=im.data;
 const mix=(a,b,t)=>a+(b-a)*t;
 for(let i=0;i<d.length;i+=4){
  const r=d[i],g=d[i+1],b=d[i+2];
  if(!d[i+3]||r<g*1.09||r<b*1.28)continue; // Keep the white fins, black eye and gold sheen.
  const x=i/4%w,f=x/(w-1),swatch=f<.56?[56,157,210]:[111,101,199];
  const m=Math.min(1,Math.max(0,(r-g)/56)),l=.24+.86*(.24*r+.53*g+.23*b)/185;
  const flash=Math.sin(x*.37+Math.floor(i/4/w)*.26)*4;
  d[i]=mix(r,swatch[0]*l+flash,m);d[i+1]=mix(g,swatch[1]*l+flash,m);d[i+2]=mix(b,swatch[2]*l+flash,m);
 }
 ctx.putImageData(im,0,0);
}
function paintRibbonKoi(ctx){
 // The blue koi has a forked ribbon tail and pearl markings rather than
 // the orange koi's compact fins and original stripe pattern.
 ctx.setTransform(1,0,0,1,0,0);
 ctx.filter='none';
 ctx.save();
 ctx.globalCompositeOperation='destination-out';
 ctx.fillRect(64,0,25,47);
 ctx.globalCompositeOperation='destination-over';
 const fin=ctx.createLinearGradient(56,18,87,10);
 fin.addColorStop(0,'#48aeb9');fin.addColorStop(.5,'#7286c6');fin.addColorStop(1,'#ac81bd');
 const tail=new Path2D('M58 13Q68 15 74 7Q79 2 86 2 79 10 78 15 76 19 72 21 79 21 86 29 88 32 87 36 79 32 74 29 65 25 58 21Z');
 ctx.fillStyle=fin;ctx.strokeStyle='#3c567c';ctx.lineWidth=1.1;ctx.stroke(tail);ctx.fill(tail);
 const lower=new Path2D('M28 29Q36 33 41 43 32 41 25 35L24 32Z');
 ctx.fillStyle='#5e9db9';ctx.strokeStyle='#355a79';ctx.stroke(lower);ctx.fill(lower);
 const dorsal=new Path2D('M30 14Q41 8 48 7 44 13 39 16Z');
 ctx.fillStyle='#76bfc6';ctx.strokeStyle='#365879';ctx.stroke(dorsal);ctx.fill(dorsal);
 ctx.globalCompositeOperation='source-atop';
 ctx.lineWidth=1.05;ctx.lineCap='round';ctx.strokeStyle='#c9f4dcba';
 ctx.stroke(new Path2D('M64 17Q71 16 76 9Q80 5 84 4 M65 21Q73 24 78 28L85 33 M28 32Q33 37 38 41 M34 13L43 9'));
 for(const [x,y,r] of [[25,22,2.8],[32,20,2.25],[39,19,1.78],[46,18,1.14]]){
  const mark=new Path2D('M'+(x-r)+' '+y+'L'+x+' '+(y-r*.72)+' '+(x+r)+' '+y+' '+x+' '+(y+r*.77)+'Z');
  ctx.fillStyle='#21557db0';ctx.lineWidth=2.5;ctx.strokeStyle='#21557da0';ctx.stroke(mark);
  ctx.fillStyle='#d0f7d9';ctx.fill(mark);
 }
 ctx.restore();
}
const feedSpace=new Path2D('M121 694L244 689L389 682L484 703L493 723L468 744L417 756L355 766L290 746Z');
function inPondPath(shape,x,y){
 // The bank context is translated back to the atlas origin during preparation.
 return bank.getContext('2d').isPointInPath(shape,x-15,y-605);
}
function openPondWater(x,y){
 if(!inPondPath(waterShape,x,y))return false;
 const [r,g,b,a]=bank.getContext('2d').getImageData(Math.floor(x-15),Math.floor(y-605),1,1).data;
 return a>190&&b>r+15&&g>r+7; // Stones, lily leaves, and the patio are not feeding targets.
}
function pondPoint(e,water){
 const r=water.c.getBoundingClientRect();
 return [15+(e.clientX-r.left)*water.c.width/r.width,605+(e.clientY-r.top)*water.c.height/r.height,r];
}
function feedThePond(e,water){
 if(!fish.length)return;
 const [x,y,r]=pondPoint(e,water);
 if(!openPondWater(x,y))return;
 const now=getTime();
 const id=++pondToken;
 stage.dataset.pondFeeds=String(id);
 if(reduce.matches||!motion.checked){
  // Give the same result without moving the fish when animations are off.
  pondQuietFeed=[0,1].map(i=>{
   const p=koiChase[i]||pondRoute(now,i);
   biteCount[i]+=i?2:3;
   return [p.x+cos(p.angle)*18,p.y+sin(p.angle)*10];
  });
  stage.dataset.pondPellets=String(pondPellets.length);
  stage.dataset.koiBites=biteCount.join(',');
  clearTimeout(pondQuietTimer);
  pondQuietTimer=setTimeout(()=>{pondQuietFeed=[];requestRepaint()},1350);
  requestRepaint();return;
 }
 let dx=x,dy=y;
 for(let i=0;i<11&&(!inPondPath(feedSpace,dx,dy)||!openPondWater(dx,dy));i++){
  dx+=(348-dx)*.23;dy+=(721-dy)*.23;
 }
 const scaleX=r.width/water.c.width,scaleY=r.height/water.c.height;
 const launch=stage.tossPondFood?.(e,r.left+(dx-15)*scaleX,r.top+(dy-605)*scaleY);
 const sx=launch?15+(launch.x-r.left)/scaleX:x;
 const sy=launch?605+(launch.y-r.top)/scaleY:y-9;
 const scatter=[[-12,-3],[9,3],[0,-8],[17,-3],[-7,8]];
 for(let i=0;i<scatter.length;i++){
  let [ox,oy]=scatter[i],fx=dx+ox,fy=dy+oy;
  if(!inPondPath(feedSpace,fx,fy)||!openPondWater(fx,fy)){fx=dx+ox*.27;fy=dy+oy*.27}
  pondPellets.push({x:fx,y:fy,sx,sy,start:now+i*.033,land:now+.35+i*.052,size:1.6+i%3*.19});
 }
 if(pondPellets.length>20)pondPellets.splice(0,pondPellets.length-20);
 stage.dataset.pondPellets=String(pondPellets.length);
 water.at=now;water.next=0;requestRepaint();
}
function pondRoute(t,i){
 const phase=t*(i?.217:.188)+i*1.4+.55;
 const rx=i?50:64,ry=i?10:9;
 const x=(i?408:271)+rx*cos(phase),y=(i?726:703)+ry*sin(phase)+.053*rx*cos(phase);
 const dx=-rx*sin(phase),dy=ry*cos(phase)+.053*dx;
 return {x,y,angle:Math.atan2(dy/.56,dx)};
}
function nearbyKoiWaypoint(s,i){
 // Begin at the actual resting point. Prefer the fish's current heading,
 // and turn inward only when its next small glide would reach the bank.
 const bend=(i?1:-1)*(.28+.21*sin(++s.roamStep*1.29+i));
 for(const distance of [40,30,19]){
  for(const turn of [bend,bend+.53,bend-.59,1.08,-1.08,1.74,-1.74,2.38,-2.38,PI]){
   const a=s.angle+turn,x=s.x+cos(a)*distance,y=s.y+sin(a)*distance*.56;
   if(inPondPath(feedSpace,x,y))return {x,y};
  }
 }
 // A bite near a tight corner can leave the fish just outside the inset.
 // A short glide toward the middle returns it to deeper water.
 const a=Math.atan2((721-s.y)/.56,348-s.x);
 return {x:s.x+cos(a)*22,y:s.y+sin(a)*22*.56};
}
function steerKoi(t,i){
 let s=koiChase[i];
 const noticed=p=>t>=p.land+koiFeeding.notice+i*koiFeeding.stagger;
 if(!s&&!pondPellets.some(noticed))return pondRoute(t,i);
 if(!s)s=koiChase[i]={...pondRoute(t,i),goal:null,bite:-99,pace:13,lingerUntil:t+koiFeeding.rest,roamStep:0,roam:null,mode:'feeding'};
 const d2=p=>(p.x-s.x)**2+((p.y-s.y)/.56)**2;
 const available=p=>pondPellets.includes(p)&&!pondClaims.has(p)&&noticed(p);
 if(!s.goal||!available(s.goal)){
  s.goal=null;
  let best=Infinity;
  for(const p of pondPellets)if(!pondClaims.has(p)&&noticed(p)){const d=d2(p);if(d<best){best=d;s.goal=p}}
 }
 if(s.goal){s.roam=null;s.mode='feeding'}
 else if(t<s.lingerUntil){
  s.pace=0;s.mode='linger';return s;
 }else{
  if(!s.roam||d2(s.roam)<19)s.roam=nearbyKoiWaypoint(s,i);
  s.mode='cruise';
 }
 const target=s.goal||s.roam,dx=target.x-s.x,dy=(target.y-s.y)/.56,d=Math.hypot(dx,dy);
 const diff=Math.atan2(dy,dx)-s.angle,err=Math.atan2(sin(diff),cos(diff));
 const turnStep=(s.goal?koiFeeding.turn:1.9)*pondStep;
 s.angle+=Math.max(-turnStep,Math.min(turnStep,err));
 const mouth=s.goal?18:0;
 const wanted=s.goal?Math.max(0,Math.min(koiFeeding.topSpeed,(d-mouth)*2.4)):Math.min(17,d*1.7);
 s.pace+=(wanted-s.pace)*(1-Math.exp(-3.4*pondStep));
 const turn=Math.max(.14,(1+cos(err))*.5);
 // Move toward the mouth's target without overshooting. Turning and tail
 // motion remain independent so the fish can slow down and nibble.
 if(d>.1){
  const step=Math.min(d,s.pace*turn*pondStep);
  const nx=s.x+dx/d*step,ny=s.y+dy/d*step*.56;
  if(inPondPath(waterShape,nx,ny)){s.x=nx;s.y=ny}
  else if(!s.goal)s.roam=null;
 }
 if(s.goal){
  const pellet=s.goal;
  pondClaims.add(pellet);
  const headX=s.x+cos(s.angle)*18,headY=s.y+sin(s.angle)*10;
  if(t-s.bite>=koiFeeding.betweenBites&&Math.hypot(pellet.x-headX,(pellet.y-headY)/.56)<8.8){
   pondPellets.splice(pondPellets.indexOf(pellet),1);
   pondNips.push({x:pellet.x,y:pellet.y,t});
   s.goal=null;s.bite=t;s.lingerUntil=t+koiFeeding.rest+i*.22;biteCount[i]++;
   stage.dataset.pondPellets=String(pondPellets.length);
   stage.dataset.koiBites=biteCount.join(',');
  }
 }
 return s;
}
if(runtimeOptions.debug==='1'){
 stage.koiSwimState=()=>[0,1].map(i=>{
  const time=getTime();
  const s=koiChase[i]||{...pondRoute(time,i),mode:'initial'};
  return {x:s.x,y:s.y,mode:s.mode,restRemaining:Math.max(0,(s.lingerUntil||0)-time)};
 });
}
function swim(t,i){
 const {x,y,angle,bite=-99,mode}=steerKoi(t,i);
 g.save();g.translate(x,y);g.scale(1,.56);
 g.rotate(angle+PI+.30);
 const s=i?.60:.64,chew=Math.max(0,1-(t-bite)*4.8);
 g.scale(s*(1+.04*chew),s*1.48*(1-.06*chew));
 g.shadowColor='#042e52a0';g.shadowOffsetY=3;g.shadowBlur=3;
 const segments=i===1?15:14;
 const swimState=koiChase[i],tailTarget=mode==='linger'?1.55:4.1;
 // Keep the same undulation phase and ease its amplitude after a bite.
 // Previously the aft half kinked abruptly when switching to linger.
 if(swimState)swimState.tailAmplitude=(swimState.tailAmplitude??4.1)+
  (tailTarget-(swimState.tailAmplitude??4.1))*(1-Math.exp(-5.6*pondStep));
 const tailAmplitude=swimState?.tailAmplitude??4.1;
 for(let j=0;j<segments;j++){
  const q=j/(segments-1),tail=q*q*tailAmplitude*sin(t*4.5+.25*sin(t*.9+i)-4*q+i);
  g.drawImage(fish[i],j*6,0,6,47,j*6-41,tail-23,6.55,47);
 }
 g.restore();
}
let lastPondFrame=null;
function stepPond(t){
 pondStep=lastPondFrame===null?0:Math.max(0,Math.min(.075,t-lastPondFrame));lastPondFrame=t;
 pondClaims.clear();
 let expired=false;
 for(let i=pondPellets.length-1;i>=0;i--)if(t-pondPellets[i].land>koiFeeding.foodLife){pondPellets.splice(i,1);expired=true}
 if(expired)stage.dataset.pondPellets=String(pondPellets.length);
 while(pondNips.length&&t-pondNips[0].t>.62)pondNips.shift();
}
function drawPondFeed(t,flying){
 for(const p of pondPellets){
  if(flying!==(t<p.land)||t<p.start)continue;
  const q=Math.max(0,Math.min(1,(t-p.start)/(p.land-p.start))),s=1-q;
  const x=p.x+(p.sx-p.x)*s,y=p.y+(p.sy-p.y)*s-15*4*q*s+(flying?0:sin(t*4+p.x)*.6);
  oval(x,y,p.size,flying?p.size*.94:1.1,'#cfaa6d','#644c43',.58);
  g.fillStyle='#f1d394';g.fillRect(x-.7,y-.68,.9,.7);
  if(!flying&&t-p.land<.5){
   const age=(t-p.land)*2;
   oval(x,y,2+7*age,.9+2.4*age,null,'rgba(184,239,225,'+(.45*(1-age))+')',.68);
  }
 }
 if(flying)return;
 for(const [x,y] of pondQuietFeed)oval(x,y,7,2.6,null,'#b0ebda80',.7);
 for(const {x,y,t:at} of pondNips){
  const f=(t-at)/.62;
  oval(x,y,3+13*f,1.2+4*f,null,'rgba(183,241,230,'+(.62*(1-f))+')',.78);
  if(f<.6)oval(x+4*f,y-6*f,.82,1.05,'rgba(225,255,240,'+(.58*(1-f))+')');
 }
}
function fallRibbonTile(veil){
 const c=document.createElement('canvas'),w=225,h=veil?186:142;c.width=w;c.height=h;
 const ctx=c.getContext('2d');
 const count=veil?45:87;
 for(let i=0;i<count;i++){
  const x=7+(i*57.617)%209,y=(i*31.781)%h;
  const len=veil?42+(i*31)%87:17+(i*57)%52;
  const spread=veil?1.7+(i%5)*.47:.31+(i%5)*.19;
  const lean=sin(i*8.4)*(veil?1.8:1.2);
  const tone=veil?(i%4===0?'#163d8462':'#8ddbfa58'):(i%6===0?'#f0feffb0':'#bbf6ff80');
  for(const shift of [-h,0,h]){
   const top=y+shift,bottom=top+len;
   if(bottom<0||top>h)continue;
   const strand=ctx.createLinearGradient(0,top,0,bottom);
   strand.addColorStop(0,'#90eaff00');strand.addColorStop(.20,tone);
   strand.addColorStop(.64,tone);strand.addColorStop(1,'#90eaff00');
   ctx.fillStyle=strand;ctx.beginPath();
   ctx.moveTo(x,top);
   ctx.bezierCurveTo(x+spread,top+len*.23,x+spread+lean,bottom-len*.25,x+lean,bottom);
   ctx.bezierCurveTo(x-spread+lean,bottom-len*.19,x-spread,top+len*.15,x,top);
   ctx.fill();
  }
 }
 return c.toDataURL();
}
let cascadeCache;
function gardenCascade(t,bottom){
 // Warp the bright strands around a curved crest, then accelerate the flow.
 if(!cascadeCache||cascadeCache.bottom!==bottom){
  const canvas=document.createElement('canvas');canvas.width=225;canvas.height=Math.ceil(bottom-682);
  const previous=g;g=canvas.getContext('2d');setContext(g);g.translate(-48,-682);
  const sheet=new Path2D('M54 685Q156 719 266 765L263 '+bottom+'H54Z');
  g.save();g.clip(sheet);
  g.fillStyle=ramp(0,685,0,Math.max(bottom,942),'#78d3ee','#2d87ad','#356e9c','#558da8');
  g.fillRect(48,682,225,bottom-682);
  g.globalAlpha=.49;
  for(let i=0;i<106;i++){
   const x=54+i*2,y=lip(x);
   g.drawImage(accents,x,y-5,2,66,x,y-5,2.25,66);
   const extent=bottom-y-61;
   if(extent>0)g.drawImage(accents,x,y+61,2,65,x,y+61,2.25,extent+1);
  }
  // Fade the lip glow along the slope, without a hard edge between the
  // source crest and the stretched rock-face portion below it.
  g.globalAlpha=1;
  g.fillStyle=ramp(88,698,58,779,'#c8f8ff4a','#84ddfa20','#84ddfa00');
  g.fillRect(50,684,218,bottom-684);
  g.fillStyle=ramp(0,690,0,bottom,'#78e4ff09','#479ebc39','#7eacc74b');
  g.fillRect(50,684,218,bottom-684);g.restore();
  g=previous;setContext(previous);cascadeCache={bottom,canvas,sheet};
 }
 const water=getVisual('water');
 const body=water.fallBody,overlay=water.fallFlow;
 if(body.dataset.ready!==String(bottom)){
  const crop=water.cropFallBody,height=crop?water.fallDepth-77:water.fallDepth;
  if(body.height!==height)body.height=height;
  const ctx=body.getContext('2d');ctx.clearRect(0,0,body.width,body.height);
  ctx.drawImage(cascadeCache.canvas,crop?0:33,crop?0:77);body.dataset.ready=String(bottom);
 }
 if(!overlay.dataset.ready){
  for(const [i,layer] of [...overlay.children].entries()){
   layer.style.backgroundImage='url('+fallRibbonTile(i===0)+')';
  }
  overlay.dataset.ready='true';
 }
 // Bend the short surface streaks over the edge before handing them
 // off to the faster straight ribbons. Only this narrow crop is repainted.
 const crest=water.fallCrest,ctx=crest.getContext('2d');
 ctx.clearRect(0,0,crest.width,crest.height);
 const prev=g;g=ctx;setContext(g);g.save();g.translate(-44,-670);
 g.lineCap='round';g.lineJoin='round';
 for(let i=0;i<20;i++){
  const x=58+i*10.6+2.3*sin(i*2.4),edge=lip(x);
  const f=(t*.62*(.43+.046*cos(i*.9))+i*.618034)%1;
  const stroke=.075+(i%4)*.013;
  function roll(p){
   const v=Math.min(1,Math.max(0,p)),bend=Math.max(0,1-v/.62);
   return [x+18*bend*bend+sin(i+v*2.4)*.72,edge-13+14*v+31*v*v];
  }
  if(f>.98)continue;
  const a=roll(f),m=roll(f+stroke*.52),b=roll(f+stroke);
  const opacity=Math.sin(PI*f)**.8*(i%3?.35:.53);
  g.globalAlpha=opacity*.34;
  path('#82dfff',2.8,...a,...m,...b);
  g.globalAlpha=opacity;
  path(i%3?'#a9eaf1':'#e5fdff',.65+i%3*.25,...a,...m,...b);
 }
 g.restore();g=prev;setContext(prev);
}
sprite('water','',[0,0,560,340],t=>{
 if(!accents.complete||!accents.naturalWidth)return;
 if(!fish.length)preparePool();
 const water=getVisual('water'),original=g;
 if(water.pondSurface){
  if(!water.bankPainted){g.drawImage(bank,0,0);water.bankPainted=true;}
  g=water.pondSurface.getContext('2d');setContext(g);
  g.resetTransform();g.clearRect(0,0,470,130);g.save();
  g.translate(-15-60,-605-60);g.lineJoin='round';g.lineCap='round';
 }else{
  g.translate(-15,-605);g.drawImage(bank,15,605);
 }
 stepPond(t);
 g.save();g.clip(waterShape);g.clip(pondWaterGap,'evenodd');
 for(let j=0;j<76;j++){
  const x=94+j*73%423+sin(j+t)*3,y=675+j*37%101;
  path('rgba(155,247,255,'+(.15+.135*sin(j+t*1.65))+')',1,x,y,x+3+j%6,y-.65)
 }
 for(let i=0;i<2;i++)swim(t,i);
 for(const [x,y] of [[227,708],[283,720],[442,691],[354,747],[172,684],[489,730]]){
  const f=(t*.18+x*.3)%1;
  oval(x,y,12+f*22,4+f*9,null,'rgba(143,228,234,'+.43*sin(f*PI)+')',1)
 }
 // Keep swimming and surface ripples behind the floating plants.
 drawPondFeed(t,false);
 g.drawImage(lilyPads,160,666);
 g.restore();
 gardenCascade(t,water.fallDepth+605);
 if(water.pondSurface){
  g.restore();
  const flying=pondPellets.some(p=>t>=p.start&&t<p.land);
  if(flying){
   g=water.pondFlight.getContext('2d');setContext(g);
   g.resetTransform();g.clearRect(0,0,water.w,water.h);g.save();g.translate(-15,-605);
   g.lineJoin='round';g.lineCap='round';drawPondFeed(t,true);g.restore();
  }
  if(water.pondFlight.hidden===flying)water.pondFlight.hidden=!flying;
  g=original;setContext(original);
 }else drawPondFeed(t,true);
},'koi-pond');
 return {
  startupReady:()=>pondStartup.complete,
  canFeed:(e,water)=>{
   if(!fish.length)return false;
   const [x,y]=pondPoint(e,water);
   return openPondWater(x,y);
  },
  feed:feedThePond
 };
}
