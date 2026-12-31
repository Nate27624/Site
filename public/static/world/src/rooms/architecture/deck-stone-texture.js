// Deterministic continuation of the sampled stone course. The draw layer
// owns clipping and the sparse bevel; this painter only builds source pixels.
const W=377,H=46,x0=605,edgeRow=19;
const fallback=[48,40,49];
 const faces=[
  [608,.08,.22],[621,.19,.32],[644,-.10,.23],[666,-.16,.34],[692,.27,.26],
  [714,.26,.16],[746,.16,.27],[762,.035,.12],[779,-.06,.31],[801,-.15,.19],
  [830,-.26,.32],[851,-.21,.22],[870,-.16,.29],[887,-.16,.33],
  [909,.14,.25],[934,.15,.29],[954,-.12,.25],[979,-.13,.37]
 ];

const columns=Array.from({length:W},(_,x)=>{
 const worldX=x+x0,index=Math.max(0,faces.findIndex((_,i)=>i===faces.length-1||worldX<faces[i+1][0]));
 return {worldX,face:faces[index],right:faces[index+1]?.[0]||982,onPipe:worldX>763&&worldX<780,sine:Math.sin(x*.18)};
});
export function extendDeckStone(stone,data=new Uint8ClampedArray(W*H*4)){
 if(stone.length!==W*20*4||data.length!==W*H*4)throw new Error('Invalid deck texture dimensions');
 const last=[0,0,0],above=[0,0,0],detail=[0,0,0];
 function sample(x,row,out){
  const u=Math.max(0,Math.min(W-1,x)),v=Math.max(0,Math.min(edgeRow,row));
  const l=Math.floor(u),r=Math.min(W-1,l+1),t=Math.floor(v),b=Math.min(edgeRow,t+1);
  const i=(t*W+l)*4,j=(t*W+r)*4,k=(b*W+l)*4,m=(b*W+r)*4;
  const fx=u-l,fy=v-t,ai=stone[i+3]>100,aj=stone[j+3]>100,ak=stone[k+3]>100,am=stone[m+3]>100;
  for(let ch=0;ch<3;ch++){
   const fi=fallback[ch],a=ai?stone[i+ch]:fi,b=aj?stone[j+ch]:fi,c=ak?stone[k+ch]:fi,d=am?stone[m+ch]:fi;
   out[ch]=(a*(1-fx)+b*fx)*(1-fy)+(c*(1-fx)+d*fx)*fy;
  }
 }
 data.set(stone.subarray(15*W*4,20*W*4));
 for(let y=5;y<H;y++){
  const d=Math.max(0,y-4),blend=Math.min(.38,d*.016),texture=Math.min(.23,d*.021),depth=Math.min(1,d/31);
  const aboveRow=edgeRow-Math.min(17,d*.49);
  for(let x=0;x<W;x++){
   const {worldX,face:[left,shear,shade],right,onPipe,sine}=columns[x];
   const edge=left+d*shear,xx=x-d*shear,i=(y*W+x)*4;
   sample(xx,edgeRow,last);sample(xx,aboveRow,above);
   sample(xx+2.2*sine,15+2.9*Math.sin(y*.54+x*.14),detail);
   const warm=onPipe&&last[0]-last[2]>42;
   const joint=Math.max(0,1-Math.abs(worldX-edge)/2.1);
   const cast=1-depth*shade-joint*depth*.11;
   const chamfer=Math.max(0,1-(right-worldX)/4.3)*depth*.07;
   const value=warm?1-Math.min(.74,d*.025):cast+Math.max(0,chamfer);
   for(let ch=0;ch<3;ch++)data[i+ch]=(last[ch]*(1-blend)+above[ch]*blend+(detail[ch]-above[ch])*texture)*value;
   data[i+3]=255;
  }
 }
 return data;
}
