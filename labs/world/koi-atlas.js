import {drawTrimmed} from "./trimmed-atlas.js";
// Immutable, source-local sprite atlas. Quantize only the fine tail bend;
// position, facing, chew, feeding and linger motion remain continuous.
export const KOI_ATLAS=Object.freeze({width:98,height:60,originX:44,originY:29,columns:16,phases:32,amplitudes:[1.55,2.4,3.25,4.1]});
const TAU=Math.PI*2;
export function tailPhase(t,i){return t*4.5+.25*Math.sin(t*.9+i)+i;}
export function fishFrame(t,i,amplitude){
 const a=KOI_ATLAS;
 const phase=Math.round((((tailPhase(t,i)%TAU)+TAU)%TAU)/TAU*a.phases)%a.phases;
 let band=0;for(let k=1;k<a.amplitudes.length;k++)if(Math.abs(amplitude-a.amplitudes[k])<Math.abs(amplitude-a.amplitudes[band]))band=k;
 return band*a.phases+phase;
}
export function fishCell(t,i,amplitude){
 const a=KOI_ATLAS,index=fishFrame(t,i,amplitude);
 return [(index%a.columns)*a.width,Math.floor(index/a.columns)*a.height,a.width,a.height];
}
export function drawKoiAtlas(g,atlas,{time:t,index:i,x,y,angle,chew,tailAmplitude},compact=null){
 const a=KOI_ATLAS;
 g.save();g.translate(x,y);g.scale(1,.56);g.rotate(angle+Math.PI+.30);
 const s=i?.60:.64;g.scale(s*(1+.04*chew),s*1.48*(1-.06*chew));
 g.shadowColor='#042e52a0';g.shadowOffsetY=3;g.shadowBlur=3;
 drawTrimmed(g,atlas,compact?.entries[fishFrame(t,i,tailAmplitude)],fishCell(t,i,tailAmplitude),[-a.originX,-a.originY,a.width,a.height]);
 g.restore();
}
// The offline bake uses precisely the authored strip geometry. Shadow is
// applied once to the completed silhouette by the game rather than 14/15 times.
export function bakeKoiCell(g,fish,index,phase,amplitude){
 const segments=index===1?15:14;
 for(let j=0;j<segments;j++){
  const q=j/(segments-1),tail=q*q*amplitude*Math.sin(phase-4*q);
  g.drawImage(fish,j*6,0,6,47,j*6-41,tail-23,6.55,47);
 }
}
