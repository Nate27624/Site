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
