import assert from 'node:assert/strict';
import {drawPondFrog,drawPondFrogFlight} from '../src/rooms/pond/frog.js';
import {drawPondTurtle} from '../src/rooms/pond/turtle.js';
import {worldPaintHelpers} from '../labs/world/paint-helpers.js';
globalThis.Path2D=class{constructor(path){this.path=path;}};
const trace=[];
const g=new Proxy({globalAlpha:1},{
 get:(o,k)=>o[k]??(k==='createLinearGradient'?()=>({addColorStop:(...a)=>trace.push(['stop',...a])}):(...a)=>trace.push([k,...a])),
 set:(o,k,v)=>{trace.push(['set',k,v]);o[k]=v;return true;},
});
const h=worldPaintHelpers(g);
function capture(f){
 trace.length=0;g.globalAlpha=1;trace.length=0;
 f();
 const count=k=>trace.filter(a=>a[0]===k).length;
 assert.equal(count('save'),count('restore'));
 return JSON.parse(JSON.stringify(trace));
}
const perched=capture(()=>drawPondFrog(g,true,h));
assert(perched.some(a=>a[0]==='ellipse'));
const leap=[0,.12,.35,.7,.8,1.2].map(p=>capture(()=>drawPondFrogFlight(g,p,h)));
for(let i=1;i<leap.length;i++)assert.notDeepEqual(leap[i],leap[i-1]);
assert.deepEqual(capture(()=>drawPondFrogFlight(g,1.28,h)),[]);
assert.deepEqual(capture(()=>drawPondFrogFlight(g,20,h)),[]);
const turtle=[0,.2,.5,.8,1].map(p=>capture(()=>drawPondTurtle(g,p,h)));
for(let i=1;i<turtle.length;i++)assert.notDeepEqual(turtle[i],turtle[i-1]);
assert.deepEqual(capture(()=>drawPondTurtle(g,0,h)),turtle[0]);
console.log('Original frog and turtle painters preserve their distinct poses, exact empty final flight, balanced context PASS');
