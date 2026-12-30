// Actual direct-world entry with an authored one-plane masked avatar fixture.
// This exercises the real retained-pixel branch and lifecycle using command
// recording only. Browser pixel/trace validation is still required.
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';


const full=process.env.RETENTION_FULL==="1";
const commands=[],raf=new Map();let seq=0,bandReads=0,cacheWrites=0;
const record=(...a)=>commands.push(a);
const ctx=new Proxy({globalAlpha:1,isContextLost:()=>false},{
 get:(target,key)=>target[key]??(key==='createRadialGradient'||key==='createLinearGradient'?
   (...a)=>{record(key,...a);return {addColorStop:(...b)=>record('colorStop',...b)};}:
   key==='createImageData'?(w,h)=>({width:w,height:h,data:new Uint8ClampedArray(4*w*h)}):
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
map.depthOcclusion={version:1,rear:[-1000,-1000,1,1],bytes:1,groups:[
 {id:"fixture",kind:"object",base:[620,300,60,80],front:100,planes:[{box:[620,307,60,66],size:[1,1],offset:0}]}
]};
const entries=Array.from({length:128},()=>({cell:[3,4,60,70],offset:[12,10]}));
map.playerCompact={entries:{headings:entries,seated:entries}};
const bands=Object.fromEntries(map.layers.filter(l=>l[0]!=='player').map(l=>[l[0],[{plate:l[0]}]]));
bands.house.push({effect:'water-crest'});bands.sofa.push({effect:'cat-dreams'});
Object.defineProperty(map,'painterBands',{get(){bandReads++;return bands;}});
Object.assign(globalThis,{
 window:globalThis,document:doc,location:{search:'?retain-avatar-damage&depth-probe-profile'+(full?'&full':'')},innerWidth:709,innerHeight:775,devicePixelRatio:1,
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
 fetch:async url=>url.endsWith('world-depth-alpha.bin')?{ok:true,arrayBuffer:async()=>new Uint8Array([255]).buffer}:({json:async()=>url.endsWith('world.json')?map:JSON.parse(readFileSync('assets/layered/blossom-motion.json','utf8'))})
});
await import('../labs/world/world.js');
assert.equal(canvas.dataset.boot,'rendering');
let stamp=0;
const frame=()=>{const [id,fn]=raf.entries().next().value;raf.delete(id);fn(stamp+=16);assert.equal(raf.size,1);};
frame(); // Warm the viewport cache before counting allocations.
assert.equal(canvas.dataset.boot,"ready");
assert(world.cachedPlates.count>1);

const u=Math.min((innerWidth-2*Math.min(26,Math.max(8,innerWidth*.012)))/1344,innerHeight/862);
const move=(x,y)=>canvas.onpointermove({clientX:innerWidth/2+(x-672)*u,clientY:innerHeight/2+(y-378)*u,isTrusted:true});
move(650,350);frame();
assert.equal(world.drive.contact,'upper');assert.equal(world.drive.extension,1);
assert(world.depthOcclusion().maskedPixels>0);
assert.equal(world.depthProbe.maskedFrames,1);
const first=world.depthOcclusion();
commands.length=0;frame();
const second=world.depthOcclusion();
assert.equal(second.composites,first.composites);
assert.equal(world.depthProbe.maskedFrames,2,"retaining a masked image is logically masked");
if(full){
 assert.equal(world.avatarRetainedFrames,0);assert.equal(second.compositeReuses,first.compositeReuses+1);
}else{
 assert.equal(world.avatarRetainedFrames,1);assert.equal(world.depthProbe.retainedMaskedFrames,1);
 assert.equal(second.compositeReuses,first.compositeReuses,"retention avoids the cached scratch draw itself");
}
const retained=world.avatarRetainedFrames;move(651,350);frame();
assert.equal(world.avatarRetainedFrames,retained);
assert(world.depthOcclusion().composites>second.composites,"moving the point repaints the mask");
doc.hidden=true;doc.dispatchEvent(new Event('visibilitychange'));assert.equal(canvas.width*canvas.height,1);assert.equal(world.depthOcclusion().scratchPixels,0);assert.equal(raf.size,0);
doc.hidden=false;doc.dispatchEvent(new Event('visibilitychange'));frame();
assert.equal(world.avatarRetainedFrames,retained,"resume forces complete paint");
assert(world.depthOcclusion().scratchPixels>0);
assert.equal(canvas.dataset.boot,'ready');
console.log('Actual masked renderer retains identical final pixels only on dirty, disjoint frames; no scratch redraw and safe resume: PASS');
