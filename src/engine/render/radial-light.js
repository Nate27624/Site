import {retainedRasterPart} from './retained-raster-art.js';

// Original room contact shadow in local artwork coordinates.
export function paintContactShadow(g,x,y,w,h){
 g.save();g.translate(x,y);g.scale(w,h);
 const shade=g.createRadialGradient(0,0,0,0,0,1);
 shade.addColorStop(0,'#23132fcc');shade.addColorStop(.68,'#31142e66');shade.addColorStop(1,'#31142e00');
 g.fillStyle=shade;g.fillRect(-1,-1,2,2);g.restore();
}

// Shared authored light operation. Native and retained motion use the same
// gradient, color, coordinate system and clock; only presentation differs.
export function paintRadialHalo(g,x,y,r,color,strength=1){
 const grad=g.createRadialGradient(x,y,0,x,y,r);
 grad.addColorStop(0,color);grad.addColorStop(1,color+'00');
 g.save();g.globalAlpha*=strength;g.fillStyle=grad;g.fillRect(x-r,y-r,r*2,r*2);g.restore();
}
// Raster the original halo once, cropped in the host's real source pixel
// coordinates including transparent border. In the retained path alpha is
// the only per-frame property. Parent clipping follows its original canvas.
export function retainedHaloPart(visual,host,{id,x,y,r,color,alpha}){
 const part=retainedRasterPart(visual,host,[x-r,y-r,2*r,2*r],g=>paintRadialHalo(g,x,y,r,color,1));
 return part?{id,...part,alpha:typeof alpha==='function'?alpha:()=>alpha??1}:null;
}
export function createHaloMotion(visual,host,specs,frame=(t,a)=>t){
 let parts;return {parts:()=>parts??=specs.map(spec=>retainedHaloPart(visual,host,spec)).filter(Boolean),frame};
}
