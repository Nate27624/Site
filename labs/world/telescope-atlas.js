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
