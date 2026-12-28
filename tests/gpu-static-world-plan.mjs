import assert from 'node:assert/strict';
import {analyzeGpuStaticWorld} from '../src/engine/render/scene-v2/gpu-static-world-plan.js';
const r=(id,order,known,bounds,revision=0)=>({id,label:id,order,known,bounds,revision,geometry:bounds,opacity:1});
let source=[r('base',0,true,[0,0,100,100]),r('moving',1,false,[20,20,40,40]),r('foreground',2,true,[10,10,90,90]),r('other',3,false,[100,100,120,120])];
const one={width:120,height:120,records:source},two={width:120,height:120,records:source.map(x=>x.id==='moving'?{...x,revision:1}:x)};
const p=analyzeGpuStaticWorld([one,two]);assert.equal(p.observedStable,3);assert.equal(p.known.staticCount,2);assert.equal(p.known.correctionSamples,400);assert.equal(p.known.estimatedSavings,6000);assert.equal(p.observed.staticCount,3);assert.equal(p.observed.dynamicCount,1);
assert.throws(()=>analyzeGpuStaticWorld([one,{...two,width:121}]));
console.log('Static-world opportunity estimates preserve dynamic painter depth and distinguish observed stability.');
