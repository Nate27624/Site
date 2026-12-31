import {FURNITURE_SPECS,PREPARED_FURNITURE} from './furniture-catalog.js';
import {runtimeOptions} from '../../app/runtime-options.js';
import {makePiece,joinedStair,cleanCoffeeTable} from "../../rooms/architecture/furniture-art.js";
import { assetUrl } from "../../app/asset-url.js";
import {mountKitchenFoundation} from "../../rooms/kitchen/kitchen-foundation.js";
import {mountBlossomSway} from "../../rooms/pond/blossom-sway.js";
import {mountStudyMonitorMotion} from "../../rooms/study/monitor-motion.js";
import {loadVisibleArt} from './visible-art-load.js';
export function initializeHouse(){if(!document.documentElement.classList.contains('layered-home'))return;
const $=id=>document.getElementById(id),stage=$('layered-stage'),sky=$('layered-sky'),house=$('layered-house'),rails=$('layered-rails'),dome=$('layered-dome'),greenhouse=$('layered-greenhouse'),status=$('layered-status'),select=$('layered-house-select');
const sceneAsset=name=>assetUrl(name,'42'),urls={raw:sceneAsset('layered/raw.webp'),house:sceneAsset('layered/house.webp'),previous:sceneAsset('layered/previous.webp')};let ticket=0,loadedHouse=null,domeReady=false,greenhouseReady=false,houseError=false,skyError=false,cutoutReady=false;
const furniture=FURNITURE_SPECS.filter(f=>$('layered-'+f.id)).map(f=>({...f,im:$('layered-'+f.id),toggle:$('layered-'+f.id+'-toggle'),ready:false}));
async function decode(src){const candidate=new Image();if(src===urls.raw)candidate.fetchPriority='high';candidate.src=src;await candidate.decode();if(candidate.naturalWidth!==1344||candidate.naturalHeight!==756)throw Error('Unexpected scene dimensions');return src}
const foundationLoads=new Map(['house','sky','dome','greenhouse','rails'].map(id=>[id,{attempts:0,status:'pending',lastError:null}]));
stage.foundationLoadStats=()=>Object.fromEntries([...foundationLoads].map(([id,r])=>[id,{...r}]));
function syncFoundationErrors(){const failed=[...foundationLoads].filter(([,r])=>r.status==='failed').map(([k])=>k).join(',');if(failed)stage.dataset.foundationError=failed;else delete stage.dataset.foundationError;}
async function load(im,src,isCurrent=()=>true){
 const id=im.id.replace('layered-',''),state={attempts:0,status:'pending',lastError:null};
 foundationLoads.set(id,state);
 const ok=await loadVisibleArt(im,src,{width:1344,height:756,state,isCurrent});if(ok)syncFoundationErrors();return ok;
}
function foundationFailure(id,error){
 const state=foundationLoads.get(id);if(state){state.status='failed';state.lastError=String(error?.message??error);}
 stage.dataset.foundationError=[...foundationLoads].filter(([,s])=>s.status==='failed').map(([key])=>key).join(',');
 console.error('Foundation artwork unavailable',id,error);
}
const buildBay=mountKitchenFoundation({stage,house});
// Furniture completes independently. Avoid rewriting every unchanged
// hidden/style attribute on all the other objects after each decode; the
// existing source observers otherwise wake depth/shadow and layout work.
function setHidden(el,hidden){if(el.hidden!==hidden)el.hidden=hidden;}
function setClass(el,name,on){if(el.classList.contains(name)!==on)el.classList.toggle(name,on);}
const parserRaw=runtimeOptions.prime==='parserraw';
function visibility(){
 const selected=select.value,raw=loadedHouse==='raw';
 setClass(stage,'raw-foundation',raw);
 setHidden(sky,!$('layered-sky-toggle').checked);
 // Optional: retain the parser-requested raw artwork while its decode is
 // pending instead of blanking the first view. Player/room readiness still
 // depends on the verified foundation, and errors still hide the image.
 const prepaint=parserRaw&&!houseError&&!loadedHouse&&selected==='raw'&&house.src===urls.raw;
 setHidden(house,!prepaint&&(selected==='none'||!loadedHouse||loadedHouse!==selected));
 setHidden(rails,!$('layered-rails-toggle').checked||house.hidden||raw&&furniture.some(f=>f.id.startsWith('stair-rail-')&&f.ready&&f.toggle.checked));
 const opacity=String(Number($('layered-opacity').value)/100);
 if(rails.style.opacity!==opacity)rails.style.opacity=opacity;
 const active=domeReady&&!house.hidden&&(raw||loadedHouse==='house'&&cutoutReady)&&$('layered-dome-toggle').checked;
 setClass(house,'dome-cutout',active&&!raw);
 setHidden(dome,!active);
 setHidden(greenhouse,!(greenhouseReady&&raw&&!house.hidden&&$('layered-greenhouse-toggle').checked));
 for(const f of furniture)setHidden(f.im,!(f.ready&&raw&&!house.hidden&&f.toggle.checked));
}
// Room priming can finish before a late host image starts its first paint.
// A distinct visual-completeness mark waits for the requested foundation
// pieces as well as furniture and the actual registered source paints.
stage.realmFoundationPartsReady=()=>loadedHouse==='raw'&&!houseError&&
 (!$('layered-sky-toggle').checked||!skyError&&sky.complete&&sky.naturalWidth>0)&&
 (!$('layered-dome-toggle').checked||domeReady)&&(!$('layered-greenhouse-toggle').checked||greenhouseReady);
function report(){if(houseError||skyError)return;status.textContent=select.value==='none'?'Architecture hidden':loadedHouse==='raw'?'Raw architecture · '+(greenhouseReady?'observatory and greenhouse':'observatory · greenhouse loading')+' · '+furniture.filter(f=>f.ready).length+'/'+furniture.length+' scene object layers · '+Object.keys(stage.realmDefaults||{}).length+' animated sprites':'Earlier architecture · preview'}
async function selectHouse(){const selected=select.value,t=++ticket;visibility();if(selected==='none'){report();return}try{if(!await load(house,urls[selected],()=>t===ticket))return;if(t!==ticket)return;loadedHouse=selected;stage.dataset.foundation=selected;houseError=false;visibility();buildBay();performance.mark('realm-house-ready');report()}catch(e){if(t===ticket){houseError=true;foundationFailure('house',e);status.textContent='Could not load selected house: '+e.message;visibility()}}}
for(const id of ['layered-sky-toggle','layered-rails-toggle','layered-opacity','layered-dome-toggle','layered-greenhouse-toggle'])$(id).addEventListener('input',visibility);select.addEventListener('change',selectHouse);for(const f of furniture){f.toggle.checked=true;f.toggle.addEventListener('input',visibility)}
// Explicit default on every new navigation: do not inherit a browser-restored older shell.
select.value='raw';$('layered-dome-toggle').checked=true;$('layered-greenhouse-toggle').checked=true;$('layered-rails-toggle').checked=false;selectHouse();
load(sky,sceneAsset(sky.dataset.src)).then(()=>{skyError=false;visibility()}).catch(e=>{skyError=true;foundationFailure('sky',e);$('layered-sky-toggle').checked=false;$('layered-sky-toggle').disabled=true;visibility();status.textContent='Sky artwork unavailable: '+e.message});
let railsRequested=false;function requestRails(){if(railsRequested||!$('layered-rails-toggle').checked)return;railsRequested=true;load(rails,sceneAsset(rails.dataset.src)).then(visibility).catch(e=>{foundationFailure('rails',e);$('layered-rails-toggle').disabled=true})}$('layered-rails-toggle').addEventListener('input',requestRails);
load(dome,sceneAsset(dome.dataset.src)).then(()=>{domeReady=true;visibility();report()}).catch(e=>{foundationFailure('dome',e);$('layered-dome-toggle').checked=false;$('layered-dome-toggle').disabled=true;visibility();report()});
load(greenhouse,sceneAsset(greenhouse.dataset.src)).then(()=>{greenhouseReady=true;visibility();report()}).catch(e=>{foundationFailure('greenhouse',e);$('layered-greenhouse-toggle').checked=false;$('layered-greenhouse-toggle').disabled=true;visibility();status.textContent='Greenhouse asset unavailable'});
// Paint each piece once in concept coordinates, then use its own transparent
// image for both the editor and the player's alpha hit testing.
const furnitureArt=new Image();
furnitureArt.src=assetUrl('layered/realm-concept.webp');
const artReady=furnitureArt.decode();
// Avoid synchronously encoding large painted furniture on the startup
// thread. The exact native PNG remains the fallback. Blob URLs must stay
// alive for later CSS alpha masks and the independently painted interactions.
const furnitureMode=runtimeOptions.furniture;
const bakedFurniture=furnitureMode==='baked',asyncFurniture=bakedFurniture||furnitureMode==='async';
let bakedUsed=0;
const furnitureLoads=new Map(furniture.map(f=>[f.id,{attempts:0,status:'pending',lastError:null}]));
stage.furnitureLoadStats=()=>Object.fromEntries([...furnitureLoads].map(([id,r])=>[id,{...r}]));
const furnitureURLs=new Set();
async function encodeFurniture(canvas){
 if(asyncFurniture&&canvas.toBlob){
  const blob=await new Promise(resolve=>canvas.toBlob(resolve,'image/png'));
  if(blob){const url=URL.createObjectURL(blob);furnitureURLs.add(url);return url;}
 }
 return canvas.toDataURL();
}
window.addEventListener('pagehide',event=>{
 if(!event.persisted)for(const url of furnitureURLs)URL.revokeObjectURL(url);
});
stage.dataset.furnitureEncoding=bakedFurniture?'baked-pending':asyncFurniture?'async':'native';
function furnitureReady(f){
 furnitureLoads.get(f.id).status='ready';f.ready=true;visibility();report();
 if(!stage.hasAttribute('data-furniture-ready')&&furniture.every(piece=>piece.ready)){
  if(bakedFurniture)stage.dataset.furnitureEncoding=bakedUsed===PREPARED_FURNITURE.length?'baked':'baked-fallback';
  stage.dataset.furnitureReady='true';performance.mark('realm-furniture-ready');
 }
}
async function prepareFurniture(f){
 if(bakedFurniture&&f.prepared){
  try{
   const candidate=new Image();
   candidate.src=assetUrl('layered/prepared-furniture/'+f.id+'.png');
   await candidate.decode();
   if(candidate.naturalWidth!==f.width||candidate.naturalHeight!==f.height)throw Error('Unexpected prepared dimensions');
   bakedUsed++;return candidate.src;
  }catch{ /* Preserve the authored runtime fallback. */ }
 }
 if(f.source==='concept'||f.source==='accent'){
  // The scene editor registers the shared concept atlas after this script.
  const ready=f.source==='accent'?new Promise(resolve=>{
   const start=()=>resolve(stage.accentAtlas.decode());
   if(stage.accentAtlas)start();else stage.addEventListener('accent-atlas-ready',start,{once:true});
  }):artReady;
  await ready;
  return encodeFurniture(makePiece(f,furnitureArt,stage.accentAtlas));
 }
 const candidate=new Image();candidate.src=sceneAsset(f.im.dataset.src);
 await candidate.decode();
 if(candidate.naturalWidth!==f.width||candidate.naturalHeight!==f.height)throw Error('Unexpected sprite dimensions');
 return f.source==='joined-stair'?encodeFurniture(joinedStair(candidate)):f.source==='clean-table'?encodeFurniture(cleanCoffeeTable(candidate)):candidate.src;
}
// The detached candidate has already decoded. A decoded visible IMG can
// still reject transiently (cached navigation, observer source replacement,
// or a browser decode cancellation). Verify its actual pixels and retry the
// original exact URL once, without re-encoding the baked artwork.
async function installFurniture(f){
 const status=furnitureLoads.get(f.id);status.status='preparing';
 const src=await prepareFurniture(f);
 const valid=()=>f.im.complete&&f.im.naturalWidth===f.width&&f.im.naturalHeight===f.height;
 for(let attempt=1;attempt<=2;attempt++){
  status.attempts=attempt;status.status='installing';f.im.src=src;
  let timer=null;
  try{
   await Promise.race([f.im.decode(),new Promise((_,reject)=>{timer=setTimeout(()=>reject(Error('Visible furniture decode timeout')),3000);})]);
   if(!valid())throw Error('Unexpected visible furniture dimensions');return;
  }catch(error){
   status.lastError=String(error?.message??error);
   if(valid())return;
   if(attempt===2)throw error;
   // Leave the first image hidden until it is valid; no false ready mark.
   f.im.removeAttribute('src');await new Promise(resolve=>setTimeout(resolve,0));
  }finally{if(timer!==null)clearTimeout(timer);}
 }
}
for(const f of furniture)installFurniture(f).then(()=>furnitureReady(f)).catch(err=>{
 const state=furnitureLoads.get(f.id);state.status='failed';state.lastError=String(err?.message??err);
 stage.dataset.furnitureError=[...furnitureLoads].filter(([,r])=>r.status==='failed').map(([id])=>id).join(',');
 console.error('Furniture artwork unavailable',f.id,err);f.toggle.checked=false;f.toggle.disabled=true;visibility();report();
});
let cutoutRequested=false;select.addEventListener('change',()=>{if(select.value!=='house'||cutoutRequested)return;cutoutRequested=true;decode(sceneAsset('layered/observatory-cutout.svg')).then(()=>{cutoutReady=true;visibility()}).catch(()=>{cutoutReady=false;visibility()})});
const reducedMotion=matchMedia('(prefers-reduced-motion: reduce)');
mountBlossomSway({stage,lookup:$,reducedMotion});
if($('layered-monitor-motion'))mountStudyMonitorMotion({stage,lookup:$,reducedMotion});
const pause=$('pause');if(pause&&pause.getAttribute('aria-pressed')==='false')pause.click();
}
