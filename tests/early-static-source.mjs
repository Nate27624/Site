import assert from 'node:assert/strict';
import {createAuthoredEffectController} from '../src/engine/render/authored-effect-controller.js';
import {registerEarlyStaticSource,skipEarlyFixedBody} from '../src/engine/render/early-static-source.js';
import {visualHitSurface,createStaticAtlasBodyView} from '../src/engine/render/static-effect-hit-surface.js';
function canvas(){
 const draws=[];
 const ctx={save(){},restore(){},resetTransform(){},clearRect(){},drawImage(...args){draws.push(args);}};
 return {width:12,height:20,draws,getContext:()=>ctx};
}
const body={width:12,height:20};
globalThis.document={createElement:()=>canvas()};
const source=canvas(),calls=[],claimed=[];
const release=registerEarlyStaticSource(source,{body,fixed:false,onClaim:(type,control)=>claimed.push([type,control])});
const c=createAuthoredEffectController({source,repaint:phase=>calls.push(phase),createCanvas:canvas,context:s=>s.getContext('2d'),notify:()=>calls.push('notify')});
assert.equal(c.phase(),'effect');assert.deepEqual(calls,[],'first body and effect not repainted during claim');
assert.equal(claimed[0][0],'split');assert.equal(claimed[0][1],c);
c.painted();assert.notEqual(visualHitSurface(source),source);
release();c.restore();
assert.deepEqual(calls,['both','notify']);assert.equal(visualHitSurface(source),source);
const fixed=canvas();let fixedClaims=0;
const releaseFixed=registerEarlyStaticSource(fixed,{body,fixed:true,onClaim:t=>{assert.equal(t,'fixed');fixedClaims++;}});
assert.equal(skipEarlyFixedBody(fixed),true);assert.equal(skipEarlyFixedBody(fixed),true);assert.equal(fixedClaims,1);
assert.equal(fixed.draws.length,0);assert.notEqual(visualHitSurface(fixed),fixed);
releaseFixed();assert.equal(fixed.draws[0][0],body);assert.equal(visualHitSurface(fixed),fixed);assert.equal(skipEarlyFixedBody(fixed),false);
const unpainted=canvas();const releasePending=registerEarlyStaticSource(unpainted,{body,fixed:false});releasePending();
assert.equal(unpainted.draws[0][0],body);
console.log('Immutable first-paint ownership skips authored bodies, keeps lazy alpha and restores pending/fixed/split sources.');

const atlas={naturalWidth:60,naturalHeight:50},view=createStaticAtlasBodyView(atlas,[6,7,12,20]);
const viewSource=canvas(),releaseView=registerEarlyStaticSource(viewSource,{body:view,fixed:true});
assert.equal(skipEarlyFixedBody(viewSource),true);assert.notEqual(visualHitSurface(viewSource),viewSource);
releaseView();assert.deepEqual(viewSource.draws[0],[atlas,6,7,12,20,0,0,12,20]);
