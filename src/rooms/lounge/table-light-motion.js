import {paintRadialHalo,retainedHaloPart} from '../../engine/render/radial-light.js';
import {retainedAnimatedRasterPart} from '../../engine/render/retained-raster-art.js';

const {sin,cos,PI}=Math,tau=2*PI,host=[0,0,300,216];
function oval(g,x,y,w,h,fill,stroke=null,l=1){
 g.beginPath();g.ellipse(x,y,w,h,0,0,tau);
 if(fill){g.fillStyle=fill;g.fill();}
 if(stroke){g.strokeStyle=stroke;g.lineWidth=l;g.stroke();}
}
function path(g,color,width,...points){
 g.beginPath();for(let i=0;i<points.length;i+=2)g.lineTo(points[i],points[i+1]);
 g.strokeStyle=color;g.lineWidth=width;g.stroke();
}
function star(g,x,y,r,c){
 g.save();g.translate(x,y);g.fillStyle=c;
 g.beginPath();for(let j=0;j<8;j++){const d=j%2?r*.23:r;g.lineTo(d*cos(j*PI/4),d*sin(j*PI/4)*1.38);}
 g.fill();g.restore();
}
function activation(g,a,cyan,gold){
 if(a>=3.6)return;
 const f=a/3.6,open=Math.min(1,a/.48,(3.6-a)/.8);
 g.save();g.globalAlpha=open;let prev;
 for(let j=0;j<9;j++){
  const phase=j*.79+f*3.2,r=38+open*(42+10*sin(j*7));
  const x=164+r*cos(phase),y=43+(.32*r)*sin(phase)-7*cos(phase);
  if(prev)path(g,'#92e5ffcb',1.7,...prev,x,y);
  paintRadialHalo(g,x,y,10,'#6beaff',.7);star(g,x,y,j%3?3.5:5,j%3?cyan:gold);prev=[x,y];
 }
 g.restore();
}
const haloAlpha=a=>.24+.42*Math.exp(-a);
function rings(g,t){for(let i=0;i<3;i++)oval(g,164,43,Math.abs(39*cos(t*.55+i*PI/3)),39,null,'#d2ffffbf',1.55);}
function steam(g,t,i){
 const x=i?239:74;
 for(let k=0;k<19;k++){
  const f=(k/19+t*.36+i*.35)%1;
  oval(g,x+sin(f*7-t*2)*5,62-f*48,2+4*f,4,'rgba(255,247,237,'+.14*sin(f*PI)+')');
 }
}
export function paintTableLight(g,t,a,lifted,cyan='#a5fbff',gold='#ffe58a'){
 activation(g,a,cyan,gold);
 paintRadialHalo(g,164,58,58,'#49eeff',haloAlpha(a));
 rings(g,t);
 for(let i=0;i<2;i++)if(lifted!==(i?'right':'left'))steam(g,t,i);
}

// Preserve native painter order. The constant radial halo lives in the
// existing atlas; the original changing ring stroke and steam each repaint
// their actual local source box. The activation constellation only has a
// visible child during the original 3.6-second event.
export function createTableLightMotion(getLifted,cyan='#a5fbff',gold='#ffe58a'){
 return visual=>{
  let parts;
  return {parts(){
   if(parts)return parts;
   const constellation=retainedAnimatedRasterPart(visual,host,[60,0,208,100],(g,a)=>activation(g,a,cyan,gold),2);
   const ring=retainedAnimatedRasterPart(visual,host,[122,1,84,84],rings,2);
   const steams=[0,1].map(i=>{
    const side=i?'right':'left',tile=retainedAnimatedRasterPart(visual,host,[i?226:61,8,26,60],(g,t)=>steam(g,t,i),2);
    return {id:side+'-steam',...tile,update:frame=>tile.update(frame.t),visible:frame=>frame.lifted!==side};
   });
   return parts=[{id:'constellation',...constellation,update:frame=>constellation.update(frame.a),visible:frame=>frame.a<3.6},
     retainedHaloPart(visual,host,{id:'halo',x:164,y:58,r:58,color:'#49eeff',alpha:frame=>haloAlpha(frame.a)}),
     {id:'rings',...ring,update:frame=>ring.update(frame.t)},...steams];
  },frame(t,a){return {t,a,lifted:getLifted()};},inspect:frame=>({...frame})};
 };
}
