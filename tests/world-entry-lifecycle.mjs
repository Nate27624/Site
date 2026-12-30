// Structural integration of the actual world entry using a fake browser API.
// This test verifies ownership, allocation, scheduling and state logic, not
// pixels, GPU memory, real browser visibility, or FPS. Real CDP gate is separate.
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {setTimeout as sleep} from 'node:timers/promises';
const profileFixture=!!process.env.WORLD_PROFILE_FIXTURE;
const initiallyVisibleFixture=profileFixture&&process.env.WORLD_PROFILE_INITIAL_VISIBLE==='1';
const animalFixture=!!process.env.WORLD_ANIMAL_FIXTURE;
const pondFixture=!!process.env.WORLD_POND_FIXTURE||animalFixture;
const draws=[],commands=[],raf=new Map();let contexts=0,fetches=0,images=0,seq=0;
const ctx=new Proxy({globalAlpha:1,isContextLost:()=>false},{
 get:(target,key)=>target[key]??(key==='createRadialGradient'||key==='createLinearGradient'?()=>({addColorStop(){}}):key==='isPointInPath'?()=>true:key==='drawImage'?(...a)=>draws.push(a):(...a)=>commands.push([key,...a])),
 set:(target,key,value)=>(target[key]=value,true),
});
class Canvas extends EventTarget {
  dataset={};width=1;height=1;
  getContext(kind){assert.equal(kind,'2d');contexts++;return ctx;}
}
const canvas=new Canvas();
class Doc extends EventTarget{
  hidden=!initiallyVisibleFixture;
  querySelector(q){assert.equal(q,'canvas');return canvas;}
}
const doc=new Doc(),events=new EventTarget();
if(profileFixture){
  class Element extends EventTarget {
    constructor(){super();this.ownerDocument=doc;this.style={};this.children=[];}
    append(el){this.children.push(el);}
    setAttribute(){}
  }
  doc.createElement=()=>new Element();
  doc.body=new Element();doc.defaultView={performance};
}
Object.assign(globalThis,{
  window:globalThis,document:doc,location:{search:profileFixture?'?measure=1':''},innerWidth:1536,innerHeight:791,devicePixelRatio:2.5,
  matchMedia:()=>({matches:false}),Path2D:class{constructor(path){this.path=path;}rect(){}moveTo(){}lineTo(){}closePath(){}},
  Image:class{
    width=100;height=100;
    set src(v){this.url=v;images++;}
    decode(){return Promise.resolve();}
  },
  requestAnimationFrame:fn=>{const id=++seq;raf.set(id,fn);return id;},
  cancelAnimationFrame:id=>raf.delete(id),
  addEventListener:(...a)=>events.addEventListener(...a),
  onkeydown:null,onkeyup:null,onblur:null,
  fetch:async url=>{fetches++;
    if(url==="pond/pond.json")return {json:async()=>({mask:{bankBox:[61,65,441,112]}})};
    if(url==="pond/water-hit.bin")return {ok:true,arrayBuffer:async()=>new Uint8Array(441*112).fill(1).buffer};
    const isMap=url.endsWith('world.json'),p=isMap?'labs/world/world.json':'assets/layered/blossom-motion.json';
    return {json:async()=>{
      const map=JSON.parse(readFileSync(p,'utf8'));
      if(isMap&&(process.env.WORLD_SLOT_FIXTURE||pondFixture)){
        // Synthetic registration, not a claim about the browser bake.
        map.boxes['cat-dreams']=[440,340,48,55];
        map.painterBands=Object.fromEntries(map.layers.filter(l=>l[0]!=='player').map(l=>[l[0],[{plate:l[0]}]]));
        map.painterBands.house.push({effect:'water-crest'});
        map.painterBands.sofa.push({effect:'cat-dreams'});
        if(pondFixture){
          map.pond=true;
          map.boxes['pond-surface']=[60,532,376,104];
          map.boxes['pond-flight']=[12,484,448,272];
          map.painterBands.pond.push({effect:'pond-surface'},{effect:'pond-flight'});
          if(animalFixture){
            map.animals=true;
            map.boxes.frog=[415,579,40,36];map.boxes["frog-flight"]=[349,526,110,85];
            map.boxes["frog-splash"]=map.boxes["frog-flight"];
            map.boxes["frog-hit"]=[421,582,25,22];
            map.boxes.turtle=[109,483,40,29];map.boxes["turtle-hit"]=[111,487,35,24];
            map.painterBands.house.push({effect:'frog-splash'});
            map.painterBands.table.push({effect:'frog'},{effect:'frog-flight'},{effect:'turtle'});
          }
        }
      }
      return map;
    }};
  },
});
const load=import('../labs/world/world.js');
if(!initiallyVisibleFixture){
 for(let i=0;i<100&&!canvas.dataset.boot;i++)await sleep(10);
 assert.equal(canvas.dataset.boot,'deferred');
 assert.equal(contexts,0);assert.equal(fetches,0);assert.equal(images,0);assert.equal(raf.size,0);
 doc.hidden=false;doc.dispatchEvent(new Event('visibilitychange'));
}
await load;
assert.equal(canvas.dataset.boot,'rendering');assert(!('ready' in canvas.dataset));assert.equal(contexts,1);assert.equal(fetches,pondFixture?4:2);
assert.equal(raf.size,1);assert(canvas.width*canvas.height<=2100000);
const renderOne=()=>{const [id,fn]=raf.entries().next().value;raf.delete(id);fn(performance.now()+16);assert.equal(raf.size,1);};
canvas.onpointermove({clientX:770,clientY:400,isTrusted:true});renderOne();
assert.equal(canvas.dataset.boot,'ready');assert('ready' in canvas.dataset);
if(profileFixture){
 const row=world.lifecycleProfile().records.at(-1);
 assert.equal(row.status,'ready');assert.equal(row.kind,'startup');assert.equal(row.frame,1);assert.equal(row.generation,1);
 assert.equal(row.cause,initiallyVisibleFixture?'initial-visible':'visibilitychange');
 assert.equal(row.visibilityHandlerMs,initiallyVisibleFixture?null:row.triggerMs);
 assert.equal(row.imageDecodeInFlightAtTrigger,0);assert.equal(row.imageDecodeInFlightAtVisibility,initiallyVisibleFixture?null:0);
 assert.equal(row.imageDecodeStarts,images);assert.equal(row.imageDecodeCompletions,images);
 assert(row.triggerMs<=row.runtimeStartMs&&row.runtimeStartMs<=row.rafStartMs&&row.rafStartMs<=row.renderStartMs&&row.renderStartMs<=row.drawCompletedMs&&row.drawCompletedMs<=row.readyMs);
 assert.equal(world.lifecycleProfile().totalCount,1);assert.equal(world.lifecycleProfile().pending,null);
}else assert.equal(world.lifecycleProfile,undefined);
canvas.onpointermove({clientX:800,clientY:422,isTrusted:true});renderOne();
assert(draws.some(x=>x[0]?.url==='player-headings.webp'&&x.length===9));
if(process.env.WORLD_SLOT_FIXTURE||pondFixture){
  assert(commands.some(c=>c[0]==='translate'&&c[1]===-44&&c[2]===-670));
  assert(commands.some(c=>c[0]==='translate'&&c[1]===440&&c[2]===340));
  assert.equal(contexts,1);
}else assert(!commands.some(c=>c[0]==='translate'&&c[1]===-44&&c[2]===-670));
assert.equal(world.moves,2);assert.equal(world.frames,2);
if(pondFixture){
  assert(draws.some(x=>x[0]?.url==='pond/blue.png'));
  assert(draws.some(x=>x[0]?.url==='pond/lilies.png'));
  const u=Math.min((innerWidth-2*Math.min(26,Math.max(8,innerWidth*.012)))/1344,innerHeight/862);
  canvas.onpointerdown({clientX:innerWidth/2+(240-672)*u,clientY:innerHeight/2+(560-378)*u,isTrusted:true});
  assert.equal(world.pondState().feeds,1);
  assert.equal(world.pondState().pellets.length,5);
  renderOne();
}
if(animalFixture){
  assert(draws.some(x=>x[0]?.url==='frog-perched.png'));
  assert(draws.some(x=>x[0]?.url==='turtle-bank.png'));
  const u=Math.min((innerWidth-2*Math.min(26,Math.max(8,innerWidth*.012)))/1344,innerHeight/862);
  const click=(x,y)=>canvas.onpointerdown({clientX:innerWidth/2+(x-672)*u,clientY:innerHeight/2+(y-378)*u,isTrusted:true});
  click(433,594);renderOne();
  assert.equal(world.animalState().frog.state,'jumping');
  click(128,499);renderOne();
  assert.equal(world.animalState().turtle.target,1);
}
const before={frames:world.frames,time:world.time,moves:world.moves};
const pondBefore=pondFixture?world.pondState():null;
const animalBefore=animalFixture?world.animalState():null;
doc.hidden=true;doc.dispatchEvent(new Event('visibilitychange'));
assert.equal(canvas.width*canvas.height,1);assert.equal(world.backingPixels,1);assert(world.parked);assert(!('ready' in canvas.dataset));assert.equal(raf.size,0);
events.dispatchEvent(new Event('resize'));
assert.equal(canvas.width*canvas.height,1);assert.equal(raf.size,0);
assert.deepEqual({frames:world.frames,time:world.time,moves:world.moves},before);
if(pondFixture)assert.deepEqual(world.pondState(),pondBefore);
if(animalFixture)assert.deepEqual(world.animalState(),animalBefore);
doc.hidden=false;doc.dispatchEvent(new Event('visibilitychange'));
assert(!world.parked);assert(world.backingPixels>1&&world.backingPixels<=2100000);
assert.equal(raf.size,1);assert(!('ready' in canvas.dataset));renderOne();assert('ready' in canvas.dataset);assert.equal(world.frames,before.frames+1);assert.equal(world.moves,before.moves);assert.equal(contexts,1);
if(profileFixture){
  let report=world.lifecycleProfile(),row=report.records.at(-1);
  assert.equal(row.status,'ready');assert.equal(row.kind,'return');assert.equal(row.frame,before.frames+1);
  assert.equal(row.imageDecodeStarts,0);assert.equal(row.resizeChanges,1);
  assert(row.visibilityHandlerMs<=row.runtimeStartMs&&row.runtimeStartMs<=row.rafStartMs&&row.rafStartMs<=row.renderStartMs&&row.renderStartMs<=row.drawCompletedMs&&row.drawCompletedMs<=row.readyMs);
  const generation=row.generation;
  doc.hidden=true;doc.dispatchEvent(new Event('visibilitychange'));
  doc.hidden=false;doc.dispatchEvent(new Event('visibilitychange'));
  assert.equal(world.lifecycleProfile().pending.generation,generation+1);
  doc.hidden=true;doc.dispatchEvent(new Event('visibilitychange'));
  report=world.lifecycleProfile();assert.equal(report.records.at(-1).status,'hidden');assert.equal(report.records.at(-1).drawCompletedMs,null);assert.equal(raf.size,0);
  doc.hidden=false;doc.dispatchEvent(new Event('visibilitychange'));assert.equal(world.lifecycleProfile().pending.generation,generation+2);
  renderOne();row=world.lifecycleProfile().records.at(-1);assert.equal(row.generation,generation+2);assert.equal(row.status,'ready');
  doc.hidden=true;doc.dispatchEvent(new Event('visibilitychange'));
  doc.hidden=false;doc.dispatchEvent(new Event('visibilitychange'));
  canvas.dispatchEvent(new Event('contextlost'));assert.equal(world.lifecycleProfile().records.at(-1).status,'context-lost');assert.equal(world.lifecycleProfile().pending,null);assert.equal(raf.size,0);
  canvas.dispatchEvent(new Event('contextrestored'));renderOne();assert('ready' in canvas.dataset);
  assert.equal(world.lifecycleProfile().records.at(-1).status,'context-lost','Old canceled generation must never be overwritten by context restored draw');
  console.log('Actual entry fixture: '+(initiallyVisibleFixture?'initially visible':'initially hidden')+' startup, visibility generations, successful draw, decode and resize counts, hidden/context cancellation PASS');
}
console.log('Actual entry mock: '+(initiallyVisibleFixture?'initial visible boot':'hidden boot defers all assets')+', one context/RAF, atlas draw, releases/restores backing, retains state. PASS');
