import {retainedRasterPart,retainedAnimatedRasterPart} from '../../engine/render/retained-raster-art.js';
import {paintRadialHalo as halo,paintContactShadow as contact} from '../../engine/render/radial-light.js';
import {domeAxis} from './observatory-geometry.js';

const {sin,cos,PI}=Math;
export const starDialBox=[domeAxis-119,255,238,112];
const local=[0,0,238,112],cx=119,cy=47,sx=.806,sy=.805;
// The original wall bevel intercepts the floor light. Every piece uses
// this same silhouette, including the moving inner ring and tiny LEDs.
function wallPaths(){
 const wall=new Path2D(),shadow=new Path2D();
 const edge=[[816,251],[823.5,260],[824.5,268.5],[824.5,278.5],
  [831.5,284],[832.0,297],[832.8,313],[833.2,331],[833.8,357],[834,378]];
 for(const [i,[x,y]] of [[620,243],...edge,[620,380]].entries())
  wall[i?'lineTo':'moveTo'](x-starDialBox[0],y-starDialBox[1]);
 wall.closePath();edge.forEach(([x,y],i)=>shadow[i?'lineTo':'moveTo'](x-starDialBox[0],y-starDialBox[1]));
 return {wall,shadow,body:new Path2D('M-113 1C-113 -43 109 -41 112 1L112 16C109 67 -112 67 -113 16Z')};
}
let paths;
function clipped(g,paint,transform=true){
 paths??=wallPaths();g.save();g.clip(paths.wall);
 if(transform){g.translate(cx,cy);g.scale(sx,sy);}
 try{paint();}finally{g.restore();}
}
function base(g,art){
 contact(g,0,29,118,33);contact(g,0,40,106,15);
 const againstWall=g.createLinearGradient(69,0,111,0);
 againstWall.addColorStop(0,'#211b3000');againstWall.addColorStop(1,'#211b304e');
 halo(g,0,19,76,'#176fff',.25);
 g.save();g.clip(paths.body);g.drawImage(art,802,338,234,98,-117,-37,234,98);g.restore();
 g.save();g.clip(paths.body);g.fillStyle=againstWall;g.fillRect(70,-38,44,99);g.restore();
}
const lampPosition=j=>{const f=j*PI/10+PI/10;return [110*cos(f),17+33*sin(f)];};
const lampAlpha=(t,j)=>.42+.17*sin(t*1.25+j);
function lamp(g,j,alpha){halo(g,...lampPosition(j),9,j===4?'#ff8320':'#3acaff',alpha);}
function wave(g,t){
 const f=(t*.23)%1;
 g.globalAlpha=.55*(1-f);g.beginPath();g.ellipse(0,0,10+56*f,3+15*f,0,0,2*PI);
 g.strokeStyle='#75fbff';g.lineWidth=1.4;g.stroke();
}
function shadow(g){
 for(const [w,c] of [[16,'#2a203b13'],[9,'#291d3527'],[4,'#21172c3b']]){
  const falloff=g.createLinearGradient(0,18,0,98);
  falloff.addColorStop(0,'#21172c00');falloff.addColorStop(.28,c);
  falloff.addColorStop(.64,c);falloff.addColorStop(1,'#21172c00');
  g.lineWidth=w;g.strokeStyle=falloff;g.stroke(paths.shadow);
 }
}
// Original painter order: platform and occlusion, LEDs, expanding
// ellipse, wall shadow. Native and retained consume the same operations.
export function paintStarDial(g,art,t){
 if(!art?.naturalWidth)return;
 clipped(g,()=>{base(g,art);for(let j=0;j<9;j++)lamp(g,j,lampAlpha(t,j));wave(g,t);});
 clipped(g,()=>shadow(g),false);
}
export function createStarDialMotion(getArt){
 return visual=>{
  let parts;
  return {parts(){
   const art=getArt();if(!art?.naturalWidth)return null;
   if(parts)return parts;
   const raster=(id,box,draw,transform=true)=>({id,...retainedRasterPart(visual,local,box,g=>clipped(g,()=>draw(g),transform))});
   const lamps=Array.from({length:9},(_,j)=>{
    const [x,y]=lampPosition(j),box=[cx+sx*(x-9),cy+sy*(y-9),18*sx,18*sy];
    return {...raster('lamp-'+j,box,g=>lamp(g,j,1)),alpha:t=>lampAlpha(t,j)};
   });
   // The only genuine changing pixels are the authored ellipse stroke.
   const ringBox=[cx-67*sx,cy-19*sy,134*sx,38*sy];
   const ring=retainedAnimatedRasterPart(visual,local,ringBox,(g,t)=>clipped(g,()=>wave(g,t)));
   return parts=[raster('plinth',local,g=>base(g,art)),...lamps,{id:'wave',...ring},raster('wall-shadow',[171,0,37,112],shadow,false)];
  },frame:t=>t,inspect:t=>({time:t})};
 };
}
