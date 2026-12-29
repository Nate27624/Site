import assert from 'node:assert/strict';
import { painterSlots, migratedEffectBounds, paintInBox } from '../labs/world/painter-slots.js';
import { paintWaterfallCrest } from '../src/rooms/pond/waterfall-visual.js';
const map={
 layers:[['base'],['house0'],['house1'],['sofa'],['player']],
 painterBands:{base:[{plate:'base'}],pond:[],house:[{plate:'house0'},{effect:'water-crest'},{plate:'house1'}],sofa:[{plate:'sofa'},{effect:'cat-dreams'}],table:[],rails:[]},
 boxes:{'water-crest':[35,536,192,112],'cat-dreams':[440,340,48,55]},
};
assert.equal(painterSlots(map),map.painterBands);
assert.deepEqual(migratedEffectBounds(map),Object.values(map.boxes));
assert.equal(painterSlots({}).house[0].plate,'house');
assert.deepEqual(migratedEffectBounds({}),[]);
for(const mutate of [
 m=>m.painterBands.house.push({plate:'base'}),
 m=>m.painterBands.house.pop(),
 m=>m.painterBands.house.splice(1,1),
 m=>m.painterBands.house.push({effect:'cat-dreams'}),
 m=>m.boxes['water-crest'][2]=0,
 m=>m.layers.push(['unused']),
 m=>delete m.painterBands.rails,
]){
 const bad=structuredClone(map);mutate(bad);assert.throws(()=>painterSlots(bad));
}
const media=structuredClone(map);
media.media=true;media.boxes["mountain-screen"]=[239,386,55,50];
media.painterBands.house.splice(2,0,{effect:"mountain-screen"});
assert.equal(painterSlots(media),media.painterBands);
assert(migratedEffectBounds(media).includes(media.boxes["mountain-screen"]));
media.painterBands.house.splice(2,1);
assert.throws(()=>painterSlots(media));
const mail=structuredClone(map);mail.mailbox=true;mail.mailDamage=[685,630,105,78];
for(const effect of ["mailbox","mail-door","mail-flag","mail-letter"]){
 mail.boxes[effect]=[687,632,99,99];mail.painterBands.table.push({effect});
}
assert.equal(painterSlots(mail),mail.painterBands);
assert(!migratedEffectBounds(mail).some(box=>box[0]===687));
mail.painterBands.table.pop();assert.throws(()=>painterSlots(mail));
let calls=[],ctx={};
for(const method of ['save','restore','beginPath','rect','clip','translate','scale','lineTo','stroke'])
 ctx[method]=(...args)=>calls.push([method,...args]);
const frames=[];
for(const t of [0,.5,2,5]){
 let strokes=[];
 paintInBox(ctx,map.boxes['water-crest'],240,140,()=>paintWaterfallCrest(ctx,t,(color,width,...points)=>{
  assert(points.every(Number.isFinite));assert(width>0);
  assert(ctx.globalAlpha>=0&&ctx.globalAlpha<=1);
  strokes.push([color,width,ctx.globalAlpha,...points]);
 }));
 assert(strokes.length>=36&&strokes.length<=40);
 assert(calls.some(c=>c[0]==='translate'&&c[1]===-44&&c[2]===-670));
 assert.equal(calls.filter(c=>c[0]==='save').length,calls.filter(c=>c[0]==='restore').length);
 frames.push(strokes);
}
assert.notDeepEqual(frames[0],frames[1]);
assert.throws(()=>paintInBox(ctx,map.boxes['water-crest'],240,140,()=>{throw Error('paint failed')}));
assert.equal(calls.filter(c=>c[0]==='save').length,calls.filter(c=>c[0]==='restore').length);
console.log('Painter slots, exclusive source manifests, local placement and exact authored crest motion PASS');
