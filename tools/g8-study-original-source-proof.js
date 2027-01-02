// Test-only actual Canvas2D original vs factored authored painter.
import {registerStudyWall} from "../../src/rooms/study/.study-original-proof.js";
import {createStudyBooksMotion} from "../../src/rooms/study/study-books-motion.js";
import {createStudyBooksPainter} from "./native-study-books-room.js";
import {paintRadialHalo} from "../../src/engine/render/radial-light.js";
async function main(){
 const r=await fetch("study-variant/study-source.png");if(!r.ok)throw Error("missing verified source");
 const source=await createImageBitmap(await r.blob(),{premultiplyAlpha:"premultiply",colorSpaceConversion:"default"});
 const candidate=createStudyBooksPainter(source),motion=createStudyBooksMotion(),ref=new OffscreenCanvas(115,65),g=ref.getContext("2d",{alpha:true,colorSpace:"srgb",willReadFrequently:true});
 const cut=d=>{g.save();g.clip(new Path2D(d));g.drawImage(source,1125,314);g.restore();};
 let original=null,at=-100;
 const native=registerStudyWall({registerArt(id,_label,box,src,draw){if(id==="study-books")original=draw;},registerSprite(){},getContext:()=>g,bakeLight:()=>()=>{},cut,halo:(...a)=>paintRadialHalo(g,...a)});
 if(!original)throw Error("missing exact original draw registration");
 function draw(t){g.resetTransform();g.clearRect(0,0,115,65);g.save();g.lineCap=g.lineJoin="round";g.scale(115/133,65/79);g.translate(-1127,-316);original(t,t-at);g.restore();}
 let count=0,active=0,peak=0,pixelDiffs=0,transitions=0;
 const times=new Set([5,11,19,37,96,122,131,155,210,234,239,257]);
 for(let i=0;i<330;i++){
  const t=i/60;if(times.has(i)){draw(t);motion.advance(t);native.toggleBooks(t);motion.toggle(t);at=t;transitions++;}
  draw(t);const frame=motion.advance(t);candidate.paint(frame,t-at);
  const a=g.getImageData(0,0,115,65).data,z=candidate.canvas.getContext("2d").getImageData(0,0,115,65).data;
  for(let k=0;k<a.length;k++){const d=Math.abs(a[k]-z[k]);if(d){pixelDiffs++;peak=Math.max(peak,d);}}
  count++;if(t-at<1.35)active++;
 }
 window.__sourceProof={count,active,peak,pixelDiffs,transitions,paints:candidate.paints()};
 source.close();candidate.dispose();if(peak!==0||count!==330||transitions!==12||active===0)throw Error("original source pixels mismatch");
}
main().catch(e=>window.__sourceError=String(e));
