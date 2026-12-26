import {canvas2D} from "../../engine/render/canvas-context.js";
import {extendDeckStone} from './deck-stone-texture.js';
import { bindDrawRegistration } from "../../engine/render/room-drawing.js";
export function registerDeck({registerSprite,getContext,getVisual,requestRepaint,lookup,path}) {
 const $=lookup,{sin}=Math;let g;
 const enter=context=>{g=context;};
 const sprite=bindDrawRegistration(registerSprite,3,getContext,enter);
sprite('deck-underside','Basement • finished lower stone edge',[605,751,377,46],()=>{
 const original=$('layered-house');
 if(!original?.naturalWidth||original.hidden)return;
 const W=377,H=46,x0=605,y0=751;
 const tile=document.createElement('canvas');tile.width=W;tile.height=20;
 const painter=canvas2D(tile,{willReadFrequently:true});
 painter.drawImage(original,x0,736,W,20,0,0,W,20);
 const stone=painter.getImageData(0,0,W,20).data;
 tile.height=H;
 const ext=painter.createImageData(W,H);
 extendDeckStone(stone,ext.data);
 painter.putImageData(ext,0,0);
 g.translate(-x0,-y0);
 const outline=new Path2D('M608 751H876L874 760 866 763 850 770 837 771 828 775 816 776 804 782 789 783 779 787 763 785 744 788 731 784 713 784 700 779 685 778 677 773 662 773 656 769 642 768 632 764 620 763 611 760Z M909 751H978L977 759 968 763 958 768 944 768 931 764 920 765 915 761Z');
 g.save();g.clip(outline);
 g.drawImage(tile,x0,y0);
 // Follow the same stone silhouette with a sparse lower-edge bevel,
 // not a new horizontal course that would read as an attached strip.
 for(const [x,y,dx,dy] of [[618,761,12,2],[646,768,10,1],[679,775,12,3],
  [716,783,11,0],[746,787,10,-.8],[787,782,12,-.7],[827,775,14,-3],[927,764,12,2]]){
  path('#6e596a56',.65,x,y,x+dx,y+dy);
 }
 g.restore();

});
$('layered-dome').addEventListener('load',()=>{
 const crown=getVisual('dome-crown');
 crown.settled=false;crown.painted=NaN;crown.next=0;
 requestRepaint();
});
$('layered-house').addEventListener('load',()=>{
 const trim=getVisual('deck-underside');
 trim.settled=false;trim.painted=NaN;trim.next=0;
 requestRepaint();
});
}
