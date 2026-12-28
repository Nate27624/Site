import {runtimeOptions} from '../../app/runtime-options.js';
import {sceneV2Profile} from '../../engine/render/scene-v2/profile.js';
import {rocketExhaustCrop} from '../../engine/render/host-crop.js';
import {canvas2D} from "../../engine/render/canvas-context.js";
import { bindDrawRegistration } from "../../engine/render/room-drawing.js";
import {retainedRasterPart,retainedAnimatedRasterPart} from "../../engine/render/retained-raster-art.js";
import {cityArtBox,cityWorldBox,cityBodyBox,cityWaterBox,cityStarBox,cityHaloBox,islandDrift,cityWave,createCitadelMotion} from './citadel-motion.js';
import {windmillArtBox,windmillWorldBox,windmillAngle,createWindmillTiles,paintWindmill,createWindmillMotion} from './windmill-motion.js';

function createExteriorTile(getContext,setContext,enter) {
 return (x,y,w,h,paint)=>{
  const c=document.createElement("canvas");c.width=w*2;c.height=h*2;
  const outer=getContext(),ctx=canvas2D(c);
  enter(ctx);setContext(ctx);ctx.setTransform(2,0,0,2,-x*2,-y*2);
  try{paint()}finally{enter(outer);setContext(outer)}
  return c;
 };
}

export function registerWindmill({registerArt,getContext,atlas}) {
 let g,tiles;
 const cropSource=sceneV2Profile(runtimeOptions.batch)?.nativeWindmillCrop===true;
 const art=bindDrawRegistration(registerArt,4,getContext,context=>{g=context;});
 // The native painter and retained mesh consume the same three original
 // texture crops and the exact same uninterrupted blade angle.
 art('windmill','Rooftop windmill',windmillWorldBox,windmillArtBox,t=>{
  tiles??=createWindmillTiles(atlas,undefined,cropSource);paintWindmill(g,tiles,windmillAngle(t));
 },{retainedMotion:()=>createWindmillMotion(()=>tiles)});
}

