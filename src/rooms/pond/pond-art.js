import {canvas2D} from "../../engine/render/canvas-context.js";
import {assetUrl} from '../../app/asset-url.js';

// Preserve the exact former RGBA hit test in a compact one-byte plane.
export function createWaterHitMask(rgba){
 const mask=new Uint8Array(rgba.length/4);
 for(let i=0,p=0;i<rgba.length;i+=4,p++)mask[p]=Number(rgba[i+3]>190&&rgba[i+2]>rgba[i]+15&&rgba[i+1]>rgba[i]+7);
 return mask;
}
export function waterHitAt(mask,width,height,x,y){
 x=Math.floor(x);y=Math.floor(y);
 return !!mask&&x>=0&&y>=0&&x<width&&y<height&&mask[y*width+x]===1;
}

export const waterVertices=Object.freeze([[76,683],[202,684],[242,675],[391,670],[508,697],[516,730],[477,756],[414,767],[354,781],[292,763]]);
// The separate 470×130 swimming surface is clipped by this exact polygon.
// Four disjoint vertical bands avoid transferring its transparent corners,
// with a two-pixel guard around the authored shoreline for antialiasing.
export function pondWaterUploadRegions(bands=4){
 const width=470,height=130,vertices=waterVertices.map(([x,y])=>[x-75,y-665]),regions=[];
 for(let i=0;i<bands;i++){
  const l=Math.floor(i*width/bands),r=Math.floor((i+1)*width/bands),lo=l-2,hi=r+2,ys=[];
  for(let j=0;j<vertices.length;j++){
   const [x,y]=vertices[j],[xx,yy]=vertices[(j+1)%vertices.length];
   if(x>=lo&&x<=hi)ys.push(y);
   if(xx!==x)for(const edge of [lo,hi]){
    const f=(edge-x)/(xx-x);
    if(f>=0&&f<=1)ys.push(y+(yy-y)*f);
   }
  }
  if(!ys.length)continue;
  const t=Math.max(0,Math.floor(Math.min(...ys))-2),b=Math.min(height,Math.ceil(Math.max(...ys))+2);
  if(b>t)regions.push([l,t,r-l,b-t]);
 }
 return regions;
}
export const pondSurfaceDirtyRegions=Object.freeze(pondWaterUploadRegions().map(r=>Object.freeze(r)));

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
// Shared geometry for native source and a single-canvas scene.
export function pondWaterPath(){
 return new Path2D(waterVertices.map(([x,y],i)=>(i?'L':'M')+x+' '+y).join('')+'Z');
}
export function pondRimClip(){
 const gap=new Path2D();gap.rect(0,0,1670,942);
 const rimLoop=[...rimWaterFeet,...rimFootprint.map(([,land])=>land).reverse()];
 rimLoop.forEach(([x,y],i)=>{
  const [u,v,sx,sy,rx,ry]=rimSpace;
  gap[i?'lineTo':'moveTo'](u+(x-rx)*sx,v+(y-ry)*sy);
 });
 gap.closePath();return gap;
}
// Pure polygon query for the simulation, independent of a canvas transform.
export function pondPointInPolygon(vertices,x,y){
 let inside=false;
 for(let i=0,j=vertices.length-1;i<vertices.length;j=i++){
  const [a,b]=vertices[j],[c,d]=vertices[i],cross=(x-a)*(d-b)-(y-b)*(c-a);
  if(Math.abs(cross)<1e-8&&x>=Math.min(a,c)&&x<=Math.max(a,c)&&y>=Math.min(b,d)&&y<=Math.max(b,d))return true;
  if((b>y)!==(d>y)&&x<(c-a)*(y-b)/(d-b)+a)inside=!inside;
 }
 return inside;
}
export const pondFeedVertices=Object.freeze([[121,694],[244,689],[389,682],[484,703],[493,723],[468,744],[417,756],[355,766],[290,746]]);

// Static source preparation owns the illustrated bank, koi cels, plant
// silhouettes and their authored hit/occlusion paths. Motion and feeding
// never rebuild this artwork.
export function createPondArt({accents,pool,requestRepaint}){
 const bank=document.createElement('canvas'),fish=[];
 let bankBrush,waterMask;
 const bankContext=()=>bankBrush??=canvas2D(bank,{willReadFrequently:true});
 function prepareWaterMask(){
  const [x,y,width,height]=waterMaskBox,rgba=bankContext().getImageData(x,y,width,height).data;
  waterMask=createWaterHitMask(rgba);
 }
 function isOpenPixel(x,y){
  const [left,top,width,height]=waterMaskBox;
  return waterHitAt(waterMask,width,height,x-left,y-top);
 }
const lilyPads=document.createElement('canvas');
lilyPads.width=360;lilyPads.height=108;
// Cache leaf and flower silhouettes from the fish-free pond, in bank pixel space.
function prepareLilyPads(c){
 const ctx=canvas2D(lilyPads),w=lilyPads.width,h=lilyPads.height;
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
const waterShape=pondWaterPath();
const waterX=waterVertices.map(([x])=>x-15),waterY=waterVertices.map(([,y])=>y-605);
// Only points inside the water path reach the pixel test. Include both
// endpoint pixels so every former lookup keeps precisely the same result.
const waterMaskBox=[Math.min(...waterX),Math.min(...waterY),Math.max(...waterX)-Math.min(...waterX)+1,Math.max(...waterY)-Math.min(...waterY)+1];
// Follow the waterline in screen space. Each slab recedes into the
// terrace, with its shallow face leaning into the water.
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
const pondWaterGap=pondRimClip();
function preparePool(){
 const c=bankContext();
 // The bank retouch, lily cutouts, and koi cel geometry are invariant.
 // Restore the lossless bake and keep all movement/hit logic live.
 if(pondStartup.naturalWidth===560&&pondStartup.naturalHeight===448){
  c.drawImage(pondStartup,0,0,560,320,0,0,560,320);
  c.translate(-15,-605);
  canvas2D(lilyPads).drawImage(pondStartup,0,340,360,108,0,0,360,108);
  for(const [top,width] of [[340,82],[387,88]]){
   const body=document.createElement('canvas');body.width=width;body.height=47;
   canvas2D(body).drawImage(pondStartup,362,top,width,47,0,0,width,47);
   fish.push(body);
  }
  pool.style.opacity='0';prepareWaterMask();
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
  const ctx=canvas2D(body);ctx.save();ctx.translate(41-x,23-y);ctx.clip(new Path2D(paths[i]));
  ctx.filter='saturate(82%)';ctx.drawImage(accents,0,0);ctx.restore();
  if(i===1){
   tintSapphireKoi(ctx,body.width,body.height);
   paintRibbonKoi(ctx);
  }
  fish.push(body);
 }
 prepareLilyPads(c);
 pool.style.opacity='0';prepareWaterMask();requestRepaint()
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

 return {bank,bankContext,isOpenPixel,fish,lilyPads,pondStartup,waterShape,pondWaterGap,preparePool};
}
