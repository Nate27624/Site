// Additive source-native adapter for exact c75 pond provider.
// No new state machine, generated artwork, Canvas bridge or runtime upload.
import {createPondGpuState} from './pond-gpu.js';
export const POND_NATIVE_SURFACE_REQUIREMENTS=Object.freeze([
 'native-water-intersect-subtract-clip','native-compound-stroke-union',
 'native-ellipse-fill-stroke','native-affine-clipped-sprite','native-destination-sprite-shadow'
]);
const BOXES=Object.freeze({
 'pond-surface':[59.984375,532,375.984375,103.984375],
 'pond-flight':[11.984375,484,447.984375,271.984375],
 'frog-hit':[421,581.984375,25,22],'turtle-hit':[111,487,34.984375,23.984375]
});
const eq=(a,b)=>JSON.stringify(a)===JSON.stringify(b);
const project=([a,b,c,d,e,f],x,y)=>[a*x+c*y+e,b*x+d*y+f];
function quad(matrix,[x,y,w,h]){
 const q=[];for(const [u,v] of [[x,y],[x+w,y],[x,y+h],[x+w,y+h]])q.push(...project(matrix,u,v));return q;
}
function assertNativeMap(map){
 for(const [k,v] of Object.entries(BOXES))if(!eq(map.boxes[k],v))throw Error('Unexpected native pond box '+k);
 const band=map.painterBands?.pond;
 if(!eq(band,[{plate:'pond-0'},{effect:'pond-surface'},{effect:'pond-flight'},{plate:'pond-1'}]))throw Error('Unexpected native pond painter order');
 if(!map.koiCompact?.orange?.entries||!map.koiCompact?.blue?.entries)throw Error('Missing original koi atlas cells');
}
// The native throw source starts from a valid water point y-9, target
// stays in actual water polygon; upward flight arch max15 source units.
// Even after stroke/AA guard, all authored flight art remains within
// [15,605,575,945] source-local canvas. Verify each padded draw before
// removing ineffectual flight rectangle clip. Never apply to surface.
function shape(c,rect,color,stroke){
 const [x,y,w,h]=rect,m=c.matrix,margin=stroke/2+1,padded=[x-margin,y-margin,w+2*margin,h+2*margin],q=quad(m,padded);
 const [l,t,W,H]=c.clip.rect;
 if(c.clip.intersection.length||c.clip.subtract.length||q.some((v,i)=>!Number.isFinite(v)||v<(i%2?t:l)-1e-8||v>(i%2?t+H:l+W)+1e-8))throw Error('Flight support escapes exact source clip');
 return {kind:'shape',shape:c.kind==='native-ellipse'?'ellipse':'rect',rect,matrix:m.slice(),quad:q,radius:0,stroke,color,alpha:c.style.alpha,gradient:null,clip:null};
}
export function pondFlightShapeCommands(commands){
 const out=[];
 for(const c of commands){
  if(!c.clip||!eq(c.clip.rect,BOXES['pond-flight'])||c.style.alpha!==1)throw Error('Unexpected native flight clip/style');
  if(c.kind==='native-ellipse'){
   const rect=[c.x-c.rx,c.y-c.ry,2*c.rx,2*c.ry];
   if(c.style.fill)out.push(shape(c,rect,c.style.fill,0));
   if(c.style.stroke)out.push(shape(c,rect,c.style.stroke,c.style.width));
  }else if(c.kind==='native-rect')out.push(shape(c,c.rect,c.style.fill,0));
  else throw Error('Unsupported native flight command '+c.kind);
 }
 return out;
}
// Actual c75 source provider already emits original full surface IR. Do
// not pretend raw shape/sprite/mesh backend can consume that richer IR.
// No partial visible pond: complete feature capability gate required.
export function createPondNativeProvider(map,mask,bankBox){
 assertNativeMap(map);if(mask.length!==49392||!eq(bankBox,[61,65,441,112]))throw Error('Unexpected native pond water mask extent');
 const state=createPondGpuState(map,mask,bankBox);
 let latest=null,last=null;
 function advanceState(input){const s=state.advanceState(input);if(!s)latest=last=null;return s;}
 function captureCurrent(){
  const s=state.captureCurrent();
  if(!s){latest=last=null;return null}
  if(s===last)return latest;
  last=s;latest=Object.freeze({surface:s.surface,flight:pondFlightShapeCommands(s.flight),actors:s.actors,poses:s.poses,time:s.time,reduced:s.reduced});
  return latest;
 }
 return {
  ownerAt:state.ownerAt,activateOwned:state.activateOwned,activateAccessible:state.activateAccessible,snapshot:state.snapshot,
  advanceState,captureCurrent,
  update(input){return advanceState(input)?captureCurrent():null;},
  orderedSlots({capabilities,compileSurface}){
   if(!latest)throw Error('Pond provider not ready');
   if(!(capabilities instanceof Set)||POND_NATIVE_SURFACE_REQUIREMENTS.some(x=>!capabilities.has(x))||typeof compileSurface!=='function')throw Error('HOLD complete native pond surface renderer unavailable');
   const compiled=compileSurface(latest.surface);
   if(!Array.isArray(compiled)||!compiled.length)throw Error('HOLD native pond surface compiler returned no commands');
   // Slots are separate: pond-0 → full clipped surface → airborne food → pond-1.
   // Frog/turtle remain in independent table/house slots, not silently included.
   return {'pond-surface':compiled,'pond-flight':latest.flight};
  }
 };
}
