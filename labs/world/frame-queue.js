// The game already has one real RAF clock. UI owners may request work on
// that clock without starting a second independent animation loop.
export function createWorldFrameQueue(report=error=>globalThis.reportError?globalThis.reportError(error):console.error(error)){
 let next=1,pending=new Map(),active=null;
 return {
  request(fn){const id=next++;pending.set(id,fn);return id;},
  cancel(id){pending.delete(id);active?.delete(id);},
  flush(time){
   active=pending;pending=new Map();
   try{for(const [id,fn] of active){active.delete(id);try{fn(time);}catch(error){report(error);}}}
   finally{active=null;}
  },
  get size(){return pending.size;},
 };
}
