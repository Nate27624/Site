import {localPivotQuad} from '../../engine/render/scene-v2/direct-composite.js';

export const cityArtBox=[1422,20,296,154],cityWorldBox=[1152,53,222,110];
export const cityBodyBox=[1470,20,200,154],cityWaterBox=[1536,96,15,37],cityStarBox=[1598,29,10,12],cityHaloBox=[1585,60,36,36];
export const islandDrift=(t,a,phase)=>1.5*Math.sin(t*.49+phase)-4*Math.exp(-2*a)*Math.sin(a*5);
export function cityWave(t,i,front){
 const f=(t/9.5+i/3+.08)%1,k=.77+.73*f;
 return {box:[1596-85*k,89.5-17.5*k,170*k,35*k],alpha:(front?1:.66)*Math.min(1,f/.17)*Math.pow(1-f,1.18)};
}
export function createCitadelMotion(getTiles){
 let parts;
 function quad(box,pose){const [x,y,w,h]=box;return localPivotQuad([x,y+pose.drift,w,h],[0,0],0,cityArtBox);}
 return {
  parts(){
   if(parts)return parts;
   const tiles=getTiles();if(!tiles)return null;
   function waves(front){return [2,1,0].map(i=>({id:(front?'front':'back')+'-'+i,source:tiles.rims[+front],quad:p=>quad(cityWave(p.time,i,front).box,p),alpha:p=>cityWave(p.time,i,front).alpha}));}
   function staticPart(id,source,box){return {id,source,quad:p=>quad(box,p)};}
   function detailPart(id,tile,box){return {...staticPart(id,tile.source,box),update:p=>tile.update(p.time)};}
   return parts=[...waves(false),staticPart('body',tiles.body,cityBodyBox),
    detailPart('water',tiles.water,cityWaterBox),detailPart('star',tiles.star,cityStarBox),
    staticPart('halo',tiles.halo,cityHaloBox),...waves(true)];
  },
  frame:(time,age)=>({time,drift:islandDrift(time,age,2)}),inspect:p=>p
 };
}
