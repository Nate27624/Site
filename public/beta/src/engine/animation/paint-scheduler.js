// Pure scheduling policy; rendering and browser state belong to the caller.
export function assignPaintCadence(objects, compactRaster) {
const prominent=new Set(['water','orrery','star-dial','garden-glass','thruster','petals','pond-petals','lab-puppy','windmill','star-projector','napping-cat','open-journal']);
const lighting=new Set(['mountain-screen','monitor-glow','table-light','tea-light','desk-lamp','reading-lamp','pond-lamp','star-beam','library-dust']);
const distant=new Set(['west-isle','east-isle','sky-city','sakura-isle']);
const phases=new Map();
for(const o of objects){
 const slots=compactRaster
  ? o.id==='water'||o.id==='orrery'||o.id==='mountain-screen'?2
   : prominent.has(o.id)?3:lighting.has(o.id)||distant.has(o.id)?7:4
  : prominent.has(o.id)?2:o.id==='mountain-screen'?3:lighting.has(o.id)?6:o.id==='sky-city'?3:distant.has(o.id)?4:3;
 o.period=slots*1000/60;
 const phase=phases.get(slots)||0;
 o.offset=phase*1000/60;
 phases.set(slots,(phase+1)%slots);
 o.next=0;
}
}
export function createFrameBudget() {
let budget=4,healthy=0;
function adjust(delta){
 // Only background paints are deferrable. Drop quickly on misses and
 // recover gradually to avoid oscillation. Ignore suspended tabs.
 if(delta<=0||delta>250){healthy=0;budget=4;return}
 if(delta>20){healthy=0;budget=Math.max(1.5,budget-.5)}
 else if(++healthy>=12){healthy=0;budget=Math.min(5,budget+.25)}
}
 return { adjust, get value(){return budget} };
}
export function nextPaintTime(offset, period, ms) {
 return offset+(Math.floor((ms+.4-offset)/period)+1)*period;
}

// Under sustained input, prefer small visible anchor animations and let
// other dynamic room sources compete on their last paint deadline. These
// are minimum spacing constraints, not a pause of the simulation clock.
const movingAnchors=new Set(['water','mountain-screen','windmill','napping-cat','lab-core','orrery']);
export function movingAmbientPeriod(id){return id==='water'?150:movingAnchors.has(id)?240:500;}
