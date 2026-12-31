import {canvas2D} from "../../engine/render/canvas-context.js";
// The static waterfall body is a deterministic, viewport-height-dependent
// source independent of the room clock and host presentation.
export const waterfallLip=x=>689+.366*(x-54);
export function makeWaterfallSheet(accents,bottom,makeCanvas=()=>document.createElement('canvas')){
 const canvas=makeCanvas();canvas.width=225;canvas.height=Math.ceil(bottom-682);
 const g=canvas2D(canvas);g.translate(-48,-682);
 const ramp=(x,y,u,v,...colors)=>{
  const a=g.createLinearGradient(x,y,u,v);colors.forEach((c,i)=>a.addColorStop(i/(colors.length-1),c));return a;
 };
 const sheet=new Path2D('M54 685Q156 719 266 765L263 '+bottom+'H54Z');
 g.save();g.clip(sheet);
 g.fillStyle=ramp(0,685,0,Math.max(bottom,942),'#78d3ee','#2d87ad','#356e9c','#558da8');
 g.fillRect(48,682,225,bottom-682);
 g.globalAlpha=.49;
 for(let i=0;i<106;i++){
  const x=54+i*2,y=waterfallLip(x);
  g.drawImage(accents,x,y-5,2,66,x,y-5,2.25,66);
  const extent=bottom-y-61;
  if(extent>0)g.drawImage(accents,x,y+61,2,65,x,y+61,2.25,extent+1);
 }
 g.globalAlpha=1;
 g.fillStyle=ramp(88,698,58,779,'#c8f8ff4a','#84ddfa20','#84ddfa00');
 g.fillRect(50,684,218,bottom-684);
 g.fillStyle=ramp(0,690,0,bottom,'#78e4ff09','#479ebc39','#7eacc74b');
 g.fillRect(50,684,218,bottom-684);g.restore();
 return canvas;
}
