import assert from 'node:assert/strict';
import {createCanvasContextPolicy,canvasRole} from '../src/engine/render/canvas-context.js';
function fake(id='',kitchen=false){
 let calls=[],actual=null;
 const canvas={id,dataset:kitchen?{kitchenPart:'masonry'}:{},classList:{contains:()=>false},width:10,height:20,
  getContext:(kind,attrs)=>{calls.push([kind,attrs]);actual??=attrs?.willReadFrequently===true;return {getContextAttributes:()=>({willReadFrequently:actual})}}};
 return {canvas,calls};
}
const n=createCanvasContextPolicy(),a=fake('layered-pond');
const options={willReadFrequently:false,alpha:false};n.get(a.canvas,options);assert.equal(a.calls[0][1],options);
assert.equal(canvasRole(a.canvas),'scene');assert.equal(canvasRole(fake('',true).canvas),'bistro');
const c=createCanvasContextPolicy({mode:'cpu'}),d=fake();let ctx=c.get(d.canvas,options);
assert.equal(c.get(d.canvas),ctx);assert.equal(d.calls.length,1);assert.deepEqual(d.calls[0][1],{willReadFrequently:true,alpha:false});assert.equal(options.willReadFrequently,false);
assert.equal(c.stats().actual,1);assert.equal(c.stats().hintedPixels,200);
const s=createCanvasContextPolicy({mode:'scene'}),e=fake('layered-pond'),f=fake('',true),g=fake(),h=fake();
s.get(e.canvas);s.get(f.canvas);s.get(g.canvas);s.get(h.canvas,{willReadFrequently:true});
assert.equal(s.stats().requested,2);assert.equal(s.stats().existing,1);assert.equal(s.stats().actual,3);assert.equal(s.stats().total,4);
assert.equal(g.calls[0][1],undefined);assert.equal(s.stats().groups.detached.actual,1);
const native=createCanvasContextPolicy({mode:'native',collect:true}),i=fake('layered-lounge');native.get(i.canvas);assert.equal(native.stats().requested,0);
console.log('Native options preserved; explicit CPU/scene hint selection, first-acquisition and actual context attributes verified.');
