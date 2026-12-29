// Original brass scope has an immutable stand and a single rotating tube.
// The world renderer supplies the target; focus light is still the authored
// local vector effect, never a separate canvas or animation loop.
import {paintRadialHalo} from '../../src/engine/render/radial-light.js';
export const scopeArt=[772,216,148,178],scopeWorld=[607,177,105,135],scopeTube=[797,245,101,63];
export const scopeFocus=age=>Math.sin(Math.PI*Math.max(0,Math.min(1,age/3.3)));
export const scopeAngle=(t,age)=>-.34*scopeFocus(age)**2+.004*Math.sin(t*.53);
function star(g,x,y,r,c){g.save();g.translate(x,y);g.fillStyle=c;g.beginPath();
 for(let j=0;j<8;j++){const d=j%2?r*.23:r;g.lineTo(d*Math.cos(j*Math.PI/4),d*Math.sin(j*Math.PI/4)*1.38);}g.fill();g.restore();}
export function paintScopeAtlas(g,image,tiles,t,age=100){
 g.save();g.translate(-scopeArt[0],-scopeArt[1]);
 g.drawImage(image,...tiles.body,...scopeArt);
 const f=scopeFocus(age);g.save();g.translate(845,293);g.rotate(scopeAngle(t,age));g.translate(-845,-293);
 g.drawImage(image,...tiles.tube,...scopeTube);paintRadialHalo(g,884,259,12,'#b2ddff',.15+.13*f);star(g,885,257,.7+2.9*f,'#e7f7ff');
 g.restore();g.restore();
}
export function scopeMotionBounds(a,b,box){
 let l=Infinity,t=Infinity,r=-Infinity,bot=-Infinity;
 for(const [time,age]of [a,b]){const angle=scopeAngle(time,age),c=Math.cos(angle),s=Math.sin(angle);
  for(const [x,y]of [[797,245],[898,245],[797,308],[898,308]]){
   const px=845+(x-845)*c-(y-293)*s,py=293+(x-845)*s+(y-293)*c;
   l=Math.min(l,px);t=Math.min(t,py);r=Math.max(r,px);bot=Math.max(bot,py);
  }}
 l=Math.max(scopeArt[0],l-4);t=Math.max(scopeArt[1],t-4);r=Math.min(scopeArt[0]+148,r+4);bot=Math.min(scopeArt[1]+178,bot+4);
 return [box[0]+(l-scopeArt[0])*box[2]/148,box[1]+(t-scopeArt[1])*box[3]/178,(r-l)*box[2]/148,(bot-t)*box[3]/178];
}