export function registerSky({registerArt,getContext,setContext,cyan,cut,halo,path,star}) {
 const {sin,cos,PI}=Math;let g;
 const enter=context=>{g=context;};
 const art=bindDrawRegistration(registerArt,4,getContext,enter);
 const exteriorTile=createExteriorTile(getContext,setContext,enter);
// Outer islands float together with their own water and reflected light.

function drift(t,a,phase){
 g.translate(0,islandDrift(t,a,phase));
}
// Soft banks and short traveling highlights leave the distant falls
// attached to their painted crests without making them hard blue strips.
const skyWater=new Map();
function cascade(x,y,w,h,t){
 const key=x+':'+y;
 if(!skyWater.has(key))skyWater.set(key,exteriorTile(0,0,w,h,()=>{
  const side=g.createLinearGradient(0,0,w,0);
  side.addColorStop(0,'#77d6ff00');side.addColorStop(.19,'#77d6ff88');
  side.addColorStop(.45,'#aef5ffa8');side.addColorStop(.72,'#6e90e780');
  side.addColorStop(1,'#6485ee00');
  g.fillStyle=side;g.fillRect(0,0,w,h);
  g.globalCompositeOperation='destination-in';
  const fade=g.createLinearGradient(0,0,0,h);
  fade.addColorStop(0,'#ffffffff');fade.addColorStop(.39,'#ffffffcf');
  fade.addColorStop(.83,'#ffffff38');fade.addColorStop(1,'#ffffff00');
  g.fillStyle=fade;g.fillRect(0,0,w,h);
 }));
 g.drawImage(skyWater.get(key),x,y,w,h);
 for(let i=0;i<10;i++){
  const f=(i*.618+t*(.39+i%3*.07))%1;
  const u=x+w*(.21+.54*(i*7%11)/10),v=y+h*f;
  const streak=Math.min(4+i%6,h*.24)*(1-f*.48);
  g.globalAlpha=Math.min(1,f*15)*Math.pow(1-f,1.55)*.64;
  path(i%3?'#99e0ff':'#cdfbff',i%2?.68:1.1,u,v,u+.35*f,v+streak);
 }
 g.globalAlpha=1;
}
// The small distant islands share one retained artwork/flow descriptor.
// Keep the original native painter and motion law; only the narrow active
// cascade changes pixels. The body is an original high-density atlas crop.
function withSkyContext(ctx,paint){
 const outer=getContext();enter(ctx);setContext(ctx);
 try{paint();}finally{enter(outer);setContext(outer);}
}
function registerIsland(id,label,world,source,phase,bodyBox,shape,water){
 let painted=false;
 art(id,label,world,source,(t,a)=>{
  drift(t,a,phase);cut(shape);cascade(...water,t);painted=true;
 },{retainedMotion:visual=>{
  let parts;
  const [, ,width,height]=source;
  const shifted=(part,pose)=>part.quad().map((v,i)=>i%2?v+pose.drift/height:v);
  return {parts(){
   if(!painted)return null;
   if(parts)return parts;
   const body=retainedRasterPart({density:2,width,height},source,bodyBox,
    ctx=>withSkyContext(ctx,()=>cut(shape)));
   const [x,y,w,h]=water,flow=retainedAnimatedRasterPart(visual,source,[x-2,y-2,w+4,h+8],
    (ctx,t)=>withSkyContext(ctx,()=>cascade(...water,t)));
   if(!body||!flow)return null;
   return parts=[{id:'body',...body,quad:p=>shifted(body,p)},
    {id:'cascade',...flow,quad:p=>shifted(flow,p),update:p=>flow.update(p.time)}];
  },frame:(time,age)=>({time,drift:islandDrift(time,age,phase)}),inspect:p=>p};
 }});
}
registerIsland('west-isle','Sky • forest falls',[0,72,95,170],[0,80,160,286],0,[12,98,144,119],'M15 147.5L19 143.5 29 144 31.5 139Q19 137 34.5 123.5Q42 122.5 45 134.5L53 135.5 48 129.5Q50.5 121.5 59.5 125Q55.5 111 73.5 102Q84.5 100.5 96 121L87.5 129 80 129.5 80.5 135.5 92 137.5 106.5 129.5 107.5 122.5Q93 120.5 111 109.5L119.5 117.5 113.5 122 113 131Q125.5 117 141 135.5L129.5 142.5 129.5 150.5 151.5 151 146 170 137.5 182 132 179 122 194.5 116 192.5 105 213.5 90.5 199.5 79.5 195 79 158.5 60.5 159.5 60 193.5 51 192.5 40.5 178.5 33 179.5 27.5 168.5 19.5 164.5Z',[60,157,19,197]);
// Cache the distant city and two wave profiles. Animated frames composite
// those small textures; they never re-clip the full concept image.
let citadelRim,citadelBody;
function ensureCitadelRims(){
 if(!citadelRim)citadelRim=[false,true].map(near=>{
  const c=document.createElement('canvas');c.width=340;c.height=70;
  const a=canvas2D(c);a.scale(2,2);a.translate(85,17.5);
  a.lineJoin='round';a.lineCap='round';
  const half=(shift,detail=false)=>{
   a.beginPath();const n=48;
   for(let i=0;i<=n;i++){
    const q=(near?0:PI)+PI*i/n;
    // A slightly uneven ripple, like the edge of a water lens.
    const wobble=.7*sin(q*4+.3)+.3*sin(q*7+2.1);
    const x=(74+1.05*wobble)*cos(q);
    const y=(10+wobble+shift)*sin(q)-x*.018;
    if(detail&&(near?i>21&&i<32:i>12&&i<28))continue;
    if(i===0||detail&&i===(near?32:28))a.moveTo(x,y);else a.lineTo(x,y);
   }
  };
  const edge=a.createLinearGradient(-78,-2,76,3);
  edge.addColorStop(0,'#a487ec');edge.addColorStop(.21,'#b291ff');
  edge.addColorStop(.45,'#e3c4ff');edge.addColorStop(.70,'#92d7ff');
  edge.addColorStop(1,'#bd9aff');
  half(0);
  for(const [w,color] of [[6,'#7968e723'],[3.2,'#b285ff34'],[1.42,edge]]){
   a.strokeStyle=color;a.lineWidth=w;a.stroke();
  }
  // A dark trough and separate brighter glints give the tiny ring depth
  // without applying a blur filter to the main scene.
  half(-1.55);a.strokeStyle='#3b328065';a.lineWidth=.9;a.stroke();
  half(.85,true);a.strokeStyle=near?'#deecff95':'#caced25c';a.lineWidth=.87;a.stroke();
  return c;
 });
 return citadelRim;
}
function citadelRipple(t,front){
 const rims=ensureCitadelRims();
 // Gentle, continuous outward travel. A stronger middle crest is followed
 // by a dim diffuse tail; the outer wave breaks into the sky before wrapping.
 for(let i=2;i>=0;i--){
  const {box,alpha}=cityWave(t,i,front);
  g.globalAlpha=alpha;
  g.drawImage(rims[+front],...box);
 }
 g.globalAlpha=1;
}
function ensureCitadelBody(){
 if(!citadelBody){
  citadelBody=document.createElement('canvas');citadelBody.width=200*2;citadelBody.height=154*2;
  const outer=g;g=canvas2D(citadelBody);setContext(g);g.setTransform(2,0,0,2,-1470*2,-20*2);
  cut('M1540 91.5Q1540 85.2 1560 79.5L1562.5 70.5 1565.5 63.5 1569.5 77.5 1573 70 1577.5 77.5 1580 55 1583 45.5 1587.5 75.5 1592.5 56.5 1596.5 71.5 1598 44 1603.5 26.5 1609.5 44.5 1610.5 71 1614.5 66 1617.5 75 1620 54 1623 46 1626.5 77.5 1633 64.5 1637 80.5 1640 68 1644 79.5Q1667 85.5 1648.5 97.5L1637.5 119.5 1630 116.5 1626 132.5 1619.5 131.5 1607 149.5 1596.5 139.5 1594 128.5 1587.5 134 1574.5 112.5 1568 117.5 1558.5 102.5 1548.5 100.5 1548.5 127.5 1565 133 1558.5 149.5 1552.5 149.5 1545 160.5 1537 149 1530 149.5 1524 133.5 1539 130 1539 97.5Q1538 94.5 1540 91.5Z M1481.5 102.5L1493 96 1499.5 101 1491 118.5Z M1497.5 114.5L1512.5 113.5 1504.5 129Z M1573 151L1585 150 1579.5 163.5Z');
  g=outer;setContext(outer);
 }
 return citadelBody;
}
function paintCityWater(t){cascade(1539,98,9,30,t);}
function paintCityStar(t){star(1603,35,2+sin(t*1.9),cyan);}
function paintCityHalo(){halo(1603,78,18,'#ffbd57',.19);}
function animatedCityTile(box,paint){
 const [, ,width,height]=cityArtBox;
 return retainedAnimatedRasterPart({density:2,width,height},cityArtBox,box,
  (ctx,t)=>withSkyContext(ctx,()=>paint(t)),0);
}
let cityTiles;
art('sky-city','Sky • ringed citadel',cityWorldBox,cityArtBox,(t,a)=>{
 const body=ensureCitadelBody();drift(t,a,2);citadelRipple(t,false);
 g.drawImage(body,...cityBodyBox);
 paintCityWater(t);paintCityStar(t);paintCityHalo();
 citadelRipple(t,true);
},{retainedMotion:()=>createCitadelMotion(()=>{
 // The first native paint prepares the original body. Reuse it, and
 // retain only the two tiny moving details rather than the whole island.
 if(!citadelBody)return null;
 return cityTiles??={body:citadelBody,rims:ensureCitadelRims(),
  water:animatedCityTile(cityWaterBox,paintCityWater),star:animatedCityTile(cityStarBox,paintCityStar),
  halo:exteriorTile(...cityHaloBox,paintCityHalo)};
})});
registerIsland('east-isle','Sky • eastern cascade',[1263,158,79,119],[1550,160,120,186],4,[1558,163,104,88],'M1569 200L1587.5 195.5 1587.5 191Q1562.5 189.5 1589.5 174L1600.5 186 1593 191 1592 197 1606 193 1609 188.5 1602 186 1609 179.5 1616.5 186Q1618.5 167.5 1630.5 166.5Q1643 164.5 1654.5 187.5L1646 195 1659 200 1652 219.5 1645.5 227.5 1638.5 225.5 1625.5 242.5 1624 209.5 1613 209 1612.5 248.5 1604.5 237.5 1599 235.5 1593 237 1584.5 218 1578.5 220Z',[1613,209,11,125]);
registerIsland('sakura-isle','Sky • cherry falls',[1215,567,119,154],[1530,740,140,182],1,[1547,758,120,113],'M1552 808L1566.5 801.5 1568.5 792 1561.5 790.5 1567 782.5 1580 790 1578 803 1591 800 1597.5 792 1588.5 785 1592.5 778 1602.5 776.5 1598.5 771 1613.5 763 1623 765.5 1633 780.5 1628.5 791 1618 794.5 1618.5 805 1638 797.5 1645.5 789 1653.5 797 1648.5 805.5 1664.5 809.5 1658.5 828.5 1652 831 1647.5 849 1639.5 844 1623.5 863.5 1623 823.5 1607.5 823 1606.5 865.5 1599.5 869.5 1592.5 858.5 1589 859.5 1582.5 840.5 1579 849.5 1571.5 841.5 1569 829.5 1563 832Z',[1607,823,16,92]);
}

