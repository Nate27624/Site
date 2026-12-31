import assert from 'node:assert/strict';
import {createViewportPlateCache} from '../labs/world/viewport-plate-cache.js';
const oldOffscreen=globalThis.OffscreenCanvas;
let serial=0,created=0,closed=0;
class MockCanvas {
  constructor(w,h){this.width=w;this.height=h;created++;}
  getContext(){return {setTransform(){},drawImage(){}}}
  transferToImageBitmap(){return {id:++serial,width:this.width,height:this.height,close(){closed++}};}
}
globalThis.OffscreenCanvas=MockCanvas;
try {
const box=[0,0,900,450],m=[1,1,0,0],view=[900,450],im={};
function cache(mergeDraws=false,support){
 serial=0;
 const c=createViewportPlateCache({enabled:true,mergeDraws});
 const build=c.draw({setTransform(){},drawImage(){}},im,box,m,view,null,support);assert(build);
 return {c,support};
}
function draws(o,dirty,fresh=true){
 if(fresh)o.c.beginFrame();
 const commands=[];
 const stats=o.c.draw({setTransform(){},drawImage(image,...args){
   const [sx,sy,w,h,dx,dy,dw,dh]=args.length===2?[0,0,image.width,image.height,...args,image.width,image.height]:args;
   assert.equal(w,dw);assert.equal(h,dh);assert([sx,sy,w,h,dx,dy].every(Number.isInteger));
   assert(sx>=0&&sy>=0&&sx+w<=image.width&&sy+h<=image.height);
   commands.push({id:image.id,sx,sy,w,h,dx,dy});
 }},im,box,m,view,dirty,o.support);
 assert.equal(stats.draws,commands.length);
 assert.equal(stats.sourcePixels,commands.reduce((n,c)=>n+c.w*c.h,0));
 return {stats,commands};
}
function samplesAt(commands,x,y){
 return commands.filter(c=>x>=c.dx&&x<c.dx+c.w&&y>=c.dy&&y<c.dy+c.h).map(c=>[c.id,c.sx+x-c.dx,c.sy+y-c.dy]);
}
const dense0=cache(),dense1=cache(true);
assert.deepEqual(dense0.c.snapshot(),dense1.c.snapshot());
const target=[[10,10,30,180],[370,10,30,180]];
const a=draws(dense0,target),b=draws(dense1,target);
assert.equal(a.stats.draws,2);assert.equal(b.stats.draws,1);
for(const [l,t,w,h]of target)for(let x=l;x<l+w;x++)for(let y=t;y<t+h;y++)
 assert.deepEqual(samplesAt(a.commands,x,y),samplesAt(b.commands,x,y));
assert(b.stats.sourcePixels>a.stats.sourcePixels,'Fixture should expose bandwidth tradeoff');
const sameFrame=draws(dense1,target,false);
assert((b.stats.sourcePixels-a.stats.sourcePixels)+(sameFrame.stats.sourcePixels-a.stats.sourcePixels)<=120000);
assert.deepEqual(sameFrame,a,'Second merge should exceed the shared frame budget');
assert.deepEqual(draws(dense1,target),b,'New frame releases merge budget');
// Source registration/full coverage under real device pixel clipping.
for(let k=0;k<200;k++){
 const dirty=Array.from({length:1+k%25},(_,i)=>[(k*73+i*293)%1000-40,(k*17+i*163)%530-30,20+(i*31)%170,20+(k*i*7)%90]);
 const p=draws(dense0,dirty),q=draws(dense1,dirty);
 for(const [l,t,w,h]of dirty)for(const x of [l,l+1,Math.floor(l+w/2),l+w-1])for(const y of [t,t+1,Math.floor(t+h/2),t+h-1]){
  if(x<0||y<0||x>=900||y>=450)continue;
  const s=samplesAt(p.commands,x,y),r=samplesAt(q.commands,x,y);
  assert.equal(s.length,1,'Expected exact baseline union coverage');assert.deepEqual(s,r);
 }
}
const sparseSupport=[[0,0,.3,.55],[.58,.35,.3,.55]],s0=cache(false,sparseSupport),s1=cache(true,sparseSupport);
assert.deepEqual(s0.c.snapshot(),s1.c.snapshot());
for(let k=0;k<100;k++){
 const dirty=Array.from({length:1+k%16},(_,i)=>[(k*103+i*133)%900,(k*41+i*63)%450,17+(i*39)%100,10+(k*i*17)%70]);
 const p=draws(s0,dirty),q=draws(s1,dirty);
 for(const [l,t,w,h]of dirty)for(const x of [l,l+1,Math.floor(l+w/2),l+w-1])for(const y of [t,t+1,Math.floor(t+h/2),t+h-1]){
  if(!sparseSupport.some(([a,b,c,d])=>x>=a*900&&x<(a+c)*900&&y>=b*450&&y<(b+d)*450))continue;
  const s=samplesAt(p.commands,x,y),r=samplesAt(q.commands,x,y);
  assert.equal(s.length,1,'Expected one packed bitmap contribution');assert.deepEqual(s,r);
 }
}
assert.deepEqual(draws(dense0,null),draws(dense1,null));
assert.deepEqual(draws(s0,null),draws(s1,null));
const memory=[dense0,dense1,s0,s1].map(x=>x.c.snapshot());
assert.deepEqual(memory[0],memory[1]);assert.deepEqual(memory[2],memory[3]);
for(const {c}of [dense0,dense1,s0,s1]){c.reset();assert.equal(c.snapshot().pixels,0);}
assert.equal(closed,6,'Two dense and four sparse bitmaps closed');
console.log('Dense/packed exact integer bitmap registration, coverage, full-frame path, admission and disposal PASS',a.stats,b.stats);
}finally{globalThis.OffscreenCanvas=oldOffscreen;}
