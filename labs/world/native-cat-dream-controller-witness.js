// Private source-only clone-boundary prerequisite. No GL/renderer entry.
// A consumer may observe identities but cannot mint a frame via its port.
const F=Object.freeze,KEY="effect:cat-dreams",KIND="native-cat-dream-source";
export const CAT_DREAM_CONTROLLER_CAP="native-cat-dream-controller-witness";
const ports=new WeakSet();
const need=(v,m)=>{if(!v)throw Error("HOLD cat dream controller: "+m);};
export const isCatDreamControllerWitness=w=>ports.has(w);
export function createCatDreamControllerWitness(){
 let bound=false,closed=false,emitted=null,latest=null,snapshot=null,revision=-1;
 function bind(){
  need(!bound&&!closed,"controller already bound");bound=true;
  function emit(f){
   need(!closed&&Object.isFrozen(f)&&Number.isSafeInteger(f.revision)&&f.revision>revision&&Number.isFinite(f.t)&&typeof f.reduced==="boolean","monotonic actual shared frame");
   revision=f.revision;latest=snapshot=null;
   const descriptor=F({kind:KIND,key:"cat-dreams",painterBand:"sofa",revision,state:F({t:f.t,still:f.reduced,petting:f.petPose?.kind==="petting"})});
   emitted=F({commands:F([descriptor])});return emitted;
  }
  function verify(f){need(!closed&&Object.isFrozen(f)&&Object.isFrozen(f.slots)&&f.revision===revision&&f.slots[KEY]===emitted&&f.t===emitted.commands[0].state.t&&f.reduced===emitted.commands[0].state.still&&(f.petPose?.kind==="petting")===emitted.commands[0].state.petting,"foreign clone/frame identity");}
  function adopt(f){verify(f);need(!latest||latest===f,"duplicate revision frame");latest=f;return f;}
  function seal(f){verify(f);need(latest&&(!snapshot||snapshot===f)&&f.slots['effect:cat']?.commands?.filter(c=>c.key==="cat").length===1,"exact controller snapshot");snapshot=f;return f;}
  function retire(){closed=true;emitted=latest=snapshot=null;}
  return F({emit,adopt,seal,retire});
 }
 const port=F({bind,ownsFrame:f=>!closed&&!!snapshot&&f===snapshot,ownsDescriptor:c=>!closed&&!!snapshot&&c===emitted?.commands[0],snapshot:()=>F({revision,admitted:!!snapshot,bound,closed})});
 ports.add(port);return port;
}