export function registerRocket({registerSprite,getContext,lookup,path,halo}) {
 const $=lookup,{sin}=Math;let g;
 const enter=context=>{g=context;};
 const sprite=bindDrawRegistration(registerSprite,3,getContext,enter);
// The original rocket also contains a long painted plume at the left.
// Feather only that empty-body portion so the outer ribs stay in front.
$('layered-rocket').style.maskImage='linear-gradient(to right, transparent 18%, #000 34%)';
sprite('thruster','',[0,0,473,166],(t)=>{
 // Nozzle space in the registered rocket sprite. Existing painted
 // exhaust supplies the wider haze; animate only within that wake so
 // particles never draw across the nearby brass observatory frame.
 g.translate(274,79);g.rotate(-.25);
 for(let j=0;j<10;j++){
  const f=(t*(.48+j%3*.04)+j*.618)%1;
  const u=-8-f*127,v=(4.6+3.3*f)*sin(j*2.4+t*.7);
  g.globalAlpha=Math.min(1,f*16)*Math.pow(1-f,1.25)*.76;
  path(j%3?'#a7feff':'#c9a2ff',j%2?.72:1.3,u,v,u-5-(j%4)*1.8,v+f*.65);
 }
 g.globalAlpha=1;
 halo(-10,0,24,'#73f7ff',.40+.08*sin(t*3.6));
},'rocket',{dirtyRect:rocketExhaustCrop});
}
