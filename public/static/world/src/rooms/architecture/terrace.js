import {defineAuthoredSplit} from '../../engine/render/authored-split-paint.js';
import { bindDrawRegistration } from "../../engine/render/room-drawing.js";

// Terrace rail contacts are shared with the player depth system. This room
// registers the same beam and post silhouettes with shared stair material.
export function registerTerraceRails({registerSprite,registerArt,getContext,lookup,stage,
 railMaterial,invalidateVisuals,requestRepaint,isReady,contact,halo,oval,path,star,terraceLight}) {
 const $=lookup,{sin}=Math;
 const {timberBeam,timberPost,paintTimberBeam}=railMaterial;
 let g;
 const enter=context=>{g=context;};
 const sprite=bindDrawRegistration(registerSprite,3,getContext,enter);
 const art=bindDrawRegistration(registerArt,4,getContext,enter);
// Rail anchors are in native stage coordinates. The player follows the
// shoe/contact path where it differs from the beam, including after layout edits.
function refreshLandingRailMaterial(){
 railMaterial.invalidate();
 invalidateVisuals(fences);requestRepaint();
}
for(const side of ['left','right'])$('layered-stair-rail-'+side).addEventListener('load',refreshLandingRailMaterial);
$('layered-stair-rail-right').style.clipPath='inset(0 19.33% 0 0)';
const studyLandingTurns=[[797,515],[818,504]];
const fences=stage.terraceSpans={
 'pond-balustrade':{box:[446,428,260,220],paths:[[[464,610],[624,546],[680,494]]],lamp:'stair-lamp'},
 // Keep the uphill newel and follow the projecting stone block and its
 // short inward return. The two miter points sit above the actual stair
 // landing notch, not a straight chord across the floor tiles.
 'study-balustrade':{
  box:[758,434,450,162],
  paths:[[[773,514],[974,545],[1058,558],[1151,515]]],
  shoes:[[...studyLandingTurns,[853,516],[894,526],[934,535]],[[1016,553]],[[1089,545],[1120,530]]],
  sharedStart:true,lamp:'balcony-light'
 }
};
const studyRail=fences['study-balustrade'];
const [studyPosts]=studyRail.paths;
studyRail.beamPaths=[[studyPosts[0],...studyLandingTurns,...studyPosts.slice(1)]];
studyRail.contactPaths=[studyPosts.flatMap((post,index)=>[post,...(studyRail.shoes[index]||[])])];
function terraceRail(id,label){
 const {box,paths,beamPaths=paths,shoes,sharedStart}=fences[id];
 const capList=paths.flatMap(points=>points.slice(sharedStart?1:0)),feet=shoes?.flat();
 const railHeight=38,profiles=beamPaths.map(points=>timberBeam(points,railHeight));
 const runs=[];
 let distance=0;
 for(const points of beamPaths){
  for(let i=1;i<points.length;i++){
   const [x,y]=points[i-1],[u,v]=points[i],dx=u-x,dy=v-y,length=Math.hypot(dx,dy);
   runs.push({x,y,dx,dy,length,start:distance});distance+=length;
  }
 }
 art(id,label,box,box,defineAuthoredSplit(()=>{
  const timber=$('layered-stair-rail-right');
  if(!timber.complete||!timber.naturalWidth)return;
  function post(x,y,small,top=y-railHeight){
   contact(x,y-2,small?8:15,small?3:5);
   timberPost(x,y,top,{major:!small});
  }
  for(const points of beamPaths){
   for(let i=1;i<points.length;i++){
    const [x,y]=points[i-1],[u,v]=points[i],dx=u-x,dy=v-y,length=Math.hypot(dx,dy);
    if(feet){
     for(const [px,py] of feet)if(px>=x&&px<u)post(px,py,true,y+(px-x)/dx*dy-railHeight);
    }else{
     const count=Math.max(1,Math.round(length/38));
     for(let j=1;j<count;j++)post(x+dx*j/count,y+dy*j/count,true);
    }

   }
  }
  profiles.forEach(paintTimberBeam);
  for(const [x,y] of capList)post(x,y,false);
 },(t,a)=>{
  const timber=$('layered-stair-rail-right');
  if(!timber.complete||!timber.naturalWidth)return;
  if(a<2.5){
   const head=a*(distance+36)/2.5;
   for(const {x,y,dx,dy,length,start} of runs){
    for(let j=0;j<9;j++){
     const f=(head-start-j*4)/length;
     if(f<0||f>1)continue;
     const px=x+dx*f,py=y+dy*f-railHeight-3;
     halo(px,py,11,'#ffb134',.28*(1-j/9));
     if(j===0)star(px,py,3.4,'#fff6bc');
    }
   }
  }
 }));
}
terraceRail('pond-balustrade','Left terrace railing');
// Derive each lantern socket from its post, including the cap thickness.
function postLight(rail,index,label){
 const {paths,lamp}=fences[rail], [x,y]=paths[0][index];
 sprite(lamp,label,[x-38,y-94,76,79],(t,a)=>{
  if(!isReady())return;
  g.save();g.translate(38,52);
  halo(0,-12,36,'#ffac42',.27+.015*sin(t*1.2+x));
  oval(0,1,8.5,2.8,'#381825');
  path('#a65926',3,-7,-1,0,1,7,-1);
  path('#ffd27e',1,-7,-2,0,0,7,-2);
  g.scale(.46,.46);g.translate(-223,-705);
  terraceLight(t,a);g.restore();
 });
}
postLight('pond-balustrade',2,'Stair lantern');
terraceRail('study-balustrade','Study terrace railing');
postLight('study-balustrade',1,'Terrace lantern');
 return fences;
}
