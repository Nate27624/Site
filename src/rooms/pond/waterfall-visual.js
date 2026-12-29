import {notifyVisualPaint} from '../../engine/render/visual-paint-signal.js';
import {canvas2D} from "../../engine/render/canvas-context.js";
import {makeWaterfallSheet,waterfallLip as lip} from './waterfall-sheet.js';
import {createWaterfallRibbonAssets} from './waterfall-ribbon-assets.js';
import {runtimeOptions} from '../../app/runtime-options.js';

// Shared authored crest painter. Coordinates are source-local (240 x 140).
// The caller owns the target, clearing and placement, so the same motion can
// be drawn in a single game canvas without another presentation surface.
export function paintWaterfallCrest(g,t,strokePath=(color,width,...points)=>{
 g.beginPath();for(let i=0;i<points.length;i+=2)g.lineTo(points[i],points[i+1]);
 g.strokeStyle=color;g.lineWidth=width;g.stroke();
}){
 const {sin,cos,PI}=Math;
 g.save();g.translate(-44,-670);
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
  strokePath('#82dfff',2.8,...a,...m,...b);
  g.globalAlpha=opacity;
  strokePath(i%3?'#a9eaf1':'#e5fdff',.65+i%3*.25,...a,...m,...b);
 }
 g.restore();
}

// Waterfall artwork owns the resized static sheet, CSS ribbons and narrow
// moving crest. The koi renderer provides the current source context.
export function createGardenCascade({getContext,setContext,getVisual,accents,path}){
 let g;
let cascadeCache;
const ribbonAssets=createWaterfallRibbonAssets({prepared:runtimeOptions.perf!=='native'});
function paintRibbonCanvas(overlay,t){
 const ribbonTiles=ribbonAssets.canvasTiles();
 const ctx=canvas2D(overlay),depth=overlay.height;
 ctx.resetTransform();ctx.clearRect(0,0,225,depth);ctx.save();
 ctx.beginPath();ctx.moveTo(6,80);ctx.lineTo(56.25,98);ctx.lineTo(112.5,119);ctx.lineTo(168.75,140);ctx.lineTo(218,160);ctx.lineTo(215,depth);ctx.lineTo(6,depth);ctx.closePath();ctx.clip();
 for(const [i,tile] of ribbonTiles.entries()){
  const duration=i===0?2.84:1.64,period=tile.height,phase=(((t+(i?.546:0))/duration)%1+1)%1*period;
  ctx.globalAlpha=i===0?.72:.86;
  for(let y=phase-period;y<depth;y+=period)ctx.drawImage(tile,0,y);
 }
 ctx.restore();ctx.save();ctx.globalCompositeOperation='destination-in';
 const fade=ctx.createLinearGradient(6,80,-6,113);fade.addColorStop(0,'#0000');fade.addColorStop(1,'#000');
 ctx.fillStyle=fade;ctx.fillRect(0,0,225,depth);ctx.restore();notifyVisualPaint(overlay);
}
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
  body.dataset.initialWaterBottom??=String(bottom);notifyVisualPaint(body);
 }
 if(overlay instanceof HTMLCanvasElement){
  paintRibbonCanvas(overlay,t);overlay.dataset.ribbonPreparation='atlas-canvas';overlay.dataset.ready='true';
 }else if(!overlay.dataset.ready){
  ribbonAssets.bindCSS(overlay);
 }
 // Bend the short surface streaks over the edge before handing them
 // off to the faster straight ribbons. Only this narrow crop is repainted.
 const crest=water.fallCrest,ctx=canvas2D(crest);
 ctx.clearRect(0,0,crest.width,crest.height);
 const prev=g;g=ctx;setContext(g);g.save();
 paintWaterfallCrest(g,t,path);
 g.restore();notifyVisualPaint(crest);g=prev;setContext(prev);
}

 return gardenCascade;
}
