import { bindDrawRegistration } from "../../engine/render/room-drawing.js";
export function registerDeck({registerSprite,getContext,getVisual,requestRepaint,lookup,path}) {
 const $=lookup,{sin}=Math;let g;
 const enter=context=>{g=context;};
 const sprite=bindDrawRegistration(registerSprite,3,getContext,enter);
sprite('deck-underside','Basement • finished lower stone edge',[605,751,377,46],()=>{
 const original=$('layered-house');
 if(!original?.naturalWidth||original.hidden)return;
 const W=377,H=46,x0=605,y0=751,edgeRow=19;
 const tile=document.createElement('canvas');tile.width=W;tile.height=20;
 const painter=tile.getContext('2d',{willReadFrequently:true});
 painter.drawImage(original,x0,736,W,20,0,0,W,20);
 const stone=painter.getImageData(0,0,W,20).data;
 const sample=(x,row,ch)=>{
  const u=Math.max(0,Math.min(W-1,x)),v=Math.max(0,Math.min(edgeRow,row));
  const l=Math.floor(u),r=Math.min(W-1,l+1),t=Math.floor(v),b=Math.min(edgeRow,t+1);
  const i=(t*W+l)*4,j=(t*W+r)*4,k=(b*W+l)*4,m=(b*W+r)*4;
  const read=(pixel)=>stone[pixel+3]>100?stone[pixel+ch]:[48,40,49][ch];
  const fx=u-l,fy=v-t;
  return (read(i)*(1-fx)+read(j)*fx)*(1-fy)+(read(k)*(1-fx)+read(m)*fx)*fy;
 };
 tile.height=H;
 const ext=painter.createImageData(W,H),data=ext.data;
 // Face boundaries and slopes are registered at row 755 of the original
 // painting. The same shading continues down each face past that row.
 const faces=[
  [608,.08,.22],[621,.19,.32],[644,-.10,.23],[666,-.16,.34],[692,.27,.26],
  [714,.26,.16],[746,.16,.27],[762,.035,.12],[779,-.06,.31],[801,-.15,.19],
  [830,-.26,.32],[851,-.21,.22],[870,-.16,.29],[887,-.16,.33],
  [909,.14,.25],[934,.15,.29],[954,-.12,.25],[979,-.13,.37]
 ];
 for(let y=0;y<H;y++)for(let x=0;x<W;x++){
  const d=Math.max(0,y-4),worldX=x+x0;
  if(y<5){
   const row=y+15,i=(y*W+x)*4,j=(row*W+x)*4;
   for(let c=0;c<4;c++)data[i+c]=stone[j+c];
   continue;
  }
  const index=Math.max(0,faces.findIndex((face,i)=>i===faces.length-1||worldX<faces[i+1][0]));
  const [left,shear,shade]=faces[index],right=faces[index+1]?.[0]||982;
  const onPipe=worldX>763&&worldX<780;
  const edge=left+d*shear,xx=x-d*shear;
  const i=(y*W+x)*4,blend=Math.min(.38,d*.016),texture=Math.min(.23,d*.021);
  const warm=onPipe&&sample(xx,edgeRow,0)-sample(xx,edgeRow,2)>42;
  const depth=Math.min(1,d/31),joint=Math.max(0,1-Math.abs(worldX-edge)/2.1);
  const cast=1-depth*shade-joint*depth*.11;
  const chamfer=Math.max(0,1-(right-worldX)/4.3)*depth*.07;
  for(let ch=0;ch<3;ch++){
   const last=sample(xx,edgeRow,ch),above=sample(xx,edgeRow-Math.min(17,d*.49),ch);
   const detail=sample(xx+2.2*Math.sin(x*.18),15+2.9*Math.sin(y*.54+x*.14),ch);
   const value=warm?1-Math.min(.74,d*.025):cast+Math.max(0,chamfer);
   data[i+ch]=(last*(1-blend)+above*blend+(detail-above)*texture)*value;
  }
  data[i+3]=255;
 }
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
