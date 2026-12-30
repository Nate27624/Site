// Exercise the actual world entry with a deterministic Canvas2D command
// recorder. This is allocation/command evidence, not GPU or physical FPS.
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';


const baseline=false;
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
const entries=Array.from({length:128},()=>({cell:[3,4,60,70],offset:[12,10]}));
map.playerCompact={entries:{headings:entries,seated:entries}};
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

const u=Math.min((innerWidth-2*Math.min(26,Math.max(8,innerWidth*.012)))/1344,innerHeight/862);
const move=(x,y)=>canvas.onpointermove({clientX:innerWidth/2+(x-672)*u,clientY:innerHeight/2+(y-378)*u,isTrusted:true});
commands.length=0;move(650,350);frame();assert.equal(world.drive.contact,'upper');assert.equal(world.drive.extension,1);
assert(commands.some(c=>c[0]==='roundRect'));
assert(commands.some(c=>c[0]==='drawImage'&&c[1]==='player-compact.webp'));
assert(commands.some(c=>c[0]==='createRadialGradient'));
move(900,550);frame();for(let i=0;i<15;i++)frame();
assert.equal(world.drive.contact,null);assert.equal(world.drive.extension,0);assert(world.drive.shadow.dist>0);
commands.length=0;move(500,380);frame();assert.equal(world.depth,'sofa');
assert.equal(commands.filter(c=>c[0]==='drawImage'&&c[1]==='player-compact.webp').length,1,"no duplicate ghost when original source mask is unavailable");
move(50,380);frame();assert.equal(world.depth,'tree');
assert.equal(world.moves,4);assert.equal(raf.size,1);
doc.hidden=true;doc.dispatchEvent(new Event('visibilitychange'));assert.equal(canvas.width*canvas.height,1);
assert.equal(raf.size,0);doc.hidden=false;doc.dispatchEvent(new Event('visibilitychange'));frame();
assert.equal(raf.size,1);assert.equal(canvas.dataset.boot,'ready');
console.log('Actual renderer entry: rolling wheels, projected hover shadow, sofa depth fallback, tree traversal and tab lifecycle PASS');
