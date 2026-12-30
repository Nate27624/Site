// Exercise the actual world entry with a deterministic Canvas2D command
// recorder. This is allocation/command evidence, not GPU or physical FPS.
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {createHash} from 'node:crypto';

const baseline=!!process.env.WORLD_STATIC_PLAN_EXPECT_BASELINE;
const commands=[],raf=new Map();let seq=0,bandReads=0,cacheWrites=0;
const record=(...a)=>commands.push(a);
const ctx=new Proxy({globalAlpha:1,isContextLost:()=>false},{
 get:(target,key)=>target[key]??(key==='createRadialGradient'||key==='createLinearGradient'?
   (...a)=>{record(key,...a);return {addColorStop:(...b)=>record('colorStop',...b)};}:
   key==='isPointInPath'?()=>true:key==='drawImage'?(image,...a)=>record(key,image.url??'bitmap',...a):(...a)=>record(key,...a)),
 set:(target,key,value)=>{record('set',key,typeof value==='object'?'object':value);target[key]=value;return true;}
});
class Canvas extends EventTarget{
 dataset={};width=1;height=1;
 getContext(){return ctx;}
}
const canvas=new Canvas();
class Doc extends EventTarget{
 hidden=false;querySelector(q){assert.equal(q,'canvas');return canvas;}
}
const doc=new Doc(),events=new EventTarget();
const map=JSON.parse(readFileSync('labs/world/world.json','utf8'));
map.boxes['cat-dreams']=[440,340,48,55];
const bands=Object.fromEntries(map.layers.filter(l=>l[0]!=='player').map(l=>[l[0],[{plate:l[0]}]]));
bands.house.push({effect:'water-crest'});bands.sofa.push({effect:'cat-dreams'});
Object.defineProperty(map,'painterBands',{get(){bandReads++;return bands;}});
Object.assign(globalThis,{
 window:globalThis,document:doc,location:{search:''},innerWidth:709,innerHeight:775,devicePixelRatio:1,
 performance:{now:()=>0},matchMedia:()=>({matches:false}),
 Path2D:class{constructor(path){this.path=path;}rect(){}moveTo(){}lineTo(){}closePath(){}},
 Image:class{
   width=100;height=100;naturalWidth=100;naturalHeight=100;
   set src(v){this.url=v;}decode(){return Promise.resolve();}
 },
 OffscreenCanvas:class{
   constructor(w,h){this.width=w;this.height=h;}
   getContext(){return ctx;}
   transferToImageBitmap(){return {width:this.width,height:this.height,url:'bitmap',close(){}};}
 },
 requestAnimationFrame:fn=>{const id=++seq;raf.set(id,fn);return id;},
 cancelAnimationFrame:id=>raf.delete(id),
 addEventListener:(...a)=>events.addEventListener(...a),onkeydown:null,onkeyup:null,onblur:null,
 fetch:async url=>({json:async()=>url.endsWith('world.json')?map:JSON.parse(readFileSync('assets/layered/blossom-motion.json','utf8'))})
});
await import('../labs/world/world.js');
assert.equal(canvas.dataset.boot,baseline?'ready':'rendering');
let stamp=0;
const frame=()=>{const [id,fn]=raf.entries().next().value;raf.delete(id);fn(stamp+=16);assert.equal(raf.size,1);};
frame(); // Warm the viewport cache before counting allocations.
assert.equal(canvas.dataset.boot,"ready");
assert(world.cachedPlates.count>1);
let snapshot=world.cachedPlates;
Object.defineProperty(world,'cachedPlates',{get:()=>snapshot,set:v=>{snapshot=v;cacheWrites++;}});
bandReads=0;commands.length=0;
for(let i=0;i<60;i++){
 canvas.onpointermove({clientX:300+Math.sin(i*.2)*60,clientY:400+Math.cos(i*.2)*70,isTrusted:true});
 frame();
}
assert.equal(bandReads,baseline?60:0);
assert.equal(cacheWrites,baseline?60*world.cachedPlates.count:60);
assert(world.cachedPlates.pixels>0&&world.cachedPlates.pixels<=world.cachedPlates.maxPixels);
assert.equal(world.moves,60);
const digest=createHash('sha256').update(JSON.stringify(commands)).digest('hex');
console.log(JSON.stringify({frames:60,manifestReads:bandReads,cacheSnapshots:cacheWrites,commands:commands.length,digest,cache:world.cachedPlates}));
// Hidden/backing-store reset still publishes the same zero cache snapshot.
doc.hidden=true;doc.dispatchEvent(new Event('visibilitychange'));
assert.deepEqual(world.cachedPlates,{pixels:0,count:0,maxPixels:6000000});
doc.hidden=false;doc.dispatchEvent(new Event('visibilitychange'));frame();
assert(world.cachedPlates.count>1);
