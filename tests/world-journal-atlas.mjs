import assert from 'node:assert/strict';
import {JOURNAL_ATLAS as a,journalCell,journalActive} from '../labs/world/journal-atlas.js';
const cells=[];
for(let k=1;k<=63;k++){
 const r=journalCell(k);assert(r[0]>=1&&r[1]>=1&&r[0]+r[2]<a.width*a.columns&&r[1]+r[3]<a.height*a.rows);
 for(const s of cells)assert(r[0]>=s[0]+s[2]||s[0]>=r[0]+r[2]||r[1]>=s[1]+s[3]||s[1]>=r[1]+r[3]);
 cells.push(r);
}
for(const k of [0,64,1.5])assert.throws(()=>journalCell(k));
assert(!journalActive(.2,100)&&journalActive(2,100)&&!journalActive(5,100));
assert(journalActive(5,.4)&&!journalActive(5,1.65)&&!journalActive(2,.4,true));
console.log('63 exact guarded journal cells; idle and click scheduling, reduced motion PASS');
