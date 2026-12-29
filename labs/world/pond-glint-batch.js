// Preserve the original moving glint geometry. Group identical-color paths
// by a 16-level opacity ladder; max authored opacity error is .009. This
// replaces 76 per-stroke style changes with at most 16 strokes, no texture,
// canvas, additional timer, filter, or per-frame Path2D allocation.
import {forEachPondGlint} from '../../src/rooms/pond/pond-surface-motion.js';
const LEVELS=16,LOW=.015,SPAN=.27;
export function glintOpacityBin(alpha){return Math.max(0,Math.min(LEVELS-1,Math.round((alpha-LOW)/SPAN*(LEVELS-1))));}
export function glintOpacity(i){return LOW+SPAN*i/(LEVELS-1);}
export function createPondGlintBatch(){
 const buckets=Array.from({length:LEVELS},()=>[]);
 const colors=Array.from({length:LEVELS},(_,i)=>'rgba(155,247,255,'+glintOpacity(i)+')');
 return (g,t)=>{
  for(const b of buckets)b.length=0;
  forEachPondGlint(t,(x,y,xx,yy,alpha)=>{buckets[glintOpacityBin(alpha)].push(x,y,xx,yy);});
  g.lineWidth=1;
  for(let i=0;i<LEVELS;i++){
   const b=buckets[i];if(!b.length)continue;
   g.beginPath();for(let j=0;j<b.length;j+=4){g.moveTo(b[j],b[j+1]);g.lineTo(b[j+2],b[j+3]);}
   g.strokeStyle=colors[i];g.stroke();
  }
 };
}
