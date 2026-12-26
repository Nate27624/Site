import assert from 'node:assert/strict';
import {extendDeckStone} from '../src/rooms/architecture/deck-stone-texture.js';

// Literal legacy numerical painter, independent of the optimized loop.
function reference(stone){
 const W=377,H=46,x0=605,edgeRow=19;
 const sample=(x,row,ch)=>{
  const u=Math.max(0,Math.min(W-1,x)),v=Math.max(0,Math.min(edgeRow,row));
  const l=Math.floor(u),r=Math.min(W-1,l+1),t=Math.floor(v),b=Math.min(edgeRow,t+1);
  const i=(t*W+l)*4,j=(t*W+r)*4,k=(b*W+l)*4,m=(b*W+r)*4;
  const read=(pixel)=>stone[pixel+3]>100?stone[pixel+ch]:[48,40,49][ch];
  const fx=u-l,fy=v-t;
  return (read(i)*(1-fx)+read(j)*fx)*(1-fy)+(read(k)*(1-fx)+read(m)*fx)*fy;
 };
 const data=new Uint8ClampedArray(W*H*4);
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
 return data;
}

for(let fixture=0;fixture<4;fixture++){
 const stone=Uint8ClampedArray.from({length:377*20*4},(_,i)=>(Math.imul(i+1,2654435761)>>>((fixture*7)%24))&255);
 const result=extendDeckStone(stone);
 assert.deepEqual(result,reference(stone));
}
assert.throws(()=>extendDeckStone(new Uint8ClampedArray(4)));
console.log('Deck stone texture preserves exact legacy RGBA values.');
