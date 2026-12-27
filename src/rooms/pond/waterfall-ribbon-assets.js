import {assetUrl} from '../../app/asset-url.js';
import {paintFallRibbonTile} from './fall-ribbon-texture.js';

// The two procedural patterns were baked offline with zero RGBA pixel
// difference. They retain the original sizes, movement and CSS repeat.
// Fetch once during room setup, not by encoding canvases on first paint.
const preparedTiles=Object.freeze([
 {name:'layered/prepared-waterfall/waterfall-veil.png',width:225,height:186,veil:true},
 {name:'layered/prepared-waterfall/waterfall-streaks.png',width:225,height:142,veil:false}
]);
export function createWaterfallRibbonAssets({prepared=true,makeImage=()=>new Image(),makeTile=paintFallRibbonTile}={}){
 let cssOverlay=null;
 const assigned=new WeakMap();
 const entries=preparedTiles.map(spec=>({...spec,state:prepared?'loading':'native',url:prepared?assetUrl(spec.name):null,image:null,tile:null,data:null}));
 function fallbackTile(entry){return entry.tile??=makeTile(entry.veil);}
 function cssUrl(entry){
  if(prepared&&entry.state!=='failed')return entry.url;
  return entry.data??=fallbackTile(entry).toDataURL('image/png');
 }
 function bindCSS(overlay){
  cssOverlay=overlay;
  for(const [i,layer] of [...overlay.children].entries()){
   const entry=entries[i];if(!entry)continue;
   const url=cssUrl(entry);
   if(assigned.get(layer)!==url){layer.style.backgroundImage='url("'+url+'")';assigned.set(layer,url);}
  }
  const failed=entries.some(e=>e.state==='failed');
  const ready=entries.every(e=>e.state!=='loading');
  overlay.dataset.ribbonPreparation=prepared?(failed?'native-fallback':'prepared-png'):'native';
  if(ready)overlay.dataset.ready='true';else delete overlay.dataset.ready;
 }
 function updateCSS(){if(cssOverlay?.isConnected)bindCSS(cssOverlay);}
 if(prepared)for(const entry of entries){
  const img=entry.image=makeImage();img.decoding='async';
  img.addEventListener('load',()=>{
   entry.state=img.naturalWidth===entry.width&&img.naturalHeight===entry.height?'ready':'failed';
   updateCSS();
  },{once:true});
  img.addEventListener('error',()=>{entry.state='failed';updateCSS();},{once:true});
  img.src=entry.url;
 }
 return {
  bindCSS,
  // The older direct-canvas lab can consume the same prepared image.
  // While a request is pending, the original cheap procedural painter
  // remains available without synchronous PNG encoding.
  canvasTiles:()=>entries.map(entry=>entry.state==='ready'?entry.image:fallbackTile(entry))
 };
}
