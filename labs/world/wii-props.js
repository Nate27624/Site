// Native disc/remote SVG geometry translated into the same single canvas.
// The pointer atlas's authored 35x36 art starts at point - [15,32].
import {remoteSwing,wiiTiming} from './wii-motion.js';
const paths=new Map(),alternatePaths=new WeakMap();
const defaultPathFactory=d=>new Path2D(d);
function path(g,d,fill,stroke,width=1,pathFactory=defaultPathFactory){
 let cache=pathFactory===defaultPathFactory?paths:alternatePaths.get(pathFactory);if(!cache){cache=new Map();alternatePaths.set(pathFactory,cache)}
 let a=cache.get(d);if(!a){a=pathFactory(d);cache.set(d,a);}
 if(fill){g.fillStyle=fill;g.fill(a);}
 if(stroke){g.strokeStyle=stroke;g.lineWidth=width;g.stroke(a);}
}
function oval(g,x,y,rx,ry,fill,stroke,width=1){
 g.beginPath();g.ellipse(x,y,rx,ry,0,0,Math.PI*2);g.fillStyle=fill;g.fill();
 if(stroke){g.strokeStyle=stroke;g.lineWidth=width;g.stroke();}
}
export function paintWiiProps(g,pose,t,still,pathFactory=defaultPathFactory){
 const drawPath=(d,fill,stroke,width=1)=>path(g,d,fill,stroke,width,pathFactory);
 if(!pose?.wii)return;
 const a=pose.wii;
 g.save();g.translate(pose.point[0]-15,pose.point[1]-32);g.lineCap='round';g.lineJoin='round';
 if(a.phase==='approach'||a.phase==='insert'){
  const x=a.slide*6,y=17-a.slide*3;
  g.beginPath();g.moveTo(9,24);g.quadraticCurveTo(3,25,x+4,y+1);g.strokeStyle='#201728';g.lineWidth=2.1;g.stroke();
  g.save();g.translate(x,y);
  drawPath('M3-.7Q4-2 5-1L6.3.7Q6.8 1.9 5.6 2.2L3.2 2.1Q2.2 1.3 3-.7Z','#fff9e9','#33263f',.85);
  g.rotate(-16*Math.PI/180);g.globalAlpha=a.show;
  oval(g,0,0,5.5,2.65,'#d9dcf8','#625175',.75);
  drawPath('M-3.8.9Q-1.7-1.5 1.8-1.9M1.4 1.7L4.1.8',null,'#f6fffa',.75);
  oval(g,0,0,1.13,.58,'#8f82ac');g.restore();
  if(a.pulse>0){
   g.save();g.translate(6,14);g.globalAlpha=a.pulse*.28;oval(g,0,0,6.3,2.4,'#77cfff');
   g.globalAlpha=a.pulse;drawPath('M-3.2 0L3.2-1.2',null,'#a9ebff',1.45);g.restore();
  }
 }else if(pose.seated){
  g.translate(8,24);g.rotate(remoteSwing(t-a.start-wiiTiming.ready,still));g.translate(-8,-24);
  drawPath('M8 24Q2 25-2 19',null,'#1b1724',2.1);
  g.translate(-4,16);g.rotate(-36*Math.PI/180);
  drawPath('M-2 9Q-8 12-5 15',null,'#b5b3c8',.75);
  drawPath('M-1.3-8.5H1.3Q3.3-8.5 3.3-6.5V7.5Q3.3 9.5 1.3 9.5H-1.3Q-3.3 9.5-3.3 7.5V-6.5Q-3.3-8.5-1.3-8.5Z','#fbfaff','#423c5a',1);
  drawPath('M-.1-6v3m-1.5-1.5h3',null,'#636080',1);
  oval(g,0,-1.4,.76,.76,'#8194ad');oval(g,0,4.8,.61,.61,'#7e7298');oval(g,-1.55,7.1,.63,.63,'#20a5ff');
  drawPath('M-4.6 2Q-3.9 .9-2.9 1.3L-1.6 2.8Q-.4 3.7-1 4.8Q-1.6 6.1-3.6 6.2Q-5.8 6-5.6 3.9Z','#fffbed','#38253d',1);
 }
 g.restore();
}
