import assert from "node:assert/strict";
import {measurePrivateBootView as base} from "../../serial/labs/world/native-static-projected-boot.js";
import {measurePrivateBootView as candidate} from "../../parallel/labs/world/native-static-projected-boot.js";
import {createPrivateResponsiveViewAuthority} from "../../parallel/labs/world/native-private-responsive-view-adapter.js";
for(const [w,h,dpr] of [[1280,800,1],[1536,791,2.5],[800,500,1],[390,844,3],[1920,1080,1],[1920,1080,2]]){
 const input={w,h,dpr,visual:[w,h,1,0,0]};
 const a=base(input),b=candidate(input),c=candidate({...input,rasterPolicy:"css-native"});
 assert.deepEqual(b,a);assert.notEqual(c.key,b.key);
 assert.equal(c.rasterPolicy,"css-native");assert.equal(c.view.w,w);assert.equal(c.view.h,h);
 assert.ok(c.view.width*c.view.height<=b.view.width*b.view.height);
 if(w===1536)assert.deepEqual([c.view.width,c.view.height],[1536,791]);
 if(w===390||w===800||dpr===1)assert.deepEqual(c.view,b.view);
 assert.throws(()=>candidate({...input,rasterPolicy:"foreign"}));
 const auth=createPrivateResponsiveViewAuthority({measure:()=>({...input,rasterPolicy:"css-native"}),applyBacking:()=>true});
 const v=auth.measureDesiredView();assert.equal(auth.viewKey(v),c.key);assert.equal(auth.applyBacking(v),true);
 assert.throws(()=>auth.viewKey({...v,authority:{...v.authority,rasterPolicy:"balanced"}}));
}
console.log("RASTER_SOURCE: default exact, explicit CSS-native variant, forged/inconsistent authority rejected");
