import {extraIdleRetained,idleRetainReady} from './idle-paint-policy.js';

// Scene-specific scheduling constraints, separate from the generic frame
// driver and source presentation backend. IDs describe authored behaviors,
// not browser layering or paint order.
const retainedIds=new Set(['pond-turtle','pond-frog','wall-vault','library-recess','console-shadow','crystal-cabinet','cabinet-drawer-0','cabinet-drawer-1','study-books','desk-keys','desk-keyboard-left','portrait','media-console','lounge-beanbag']);
const domeAttached=new Set(['dome-lights','dome-crown','dome-harness']);
const staticIds=new Set(['dome-crown','dome-harness','deck-underside','lounge-media-bay','lounge-wii-console','lounge-snes-console','cherry-soil','cherry-soil-apron','pond-bank-weathering','study-rug','garden-carpet','garden-table','lab-lining','lab-mat','lab-shadow','lab-drawers','lab-bin','lab-planter','gallery-print','desk-keyboard-left','portrait','lounge-books','lab-shelf']);
export function createRoomPaintPolicy({stage,lookup,motion,reduce,gardenParts,pond,library,mailbox,
 observatoryRoof,fences,getPortalAt,retainMore,isReady}){
 const {libraryIds,shelves,shelfAtRest}=library;
 return {
  frameState(){
   const editing=stage.classList.contains('layout-editing');
   const freeze=editing||reduce.matches||!motion.checked||document.hidden||document.documentElement.classList.contains('profile-static');
   return {freeze,raw:stage.dataset.foundation==='raw'&&!lookup('layered-house').hidden,ready:isReady()};
  },
  hidden(o,{raw,freeze}){
   return !raw||(o.parent?o.parent.hidden||(freeze&&o.id!=='water'):!o.enabled.checked)||
    (o.id==='water'&&!pond.startupReady())||
    (gardenParts.has(o.id)&&lookup('layered-greenhouse').hidden)||(domeAttached.has(o.id)&&lookup('layered-dome').hidden);
  },
  synchronizeEffects(o,freeze){
   if(o.id==='dome-lights'){
    const animation=freeze?'none':'realm-dome-twinkle 4s ease-in-out infinite alternate';
    if(o.c.style.animation!==animation)o.c.style.animation=animation;
   }
  },
  activating(id,age,time){
   return age<2.6||(id.startsWith('mail')&&mailbox.isAnimating(time))||
    (libraryIds.includes(id)&&time-shelves.get(id).start<2.5)||(id==='portal-return'&&time-getPortalAt()<3);
  },
  shouldSkip(o,{age,activating,time,ms}){
   const id=o.id;
   if(o.settled&&libraryIds.includes(id)&&shelfAtRest(id)&&o.lastShelfStart===shelves.get(id).start)return true;
   if(id==='mountain-screen'&&stage.dataset.loungeTv==='off'&&o.settled)return true;
   if((retainedIds.has(id)||fences[id]||staticIds.has(id)||(id==='dome-lights'&&observatoryRoof.hasCache()))&&age>2.5&&o.settled)return true;
   if(retainMore&&extraIdleRetained.has(id)&&o.settled&&idleRetainReady(id,age,activating))return true;
   return !activating&&ms+.4<o.next;
  },
  markPainted(o,{ready,age,activating,time,ms}){
   o.settled=ready&&(retainMore&&extraIdleRetained.has(o.id)?idleRetainReady(o.id,age,activating):age>2.5);
   o.painted=ms;
   if(libraryIds.includes(o.id))o.lastShelfStart=time-shelves.get(o.id).start>=2.5?shelves.get(o.id).start:null;
  },
  period(o){return o.id==='mountain-screen'&&(stage.dataset.loungeWii==='playing'||stage.wiiBootAt!=null)?1000/30:o.period;},
  firstPaintPriority(o){return o.id==='water';},
  firstPaintRank(o){return o.id==='water'?3:o.id==='dome-lights'?2:o.id==='dome-crown'?1:0;},
  canFirstPaint(o){
   if(!(fences[o.id]||o.id==='observatory-rail'||o.id==='garden-vines'))return true;
   // Do not reveal a half-textured rail during progressive startup.
   // The art-based grain and post samples need both landing sprites.
   return ['left','right'].every(side=>{
    const im=lookup('layered-stair-rail-'+side),toggle=lookup('layered-stair-rail-'+side+'-toggle');
    return !!im?.naturalWidth||!!toggle?.disabled;
   });
  },
  canMarkSceneReady(){return pond.startupReady();}
 };
}
