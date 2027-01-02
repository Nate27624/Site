// Optional original library integration. The world runtime owns the single
// clock, input transaction, painter order and backend. Nothing here renders
// to a secondary Canvas or changes the default scoped renderer.
import {createGpuLibrarySystem,LIBRARY_IDS,LIBRARY_REQUIRES,LIBRARY_TEXTURE_SIZES} from "./gpu-library-provider.js";
import {parseNativeClipPath} from "./native-shelf-clip.js";
import {compoundContains} from "./gpu-native-stencil-scopes.js";
import {spriteHit} from "./sprite-hit.js";
const freeze=Object.freeze,check=(ok,why)=>{if(!ok)throw Error(why);};
// Warm scope includes the original bay/journal/lectern plus narrow walking
// approach at its base, not the unsupported telescope itself.
export const NATIVE_LIBRARY_REGION=freeze([535,200,639,355]);
export const nativeLibraryPoint=p=>!!p&&p[0]>=NATIVE_LIBRARY_REGION[0]&&p[1]>=NATIVE_LIBRARY_REGION[1]&&p[0]<=NATIVE_LIBRARY_REGION[2]&&p[1]<=NATIVE_LIBRARY_REGION[3];
export const NATIVE_LIBRARY_ROUTES=freeze(["journal","shelves"]);
export const NATIVE_LIBRARY_LIMITS=freeze({"observatory-library":208,"library-east":208,"open-journal":16});
export {LIBRARY_IDS,LIBRARY_REQUIRES};
export function createNativeLibraryRoom({map,assets,slotKeys},bridge,{onlySelectedControllers=false,deferLibraryPaint=false}={}){
 const paths=new Map();
 const pathHit=(d,x,y)=>{let scope=paths.get(d);if(!scope){scope={paths:[{op:"intersect",rule:"nonzero",segments:parseNativeClipPath(d)}]};paths.set(d,scope);}return compoundContains(scope,[x,y]);};
 for(const [id,size] of Object.entries(LIBRARY_TEXTURE_SIZES))check(JSON.stringify(assets.textureSizes[id])===JSON.stringify(size),"Original library texture dimensions changed "+id);
 const scopeMask=assets.bytes("scopeHit");check(scopeMask instanceof Uint8Array,"Missing original telescope hit exclusion");
 const library=createGpuLibrarySystem(map,{pathHit,onlySelectedControllers,deferLibraryPaint});
 let frame=null,last=-1,pointer=[-1,-1],events=0,target=null,actionAt=null,advances=0;
 check(!bridge.pointer,"Duplicate original library owner");
 bridge.pointer=(x,y)=>{pointer=[x,y];library.pointer(x,y);};
 function hit(route,p){
  if(!NATIVE_LIBRARY_ROUTES.includes(route)||!nativeLibraryPoint(p.point)||!bridge.allowed?.(p))return null;
  // Original pointerdown precedence: telescope before orrery before journal
  // before shelves. Telescope is held in this scope; it must still block
  // a journal/shelf action. The shared runtime routes the enabled orrery,
  // desks, seats, kitchen, cat and mailbox ahead of these two routes.
  if(spriteHit(scopeMask,[158,203],map.boxes["brass-scope"],p.point,p.unit))return null;
  const id=library.hit(...p.point,p.unit);
  return route==="journal"&&id==="open-journal"||route==="shelves"&&LIBRARY_IDS.includes(id)&&id!=="open-journal"?id:null;
 }
 function activate(route,id,p,ctx){
  if(id!==hit(route,p))return false;
  const c=ctx.clock,ok=library.action(id,c.t,c.reduced);
  if(ok){events++;target=id;actionAt=c.t;}return ok;
 }
 function advance({clock:c}){
  check(c.revision>last,"Duplicate original library frame");last=c.revision;
  if(deferLibraryPaint)library.advanceState(c.revision,c.t,c.wallMs,c.reduced);
  else{frame=library.advance(c.revision,c.t,c.wallMs,c.reduced);check(frame.complete,"Missing original library painter");}
  advances++;
 }
 function snapshot(){
  if(deferLibraryPaint)frame=library.recordCurrent();
  check(frame&&frame.revision===last,"Missing original library frame");
  const slots={};
  for(const key of slotKeys.library){const id=key.slice(7),b=frame.batches.find(v=>v.id===id);check(b&&b.commands.length<=NATIVE_LIBRARY_LIMITS[id],"Original library slot unavailable "+key);const r=library.providers[id].emit({library:frame});slots[key]=Array.isArray(r)?{commands:r}:r;}
  return {slots,state:{revision:last,advances,pointer:pointer.slice(),events,target,actionAt,shelfState:structuredClone(frame.shelfState),journalActive:frame.state.journalActive,journalAge:frame.state.journalAge,liveShelves:[...frame.state.liveShelves]}};
 }
 return {initialize:advance,advance,snapshot,hit,activate,wantsFrame:frame=>!frame.reduced,dispose(){bridge.pointer=null;}};
}
