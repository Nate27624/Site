import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {assignPaintCadence} from '../src/engine/animation/paint-scheduler.js';
import {workshopEffectRegions} from '../src/rooms/workshop/workshop-effect-bounds.js';
import {RACK_BOX,RACK_HIT_SIZE,RACK_PERIOD,RACK_OFFSET,rackLightSource,rackRegions,rackFrontHit,createServerRackMotion} from '../labs/world/server-rack-motion.js';
const native=readFileSync(new URL('../src/rooms/workshop/workshop.js',import.meta.url),'utf8');
const start=native.indexOf('effect:(t,a)=>{',native.indexOf("labPart('server-rack'"));
const end=native.indexOf('}},c=>{',start);
assert.ok(start>=0&&end>start);
const reference=halo=>Function('halo','const {sin,cos}=Math;return '+native.slice(start+7,end+1))(halo);
for(let i=0;i<64;i++)for(const age of [0,.5,2.6,999]){
 const expected=[],actual=[];reference((...a)=>expected.push(a))(i/10,age);rackLightSource(i/10,age,(...a)=>actual.push(a));assert.deepEqual(actual,expected);
}
assert.deepEqual(rackRegions(),workshopEffectRegions('server-rack',1,98,126));
const ids="windmill,dome-lights,dome-crown,dome-harness,deck-underside,observatory-rail,star-dial,orrery,star-beam,star-projector,pond-lamp,portal-return,library-arch,library-recess,library-ivy,library-vine,reading-lamp,observatory-library,library-east,lectern,open-journal,library-dust,brass-scope,garden-glass,garden-lamps,tomato-bed,herb-bed,garden-vines,study-lamp,desk-lamp,desk-keys,study-books,desk-mug,wall-vault,crystal-cabinet,cabinet-drawer-0,cabinet-drawer-1,cabinet-globe,pond-balustrade,stair-lamp,study-balustrade,balcony-light,pond-frog,study-palm,west-isle,sky-city,east-isle,sakura-isle,sun-banner,gallery-print,hanging-pot,desk-keyboard-left,console-shadow,media-console,lounge-media-bay,lounge-wii-console,lounge-snes-console,mountain-screen,lounge-beanbag,napping-cat,cat-dreams,lab-lining,lab-mat,server-rack".split(',').map(id=>({id}));
assert.equal(ids.length,64);assignPaintCadence(ids,true);assert.equal(ids.at(-1).period,RACK_PERIOD);assert.equal(ids.at(-1).offset,RACK_OFFSET);
const cfg={native:'465a3e0416a4e32a55339a77a1b290f27d6ffcc1',box:RACK_BOX,z:930,order:146,period:RACK_PERIOD,offset:RACK_OFFSET,hitSize:RACK_HIT_SIZE};
const mask=new Uint8Array(99*127).fill(1);mask[(550-541)*99+809-715]=0;
assert.equal(rackFrontHit(mask,[809.99,550.99]),false);assert.equal(rackFrontHit(mask,[813,667]),true);assert.equal(rackFrontHit(mask,[813.000001,667]),false);assert.equal(rackFrontHit(mask,[760,650],true),false);assert.equal(rackFrontHit(mask,[760,600],true),true);
let allocations=0;function factory(w,h){allocations++;return {width:w,height:h,getContext:()=>({globalAlpha:1,save(){},restore(){},resetTransform(){},setTransform(){},translate(){},clearRect(){},createRadialGradient(){return {addColorStop(){}}},fillRect(){}})}}
const motion=createServerRackMotion(cfg,mask,{factory});
assert.equal(allocations,0);assert.equal(motion.update(0,0,false).length,12);assert.equal(motion.update(.016,16,false).length,0);assert.equal(motion.update(.034,34,false).length,12);
assert.equal(motion.snapshot().paints,2);assert.equal(motion.update(.034,34,false).length,0);
assert.equal(motion.activate([760,600],.04,false,false),true);assert.equal(motion.activate([760,650],.04,false,true),false);assert.equal(motion.activate([760,600],.04,true,false),false);
assert.equal(motion.update(.05,50,false).length,12);assert.ok(Math.abs(motion.snapshot().pose.age-.01)<1e-12);assert.equal(motion.snapshot().serial,1);
const p=motion.snapshot().paints;let submits=0;assert.equal(motion.paint({drawImage(){submits++}}),1);assert.equal(motion.paint({drawImage(){submits++}}),1);assert.equal(motion.snapshot().paints,p);assert.equal(submits,2);
const pose=motion.snapshot().pose;motion.update(.051,51,true);motion.update(1,1000,true);assert.deepEqual(motion.snapshot().pose,pose);
motion.release();assert.equal(motion.snapshot().scratchPixels,0);assert.equal(allocations,1);assert.equal(motion.paint({drawImage(){throw Error('hidden draw')}}),0);
assert.equal(motion.update(1,1000,true).length,12);assert.deepEqual(motion.snapshot().pose,pose);assert.equal(allocations,2);
motion.update(2,2000,false);assert.deepEqual(motion.snapshot().pose,pose);motion.update(2.05,2050,false);assert.ok(Math.abs(motion.snapshot().pose.time-pose.time-.05)<1e-12);
console.log('rack literal native callback, phase/support, click gating, lifecycle, reduced freeze/resume PASS; raw browser RGBA and physical performance remain separate');
