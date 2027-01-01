// One original DOM island bound to the actual native pointer owner. No scene
// copies, RAF, or player state. Runtime owns wake/flush/presentation lifecycle.
import {mountNativeWorldUi} from "./native-ui-bridge.js";
const ids=["mailbox","mail-door","mail-post","mail-garden"];
export function createNativeUiRuntimePort({map,assets,pointer,context,wake,stateChanged,handlePointer,resolveAsset,report=()=>{},onOpenRequest=()=>{},observeInput=null,eventProfile=null,doc=globalThis.document,mount=mountNativeWorldUi}){
 const port=pointer?.uiPort;
 if(!port||!port.heading||!["release","close","resume","avatarPresented"].every(k=>typeof port[k]==="function"))throw Error("Native UI requires the shared pointer owner port");
 if(typeof resolveAsset!=="function"||!doc)throw Error("Native UI requires source asset resolver/document");
 const masks=Object.fromEntries(ids.map(id=>[id,assets.bytes(id+"Hit")]));
 let disposed=false,lastMouse=null,view=context().view,ui=null;
 function changed(){if(!disposed)stateChanged();}
 function geometry(){return {left:view.left,top:view.top,unit:view.unit};}
 function resume(x,y){
  if(disposed)return;
  lastMouse={x,y};const c=context(),v=c.view;
  port.resume([(x-v.left)/v.unit,(y-v.top)/v.unit],c);changed();
 }
 function reportUi(e){
  if(disposed)return;
  if(e.type==="uiFrameError")throw Error(e.error);
  if(e.type==="closed"){port.close(e.kind,context());changed();}
  report(e);
 }
 ui=mount({map,masks,heading:port.heading,clock:()=>context().clock.t,
  reduce:{get matches(){return context().clock.reduced;}},
  location:()=>lastMouse,move:e=>handlePointer(e),resume,geometry,resolveAsset,report:reportUi,
  releaseWorldInput:kind=>{if(disposed)return;if(kind==="mailbox")lastMouse=null;port.release(kind,context());changed();},
  onOpenRequest,wake,observeInput,eventProfile});
 if(!ui)throw Error("Original UI mount failed");
 return Object.freeze({
  blocked:()=>!disposed&&ui.blocked(),
  state:()=>ui.snapshot(),
  hitMailbox(p,u){return !disposed&&ui.hitMailbox(p,u);},
  activateMailbox(p,u,timestamp,receipt){return !disposed&&(eventProfile?ui.action(p,u,timestamp,receipt):ui.action(p,u,timestamp));},
  needsFrame:()=>!disposed&&ui.needsFrame(),
  flush(ms){if(!disposed&&!doc.hidden)ui.flush(ms);},
  notePointer(e){
   if(disposed)return;
   if(e.type==="pointerleave"||e.type==="pointercancel"||e.pointerType!=="mouse"){
    lastMouse=null;ui.setAvatarPresented(false);return;
   }
   lastMouse={x:e.clientX,y:e.clientY};
  },
  resize(next){
   if(disposed)return;
   const changedGeometry=["left","top","unit","w","h","width","height"].some(k=>next[k]!==view[k]);
   view=next;if(changedGeometry)ui.resize();
  },
  afterSubmit(frame,{currentPointer=true}={}){
   if(disposed)return;
   // This runs only after backend.draw === true on this exact immutable frame.
   // Never infer a presented pointer from decoded art, RAF, or prior positions.
   ui.setAvatarPresented(!doc.hidden&&currentPointer&&!!lastMouse&&!ui.blocked()&&port.avatarPresented(frame)===true);
  },
  park(){if(!disposed){if(eventProfile)ui.cancelEventProfile?.();ui.setAvatarPresented(false);}},
  dispose(){if(disposed)return;disposed=true;ui.dispose();}
 });
}
