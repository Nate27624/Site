// Temporary scene-wide droplets share one ballistic splash and a single
// cleanup timer. The menu can cancel the entire splash safely on dismissal.
export function createDailyDiveSpray({sceneSpray,reduce,viewOwner=null}){
let sprayEnd=0;
const timer=viewOwner?.timer??setTimeout,clearTimer=viewOwner?.cancel??clearTimeout;
function clearSceneSpray(){
 clearTimer(sprayEnd);sprayEnd=0;
 if(sceneSpray.firstChild)sceneSpray.replaceChildren();
}
function splashAcrossScene({x:ox,y:oy}){
 clearSceneSpray();
 if(reduce.matches)return;
 const width=innerWidth,height=innerHeight;
 const columns=width<600?4:6,rows=3;
 const pieces=document.createDocumentFragment(),random=(min,max)=>min+Math.random()*(max-min);
 const px=n=>Math.round(n)+'px',ms=n=>Math.round(n)+'ms';
 function waterspot(type,x,y){
  const el=document.createElement('i');
  el.className=type;
  el.style.setProperty('--x',(x/width*100).toFixed(2)+'%');
  el.style.setProperty('--y',(y/height*100).toFixed(2)+'%');
  pieces.append(el);
  return el.style;
 }
 // Jitter each landing point inside a different cell so the whole scene
 // gets wet without arranging the spray into a visible grid.
 for(let row=0;row<rows;row++)for(let col=0;col<columns;col++){
  const x=(col+random(.13,.87))*width/columns,y=(row+random(.13,.87))*height/rows;
  const lead=row===rows-1?0:random(0,62),flight=random(760,1140),dx=ox-x,dy=oy-y;
  const drop=waterspot('scene-drop',x,y);
  drop.setProperty('--size',px(random(5,width<600?13:21)));
  drop.setProperty('--delay',ms(lead));drop.setProperty('--flight',ms(flight));
  drop.setProperty('--dx',px(dx));drop.setProperty('--dy',px(dy));
  // Sample one continuous arc: fast launch, slower landing, no second burst.
  const lift=random(29,89);
  for(const [i,t] of [[1,.20/.72],[2,.40/.72],[3,.55/.72]]){
   const remain=(1-t)*(1-t);
   drop.setProperty('--arc-x'+i,px(dx*remain));
   drop.setProperty('--arc-y'+i,px(dy*remain-4*lift*t*(1-t)));
  }
  drop.setProperty('--tilt',Math.round(random(-37,37))+'deg');
  if((row+col)%2===0||Math.random()>.69){
   const ring=waterspot('scene-ripple',x,y);
   ring.setProperty('--ring',px(random(19,49)));ring.setProperty('--delay',ms(lead+flight*.71));
  }
 }
 sceneSpray.append(pieces);
 sprayEnd=timer(clearSceneSpray,1870);
}
return {stableView:()=>!sprayEnd&&!sceneSpray.firstChild,clear:clearSceneSpray,launch:splashAcrossScene};
}
