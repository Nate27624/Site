import {canvas2D} from "../../engine/render/canvas-context.js";
import {makeWaterfallSheet,waterfallLip as lip} from './waterfall-sheet.js';
import {paintFallRibbonTile} from './fall-ribbon-texture.js';

// Waterfall artwork owns the resized static sheet, CSS ribbons and narrow
// moving crest. The koi renderer provides the current source context.
export function createGardenCascade({getContext,setContext,getVisual,accents,path}){
 const {sin,cos,PI}=Math;let g;
let cascadeCache;
function gardenCascade(t,bottom){
 g=getContext();
 // Warp the bright strands around a curved crest, then accelerate the flow.
 if(!cascadeCache||cascadeCache.bottom!==bottom){
  cascadeCache={bottom,canvas:makeWaterfallSheet(accents,bottom)};
 }
 const water=getVisual('water');
 const body=water.fallBody,overlay=water.fallFlow;
 if(body.dataset.ready!==String(bottom)){
  const crop=water.cropFallBody,height=crop?water.fallDepth-77:water.fallDepth;
  if(body.height!==height)body.height=height;
  const ctx=canvas2D(body);ctx.clearRect(0,0,body.width,body.height);
  ctx.drawImage(cascadeCache.canvas,crop?0:33,crop?0:77);body.dataset.ready=String(bottom);
  body.dataset.waterPreparation='native';
  body.dataset.initialWaterPreparation??=body.dataset.waterPreparation;
  body.dataset.initialWaterBottom??=String(bottom);
 }
 if(!overlay.dataset.ready){
  for(const [i,layer] of [...overlay.children].entries())layer.style.backgroundImage='url('+paintFallRibbonTile(i===0).toDataURL()+')';
  overlay.dataset.ribbonPreparation='native';
  overlay.dataset.ready='true';
 }
 // Bend the short surface streaks over the edge before handing them
 // off to the faster straight ribbons. Only this narrow crop is repainted.
 const crest=water.fallCrest,ctx=canvas2D(crest);
 ctx.clearRect(0,0,crest.width,crest.height);
 const prev=g;g=ctx;setContext(g);g.save();g.translate(-44,-670);
 g.lineCap='round';g.lineJoin='round';
 for(let i=0;i<20;i++){
  const x=58+i*10.6+2.3*sin(i*2.4),edge=lip(x);
  const f=(t*.62*(.43+.046*cos(i*.9))+i*.618034)%1;
  const stroke=.075+(i%4)*.013;
  function roll(p){
   const v=Math.min(1,Math.max(0,p)),bend=Math.max(0,1-v/.62);
   return [x+18*bend*bend+sin(i+v*2.4)*.72,edge-13+14*v+31*v*v];
  }
  if(f>.98)continue;
  const a=roll(f),m=roll(f+stroke*.52),b=roll(f+stroke);
  const opacity=Math.sin(PI*f)**.8*(i%3?.35:.53);
  g.globalAlpha=opacity*.34;
  path('#82dfff',2.8,...a,...m,...b);
  g.globalAlpha=opacity;
  path(i%3?'#a9eaf1':'#e5fdff',.65+i%3*.25,...a,...m,...b);
 }
 g.restore();g=prev;setContext(prev);
}

 return gardenCascade;
}
