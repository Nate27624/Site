// Raw live preview density only. Fixture remains the exact original 255×273.
// The logical world, source commands, clip and input mapping remain unchanged.
export const LOGICAL_WIDTH=255,LOGICAL_HEIGHT=273,LIVE_CSS_SCALE=1.7,LIVE_MAX_BACKING_SCALE=2.25;
export const LIVE_MAX_WIDTH=Math.floor(LOGICAL_WIDTH*LIVE_MAX_BACKING_SCALE),
 LIVE_MAX_HEIGHT=Math.floor(LOGICAL_HEIGHT*LIVE_MAX_BACKING_SCALE);

const positive=(n,label)=>{
 if(!Number.isFinite(n)||n<=0)throw Error("Invalid preview "+label);
 return n;
};
export function previewLayout({fixture=false,viewportWidth,viewportHeight,dpr=1}={}){
 if(fixture)return {cssWidth:LOGICAL_WIDTH,cssHeight:LOGICAL_HEIGHT,backingWidth:LOGICAL_WIDTH,backingHeight:LOGICAL_HEIGHT};
 positive(viewportWidth,"viewport width");positive(viewportHeight,"viewport height");positive(dpr,"device pixel ratio");
 // Reserve room for title, caption and wrapped controls. On a tiny landscape
 // viewport prefer a small complete scene rather than cutting off the art.
 const availableWidth=Math.max(1,viewportWidth-24),availableHeight=Math.max(1,viewportHeight-160);
 const cssScale=Math.min(LIVE_CSS_SCALE,availableWidth/LOGICAL_WIDTH,availableHeight/LOGICAL_HEIGHT);
 const cssWidth=Math.max(1,Math.floor(LOGICAL_WIDTH*cssScale));
 const cssHeight=Math.max(1,Math.floor(LOGICAL_HEIGHT*cssScale));
 // Use at least CSS-scale backing at DPR below 1, but keep a cross-platform
 // 2.25x logical ceiling even on retina/4K desktop displays. No 4K backing.
 const density=Math.max(1,dpr),backingScale=Math.min(LIVE_MAX_BACKING_SCALE,cssScale*density);
 const backingWidth=Math.min(LIVE_MAX_WIDTH,Math.max(cssWidth,Math.round(LOGICAL_WIDTH*backingScale)));
 const backingHeight=Math.min(LIVE_MAX_HEIGHT,Math.max(cssHeight,Math.round(LOGICAL_HEIGHT*backingScale)));
 return {cssWidth,cssHeight,backingWidth,backingHeight};
}
export function validPreviewBacking(w,h){
 if(!Number.isSafeInteger(w)||!Number.isSafeInteger(h)||w<1||h<1||w>LIVE_MAX_WIDTH||h>LIVE_MAX_HEIGHT)return false;
 // Independent integer rounding at the two dimensions may differ by one
 // pixel. Reject arbitrary aspect stretching; small 1px tiny crops still pass.
 return Math.abs(w/LOGICAL_WIDTH-h/LOGICAL_HEIGHT)<=1/LOGICAL_WIDTH+1/LOGICAL_HEIGHT+1e-12;
}
export function pointerWorld(clientX,clientY,rect,project,width=LOGICAL_WIDTH,height=LOGICAL_HEIGHT){
 const [sx,sy,ox,oy]=project;
 if(!Number.isFinite(rect.width)||!Number.isFinite(rect.height)||rect.width<=0||rect.height<=0)throw Error("Invalid preview input rect");
 return [((clientX-rect.left)*width/rect.width-ox)/sx,((clientY-rect.top)*height/rect.height-oy)/sy];
}
export function guideCss(point,project,cssWidth,cssHeight,width=LOGICAL_WIDTH,height=LOGICAL_HEIGHT){
 const [sx,sy,ox,oy]=project;
 return [(point[0]*sx+ox)*cssWidth/width,(point[1]*sy+oy)*cssHeight/height];
}
export function samePreviewCss(a,b){return !!a&&!!b&&a.cssWidth===b.cssWidth&&a.cssHeight===b.cssHeight;}
export function samePreviewBacking(a,b){return !!a&&!!b&&a.backingWidth===b.backingWidth&&a.backingHeight===b.backingHeight;}

// CSS updates immediately, native buffer resize commits only after the drag
// settles, on the existing renderer RAF before draw. No independent RAF/timer
// when parked, no per-frame layout allocation, no context or texture rebuild.
export function createPreviewResizeController({
 initial,measure,applyCss,requestDraw,resizeBacking,canWork=()=>true,
 schedule=setTimeout,cancel=clearTimeout,settleMs=120
}){
 let measured=initial,committed=initial,pending=null,timer=null,
  cssChanges=0,backingCommits=0,settled=0,parks=0,rootObservations=0;
 function stopTimer(){if(timer!==null){cancel(timer);timer=null;}}
 function reconcileMeasurement(){
  const next=measure();
  if(!samePreviewCss(measured,next)){applyCss(next);cssChanges++;}
  const targetChanged=!samePreviewBacking(measured,next);
  measured=next;return targetChanged;
 }
 function settle(){
  timer=null;if(!canWork())return;
  // Resize events may arrive before document client size settles. Measure
  // again at the end of the quiet period, not the stale event snapshot.
  reconcileMeasurement();
  if(samePreviewBacking(measured,committed)){pending=null;return;}
  pending=measured;settled++;requestDraw();
 }
 function refresh({immediate=false}={}){
  if(!canWork())return false;
  const targetChanged=reconcileMeasurement();
  if(samePreviewBacking(measured,committed)){pending=null;stopTimer();return true;}
  if(immediate){stopTimer();pending=measured;requestDraw();return true;}
  // Cancel an outdated scheduled commit if the next event moved the target.
  if(targetChanged||(!pending&&timer===null)){pending=null;stopTimer();timer=schedule(settle,settleMs);}
  return true;
 }
 return {
  refresh,
  // Root layout/client-size changes can occur without a window resize (e.g.
  // scrollbar/viewport emulation). Do not write CSS from an RO callback;
  // use the existing settle timer, and do not postpone an existing timer.
  observe(){
   if(!canWork())return false;
   rootObservations++;
   const next=measure();
   if(samePreviewCss(measured,next)&&samePreviewBacking(measured,next))return false;
   pending=null;
   if(timer===null)timer=schedule(settle,settleMs);
   return true;
  },
  park(){stopTimer();pending=null;parks++;},
  // Recovery deliberately installs latest measured backing into the fresh
  // restored context, rather than resizing its drawing buffer twice.
  installed(layout){stopTimer();pending=null;committed=layout;measured=layout;},
  commit(){
   if(!pending||!canWork())return false;
   pending=null;
   // The layout can change between settle and RAF. This extra measurement is
   // only on a pending resize, never on an ordinary animation frame.
   reconcileMeasurement();
   if(samePreviewBacking(measured,committed))return false;
   resizeBacking(measured.backingWidth,measured.backingHeight);
   committed=measured;backingCommits++;return true;
  },
  snapshot:()=>({measured:{...measured},committed:{...committed},pending:pending?{...pending}:null,
   timerPending:timer!==null,cssChanges,backingCommits,settled,parks,rootObservations})
 };
}
