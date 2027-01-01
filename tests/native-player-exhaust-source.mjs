import assert from "node:assert/strict";
import {createNativePlayerExhaust,exhaustCommands,EXHAUST_PARTICLE_LIMIT} from "../labs/world/native-player-exhaust.js";
import {exhaustProfile,smokeProfile} from "../src/player/effects/trails.js";
for(const unit of [.28,1,1.4]){
 const owner=createNativePlayerExhaust(()=> "upper");
 const advance=(x,ms,t,animate=true,id="upper")=>owner.advance({point:[x,340],id,input:{ms,mouse:true},t,unit,animate});
 assert.equal(advance(600,0,0).length,0);
 const smoke=advance(640,40*unit/.7,.05);assert(smoke.length&&smoke.every(p=>p.kind==="smoke"));
 let x=710;const fire=advance(x,40*unit/.7+70*unit/2,.07);assert(fire.some(p=>p.kind==="flame"));
 assert.equal(exhaustProfile(1.199).fire,0);assert(exhaustProfile(1.2).fire>0);assert(smokeProfile(.7).active);
 let last=fire;for(let i=0;i<100;i++){x=i%2?650:800;last=advance(x,1000+i*8,1+i*.008);}
 assert(last.length<=EXHAUST_PARTICLE_LIMIT);
 assert.equal(advance(x,2000,3,false).length,0);owner.reset();
 assert.equal(advance(700,3000,4).length,0);
 assert.equal(advance(850,3010,4.02,true,"other").length,0);
 assert.equal(owner.advance({point:null,t:4.03,id:null,input:null,unit,animate:true}).length,0);
}
const owner=createNativePlayerExhaust(()=> "upper"),floor=[[[0,0],[1000,0],[1000,600],[0,600]]];
owner.advance({point:[10,340],id:"upper",input:{ms:0,mouse:true},t:0,unit:1,animate:true});
const input={ms:10,mouse:true},p=owner.advance({point:[50,340],id:"upper",input,t:.01,unit:1,animate:true});
assert(p.length>0&&p.every(v=>v.kind==="flame"));
const later=owner.advance({point:[50,340],id:"upper",input,t:.08,unit:1,animate:true});
assert.equal(later.length,p.length);assert(later.some((v,i)=>v.cel!==p[i].cel));
assert(exhaustCommands(later,floor).every(c=>c.shape==="exhaust-cel"&&c.rect.every(Number.isInteger)&&c.clip===floor));
assert.equal(owner.advance({point:[50,340],id:"upper",input,t:1,unit:1,animate:true}).length,0);
console.log("PASS original CSS-scaled fire/smoke threshold, distance cap, lifetime, frame continuity, receiver separation, motion reduction and reset");
