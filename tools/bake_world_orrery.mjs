// Offline native orrery part atlas, with exact author painter comparison.
import {createOrreryParts,orreryPose,paintOrrery} from '../src/rooms/observatory/orrery-motion.js';
const W=226,H=229,D=1.5,width=Math.ceil(W*D),height=Math.ceil(H*D);
const image=new Image();image.src='accent-atlas.webp';await image.decode();
const parts=createOrreryParts(image,D),unique=new Map(),assets=[];
const sheet=document.createElement('canvas');sheet.width=1024;sheet.height=1024;const sg=sheet.getContext('2d');
let x=1,y=1,row=0;
for(const p of parts){
 if(unique.has(p.source))continue;
 const w=p.source.width,h=p.source.height;
 if(x+w+1>sheet.width){x=1;y+=row+2;row=0;}
 if(y+h+1>sheet.height)throw Error('Atlas overflow');
 sg.drawImage(p.source,x,y);const cell=[x,y,w,h];unique.set(p.source,cell);assets.push({id:p.id,cell});x+=w+2;row=Math.max(row,h);
}
const cropped=document.createElement('canvas');cropped.width=sheet.width;cropped.height=y+row+1;cropped.getContext('2d').drawImage(sheet,0,0);
const native=document.createElement('canvas'),atlas=document.createElement('canvas');native.width=atlas.width=width;native.height=atlas.height=height;
const g=native.getContext('2d',{willReadFrequently:true}),a=atlas.getContext('2d',{willReadFrequently:true});
const proof=[],samples=[],base=orreryPose(0,0);
function paintAtlas(frame){
 a.clearRect(0,0,width,height);a.save();a.scale(D,D);
 for(const p of parts){
  if(p.visible&&!p.visible(frame))continue;
  const q=p.quad(frame),[u,v]=q;const w=(q[2]-u)*W,h=(q[5]-v)*H;
  a.globalAlpha=p.alpha?p.alpha(frame):1;a.drawImage(cropped,...unique.get(p.source),u*W,v*H,w,h);
 }
 a.restore();
}
for(let i=0;i<80;i++){
 const t=i*.89,sweep=i<40?0:Math.PI*2*((i-40)%20)/20;
 const frame=orreryPose(t,sweep);g.clearRect(0,0,width,height);g.save();g.scale(D,D);paintOrrery(g,image,frame);g.restore();paintAtlas(frame);
 const d=g.getImageData(0,0,width,height).data,e=a.getImageData(0,0,width,height).data;
 let sum=0,tail=0,peak=0;
 for(let j=0;j<d.length;j+=4){let mx=Math.abs(d[j+3]-e[j+3]);for(let k=0;k<3;k++){const v=Math.abs(Math.round(d[j+k]*d[j+3]/255)-Math.round(e[j+k]*e[j+3]/255));sum+=v;mx=Math.max(mx,v);}peak=Math.max(peak,mx);if(mx>10)tail++;}
 proof.push({i,t,sweep,mean:sum/(width*height*3),over10:tail/(width*height),peak});
 if([0,17,41,59].includes(i))samples.push({i,native:native.toDataURL().split(',')[1],atlas:atlas.toDataURL().split(',')[1]});
}
window.orreryBake={size:[cropped.width,cropped.height],png:cropped.toDataURL().split(',')[1],parts:parts.map(p=>({id:p.id,cell:unique.get(p.source),quad:p.quad(base),dynamic:!!p.visible||p.id.startsWith('spark-'),alpha:!!p.alpha})),proof,samples};
