// One interaction clock shared by room animation, kitchen and compositor.
// A moving cursor gets precedence over ambient repainting. Click reactions
// remain active; pausing a decorative repaint never changes its time base.
const clocks=new WeakMap();
export function interactionClock(stage){
 let clock=clocks.get(stage);if(clock)return clock;
 clock={move:-Infinity,action:-Infinity,kitchenAction:-Infinity};
 clocks.set(stage,clock);
 document.documentElement.addEventListener('pointermove',e=>{if(e.pointerType==='mouse')clock.move=performance.now();},{passive:true});
 for(const kind of ['pointerdown','click','keydown'])document.documentElement.addEventListener(kind,e=>{
  const now=performance.now();clock.action=now;
  const kitchen=stage.querySelector('#kitchen-sprites');
  if(kitchen){
   const r=kitchen.getBoundingClientRect();
   if((Number.isFinite(e.clientX)&&e.clientX>=r.left&&e.clientX<=r.right&&e.clientY>=r.top&&e.clientY<=r.bottom)||
      e.target?.closest?.('[aria-label*="kitchen stool"]'))clock.kitchenAction=now;
  }
 },{passive:true});
 return clock;
}
export function sceneInputPriority(stage,profile,now=performance.now()){
 if(!profile?.priority)return {moving:false,holdAmbient:false,ramping:false,holdRemaining:0,acting:false,kitchenActing:false,pondActing:false,mediaActing:false,catActing:false,interactive:false};
 const clock=interactionClock(stage);
 const elapsed=now-clock.move,menu=stage.hasAttribute('data-daily-dive-open'),hold=profile.holdMs??180,
  acting=now-clock.action<3000,releaseAt=Math.max(clock.move+hold,clock.action+3000);
 const pondActing=stage.dataset.pondFeeding==='true',mediaActing=stage.dataset.loungeWii==='playing'||stage.wiiBootAt!=null,
  catActing=!!stage.dataset.loungePet;
 return {pondActing,mediaActing,catActing,interactive:pondActing||mediaActing||catActing,moving:elapsed<180||menu,holdAmbient:now<releaseAt||menu,ramping:now>=releaseAt&&now<releaseAt+800,
  holdRemaining:Math.max(0,releaseAt-now),acting,kitchenActing:now-clock.kitchenAction<3500};
}
