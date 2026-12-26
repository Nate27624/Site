import assert from 'node:assert/strict';
import {createCushionExit} from '../src/player/interactions/cushion-exit.js';

let now=0,next=0,pending=new Map();
Object.defineProperty(globalThis,'performance',{value:{now:()=>now},configurable:true});
globalThis.requestAnimationFrame=fn=>{const id=++next;pending.set(id,fn);return id;};
function advance(ms){now=ms;const entries=[...pending.values()];pending.clear();for(const fn of entries)fn(now);}
for(const detail of [{sofa:true},{beanbag:true},{kitchenStool:0},{greenhouse:true}]){
 for(const animated of [false,true]){
  now=0;pending.clear();let seat=detail,target=null,frame=0,last=null,reset=0,placed=0;
  const dataset={},style={},cursor={dataset,style,hidden:false,getBoundingClientRect:()=>({left:130,top:170})};
  const classes=new Set(),stage={classList:{contains:v=>classes.has(v),add:v=>classes.add(v)}};
  const rect={left:10,top:20,width:1344,height:756};
  const controller=createCushionExit({stage,cursor,stageRect:()=>rect,enabled:()=>true,animate:()=>animated,
   hide:()=>{seat=null;target=null;cursor.hidden=true;delete dataset.seat;},
   placePlayer:(u,v)=>{placed++;return {x:u,y:v,id:'floor'};},requestFrame:()=>{},resetWheel:()=>reset++,
   getSeat:()=>seat,getHeading:()=>0,getExitTarget:()=>target,setExitTarget:v=>target=v,setExitFrame:id=>frame=id,setLast:v=>last=v});
  controller.leaveCushion({clientX:450,clientY:500},rect);
  assert.equal(cursor.hidden,false);assert.equal(dataset.drive,'rest');assert.equal(style.left,'120px');
  assert.equal(dataset.beanbagPushoff!==undefined,!!detail.beanbag);
  assert.equal(dataset.greenhouseExit==='seat',!!detail.greenhouse);
  if(animated){
   advance(50);assert.equal(dataset.drive,'rest');assert.equal(placed,1);
   target={cx:550,cy:600};advance(300);
   assert.equal(dataset.drive,'flight');
  }else target={cx:550,cy:600};
  advance(700);assert.equal(frame,0);assert.equal(target,null);
  assert.equal(style.scale,'');assert.equal(reset,1);
  assert.equal(dataset.beanbagPushoff,undefined);assert.equal(dataset.greenhouseExit,undefined);
  assert.equal(Math.round(last.x),540);assert.equal(Math.round(last.y),580);
  assert.equal(last.cx,550);assert.equal(last.cy,600);
  assert.equal(pending.size,0);
 }
}
console.log('Cushion departure resumes the latest pointer target, clears pose state and honors reduced motion.');
