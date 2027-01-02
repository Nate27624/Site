// Exact authored stew law (kitchen-bistro.js f9ec801aa369bfa9e3bc1c5e0ae3154ae23b9417).
// Source-only shared calculations, no renderer or scheduler.
const F=Object.freeze;
export const STEW_HIT=F([364,302,432,355]),STEW_POT_BOX=F([379,313,51,35]),STEW_POT_PIVOT=F([405,343]),STEW_SIMMER_BOX=F([365,256,77,99]);
export function stewAngle(age,still=false){return still?0:age<2?2.7*Math.sin(10*age)*Math.exp(-1.7*age):0;}
export function createStewClock(){let start=-50,stillActive=false,serial=0;return F({click(t,still){if(still)stillActive=!stillActive;else start=t;serial++;},pose(t,still){const time=still?0:t,age=still?(stillActive?1:50):time-start;return F({time,age,angle:stewAngle(age,still),serial,still});}})}
export function stewPrimitives(time,age){
 const {sin,PI}=Math,t=time,heat=age<2?sin(PI*age/2)**2:0;
 const glow=F({x:404,y:324,r:24,tint:"#ffae38",alpha:.23+.045*sin(4*t)+heat*.26});
 const bubbles=F(Array.from({length:5},(_,i)=>{const q=(i*.2+t*.49)%1,s=sin(q*PI);return F({x:393+i*5+sin(t*4+i),y:324-q*(4+heat*6),r:1.35*s,alpha:s,color:"#ffefa6"});}));
 const steam=F(Array.from({length:3},(_,j)=>F({width:2.5+j,alpha:.11+.045*sin(t*2+j),color:"#fff3dc",points:F(Array.from({length:28},(_,i)=>{const q=i/28;return F([401+j*2+q*(7*sin(q*8-t*1.7+j*.6)+2),319-q*(37+heat*14)]);} ))})));
 return F({heat,glow,bubbles,steam});
}
// Literal source reference for independent raster comparisons only.
export function paintStewReference(g,time,age){const {glow,bubbles,steam}=stewPrimitives(time,age);
 const f=g.createRadialGradient(glow.x,glow.y,0,glow.x,glow.y,glow.r);f.addColorStop(0,glow.tint);f.addColorStop(1,glow.tint+"00");g.save();g.globalAlpha=glow.alpha;g.fillStyle=f;g.fillRect(glow.x-glow.r,glow.y-glow.r,2*glow.r,2*glow.r);g.restore();
 for(const b of bubbles){g.fillStyle=b.color;g.globalAlpha=b.alpha;g.beginPath();g.arc(b.x,b.y,b.r,0,Math.PI*2);g.fill();}
 for(const s of steam){g.beginPath();g.lineJoin="round";for(const [x,y] of s.points)g.lineTo(x,y);g.strokeStyle=s.color;g.lineWidth=s.width;g.globalAlpha=s.alpha;g.stroke();}
}
