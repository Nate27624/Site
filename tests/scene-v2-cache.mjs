import assert from 'node:assert/strict';
import {createCanvasSceneBackend} from '../src/engine/render/scene-v2/canvas-backend.js';

const draws=[];
function canvas(){
 const context={resetTransform(){},setTransform(){},clearRect(){},drawImage(image){draws.push(image);}};
 return {width:100,height:100,getContext:()=>context};
}
globalThis.document={createElement:canvas};
const records=Array.from({length:5},(_,order)=>({
 id:String(order),order,z:1,localZ:0,nestedZ:0,revision:0,geometryRevision:0,
 visible:true,geometry:[0,0,10,0,0,10,10,10],w:10,h:10,element:canvas(),alpha:1
}));
const backend=createCanvasSceneBackend(canvas(),{records});
const render=()=>{draws.length=0;return backend.render({cache:true});};
render();render();render();
assert.equal(render().drawCalls,1);
const middle=records[2];
middle.revision++;
render();render();
assert.equal(backend.cacheStats().runs,2);
for(let i=0;i<100;i++){
 if(i%5===0)middle.geometryRevision++;
 const frame=render();
 assert.equal(frame.cacheBuildDraws,0);
 assert.equal(frame.drawCalls,3);
 assert.equal(draws[1],middle.element);
}
for(let i=0;i<70;i++)render();
assert.equal(render().drawCalls,1);
records[0].visible=false;
render();
assert.equal(draws.includes(records[0].element),false);
backend.resetRetention();
assert.equal(backend.cacheStats().pixels,0);
render();render();render();assert.equal(render().drawCalls,1);
backend.dispose();
assert.equal(backend.cacheStats().pixels,0);

// Reuse only the layers intersecting a stationary reaction. A changed
// neighbour must rebuild the replay and geometry changes must repaint all.
const clears=[];
const world=canvas();
Object.assign(world.getContext(),{
 save(){},restore(){},beginPath(){},rect(){},clip(){},
 clearRect(...args){clears.push(args);}
});
records[0].visible=true;
records[4].geometry=[70,70,80,70,70,80,80,80];
const active=createCanvasSceneBackend(world,{records});
function react(localized=true){
 draws.length=0;
 middle.revision++;
 return active.render({cache:true,localized});
}
react();
assert.equal(react().cacheBuildDraws,3);
assert.equal(react().cacheBuildDraws,0);
assert.deepEqual(clears.at(-1),[0,0,11,11]);
assert.equal(draws[1],middle.element);
records[1].revision++;
assert.equal(react().cacheBuildDraws,2);
assert.ok(draws.includes(records[1].element));
middle.geometryRevision++;
react();
assert.deepEqual(clears.at(-1),[0,0,100,100]);
react();react();
records[0].visible=false;
react();
assert.deepEqual(clears.at(-1),[0,0,100,100]);
react();react(false);
assert.deepEqual(clears.at(-1),[0,0,100,100]);
assert.ok(active.cacheStats().pixels<=20000);
active.dispose();
assert.equal(active.cacheStats().pixels,0);
