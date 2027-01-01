// Native mailbox painter/input owner over the single original DOM arbiter.
// Original authored motion comes only from the actual modal motionAt clock.
import {createNativeMailboxProviders,MAIL_IDS} from "./native-mailbox-provider.js";
const route="mailbox";
export function createNativeMailboxUiRoom({map,assets,slotKeys,ownerId="mailbox-ui"}){
 const providers=createNativeMailboxProviders(map,assets.glyphManifest("mailGlyphManifest")),owned=slotKeys[ownerId];
 if(!Array.isArray(owned)||owned.length!==MAIL_IDS.length||!owned.every(k=>k.startsWith("effect:")&&MAIL_IDS.includes(k.slice(7)))||new Set(owned).size!==MAIL_IDS.length)throw Error("Original four mailbox painter slots required");
 let revision=-1,state=null,slots=null;
 function advance(ctx){
  const c=ctx.clock,mailbox=ctx.ui?.state?.mailbox;
  if(c.revision<=revision||!mailbox||typeof mailbox.open!=="boolean"||!(mailbox.motionAt===null||Number.isFinite(mailbox.motionAt)))throw Error("Mailbox owner requires original UI clock/state");
  revision=c.revision;state={t:c.t,mailbox:{...mailbox}};
  slots=Object.fromEntries(owned.map(k=>{const row=providers[k.slice(7)].emit(state);return [k,Array.isArray(row)?{commands:row}:row];}));
 }
 return {
  initialize:advance,advance,snapshot(){if(!slots)throw Error("Mailbox owner not initialized");return {slots,state};},
  wantsFrame:()=>!!state&&state.mailbox.motionAt!==null&&state.t-state.mailbox.motionAt<2.4,
  hit(id,p,ctx){return id===route&&ctx.ui?.hitMailbox(p.point,p.unit)?"mailbox":null;},
  activate(id,target,p,ctx){if(id!==route||target!=="mailbox"||!ctx.ui?.hitMailbox(p.point,p.unit))return false;
   return (ctx.inputReceipt===undefined?ctx.ui.activateMailbox(p.point,p.unit,ctx.inputTimestamp??null):ctx.ui.activateMailbox(p.point,p.unit,ctx.inputTimestamp??null,ctx.inputReceipt))===true;}
 };
}
