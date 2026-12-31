import {assetUrl} from "../../app/asset-url.js";
import {runtimeOptions} from "../../app/runtime-options.js";
import {paintDeckExtension} from "./deck-extension-art.js";
import { bindDrawRegistration } from "../../engine/render/room-drawing.js";
export function registerDeck({registerSprite,getContext,getVisual,requestRepaint,lookup,path}) {
 const $=lookup;let g;
 const enter=context=>{g=context;};
 const sprite=bindDrawRegistration(registerSprite,3,getContext,enter);
 // Preload only the fixed raw-house texture. Noncanonical/failed image
 // requests use the original exact extrapolation and clipping operation.
 const prepared=runtimeOptions.perf==='native'?null:new Image();
 const rawURL=assetUrl('layered/raw.webp','42');
 if(prepared){prepared.decoding='async';prepared.src=assetUrl('layered/prepared-deck/deck-extension.png');}

sprite('deck-underside','Basement • finished lower stone edge',[605,751,377,46],()=>{
 const original=$('layered-house');
 if(!original?.naturalWidth||original.hidden)return;
 const W=377,H=46,x0=605,y0=751;
 const baked=prepared?.complete&&prepared.naturalWidth===W&&prepared.naturalHeight===H&&original.currentSrc===rawURL;
 const tile=baked?prepared:paintDeckExtension(original);
 g.canvas.dataset.deckPreparation=baked?'prepared-png':prepared?'native-fallback':'native';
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
