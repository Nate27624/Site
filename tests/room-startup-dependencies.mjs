import assert from 'node:assert/strict';
import {createRoomPaintPolicy} from '../src/engine/animation/room-paint-policy.js';
const fields=Object.fromEntries(['left','right'].flatMap(side=>[
 ['layered-stair-rail-'+side,{naturalWidth:0}],
 ['layered-stair-rail-'+side+'-toggle',{disabled:false}]
]));
const policy=createRoomPaintPolicy({
 lookup:id=>fields[id],
 library:{libraryIds:new Set(),shelves:new Map(),shelfAtRest:()=>true},
 fences:{'study-balustrade':{},'pond-balustrade':{}}
});
const visual=id=>({id});
for(const id of ['study-balustrade','pond-balustrade','observatory-rail','garden-vines']){
 assert.equal(policy.canFirstPaint(visual(id)),false);
}
assert.equal(policy.canFirstPaint(visual('water')),true);
fields['layered-stair-rail-left'].naturalWidth=190;
assert.equal(policy.canFirstPaint(visual('observatory-rail')),false);
fields['layered-stair-rail-right'].naturalWidth=150;
assert.equal(policy.canFirstPaint(visual('observatory-rail')),true);
fields['layered-stair-rail-right'].naturalWidth=0;
fields['layered-stair-rail-right-toggle'].disabled=true;
assert.equal(policy.canFirstPaint(visual('garden-vines')),true,'Failed art can still use the authored fallback.');
assert.ok(policy.firstPaintRank(visual('water'))>policy.firstPaintRank(visual('dome-lights')));
assert.ok(policy.firstPaintRank(visual('dome-lights'))>policy.firstPaintRank(visual('dome-crown')));
console.log('Progressive priming waits for shared rail grain and prepares the dome light before its sampled crown.');
