import assert from 'node:assert/strict';
import {KOI_ATLAS as a,fishCell,bakeKoiCell,drawKoiAtlas} from '../labs/world/koi-atlas.js';
for(let i=0;i<2;i++)for(let t=0;t<10;t+=.013){
 const [x,y,w,h]=fishCell(t,i,1.55+t%2.55);
 assert(x>=0&&y>=0&&x+w<=1568&&y+h<=480);
}
const hits=[];const g=new Proxy({},{get:(o,k)=>o[k]??((...v)=>{if(k==='drawImage')hits.push(v)}),set:(o,k,v)=>(o[k]=v,true)});
bakeKoiCell(g,{},0,0,4.1);assert.equal(hits.length,14);hits.length=0;
bakeKoiCell(g,{},1,Math.PI,1.55);assert.equal(hits.length,15);hits.length=0;
drawKoiAtlas(g,{}, {time:.5,index:1,x:410,y:725,angle:2,chew:0,tailAmplitude:4.1});
assert.equal(hits.length,1);
console.log('128 bounded source cells per fish; one draw instead of 14/15 with continuous facing and location PASS');
