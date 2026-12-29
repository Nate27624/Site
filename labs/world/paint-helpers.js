// Same source drawing primitives as layered-editor, bound once to the game's
// context. No extra canvas or state owner.
export function worldPaintHelpers(g){
 return {
  oval(x,y,w,h,fill,stroke=null,l=1){
   g.beginPath();g.ellipse(x,y,w,h,0,0,2*Math.PI);
   if(fill){g.fillStyle=fill;g.fill();}
   if(stroke){g.strokeStyle=stroke;g.lineWidth=l;g.stroke();}
  },
  path(color,width,...p){
   g.beginPath();for(let i=0;i<p.length;i+=2)g.lineTo(p[i],p[i+1]);
   g.strokeStyle=color;g.lineWidth=width;g.stroke();
  },
  ramp(x,y,u,v,...colors){
   const a=g.createLinearGradient(x,y,u,v);
   colors.forEach((c,i)=>a.addColorStop(i/(colors.length-1),c));return a;
  },
 };
}
