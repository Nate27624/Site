import assert from "node:assert/strict";
import {ROCKET_CROP,ROCKET_RASTER,rocketStreak,rocketSourceSupport,drawNativeRocket,createRocketMotion,puppyPose,puppyBodySupport,puppySourceSupport,puppyDamage,drawNativePuppy,rasterHit,rasterAlphaAt,readExactSourceAlpha,createPuppyMotion} from "../labs/world/native-small-motion.js";
const near=(a,b,d=1e-9)=>Math.abs(a-b)<=d;
function ctx(log=[],alpha=null){return new Proxy({getImageData(x,y,w,h){log.push(["getImageData",x,y,w,h]);assert.deepEqual([x,y,w,h],[0,0,64,48]);const data=new Uint8ClampedArray(w*h*4);if(alpha)for(let i=0;i<alpha.length;i++)data[4*i+3]=alpha[i];return {data};},createRadialGradient(...p){log.push(["gradient",...p]);return {addColorStop(...s){log.push(["stop",...s]);}}}},{
 get(t,k){if(k in t)return t[k];return (...p)=>log.push([k,...p]);},
 set(t,k,v){log.push([k,v]);t[k]=v;return true;}});}
const make=(log,created,alpha=null)=>((w,h)=>{const c={width:w,height:h,getContext:(type,options)=>{log.push(["context",type,options]);return ctx(log,alpha);}};created.push(c);return c;});
const wrap=(x,y,w,h)=>[x,y,w,h];
for(let i=0;i<2000;i++){
 const t=i/60,r=rocketSourceSupport(t);assert.ok(r&&r[0]>=0&&r[1]>=0&&r[0]+r[2]<=180&&r[1]+r[3]<=92,r);
 for(let j=0;j<10;j++){const s=rocketStreak(t,j);assert.ok(s.alpha>=0&&s.alpha<=.76);}
}
assert.equal(rocketSourceSupport(null),null);
const log=[];drawNativeRocket(ctx(log),1.5);
assert.equal(log.filter(x=>x[0]==="stroke").length,10);
assert.deepEqual(log.find(x=>x[0]==="translate"),["translate",274,79]);
assert.deepEqual(log.find(x=>x[0]==="rotate"),["rotate",-.25]);
assert.deepEqual(log.find(x=>x[0]==="gradient"),["gradient",-10,0,0,-10,0,24]);
const rb=[963,63,95,49],rlog=[],rc=[];const rocket=createRocketMotion(rb,{factory:make(rlog,rc)});
let a=rocket.update(0,false);assert.ok(a.changed&&a.damage);rocket.paint(ctx());rocket.paint(ctx());assert.equal(rocket.snapshot().paints,1);
assert.equal(rocket.update(.049,false).changed,false);assert.equal(rocket.update(.05,false).changed,true);rocket.paint(ctx());assert.equal(rocket.snapshot().paints,2);
assert.deepEqual([rc[0].width,rc[0].height],ROCKET_RASTER);const visible=[];rocket.paint(ctx(visible));assert.deepEqual(visible.find(x=>x[0]==="drawImage").slice(2),[...ROCKET_CROP,...rb]);assert.equal(rocket.snapshot().alphaReads,0);
a=rocket.update(.1,true);assert.ok(a.changed&&a.damage);assert.equal(rocket.paint(ctx()),0);assert.equal(rocket.update(.2,true).damage,null);
rocket.release();assert.equal(rocket.snapshot().scratchPixels,0);
assert.deepEqual([rc[0].width,rc[0].height],[1,1]);
rocket.update(10,false);rocket.paint(ctx());assert.equal(rocket.snapshot().paints,3);

const p0=puppyPose(0),anticipate=puppyPose(0,.075),apex=puppyPose(0,.43),land=puppyPose(0,.81),end=puppyPose(0,.92);
assert.equal(p0.hop,0);assert.equal(anticipate.hop,0);assert.ok(near(anticipate.sy,.95));
assert.ok(near(apex.hop,1));assert.ok(near(apex.dy,36.6));assert.ok(near(apex.rotation,0));assert.ok(near(land.land,1));assert.ok(near(land.sy,.935));
for(const k of ["hop","land","rotation","sx","sy","dy"])assert.ok(near(p0[k],end[k]));
const mask=new Uint8Array(64*48);for(let j=12;j<38;j++)for(let i=8;i<56;i++)mask[j*64+i]=255;
const b=[867.2,609.25,64,48.75],bbox=[8,15,59,35],plog=[],pc=[];
assert.ok(rasterHit(mask,b,[899,634]));assert.equal(rasterHit(mask,b,[867.2,609.25]),false);
assert.equal(rasterAlphaAt(mask,-1,30),0);assert.equal(rasterAlphaAt(mask,32.5,25.5),255);
assert.deepEqual(readExactSourceAlpha(ctx([],mask)),mask);
for(let i=0;i<1000;i++){const p=puppyPose(i/60,(i%100)/60),r=puppySourceSupport(p,bbox);assert.ok(r[0]>=0&&r[1]>=0&&r[0]+r[2]<=64&&r[1]+r[3]<=48);}
assert.ok(puppyDamage(p0,apex,b,bbox)[3]>0);
drawNativePuppy(ctx(plog),{},apex);
assert.equal(plog.filter(x=>x[0]==="ellipse").length,5);
assert.deepEqual(plog.find(x=>x[0]==="translate"),["translate",32,36.6]);
const dog=createPuppyMotion(b,{},bbox,{factory:make(plog,pc,mask)});
let d=dog.update(0,false);assert.ok(d.changed&&d.damage);dog.paint(ctx());assert.equal(dog.snapshot().scratchPixels,3072);
assert.equal(dog.update(.049,false).changed,false);
assert.equal(dog.snapshot().alphaReads,0,"Far ambient draw must never read alpha");
assert.equal(dog.hit([0,0]),false);assert.equal(dog.snapshot().alphaReads,0);
assert.deepEqual(plog.find(x=>x[0]==="context"),["context","2d",{alpha:true,willReadFrequently:true}]);
assert.equal(dog.click([899,634],.1,false),true);
assert.equal(dog.snapshot().alphaReads,1);
assert.equal(dog.hit([899,634]),true);assert.equal(dog.snapshot().alphaReads,1,"Reuse exact current pose alpha");
d=dog.update(.53,false);assert.equal(d.serial,1);assert.ok(d.active&&near(d.pose.hop,1));
const sampler=dog.depthSampler();assert.ok(sampler(899,634)>200);assert.equal(dog.snapshot().alphaReads,2);dog.depthSampler();assert.equal(dog.snapshot().alphaReads,2);dog.paint(ctx());assert.equal(dog.snapshot().alphaReads,2);
assert.equal(dog.click([899,625],.55,false),true);assert.equal(dog.snapshot().serial,1);
d=dog.update(1.02,false);assert.equal(d.active,false);
assert.equal(dog.click([899,634],1.03,false),true);assert.equal(dog.snapshot().serial,2);
d=dog.update(1.10,true);assert.equal(d.pose.hop,0);assert.equal(d.active,false);
assert.equal(dog.click([899,634],1.2,true),true);assert.equal(dog.snapshot().serial,2);
dog.release();assert.equal(dog.snapshot().scratchPixels,0);assert.equal(dog.snapshot().alphaBytes,0);assert.deepEqual([pc[0].width,pc[0].height],[1,1]);
console.log("Authored phase/debounce, exact native raster/source crop, CPU alpha on actual hit/depth only, per-pose cache, hidden release PASS (pure mock only)");
