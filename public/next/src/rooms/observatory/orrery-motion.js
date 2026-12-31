import {canvas2D} from '../../engine/render/canvas-context.js';
const {sin,cos,PI}=Math,tau=2*PI,S=.805,W=226,H=229;
const shaft='M-6 0H6V44C23 48 26 78 7 85L6 166H-6V85C-26 78 -23 48 -6 44Z M-5 53Q-20 65 -5 78Z M5 53Q20 65 5 78Z';
const sun='M-6 155H6Q24 159 33 181Q47 187 33 194Q30 215 6 223L5 255H-5L-6 223Q-30 216 -33 194Q-48 187 -33 181Q-29 163 -6 155Z';
const orbitSpecs=[{tilt:-.235,r:111,b:35,radius:16.6,phase:5.52,speed:1,color:'#bd79ff',sourceX:992,sourceY:152},{tilt:.105,r:117,b:42,radius:14.6,phase:.86,speed:1.45,color:'#ff901f',sourceX:993,sourceY:214}];
function halo(g,x,y,r,color,alpha=1){const grad=g.createRadialGradient(x,y,0,x,y,r);grad.addColorStop(0,color);grad.addColorStop(1,color+'00');g.save();g.globalAlpha*=alpha;g.fillStyle=grad;g.fillRect(x-r,y-r,r*2,r*2);g.restore();}
function star(g,x,y,r,color){g.save();g.translate(x,y);g.fillStyle=color;g.beginPath();for(let j=0;j<8;j++){const d=j%2?r*.23:r;g.lineTo(d*cos(j*PI/4),d*sin(j*PI/4)*1.38);}g.fill();g.restore();}
function sample(g,art,d){g.save();g.clip(new Path2D(d),'evenodd');g.drawImage(art,878,0,88,257,-44,0,88,257);g.restore();}
function top(g,art){sample(g,art,shaft);halo(g,0,66,34,'#ff7623',.36);}
function center(g,art){halo(g,0,189,90,'#ff7729',.62);sample(g,art,sun);}
function ring(g,spec,front){g.beginPath();g.ellipse(0,0,spec.r,spec.b,0,front?0:PI,front?PI:tau);for(const [w,c] of [[5,'#ff601e36'],[2.6,'#dd6416'],[1.3,'#ffe46e']]){g.lineWidth=w;g.strokeStyle=c;g.stroke();}}
function planet(g,art,spec){halo(g,0,0,30,spec.color,.48);g.beginPath();g.arc(0,0,spec.radius,0,tau);g.clip();g.drawImage(art,spec.sourceX-18,spec.sourceY-18,36,36,-18,-18,36,36);}
export function orreryPose(t,sweep){
 return {t,sweep,planets:orbitSpecs.map(spec=>{const angle=spec.phase+t*.085*spec.speed+sweep,x=spec.r*cos(angle),y=spec.b*sin(angle);return {angle,front:sin(angle)>=0,x:113+S*(cos(spec.tilt)*x-sin(spec.tilt)*y),y:S*(174+sin(spec.tilt)*x+cos(spec.tilt)*y)};}),
  gleamAlpha:.28+.025*sin(t),stars:Array.from({length:11},(_,i)=>({x:113+S*108*cos(i*5.9+t*.08),y:S*(174+48*sin(i*2.2+t*.09)),radius:1.15+.65*sin(t+i)}))};
}
function orbit(g,art,frame,i,front){const spec=orbitSpecs[i],p=frame.planets[i];g.save();g.translate(0,174);g.rotate(spec.tilt);ring(g,spec,front);if(p.front===front){g.translate(spec.r*cos(p.angle),spec.b*sin(p.angle));g.rotate(-spec.tilt);planet(g,art,spec);}g.restore();}
// Same authored native paint sequence and source shapes; retained parts
// below are a decomposition of this actual reference, not a restyle.
export function paintOrrery(g,art,frame,gold='#ffe58a'){
 if(!art?.naturalWidth)return;
 g.translate(113,0);g.scale(S,S);top(g,art);orbit(g,art,frame,0,false);orbit(g,art,frame,1,false);
 center(g,art);halo(g,0,187,42,'#ffb535',frame.gleamAlpha);halo(g,0,187,42*.37,'#fffacb',.23);
 orbit(g,art,frame,1,true);orbit(g,art,frame,0,true);
 for(let i=0;i<11;i++)star(g,108*cos(i*5.9+frame.t*.08),174+48*sin(i*2.2+frame.t*.09),frame.stars[i].radius,gold);
}
const quad=(x,y,w,h)=>[x/W,y/H,(x+w)/W,y/H,x/W,(y+h)/H,(x+w)/W,(y+h)/H];
export function createOrreryParts(art,density,gold='#ffe58a',makeCanvas=()=>document.createElement('canvas')){
 function texture(w,h,d,paint){const c=makeCanvas();c.width=Math.ceil(w*d);c.height=Math.ceil(h*d);const g=canvas2D(c);if(!g)throw Error('Orrery texture unavailable');g.scale(d,d);paint(g);return c;}
 function fixed(id,box,draw,alpha){const [x,y,w,h]=box,source=texture(w,h,density,g=>{g.translate(113-x,-y);g.scale(S,S);draw(g);});return {id,source,quad:()=>quad(...box),alpha};}
 function ringTexture(i,front){return fixed('ring-'+i+(front?'-front':'-back'),[10,96,206,90],g=>{g.translate(0,174);g.rotate(orbitSpecs[i].tilt);ring(g,orbitSpecs[i],front);});}
 const planets=orbitSpecs.map(spec=>texture(64,64,Math.max(2,density),g=>{g.translate(32,32);planet(g,art,spec);}));
 const starTexture=texture(12,12,4,g=>star(g,6,6,2,gold));
 function planetPart(i,front){return {id:'planet-'+i+(front?'-front':'-back'),source:planets[i],quad:frame=>{const p=frame.planets[i],w=64*S;return quad(p.x-w/2,p.y-w/2,w,w);},visible:frame=>frame.planets[i].front===front};}
 return [fixed('shaft',[77,0,72,139],g=>top(g,art)),ringTexture(0,false),planetPart(0,false),ringTexture(1,false),planetPart(1,false),
  fixed('sun',[38,76,150,153],g=>center(g,art)),fixed('gleam-outer',[76,112,74,76],g=>halo(g,0,187,42,'#ffb535',1),frame=>frame.gleamAlpha),
  fixed('gleam-inner',[76,112,74,76],g=>halo(g,0,187,42*.37,'#fffacb',.23)),ringTexture(1,true),planetPart(1,true),ringTexture(0,true),planetPart(0,true),
  ...Array.from({length:11},(_,i)=>({id:'spark-'+i,source:starTexture,quad:frame=>{const p=frame.stars[i],w=12*S*p.radius/2;return quad(p.x-w/2,p.y-w/2,w,w);}}))];
}
// Accents finish loading after source registration; realize immutable pieces
// only when the retained scene first asks for them.
export function createOrreryMotion(getArt,getSweep,gold){
 return ({density})=>{let parts=null;return {parts:()=>{const art=getArt();if(!parts&&art?.naturalWidth)parts=createOrreryParts(art,density,gold);return parts;},frame:(t)=>orreryPose(t,getSweep(t)),inspect:frame=>({sweep:frame.sweep})};};
}
