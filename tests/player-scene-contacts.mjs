import assert from 'node:assert/strict';
import {createSceneGeometry} from '../src/engine/scene/placement-data.js';
import {createBoxProjection} from '../src/engine/core/scene-space.js';
import {createContactQuery} from '../src/engine/scene/contact-query.js';
import {createPlayerSceneContacts} from '../src/player/depth/scene-contacts.js';

const stage=new EventTarget(),elements=new Map();
const geom=createSceneGeometry(true);
const add=(id,z=200)=>elements.set('layered-'+id,{hidden:false,style:{zIndex:String(z)}});
add('house',100);add('kitchen');
for(const [id] of geom.baseFootprints)add(id);
for(const {id} of geom.railPaths)add(id);
const lookup=id=>elements.get(id);
const service=createPlayerSceneContacts({stage,lookup});
assert.equal(service.getLayout(),service.layoutBases);
assert.equal(service.layerDepth('house'),100);
assert.equal(service.physicalLayer('sofa'),true);

function compare(footprints){
 const actual=service.contacts(),expected=createContactQuery({surfaces:geom.surfaces,footprints,rails:service.getRails(),
   isPhysical:id=>!lookup('layered-'+id)?.hidden&&Number(lookup('layered-'+id)?.style.zIndex)>100});
 for(let y=160;y<740;y+=21)for(let x=40;x<1300;x+=23){
  assert.equal(actual.blocked(x,y),expected.blocked(x,y));
  assert.equal(actual.receiver(x,y),expected.receiver(x,y));
  assert.deepEqual(actual.projection(x,y),expected.projection(x,y));
 }
}
compare(geom.baseFootprints);
lookup('layered-sofa').hidden=true;
assert.equal(service.physicalLayer('sofa'),false);
compare(geom.baseFootprints);
lookup('layered-sofa').hidden=false;
const base=service.layoutBases;
const layout={...base,sofa:[base.sofa[0]+18,base.sofa[1]-2,base.sofa[2],base.sofa[3]],rotations:{sofa:3}};
const event=new Event('layered-layout-change');Object.defineProperty(event,'detail',{value:layout});stage.dispatchEvent(event);
assert.equal(service.getLayout(),layout);
const projected=geom.baseFootprints.map(([id,p,front,z])=>{
 const b=base[id],q=layout[id];if(!b||!q)return [id,p,front,z];
 const {sy,project}=createBoxProjection(b,q,layout.rotations?.[id]||0),points=p.map(project);
 return [id,points,Math.max(...points.map(v=>v[1]))+(front-Math.max(...p.map(v=>v[1])))*sy,z];
});
compare(projected);
lookup('layered-sofa').style.zIndex='90';
assert.equal(service.physicalLayer('sofa'),false);
compare(projected);
console.log('Player contact service preserves authored snapshots, immediate visibility and edited layout projection.');
