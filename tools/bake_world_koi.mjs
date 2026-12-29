// Offline authoring only: the runtime never creates a second canvas.
import {KOI_ATLAS as a,bakeKoiCell} from "../labs/world/koi-atlas.js";
const images=await Promise.all(["orange","blue"].map(async name=>{
 const im=new Image();im.src="pond/"+name+".png";await im.decode();return im;
}));
window.koiSheets=images.map((fish,i)=>{
 const c=document.createElement("canvas");c.width=a.width*a.columns;c.height=a.height*a.phases*a.amplitudes.length/a.columns;
 const g=c.getContext("2d");
 for(let band=0;band<a.amplitudes.length;band++)for(let k=0;k<a.phases;k++){
  const index=band*a.phases+k;
  g.save();g.translate((index%a.columns)*a.width+a.originX,Math.floor(index/a.columns)*a.height+a.originY);
  bakeKoiCell(g,fish,i,k/a.phases*Math.PI*2,a.amplitudes[band]);g.restore();
 }
 return c.toDataURL("image/png").split(",")[1];
});
