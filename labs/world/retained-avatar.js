// Final-pixel retention is an optional damage-plan decision, not a painter.
// The world still owns one canvas, one frame queue and all actor state.
// Existing source masks are immutable; the caller supplies mask lifecycle and
// animation/exclusion keys and complete device-space supports.
export const AVATAR_DAMAGE_GUARD_PX=3;

// This is exactly the world clip math, including its rounding order and +2.
export function damageDeviceRect([x,y,w,h],{left,top,unit,sx,sy}){
 return [Math.floor((left+x*unit)*sx),Math.floor((top+y*unit)*sy),
  Math.ceil(w*unit*sx)+2,Math.ceil(h*unit*sy)+2];
}
const values=(a,b,keys)=>keys.every(k=>a[k]===b[k]);
const sameShadow=(a,b)=>a===b||!!(a&&b&&values(a,b,["x","y","dist","edge","id"]));
export function sameAvatarVisual(a,b){
 return !!(a&&b&&typeof a.paintKey==="string"&&a.paintKey===b.paintKey&&
  a.point[0]===b.point[0]&&a.point[1]===b.point[1]&&
  a.band===b.band&&a.depthEpoch===b.depthEpoch&&a.depthEnabled===b.depthEnabled&&
  a.skipDesk===b.skipDesk&&a.skipBag===b.skipBag&&sameShadow(a.shadow,b.shadow)&&
  values(a.view,b.view,["left","top","unit","sx","sy"]));
}
function near(a,b,pad=AVATAR_DAMAGE_GUARD_PX){
 // Touching edges also reject retention. Device rectangles already include
 // their +2 clip/texture padding; the extra guard is deliberately conservative.
 return a[0]-pad<=b[0]+b[2]&&a[0]+a[2]+pad>=b[0]&&
  a[1]-pad<=b[1]+b[3]&&a[1]+a[3]+pad>=b[1];
}
export function createAvatarRetention(){
 let last=null,result=null;
 return {
  matches(next){return sameAvatarVisual(last,next);},
  canKeep(next,backgroundDamage,avatarDamage,depthScratch=null){
   if(!sameAvatarVisual(last,next)||!avatarDamage.length)return false;
   const supports=avatarDamage.map(r=>damageDeviceRect(r,next.view));
   // Alpha scratch placement uses a separately rounded backing affine and
   // may reach a pixel beyond a world rectangle. Include its actual box.
   if(depthScratch)supports.push(depthScratch);
   for(const dirty of backgroundDamage){
    const r=damageDeviceRect(dirty,next.view);
    if(supports.some(s=>near(s,r)))return false;
   }
   return true;
  },
  previousResult(){return result;},
  remember(next,painted){
   if(!next||!painted){last=result=null;return;}
   last={...next,point:next.point.slice(),view:{...next.view},shadow:next.shadow?{...next.shadow}:null};
   result={masked:!!painted.masked,locator:painted.locator??null};
  },
  reset(){last=result=null;}
 };
}
