import {registerObservatoryTelescope} from '../src/rooms/observatory/observatory-optics.js';
import {paintRadialHalo,paintContactShadow} from '../src/engine/render/radial-light.js';
import {scopeArt,scopeWorld,scopeTube,paintScopeAtlas} from '../labs/world/telescope-atlas.js';
const source=new Image();source.src='realm-concept.webp';await source.decode();
let ctx,draw,mode='native';const paths=new Map();
const canvas=(w,h)=>{const c=document.createElement('canvas');c.width=w;c.height=h;return c;};
const body=canvas(scopeArt[2]*2,scopeArt[3]*2),tube=canvas(scopeTube[2]*2,scopeTube[3]*2);
function setup(g,box,d){g.setTransform(d,0,0,d,-box[0]*d,-box[1]*d);g.lineJoin=g.lineCap='round';}
function cut(d){if(!paths.has(d))paths.set(d,new Path2D(d));ctx.save();ctx.clip(paths.get(d));ctx.drawImage(source,0,0);ctx.restore();}
function oval(x,y,w,h,fill,stroke,l=1){ctx.beginPath();ctx.ellipse(x,y,w,h,0,0,2*Math.PI);if(fill){ctx.fillStyle=fill;ctx.fill();}if(stroke){ctx.strokeStyle=stroke;ctx.lineWidth=l;ctx.stroke();}}
function path(color,width,...p){ctx.beginPath();for(let i=0;i<p.length;i+=2)ctx.lineTo(p[i],p[i+1]);ctx.strokeStyle=color;ctx.lineWidth=width;ctx.stroke();}
function star(x,y,r,c){if(mode==='tube')return;ctx.save();ctx.translate(x,y);ctx.fillStyle=c;ctx.beginPath();for(let j=0;j<8;j++){const d=j%2?r*.23:r;ctx.lineTo(d*Math.cos(j*Math.PI/4),d*Math.sin(j*Math.PI/4)*1.38);}ctx.fill();ctx.restore();}
function pivot(x,y,angle,paint){
 if(mode==='body')return;
 if(mode==='tube'){
  const prev=ctx;ctx=tube.getContext('2d');setup(ctx,scopeTube,2);paint();ctx=prev;return;
 }
 ctx.save();ctx.translate(x,y);ctx.rotate(angle);ctx.translate(-x,-y);paint();ctx.restore();
}
registerObservatoryTelescope({registerArt(id,label,box,src,paint){draw=paint;},getContext:()=>ctx,contact:(...a)=>paintContactShadow(ctx,...a),cut,halo:(...a)=>{if(mode!=='tube')paintRadialHalo(ctx,...a);},oval,path,pivot,star});
mode='body';ctx=body.getContext('2d');setup(ctx,scopeArt,2);draw(0,100);
mode='tube';const scratch=canvas(body.width,body.height);ctx=scratch.getContext('2d');setup(ctx,scopeArt,2);draw(0,100);
const sheet=canvas(body.width+tube.width+4,Math.max(body.height,tube.height)+2),sg=sheet.getContext('2d');
const tiles={body:[1,1,body.width,body.height],tube:[body.width+3,1,tube.width,tube.height]};
sg.drawImage(body,1,1);sg.drawImage(tube,tiles.tube[0],1);
const w=Math.ceil(scopeWorld[2]*1.5),h=Math.ceil(scopeWorld[3]*1.5),a=canvas(w,h),b=canvas(w,h),ag=a.getContext('2d',{willReadFrequently:true}),bg=b.getContext('2d',{willReadFrequently:true});
const proof=[],samples=[];mode='native';
for(let i=0;i<64;i++){
 const t=i*.43,age=i<16?100:(i-16)/47*3.3,sx=w/scopeArt[2],sy=h/scopeArt[3];
 ctx=ag;ag.resetTransform();ag.clearRect(0,0,w,h);ag.save();ag.setTransform(sx,0,0,sy,-scopeArt[0]*sx,-scopeArt[1]*sy);ag.lineJoin=ag.lineCap='round';draw(t,age);ag.restore();
 bg.resetTransform();bg.clearRect(0,0,w,h);bg.save();bg.setTransform(sx,0,0,sy,0,0);bg.lineJoin=bg.lineCap='round';paintScopeAtlas(bg,sheet,tiles,t,age);bg.restore();
 const v=ag.getImageData(0,0,w,h).data,z=bg.getImageData(0,0,w,h).data;let sum=0,tail=0,peak=0;
 for(let j=0;j<v.length;j+=4){let mx=Math.abs(v[j+3]-z[j+3]);for(let k=0;k<3;k++){const d=Math.abs(Math.round(v[j+k]*v[j+3]/255)-Math.round(z[j+k]*z[j+3]/255));sum+=d;mx=Math.max(mx,d);}peak=Math.max(peak,mx);if(mx>10)tail++;}
 proof.push({i,t,age,mean:sum/(w*h*3),over10:tail/(w*h),peak});
 if([0,24,39,63].includes(i))samples.push({i,native:a.toDataURL().split(',')[1],atlas:b.toDataURL().split(',')[1]});
}
window.scopeBake={png:sheet.toDataURL().split(',')[1],size:[sheet.width,sheet.height],tiles,proof,samples};
