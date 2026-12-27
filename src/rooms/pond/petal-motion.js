import {canvas2D} from '../../engine/render/canvas-context.js';
const {sin,cos,PI}=Math;
export const petalSourceWidth=260,petalSourceHeight=241;
// Single authored motion law, consumed by both the native vector painter
// and twenty retained nodes. No new phase, path, size or opacity.
export function petalPose(i,t,a){
 const visible=!(i>7&&a>3),f=i>7?Math.min(1,a/2.6):((t*.11+i*.62)%1);
 return {visible,alpha:sin(f*PI),x:25+i*31%190+18*sin(i+5*f),y:54+i%3*13+f*149,angle:t+i};
}
export function petalQuad(pose){
 const c=cos(pose.angle),s=sin(pose.angle);
 return [[-6,-4],[6,-4],[-6,4],[6,4]].flatMap(([x,y])=>[(pose.x+c*x-s*y)/petalSourceWidth,(pose.y+s*x+c*y)/petalSourceHeight]);
}
export function createPetalMotion({density},makeCanvas=()=>document.createElement('canvas')){
 const sourceDensity=Math.max(2,density),source=makeCanvas();source.width=12*sourceDensity;source.height=8*sourceDensity;const ctx=canvas2D(source);if(!ctx)throw Error('Petal texture unavailable');ctx.scale(sourceDensity,sourceDensity);
 ctx.fillStyle='#ffd4ec';ctx.beginPath();ctx.ellipse(6,4,3,1.5,0,0,2*PI);ctx.fill();
 const parts=Array.from({length:20},(_,i)=>({id:'petal-'+i,source,quad:frame=>petalQuad(frame[i]),alpha:frame=>frame[i].alpha,visible:frame=>frame[i].visible}));
 return {parts,frame:(t,a)=>Array.from({length:20},(_,i)=>petalPose(i,t,a))};
}

// The five longer falling petals are separate from the small blossom
// particles above. Their original motion and wet contact stay unchanged.
export function pondPetalPose(i,t){
 const phase=(t/(10+i*.7)+i*.39)%1,p=Math.min(phase/.82,1);
 const u=Math.max(0,(p-.78)/.22),fall=p<.78?p:.78+.22*(u+u*u-u*u*u);
 const x=14+i*16+23*fall+6*sin(8*fall+i),y=12+i*5+(145-i*3)*fall;
 const wet=Math.max(0,(phase-.82)/.18),opacity=Math.min(1,phase*12,(1-phase)*7);
 const settle=Math.min(1,wet*3);
 return {x,y,wet,opacity,angle:sin(13*fall+i)*(1-settle)-.22*settle,
  petalX:x+.7*wet,petalY:y+.42*sin(PI*wet),radius:1+8*wet};
}
function pondPetalBounds(p){
 // Include stroked ellipse, rotating petal and two source-space pixels
 // of antialiasing guard. Retain both old and new footprints on each paint.
 const rx=p.wet>0?Math.max(5,p.radius+2):5,ry=p.wet>0?Math.max(5,p.radius*.37+2):5;
 const l=Math.max(0,Math.floor(Math.min(p.x-rx,p.petalX-5))),r=Math.min(123,Math.ceil(Math.max(p.x+rx,p.petalX+5)));
 const t=Math.max(0,Math.floor(Math.min(p.y-ry,p.petalY-5))),b=Math.min(186,Math.ceil(Math.max(p.y+ry,p.petalY+5)));
 return [l,t,r-l,b-t];
}
const overlapping=(a,b)=>a[0]<b[0]+b[2]&&a[0]+a[2]>b[0]&&a[1]<b[1]+b[3]&&a[1]+a[3]>b[1];
function union(a,b){const l=Math.min(a[0],b[0]),t=Math.min(a[1],b[1]);return [l,t,Math.max(a[0]+a[2],b[0]+b[2])-l,Math.max(a[1]+a[3],b[1]+b[3])-t];}
export function createPondPetalDirtyRegions(){
 let prior=null;
 return time=>{
  const next=Array.from({length:5},(_,i)=>pondPetalBounds(pondPetalPose(i,time)));
  const previous=prior;prior=next;
  if(!previous)return null;
  const regions=next.flatMap((r,i)=>overlapping(r,previous[i])?[union(r,previous[i])]:[previous[i],r]);
  // A wrap may move a petal from water back to the canopy. Do not upload
  // the long transparent space between them. Rare large jumps use full
  // source if the bounded region contract cannot contain them.
  return regions.length<=8?regions:null;
 };
}
