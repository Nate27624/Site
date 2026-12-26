import assert from 'node:assert/strict';
import {planPresentationBand,captureStacking,surfaceSignature} from '../src/engine/render/presentation-planning.js';
const baseCss={opacity:'1',filter:'none',mixBlendMode:'normal',animationName:'none',clipPath:'none',maskImage:'none',transform:'none'};
globalThis.getComputedStyle=el=>({...baseCss,...el.style});
const stage={style:{transform:'none'},children:[],getBoundingClientRect:()=>({left:0,top:0,width:1344,height:756,right:1344,bottom:756})};
function make(id,z,r=[40,40,90,90]){
 const c={width:50,height:50,style:{left:'40px',top:'40px',width:'50px',height:'50px',transform:'none',zIndex:String(z)},parentElement:stage,hidden:false,className:'realm-sprite',getBoundingClientRect:()=>({left:r[0],top:r[1],right:r[2],bottom:r[3],width:r[2]-r[0],height:r[3]-r[1]})};
 stage.children.push(c);return {id,c,painted:2};
}
const a=make('a',100),b=make('b',110);
const group={kind:'same-box',members:[b,a]};
const plan=(g=group,dpr=2.5)=>planPresentationBand({stage,group:g,stacking:captureStacking(stage),dpr});
assert.deepEqual(plan().sorted.map(o=>o.id),['a','b']);
assert.equal(plan().width,50);
const outside=make('outside',120);
assert(plan());
outside.c.style.zIndex='105';outside.c.hidden=true;assert.equal(plan(),null,'hidden intermediate draw still blocks');
outside.c.style.zIndex='120';b.c.style.zIndex='100';assert.equal(plan(),null,'equal z is ambiguous');
b.c.style.zIndex='110';b.c.style.opacity='.7';assert.equal(plan(),null,'nontrivial source opacity');
delete b.c.style.opacity;
b.c.hidden=true;assert.equal(plan(),null);b.c.hidden=false;
b.c.className='changed';assert.notEqual(surfaceSignature(a.c),surfaceSignature(b.c));
assert(plan({kind:'world',members:[a,b]}));
assert.equal(plan({kind:'world',members:[a,b]},Math.PI),null);
b.c.style.transform='rotate(1deg)';assert.equal(plan({kind:'world',members:[a,b]}),null);
console.log('Ordered groups, hidden/tied stacking barriers, opacity, visibility, transform and DPR fallback passed.');
