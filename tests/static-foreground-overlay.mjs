import assert from 'node:assert/strict';
import {planStaticForegroundOverlays,premultipliedOver,correctedEffect,paintCorrectedEffect} from '../src/engine/render/static-foreground-overlay.js';
const entries=[
 {id:'wall',kind:'static',box:[0,0,20,20]},
 {id:'status',kind:'dynamic',box:[3,3,8,8]},
 {id:'plant',kind:'static',box:[8,8,8,8]},
 {id:'gear',kind:'dynamic',box:[16,16,4,4]},
 {id:'rim',kind:'static',box:[0,16,5,4]}
];
const plan=planStaticForegroundOverlays(entries);
assert.deepEqual(plan.base.map(e=>e.id),['wall','plant','rim']);
assert.deepEqual(plan.effects.map(e=>e.foreground.map(f=>f.id)),[['plant'],[]]);
assert.throws(()=>planStaticForegroundOverlays([...entries,entries[0]]));
assert.throws(()=>planStaticForegroundOverlays([{id:'bad',kind:'static',box:[0,0,-1,2]}]));
const zero=[0,0,0,0],close=(x,y)=>{x.forEach((v,i)=>assert(Math.abs(v-y[i])<1e-12,JSON.stringify({x,y})))};
const fold=es=>es.reduce((dst,e)=>premultipliedOver(e,dst),zero);
let seed=123456;const rand=()=>((seed=(seed*1664525+1013904223)>>>0)/2**32);
const randomPixel=()=>{const a=rand();return [rand()*a,rand()*a,rand()*a,a]};
for(let n=0;n<1500;n++){
 const layers=Array.from({length:2+Math.floor(rand()*10)},()=>({pixel:randomPixel(),fixed:rand()<.6}));
 const normal=fold(layers.map(x=>x.pixel));let actual=fold(layers.filter(x=>x.fixed).map(x=>x.pixel));
 layers.forEach((entry,i)=>{if(!entry.fixed){
  const front=fold(layers.slice(i+1).filter(x=>x.fixed).map(x=>x.pixel));
  const corrected=correctedEffect(entry.pixel,front);
  assert(Math.abs(corrected[3]-entry.pixel[3])<1e-12);
  actual=premultipliedOver(corrected,actual);
 }});
 close(actual,normal);
}
close(correctedEffect([.2,.1,.3,.4],zero),[.2,.1,.3,.4]);
close(correctedEffect([.2,.1,.3,.4],[.1,.9,.4,1]),[.04,.36,.16,.4]);
const calls=[];const ctx={save:()=>calls.push('save'),restore:()=>calls.push('restore'),resetTransform:()=>calls.push('reset'),clearRect:(...v)=>calls.push(['clear',...v]),drawImage:(img,...v)=>calls.push([ctx.globalCompositeOperation,img,...v])};
paintCorrectedEffect(ctx,'moving','front',30,20);
assert.deepEqual(calls,['save','reset',['clear',0,0,30,20],['source-over','moving',0,0,30,20],['source-atop','front',0,0,30,20],'restore']);
console.log('Static background plus corrected transparent effects equals the original painter stack across 1500 randomized trials.');
