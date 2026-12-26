import assert from 'node:assert/strict';
import fs from 'node:fs';
import vm from 'node:vm';
const source=fs.readFileSync(new URL('../src/app/render-profile.js',import.meta.url),'utf8');
const select=({search='?view=full&render=adaptive',width=1536,height=791,dpr=2.5,platform='Win32',uaPlatform,coarse=false,layered=true}={})=>{
 const dataset={};
 vm.runInNewContext(source,{URLSearchParams,location:{search},innerWidth:width,innerHeight:height,devicePixelRatio:dpr,
  navigator:{platform,userAgentData:{platform:uaPlatform}},matchMedia:()=>({matches:coarse&&width<=540}),
  document:{documentElement:{dataset,classList:{contains:()=>layered}}}});
 return dataset;
};
const high=select();assert.equal(high.sceneRender,'light');assert.equal(high.sceneRenderPixels,'7593600');assert.equal(high.sceneRenderReason,'physical-pixel-budget');
for(const [platform,uaPlatform] of [['Win32','Windows'],['MacIntel','macOS'],['Linux x86_64','Linux']]){
 assert.deepEqual(select({platform,uaPlatform}),high,'same viewport workload must not depend on OS');
 const typical=select({platform,uaPlatform,width:1280,height:720,dpr:2});
 assert.equal(typical.sceneRender,'detail');assert.equal(typical.sceneRenderPixels,'3686400');assert.equal(typical.sceneRenderReason,'detail-budget');
}
assert.equal(select({platform:'Linux',width:390,height:844,dpr:3,coarse:true}).sceneRenderReason,'compact-touch');
assert.equal(select({width:1920,height:1080,dpr:1}).sceneRender,'detail');
assert.equal(select({width:1100,height:1250,dpr:2}).sceneRender,'light');
assert.equal(select({width:1099,height:1250,dpr:2}).sceneRender,'detail');
assert.equal(select({dpr:NaN}).sceneRenderPixels,'0');
assert.equal(select({search:'?view=full&render=detail',coarse:true}).sceneRender,'detail');
assert.equal(select({search:'?view=full&render=light',platform:'MacIntel'}).sceneRender,'light');
assert.equal(select({search:'?view=full',platform:'Win32'}).sceneRender,'light');
assert.equal(select({search:'?view=full',platform:'MacIntel'}).sceneRender,'detail');
assert.deepEqual(select({layered:false}),{});
console.log('Adaptive physical workload policy is OS-independent; explicit and established defaults remain unchanged.');
