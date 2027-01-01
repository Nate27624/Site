// Preserve a native touch/pen implicit leave after its matching pointerup,
// without retargeting or accepting a different pointer/type. The short bound
// also rejects delayed stale click defaults. Mouse behavior is unchanged.
const direct=t=>t==="touch"||t==="pen";
const type=e=>e.pointerType||"";
export function startViewPointer(epoch,a,e){
 return e.isTrusted===true?{epoch,a,id:e.pointerId,type:type(e),button:e.button,up:false,upAt:null,implicitLeave:false}:null;
}
function same(p,a,e){return !!p&&p.a===a&&p.id===e.pointerId&&p.type===type(e)&&e.isTrusted===true;}
export function finishViewPointer(p,epoch,a,e){
 if(!same(p,a,e)||p.epoch!==epoch||p.button!==e.button||p.up)return null;
 p.up=true;p.upAt=e.timeStamp;return p;
}
export function leaveViewPointer(p,a,e){
 if(!p||p.a!==a||a?.contains?.(e.relatedTarget))return p;
 if(p.up&&direct(p.type)&&same(p,a,e)){p.implicitLeave=true;return p;}return null;
}
export function moveViewPointer(p,a,e){
 if(!p)return null;
 // A real move after up revokes the click token; no new hit/target rules.
 if(p.up||!same(p,a,e))return null;return p;
}
export function consumeViewPointer(p,epoch,a,e,button){
 if(!p?.up||p.epoch!==epoch||p.a!==a||p.button!==button||e.isTrusted!==true)return false;
 if(direct(p.type)){
  const elapsed=e.timeStamp-p.upAt;
  return same(p,a,e)&&Number.isFinite(elapsed)&&elapsed>=0&&elapsed<=500;
 }
 return (e.pointerId===undefined||p.id===e.pointerId)&&(!e.pointerType||p.type===type(e));
}
