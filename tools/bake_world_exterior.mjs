// Offline native painter extraction and direct visual comparison.
import {registerSky} from '../src/rooms/exterior/exterior.js';
import {createWindmillTiles,paintWindmill,windmillAngle,windmillArtBox,windmillWorldBox} from '../src/rooms/exterior/windmill-motion.js';
import {cityArtBox,cityWorldBox} from '../src/rooms/exterior/citadel-motion.js';
import {paintRadialHalo} from '../src/engine/render/radial-light.js';
import {paintCityWaterBase,paintCitadelAtlas,paintWindmillAtlas} from '../labs/world/exterior-atlas.js';
const source=new Image();source.src='realm-concept.webp';await source.decode();
let g;const objects=new Map();
function cut(d){g.save();g.clip(new Path2D(d));g.drawImage(source,0,0);g.restore();}
function path(color,width,...p){g.beginPath();for(let i=0;i<p.length;i+=2)g.lineTo(p[i],p[i+1]);g.strokeStyle=color;g.lineWidth=width;g.stroke();}
function star(x,y,r,c){g.save();g.translate(x,y);g.fillStyle=c;g.beginPath();for(let j=0;j<8;j++){const d=j%2?r*.23:r;g.lineTo(d*Math.cos(j*Math.PI/4),d*Math.sin(j*Math.PI/4)*1.38);}g.fill();g.restore();}
registerSky({registerArt(id,label,box,src,draw,options){objects.set(id,{src,box,draw,options});},getContext:()=>g,setContext:ctx=>{g=ctx},cyan:'#a5fbff',cut,path,star,halo:(...args)=>paintRadialHalo(g,...args)});
const city=objects.get('sky-city');
function canvas(w,h){const c=document.createElement('canvas');c.width=w;c.height=h;return c;}
const seed=canvas(333,165);g=seed.getContext('2d');g.setTransform(333/296,0,0,165/154,-1422*333/296,-20*165/154);g.lineJoin=g.lineCap='round';city.draw(0,Infinity);
const nativeParts=city.options.retainedMotion().parts();
const wind=createWindmillTiles(source);
const water=canvas(18,60),wg=water.getContext('2d');wg.scale(2,2);paintCityWaterBase(wg);
const sources={'rim-back':nativeParts.find(p=>p.id==='back-0').source,'rim-front':nativeParts.find(p=>p.id==='front-0').source,cityBody:nativeParts.find(p=>p.id==='body').source,cityHalo:nativeParts.find(p=>p.id==='halo').source,cityWater:water,windMast:wind.mast,windBlades:wind.blades,windHub:wind.hub};
const sheet=canvas(1024,512),sg=sheet.getContext('2d'),tiles={};let x=1,y=1,row=0;
for(const [name,c] of Object.entries(sources)){if(x+c.width+1>sheet.width){x=1;y+=row+2;row=0;}if(y+c.height+1>sheet.height)throw Error('Exterior atlas overflow');
 sg.drawImage(c,x,y);tiles[name]=[x,y,c.width,c.height];x+=c.width+2;row=Math.max(row,c.height);}
const cropped=canvas(1024,y+row+1);cropped.getContext('2d').drawImage(sheet,0,0);
const proof=[],samples=[];
for(const kind of ['city','windmill']){
 const box=kind==='city'?cityArtBox:windmillArtBox,world=kind==='city'?cityWorldBox:windmillWorldBox,[x,y,w,h]=box;
 const a=canvas(Math.ceil(world[2]*1.5),Math.ceil(world[3]*1.5)),b=canvas(a.width,a.height),ag=a.getContext('2d',{willReadFrequently:true}),bg=b.getContext('2d',{willReadFrequently:true});
 for(let i=0;i<48;i++){
  const t=i*.31,age=i%9===0?.4:Infinity;
  ag.resetTransform();ag.clearRect(0,0,a.width,a.height);ag.save();ag.setTransform(a.width/w,0,0,a.height/h,-x*a.width/w,-y*a.height/h);ag.lineJoin=ag.lineCap='round';g=ag;
  if(kind==='city')city.draw(t,age);else paintWindmill(ag,wind,windmillAngle(t));ag.restore();
  bg.resetTransform();bg.clearRect(0,0,b.width,b.height);bg.save();bg.setTransform(b.width/w,0,0,b.height/h,0,0);bg.lineJoin=bg.lineCap='round';
  if(kind==='city')paintCitadelAtlas(bg,cropped,tiles,t,age);else paintWindmillAtlas(bg,cropped,tiles,t);bg.restore();
  const v=ag.getImageData(0,0,a.width,a.height).data,z=bg.getImageData(0,0,b.width,b.height).data;let sum=0,tail=0,peak=0;
  for(let j=0;j<v.length;j+=4){let mx=Math.abs(v[j+3]-z[j+3]);for(let k=0;k<3;k++){const d=Math.abs(Math.round(v[j+k]*v[j+3]/255)-Math.round(z[j+k]*z[j+3]/255));sum+=d;mx=Math.max(mx,d);}peak=Math.max(peak,mx);if(mx>10)tail++;}
  proof.push({kind,i,mean:sum/(a.width*a.height*3),over10:tail/(a.width*a.height),peak});
  if(i===0||i===25)samples.push({kind,i,native:a.toDataURL().split(',')[1],atlas:b.toDataURL().split(',')[1]});
 }
}
window.exteriorBake={png:cropped.toDataURL().split(',')[1],size:[cropped.width,cropped.height],tiles,proof,samples};
