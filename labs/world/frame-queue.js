// The game already has one real RAF clock. UI owners may request work on
// that clock without starting a second independent animation loop.
export function createWorldFrameQueue(report=error=>globalThis.reportError?globalThis.reportError(error):console.error(error)){
 let next=1,pending=new Map(),active=null,deadlines=new Map();
 return {
  request(fn){const id=next++;pending.set(id,fn);return id;},
  requestDeadline(fn,at){if(typeof fn!=="function"||!Number.isFinite(at))throw Error("Invalid native UI deadline");const id=next++;deadlines.set(id,{at,fn});return id;},
  cancel(id){pending.delete(id);active?.delete(id);deadlines.delete(id);},
  // Only due acceptance tasks, never the generic post-world guide queue.
  deadlineDue(time){if(deadlines.size===0)return false;for(const row of deadlines.values())if(row.at<=time)return true;return false;},
  flushDeadlines(time){const due=[...deadlines].filter(([,row])=>row.at<=time);for(const [id,row] of due){if(!deadlines.delete(id))continue;try{row.fn(time);}catch(error){report(error);}}},
  flush(time){
   active=pending;pending=new Map();
   try{for(const [id,fn] of active){active.delete(id);try{fn(time);}catch(error){report(error);}}}
   finally{active=null;}
  },
  get size(){return pending.size+deadlines.size;},
 };
}
