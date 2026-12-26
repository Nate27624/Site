import assert from 'node:assert/strict';
import {createRoomClock} from '../src/engine/animation/room-clock.js';
import {createRoomFrameLoop} from '../src/engine/animation/room-frame-loop.js';
const handlers={},pending=new Map();let serial=0;
globalThis.document={hidden:false,addEventListener:(name,fn)=>{handlers[name]=fn;}};
globalThis.requestAnimationFrame=fn=>{pending.set(++serial,fn);return serial;};
globalThis.cancelAnimationFrame=id=>pending.delete(id);
const stage={dataset:{furnitureReady:'true',kitchenReady:'true'},
 hasAttribute(name){return Object.hasOwn(this.dataset,name.slice(5).replace(/-([a-z])/g,(_,l)=>l.toUpperCase()));},
 realmFoundationPartsReady:()=>true};
const seen=[],clock=createRoomClock();let freeze=false,hidden=false,active=false;
const objects=['a','b'].map(id=>({id,c:{hidden:false,width:4,height:4},at:-100,syncPresentation:(h,f)=>seen.push(['sync',id,h,f])}));
const presentation={beforeHide:o=>seen.push(['hide',o.id]),beforePaint:o=>seen.push(['before',o.id]),update:(ms,n)=>seen.push(['present',ms,n])};
const policy={frameState:()=>({freeze,raw:true,ready:true}),hidden:o=>hidden&&o.id==='a',synchronizeEffects(){},
 activating:()=>active,shouldSkip:(o,{ms,activating})=>!activating&&ms+.4<o.next,
 markPainted:(o,{ms})=>{o.painted=ms;},period:o=>o.period,firstPaintPriority:()=>false,canMarkSceneReady:()=>true};
const loop=createRoomFrameLoop({stage,objects,clock,compactRaster:true,presentation,policy,
 paint:(o,time,age)=>seen.push(['paint',o.id,time,age]),assetsSettled:()=>true,adaptivePriming:false,getRecentInput:()=>-Infinity,profiling:true});
function frame(ms){assert.equal(pending.size,1);const [id,fn]=pending.entries().next().value;pending.delete(id);fn(ms);}
loop.start();loop.start();frame(0);
assert.deepEqual(seen.filter(x=>x[0]==='paint').map(x=>x[1]),['a','b']);
assert.equal(stage.dataset.roomPainted,'true');assert.equal(stage.dataset.scenePainted,'true');
assert.equal(stage.roomScheduler.painted,2);
seen.length=0;freeze=true;frame(16.7);assert(clock.paused);assert.equal(stage.roomScheduler.painted,2,'first frozen frame draws final state');
seen.length=0;frame(33.4);assert.equal(stage.roomScheduler.painted,0,'settled freeze does not repaint');
clock.invalidate();active=true;frame(50.1);assert.equal(stage.roomScheduler.painted,2,'requested frozen repaint is not suppressed');
freeze=false;hidden=true;seen.length=0;frame(66.8);assert(objects[0].c.hidden);assert(seen.some(x=>x[0]==='hide'&&x[1]==='a'));assert(!seen.some(x=>x[0]==='paint'&&x[1]==='a'));
document.hidden=true;handlers.visibilitychange();assert.equal(pending.size,0,'hidden tab has no pending room RAF');
document.hidden=false;handlers.visibilitychange();assert.equal(pending.size,1,'visible tab resumes once');
console.log('Frame loop owns visibility, priming, frozen invalidation, presentation order and hidden-tab lifetime.');
