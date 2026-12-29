// Original authored citadel ripple and windmill motion, no runtime allocation
// of source canvases. All static parts are packed offline.
import {cityArtBox,cityBodyBox,cityHaloBox,cityWave,islandDrift} from '../../src/rooms/exterior/citadel-motion.js';
import {windmillArtBox,windmillAngle} from '../../src/rooms/exterior/windmill-motion.js';
const TAU=Math.PI*2;
function streak(g,color,width,...p){g.beginPath();for(let i=0;i<p.length;i+=2)g.lineTo(p[i],p[i+1]);g.strokeStyle=color;g.lineWidth=width;g.stroke();}
function star(g,x,y,r,color){g.save();g.translate(x,y);g.fillStyle=color;g.beginPath();for(let j=0;j<8;j++){const d=j%2?r*.23:r;g.lineTo(d*Math.cos(j*Math.PI/4),d*Math.sin(j*Math.PI/4)*1.38);}g.fill();g.restore();}
export function paintCityWaterBase(g,w=9,h=30){
 const side=g.createLinearGradient(0,0,w,0);
 side.addColorStop(0,'#77d6ff00');side.addColorStop(.19,'#77d6ff88');side.addColorStop(.45,'#aef5ffa8');side.addColorStop(.72,'#6e90e780');side.addColorStop(1,'#6485ee00');g.fillStyle=side;g.fillRect(0,0,w,h);
 g.globalCompositeOperation='destination-in';const fade=g.createLinearGradient(0,0,0,h);fade.addColorStop(0,'#ffffffff');fade.addColorStop(.39,'#ffffffcf');fade.addColorStop(.83,'#ffffff38');fade.addColorStop(1,'#ffffff00');g.fillStyle=fade;g.fillRect(0,0,w,h);g.globalCompositeOperation='source-over';
}
export function paintCitadelAtlas(g,atlas,tiles,t,age=100){
 const [x,y]=cityArtBox;g.save();g.translate(-x,-y+islandDrift(t,age,2));
 const waves=front=>{for(let i=2;i>=0;i--){const {box,alpha}=cityWave(t,i,front);g.globalAlpha=alpha;g.drawImage(atlas,...tiles[front?'rim-front':'rim-back'],...box);}g.globalAlpha=1;};
 waves(false);g.drawImage(atlas,...tiles.cityBody,...cityBodyBox);
 const wx=1539,wy=98,w=9,h=30;
 g.drawImage(atlas,...tiles.cityWater,wx,wy,w,h);
 for(let i=0;i<10;i++){const f=(i*.618+t*(.39+i%3*.07))%1,u=wx+w*(.21+.54*(i*7%11)/10),v=wy+h*f,len=Math.min(4+i%6,h*.24)*(1-f*.48);
 g.globalAlpha=Math.min(1,f*15)*Math.pow(1-f,1.55)*.64;streak(g,i%3?'#99e0ff':'#cdfbff',i%2?.68:1.1,u,v,u+.35*f,v+len);}
 g.globalAlpha=1;star(g,1603,35,2+Math.sin(t*1.9),'#a5fbff');g.drawImage(atlas,...tiles.cityHalo,...cityHaloBox);waves(true);g.restore();
}
export function paintWindmillAtlas(g,atlas,tiles,t){
 const [x,y]=windmillArtBox;g.save();g.translate(-x,-y);
 g.drawImage(atlas,...tiles.windMast,173,49,15,75);g.save();g.translate(181,51);g.rotate(windmillAngle(t));g.translate(-181,-51);g.drawImage(atlas,...tiles.windBlades,141,4,86,81);g.restore();g.drawImage(atlas,...tiles.windHub,175,45,12,12);g.restore();
}
export function windmillMotionBounds(a,b,box){
 let l=Infinity,t=Infinity,r=-Infinity,bot=-Infinity;
 for(const time of [a,b]){const angle=windmillAngle(time),c=Math.cos(angle),s=Math.sin(angle);
  for(const [x,y]of [[141,4],[227,4],[141,85],[227,85]]){
   const px=181+(x-181)*c-(y-51)*s,py=51+(x-181)*s+(y-51)*c;
   l=Math.min(l,px);t=Math.min(t,py);r=Math.max(r,px);bot=Math.max(bot,py);
  }}
 const [x,y,w,h]=windmillArtBox;l=Math.max(x,l-3);t=Math.max(y,t-3);r=Math.min(x+w,r+3);bot=Math.min(y+h,bot+3);
 return [box[0]+(l-x)*box[2]/w,box[1]+(t-y)*box[3]/h,(r-l)*box[2]/w,(bot-t)*box[3]/h];
}
