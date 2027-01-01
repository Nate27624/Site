// Native dialog open is an attribute. Observe its incarnation during the
// lock, including a close->reopen that leaves the same final boolean. This
// optional source contract requires real MutationObserver/takeRecords;
// actual top-layer/browser ordering remains a separate qualification.
export function createModalIncarnationWatch(dialog,onMutation){
 let observer=null,changed=false,serial=0;
 const supported=()=>typeof MutationObserver==="function"&&typeof MutationObserver.prototype?.takeRecords==="function";
 function begin(){
  if(observer||!supported())return false;
  const stamp=++serial;changed=false;
  const record=rows=>{if(stamp!==serial||!observer)return;if(rows.some(r=>r.type==="attributes"&&r.attributeName==="open")){changed=true;onMutation();}};
  try{observer=new MutationObserver(record);observer.observe(dialog,{attributes:true,attributeFilter:["open"],attributeOldValue:true});}
  catch{observer?.disconnect();observer=null;return false;}
  return true;
 }
 function clean(){
  if(!observer)return false;
  try{if(observer.takeRecords().some(r=>r.type==="attributes"&&r.attributeName==="open")){changed=true;onMutation();}}catch{changed=true;onMutation();}
  return !changed;
 }
 function stop(){serial++;observer?.disconnect();observer=null;}
 return Object.freeze({supported,begin,clean,stop});
}
