import assert from 'node:assert/strict';
import {clockHands} from '../labs/world/wall-clock.js';
const d=new Date(2026,11,29,3,14,25,500),[h,m,s]=clockHands(d);
assert.equal(s,25.5/60);assert.equal(m,(14+25.5/60)/60);assert(Math.abs(h-(3+14/60+25.5/3600)/12)<1e-14);
const next=clockHands(new Date(2026,11,29,3,14,26));assert(next[2]>s);
console.log('Original real local wall-clock hour minute second progression PASS');
