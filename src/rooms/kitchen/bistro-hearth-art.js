import {canvas2D} from "../../engine/render/canvas-context.js";
// Sample the library's brick arch once at load. Each pair follows a joint
// from the outside of the course to the inside. Warp only the masonry,
// leaving the original lamp, hearth and portal on their own layers.
function archBand(art,canvas){
 // Reuse intact stones where leaves or books obscure the donor arch.
 const stones=[
  [549,184,557,197],[561,176,566,192],[574,171,575,187],
  [588,171,587,187],[604,176,600,191],[618,187,611,199],
  [627,198,618,207],[631,210,624,219]
 ];
 const joints=stones.concat(stones.slice(0,-1).reverse());
 const sample=canvas(132,94),s=canvas2D(sample);
 s.drawImage(art,505,167,132,94,0,0,132,94);
 const data=s.getImageData(0,0,132,94).data;
 const band=canvas(360,204),ctx=canvas2D(band),out=ctx.createImageData(360,204);
 for(let j=0;j<band.height;j++)for(let i=0;i<band.width;i++){
  const x=(i+.5)/3-60,y=(j+.5)/3-60+x*.135;
  if(y>0)continue;
  // Every inner ellipse radius is at least 35.5 and every outer one
  // at most 54. Outside that conservative ring no pixel can contribute.
  // Keep the original exact calculation for every candidate on the band.
  const radius=Math.hypot(x,y);
  if(radius<35.5-1e-9||radius>54+1e-9)continue;
  const angle=Math.atan2(-y,-x),u=angle/Math.PI*(joints.length-1);
  const n=Math.min(joints.length-2,Math.floor(u)),a=joints[n],b=joints[n+1],f=u-n;
  const ca=Math.cos(angle),sa=Math.sin(angle);
  const inner=1/Math.hypot(ca/35.5,sa/38),outer=1/Math.hypot(ca/(x<0?52:46),sa/54);
  const v=(outer-radius)/(outer-inner);
  if(v<0||v>1)continue;
  const pos=k=>a[k]+(b[k]-a[k])*f;
  const sx=pos(0)*(1-v)+pos(2)*v-505.5,sy=pos(1)*(1-v)+pos(3)*v-167.5;
  const ix=Math.floor(sx),iy=Math.floor(sy),px=sx-ix,py=sy-iy;
  const p=4*(iy*132+ix),dst=4*(j*360+i);
  for(let c=0;c<3;c++)out.data[dst+c]=
   (data[p+c]*(1-px)+data[p+c+4]*px)*(1-py)+(data[p+c+528]*(1-px)+data[p+c+532]*px)*py;
  // Keep the arch independent of the ivy. Continue the warm brick
  // pigment through small flecks of green in the reference.
  if(out.data[dst+1]>.76*out.data[dst]&&out.data[dst+1]>out.data[dst+2]){
   out.data[dst]=107+107*v;out.data[dst+1]=49+80*v;out.data[dst+2]=52+12*v;
  }
  out.data[dst+3]=255;
 }
 ctx.putImageData(out,0,0);return band;
}
// Work in the same 1344 x 756 floor coordinates as the hearth and sill.
// These details are painted once and are behind the refrigerator door.
export function joinHearth(g,art,canvas){
 const {PI}=Math;
 g.save();g.scale(1/.744,1/.714);g.translate(-9,-14);
 g.lineJoin='round';g.lineCap='round';
 function fill(d,color){
  const p=new Path2D(d);g.fillStyle=color;g.fill(p);return p;
 }
 function edge(d,c,w=1){
  g.strokeStyle=c;g.lineWidth=w;g.stroke(typeof d==='string'?new Path2D(d):d);
 }
 function shade(x,y,u,v,...colors){
  const ramp=g.createLinearGradient(x,y,u,v);
  colors.forEach((c,i)=>ramp.addColorStop(i/(colors.length-1),c));return ramp;
 }
 function pool(x,y,rx,ry,c){
  g.save();g.translate(x,y);g.scale(rx,ry);
  const light=g.createRadialGradient(0,0,0,0,0,1);
  light.addColorStop(0,c);light.addColorStop(1,c.slice(0,7)+'00');
  g.fillStyle=light;g.fillRect(-1,-1,2,2);g.restore();
 }
 // A common shadow beds the door, pier and step into the tile floor.
 pool(399,332,38,10,'#35182dc0');
 pool(395,337,23,5,'#36152bb0');
 pool(494,320,18,5,'#341529ad');
 // Brick spandrel behind the vine. Fade up into the lamp's golden plaster.
 g.save();
 g.clip(new Path2D('M390 158L448 183 416 240 390 240Z'));
 g.fillStyle=shade(423,170,401,206,'#84463200','#9f5930e8','#74352e','#633433');
 g.fillRect(390,155,61,85);
 pool(408,188,7,8,'#884329c9');
 edge('M392 187L416 182M392 201L423 194M408 184V197','#461f2b9a',1);
 edge('M392 188L415 183M392 202L423 195','#ffb26066',.8);
 g.restore();
 pool(434,182,26,14,'#ffad5794');
 pool(457,166,36,27,'#ff9e373d');
 // Match mortar across the corner by drawing both faces from one list
 // of heights. Use several unoccluded stones below the original ivy.
 const courses=[211,223,235,249,261,273,285,299,311,326];
 for(let i=0;i<courses.length-1;i++){
  const y=courses[i],h=courses[i+1]-y;
  const row=[356,379,396,339][i%4];
  for(const left of [true,false]){
   const width=left?11.75:27.5;
   g.save();g.translate(392,y);g.transform(left?-1:1,left?-.232:-.187,0,1,0,0);
   if(left){
    g.save();g.translate(width,0);g.scale(-1,1);
    g.drawImage(art,501,row-1,14,12,0,0,width,h+.8);
    g.restore();
   }else{
    g.drawImage(art,516,row,10,11,0,0,width,h+.8);
   }
   g.fillStyle=shade(0,0,0,h,'#622a236e','#db885428','#8229370a','#2a112935');
   g.fillRect(0,0,width,h);
   g.fillStyle=shade(0,0,width,0,'#fca15f58','#7c2e2505','#24112766');
   g.fillRect(0,0,width,h);
   edge('M0 0H'+width,'#351326c9',1.1);
   edge('M0 1H'+(width-.4),'#ffc68180',.75);
   // Small bevel nicks break the otherwise uniform glints on the blocks.
   const chip=2+(i*7.6)%(.72*width);
   edge('M'+chip+' .5l1.6 .4 .8 -.3','#552231ab',.9);
   edge('M'+chip+' 1.4l1.6 .2','#ffc58c61',.55);
   g.restore();
  }
 }
 edge('M392 211V320','#f4a5636e',1.1);
 edge('M380.4 211V320','#341f2bcc',1);
 pool(385,222,19,32,'#ff9d396a');
 g.fillStyle=shade(409,0,419,0,'#9167ff00','#835beb36','#b4a0ffc9');g.fillRect(409,242,10,90);
 // The library and portal have the same warm brickwork. Follow the
 // spring line of the arch down the opposite side of the doorway.
 g.save();g.translate(490,232.7);g.transform(1,-.155,0,1,0,0);
 g.drawImage(art,516,301,11,122,0,-1,10,91);
 g.fillStyle=shade(0,0,10,0,'#e5a5fc87','#9f66472c','#4e20377d');g.fillRect(0,-1,10,91);
 g.restore();
 g.drawImage(archBand(art,canvas),394.5,177.5,120,68);
 pool(413,229,22,38,'#ff942f52');
 pool(454,184,42,30,'#ffb34f74');
 g.save();g.translate(454.5,237.5);g.transform(1,-.135,0,1,0,0);
 const outer='M-52 0A52 54 0 0 1 0 -54A46 54 0 0 1 46 0';
 edge(outer,'#422033',1.6);
 edge('M-51 0A51 53 0 0 1 0 -53A45 53 0 0 1 45 0','#ffcd894f',.9);
 edge('M-35.5 0A35.5 38 0 0 1 35.5 0','#36182e',1.65);
 edge('M-36.7 0A36.7 39.2 0 0 1 36.7 0','#ffd389cd',1.1);
 // Slightly projecting central voussoir catches the pendant's light.
 const key=fill('M-6 -55Q0 -57 6 -55L4 -39Q0 -40 -4 -39Z',shade(-6,-53,4,-40,'#e49a4c','#8d472c','#be7136'));
 edge(key,'#492035',1.05);edge('M-5 -54Q0 -55 5 -54M-5 -54L-3.6 -41','#ffdc91',.85);
 fill('M0 -53L1 -49 3.2 -48 1 -47 0 -43 -1 -47 -3.2 -48 -1 -49Z','#ffdf83');
 g.restore();
 edge('M419.2 242V333M490 233V321','#37203b',1.3);
 edge('M418 243V329M491 233V318','#d6b5f894',.9);
 edge('M416.6 248V312','#4924508c',.75);
 edge('M492.5 233V318','#4820428c',.65);
 // Carved coping wraps both faces of the support.
 function ledge(y,h,projection){
  const x0=381-projection,x1=419+projection;
  g.save();g.translate(0,y);
  const front=new Path2D('M'+x0+' -3.5L393 0 '+x1+' -5v'+h+'L393 '+h+' '+x0+' '+(h-3.5)+'Z');
  g.save();g.clip(front);
  g.drawImage(art,499,408,17,18,x0,-4,393-x0,h+5);
  g.drawImage(art,515,408,14,19,393,-5,x1-393,h+6);
  g.fillStyle=shade(x0,0,x1,0,'#4620306e','#ffb55f55','#311b2d32','#31163179','#9371d648');
  g.fillRect(x0,-6,x1-x0,h+8);
  g.restore();
  edge(front,'#3b1b2e',1);
  edge('M'+(x0+.6)+' -2.6L393 1 '+(x1-.6)+' -4','#efb476ac',.9);
  edge('M393 1V'+(h-.7),'#fbb17261',1);
  g.restore();
 }
 ledge(320,14,1);ledge(334,4.8,2.3);ledge(317,4,1.7);
 ledge(246.5,4,1.6);
 fill('M379 244L393 247.5 421 242.5V244L393 249 379 245Z','#d08c45');
 edge('M380 244L393 247.4 420 242.5','#ffd27c',.75);
 fill('M489 232L501 230V235L489 237Z','#6d3c37');
 edge('M489 232L501 230V235L489 237Z','#32162b');
 edge('M490 233L500 231','#ecac5c',1.1);
 // Inset brass star chart on the portal-facing stone. Its center is
 // aligned with the portal activation glow, independent of the vine.
 const matrix=g.getTransform(),pin=matrix.transformPoint({x:405.7,y:278.5});
 g.canvas.pin={x:pin.x,y:pin.y,w:matrix.a*7.5,h:matrix.d*24};
 g.save();g.translate(405.7,278.5);g.transform(.94,-.18,0,1,0,0);
 const recess=fill('M0 -24L6 -18V18L0 24 -6 18V-18Z',shade(-6,0,6,0,'#38192c','#533144','#2e1931'));
 edge(recess,'#2d1328',1.7);edge(recess,shade(-3,-20,3,20,'#ffcf75','#965131','#db9d58'),.8);
 edge('M0 -16V16M-3 -12L0 -9 3 -12M-3 12L0 9 3 12','#c88849',.8);
 for(const y of [-17,17]){
  g.beginPath();g.arc(0,y,1.3,0,2*PI);g.fillStyle='#ffe49c';g.fill();
 }
 const socket=fill('M0 -8L5.3 0 0 8 -5.3 0Z','#6c3b39');edge(socket,'#e3a549',1);
 fill('M0 -6L3.5 0 0 6 -3.5 0Z',shade(-1,-6,2,5,'#70e8ff','#7272e6','#43287c'));
 fill('M0 -5L.8 -1 3 0 .8 1 0 5 -.8 1 -3 0 -.8 -1Z','#e3ffff');
 g.restore();
 g.restore();
}
