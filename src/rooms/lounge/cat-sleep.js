// Small hand-drawn sleep marks, drifting up from the ginger cat's muzzle.
// Use paths instead of another font or image; phases are deterministic and
// bounded to the tiny authored sleep-mark canvas.
const cycle=3.6,flight=2.7;
const clamp=x=>Math.max(0,Math.min(1,x));
const smooth=x=>{const p=clamp(x);return p*p*(3-2*p);};
const wrap=(x,period)=>((x%period)+period)%period;
export function sleepBreath(time){return Math.cos(wrap(time,cycle)/cycle*Math.PI*2);}
export function sleepMarkPose(time,index){
 const elapsed=wrap(time-index*.78,cycle);
 if(elapsed>=flight)return null;
 const p=elapsed/flight,alpha=smooth(p/.16)*(1-smooth((p-.68)/.32));
 return {x:18-5*p+1.4*Math.sin(Math.PI*p),y:43-33*p,size:5.5+3.8*p,alpha,angle:-.15+.18*p};
}
function glyph(g,{x,y,size,alpha,angle},strength){
 if(alpha<=0)return;
 g.save();g.translate(x,y);g.rotate(angle);g.globalAlpha*=alpha*strength;
 g.lineJoin='round';g.lineCap='round';
 g.beginPath();g.moveTo(-size*.42,-size*.36);g.lineTo(size*.40,-size*.36);
 g.lineTo(-size*.36,size*.37);g.lineTo(size*.44,size*.37);
 g.strokeStyle='#493951';g.lineWidth=1.85;g.stroke();
 g.strokeStyle='#fff0d4';g.lineWidth=1.05;g.stroke();g.restore();
}
export function drawCatSleepMarks(g,time,{still=false,petting=false}={}){
 const strength=petting?.4:.91;
 if(still){glyph(g,{x:17,y:23,size:7,alpha:.72,angle:-.08},strength);return;}
 // One soft breath at the start of each slow cycle, then the little Zs rise.
 const p=wrap(time,cycle)/.95;
 if(p<1){
  const a=Math.sin(Math.PI*p)*strength*.58;
  g.save();g.globalAlpha*=a;g.translate(19+7*p,49-3*p);g.scale(1+p*.6,1+p*.4);
  g.strokeStyle='#e9e3ce';g.lineWidth=.65;g.lineCap='round';
  g.beginPath();g.moveTo(-1,-2);g.quadraticCurveTo(2,-4,4,-1.8);g.moveTo(0,.4);g.quadraticCurveTo(3,-.4,5,.8);g.stroke();g.restore();
 }
 for(let i=0;i<3;i++){const pose=sleepMarkPose(time,i);if(pose)glyph(g,pose,strength);}
}

// Conservative literal source support for a projected raster prepass. Keep the
// original painter above untouched; source tests compare every stroke path.
export function catSleepMarkSupports(time,{still=false,petting=false}={}){
 const out=[];
 function box({x,y,size,alpha,angle}){
  if(alpha<=0)return;const c=Math.cos(angle),s=Math.sin(angle);
  const points=[[-size*.42,-size*.36],[size*.40,-size*.36],[-size*.36,size*.37],[size*.44,size*.37]].map(([u,v])=>[x+u*c-v*s,y+u*s+v*c]);
  const r=1.85/2;out.push(Object.freeze([Math.min(...points.map(p=>p[0]))-r,Math.min(...points.map(p=>p[1]))-r,Math.max(...points.map(p=>p[0]))+r,Math.max(...points.map(p=>p[1]))+r]));
 }
 if(still){box({x:17,y:23,size:7,alpha:.72,angle:-.08});return Object.freeze(out);}
 const p=wrap(time,cycle)/.95;
 if(p>0&&p<1){
  // Convex hull of both literal quadratic subpaths, plus transformed round
  // stroke radius. No sampling or approximate curve membership.
  const x=19+7*p,y=49-3*p,sx=1+p*.6,sy=1+p*.4,r=.65/2;
  out.push(Object.freeze([x+(-1-r)*sx,y+(-4-r)*sy,x+(5+r)*sx,y+(.8+r)*sy]));
 }
 for(let i=0;i<3;i++){const pose=sleepMarkPose(time,i);if(pose)box(pose);}
 return Object.freeze(out);
}
