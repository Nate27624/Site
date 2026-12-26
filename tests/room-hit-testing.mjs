import assert from 'node:assert/strict';
import {pickRoomVisual} from '../src/engine/scene/room-hit-testing.js';
const calls=[];
const rect={left:0,top:0,right:100,bottom:100,width:100,height:100};
function visual(id,z,opaque=true,{hosted=false,hidden=false,bounds=rect,transform=''}={}){
 return {id,density:1,parent:hosted?{}:null,c:{hidden,style:{zIndex:String(z),transform},getBoundingClientRect:()=>bounds,offsetWidth:bounds.width,offsetHeight:bounds.height,width:100,height:100},
  ctx:{getImageData(...a){calls.push([id,a]);return {data:Uint8Array.from([0,0,0,opaque?255:0])};}}};
}
const event={clientX:50,clientY:50};
let a=visual('a',10),b=visual('b',20),c=visual('c',30,false);
assert.equal(pickRoomVisual([a,b,c],event,()=>false),b);
assert.deepEqual(calls.map(x=>x[0]),['c','b']);calls.length=0;
assert.equal(pickRoomVisual([b,a,visual('same',20)],event,()=>false),b);
assert.deepEqual(calls.map(x=>x[0]),['b']);calls.length=0;
assert.equal(pickRoomVisual([visual('hidden',99,true,{hidden:true}),visual('napping-cat',90),a],event,()=>false),a);
assert.deepEqual(calls.map(x=>x[0]),['a']);calls.length=0;
let water=visual('water',40),host=visual('host',35,true,{hosted:true});
assert.equal(pickRoomVisual([a,b,water,host],event,()=>true),water);assert.deepEqual(calls,[]);
assert.equal(pickRoomVisual([a,b,water,host],event,()=>false),host);assert.deepEqual(calls,[]);
assert.equal(pickRoomVisual([a,visual('star-projector',20,false)],event,()=>false).id,'star-projector');
assert.deepEqual(calls,[]);
assert.equal(pickRoomVisual([a,b],{clientX:-1,clientY:50},()=>false),null);
assert.equal(pickRoomVisual([a],{clientX:0,clientY:0},()=>false),a);
assert.deepEqual(calls.at(-1),['a',[0,0,4,4]]);calls.length=0;
// An unexpected non-numeric z-index uses the exact legacy filter-then-sort
// behavior, including stable order for values the comparator treats as ties.
assert.equal(pickRoomVisual([a,visual('odd','auto'),b],event,()=>false).id,
 [a,visual('odd','auto'),b].sort((a,b)=>Number(b.c.style.zIndex)-Number(a.c.style.zIndex))[0].id);
calls.length=0;
// Replay the original bounds, alpha and sort logic independently across
// thousands of candidate stacks. Count readbacks, not a synthetic FPS.
const old=(objects,e)=>{
 const matches=objects.filter(o=>{
  if(o.c.hidden||e.clientX<o.c.getBoundingClientRect().left||e.clientX>o.c.getBoundingClientRect().right||
   e.clientY<o.c.getBoundingClientRect().top||e.clientY>o.c.getBoundingClientRect().bottom)return false;
  const r=o.c.getBoundingClientRect(),angle=-parseFloat(o.c.style.transform.match(/-?[\d.]+/)?.[0]||0)*Math.PI/180;
  const x=e.clientX-r.left-r.width/2,y=e.clientY-r.top-r.height/2;
  const u=(x*Math.cos(angle)-y*Math.sin(angle))/o.c.offsetWidth+.5,v=(x*Math.sin(angle)+y*Math.cos(angle))/o.c.offsetHeight+.5;
  const radius=3*o.density,size=radius*2+1;
  return u>=0&&u<=1&&v>=0&&v<=1&&o.ctx.getImageData(Math.floor(u*o.c.width)-radius,Math.floor(v*o.c.height)-radius,size,size).data.some((a,i)=>i%4===3&&a>20);
 }).sort((a,b)=>Number(b.c.style.zIndex)-Number(a.c.style.zIndex));
 return matches[0]??null;
};
let seed=7182,rng=()=>((seed=(Math.imul(seed,1664525)+1013904223)>>>0)/2**32);
let baseline=0,optimized=0;
for(let i=0;i<4000;i++){
 const layers=Array.from({length:15},(_,j)=>{
  const left=Math.floor(rng()*40),top=Math.floor(rng()*40),width=35+Math.floor(rng()*80),height=35+Math.floor(rng()*80);
  return visual('s'+j,Math.floor(8*rng())*10,rng()>.4,{hidden:rng()<.15,bounds:{left,top,right:left+width,bottom:top+height,width,height},transform:'rotate('+((rng()-.5)*30)+'deg)'});
 });
 const e={clientX:rng()*125,clientY:rng()*125};
 const expected=old(layers,e);baseline+=calls.length;calls.length=0;
 assert.equal(pickRoomVisual(layers,e,()=>false),expected);optimized+=calls.length;calls.length=0;
}
assert(optimized<baseline);
console.log('4,000 matched hit stacks; alpha reads '+baseline+' → '+optimized+'; hidden, tied, hosted, special and fallback precedence verified.');
