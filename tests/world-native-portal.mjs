import assert from "node:assert/strict";
import {createNativePortal,portalHit,PORTAL_DOOR,PORTAL_STONE,PORTAL_SOURCE_BOX,PORTAL_THRESHOLD,PORTAL_OPENING,PORTAL_CENTER} from "../labs/world/native-portal-controller.js";
const meta={capture:18298174864,opening:PORTAL_SOURCE_BOX,threshold:PORTAL_THRESHOLD,stone:PORTAL_STONE,door:PORTAL_DOOR};
assert.equal(portalHit(PORTAL_CENTER),true);assert.equal(portalHit(PORTAL_CENTER,true),false);
assert.equal(portalHit([PORTAL_STONE[0]+1,PORTAL_STONE[1]+1],true),true);assert.equal(portalHit([PORTAL_STONE[0],PORTAL_STONE[1]],true),false);
assert.equal(portalHit([0,0]),false);
let calls=0;const grad={addColorStop(){}};
const g=new Proxy({globalAlpha:1,createLinearGradient:()=>grad,createRadialGradient:()=>grad},{get(o,k){return k in o?o[k]:()=>{calls++;};}});
const prior=globalThis.Path2D;globalThis.Path2D=class{};
try{
 const alloc=[];const thresholdCaps=[];const opts={allocate:(w,h)=>{const local=w===184&&h===225?new Proxy({globalAlpha:1,lineCap:"butt",lineJoin:"miter",createLinearGradient:()=>grad,createRadialGradient:()=>grad,stroke(){thresholdCaps.push([this.lineCap,this.lineJoin]);}},{get(o,k){return k in o?o[k]:()=>{calls++;};}}):g;const c={width:w,height:h,getContext:()=>local};alloc.push(c);return c;}};
 const c=createNativePortal(meta,opts);
 assert.throws(()=>createNativePortal({...meta,capture:0},opts));
 assert.deepEqual(c.update(0,0,false),[PORTAL_OPENING,PORTAL_THRESHOLD]);assert.equal(c.snapshot().scratchPixels,96900);assert.ok(thresholdCaps.length>0&&thresholdCaps.every(([cap,join])=>cap==="round"&&join==="round"),"Native threshold source stroke context");
 let s=c.snapshot();assert.equal(s.vpaints,1);assert.equal(s.tpaints,1);assert.deepEqual(c.update(.01,.01,false),[]);
 assert.equal(c.enter(1,1,PORTAL_CENTER,true),false);assert.equal(c.enter(1,1,PORTAL_CENTER,false),true);
 c.update(2,2.2,false);s=c.snapshot();assert.ok(s.pulse>.999&&s.pull>.999);assert.equal(s.npaints,0);
 assert.equal(c.paintOpening(g),1);assert.equal(c.paintThreshold(g),1);assert.equal(c.paintPassage(g),0);
 c.update(5,3.5,false);assert.equal(c.snapshot().pulse,0);c.release();
 assert.equal(c.snapshot().scratchPixels,0);assert.ok(alloc.every(q=>q.width===1&&q.height===1));
 const n=createNativePortal(meta,{...opts,passageProbe:true});n.enter(1,1,[420,260],false);
 const d=n.update(2.6,2.6,false);assert.ok(d.some(q=>q[2]===1344&&q[3]===756));assert.equal(n.snapshot().scratchPixels,96900+1344*756);assert.equal(n.paintPassage(g),1);assert.equal(n.snapshot().flightQualified,false);
 n.release();assert.equal(n.snapshot().scratchPixels,0);n.update(10,2.6,false);assert.equal(n.snapshot().active,false);assert.equal(n.paintPassage(g),0);
 n.update(10,2.6,true);assert.equal(n.snapshot().pulse,0);n.release();assert.ok(calls>0);
 console.log("Portal geometry, native painter command, frame reuse, pulse, optional passage scratch and hidden release PASS; raster/flight not qualified");
}finally{globalThis.Path2D=prior;}
