import {nextPaintTime} from '../animation/paint-scheduler.js';
// Align deadlines, never change animation durations or time values.
// Coherent groups otherwise publish several times for independently
// staggered 15/20/30 Hz source updates.
export function alignBandPhase(objects,ms){
 const phase=Math.min(...objects.map(o=>o.offset));
 const saved=objects.map(o=>[o,o.offset]);
 for(const o of objects){
  o.offset=phase;o.next=Math.min(o.next,nextPaintTime(phase,o.period,ms));
 }
 return now=>{
  for(const [o,offset] of saved){
   o.offset=offset;o.next=Math.min(o.next,nextPaintTime(offset,o.period,now));
  }
 };
}
