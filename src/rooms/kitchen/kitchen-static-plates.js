import {requestSceneFrame} from '../../engine/animation/frame-dispatcher.js';
import {onVisualPaint} from '../../engine/render/visual-paint-signal.js';
import {runtimeOptions} from '../../app/runtime-options.js';
import {sceneV2Profile} from '../../engine/render/scene-v2/profile.js';
import {physicalPlateBounds} from '../../engine/render/plate-grid.js';

// Fixed contiguous painter runs inside the same native kitchen stacking
// context. No moving source crosses a plate, no per-frame copy, no new
// opacity/transform animation. Any future source edit restores its run.
const groups=[
 ['legacy-backing','roof-trees','rear-fence','solar-hut','solar-roof','solar-panel','beacon-tower'],
 ['roof-fence','dish-base'],
 ['left-trailing-ivy','left-wisteria-crown'],
 ['ledge-garden','ledge-flowers'],
 ['right-ivy','right-wisteria-crown'],
 ['clock-left-weight','clock-right-weight']
];
const numericZ=s=>s.zIndex==='auto'?0:Number(s.zIndex);
const axis=s=>['rotate','translate','scale'].every(k=>!s[k]||s[k]==='none'||(k==='rotate'&&parseFloat(s[k])===0)||(k==='translate'&&s[k].split(' ').every(v=>parseFloat(v)===0))||(k==='scale'&&s[k].split(' ').every(v=>parseFloat(v)===1)))&&(!s.transform||s.transform==='none'||new globalThis.DOMMatrixReadOnly(s.transform).isIdentity);
const key=el=>['left','top','width','height','zIndex','transform','transformOrigin','opacity','filter','display','rotate','scale','translate','clipPath','maskImage','imageRendering'].map(k=>el.style[k]).join('|')+'|'+(el.currentSrc??'')+'|'+el.width+'|'+el.height+'|'+el.hidden;
export function installKitchenStaticPlates(stage,rig){
 const root=rig.root,active=new Map(),retired=new Map(),ownership=new Map(),outsideKeys=new WeakMap(),candidates=groups.map((ids,i)=>({ids,i,failed:null}));
 let queued=false,suspended=false,lastInput=-Infinity,installed=0,sourceDraws=0,paintPixels=0;
 const eligible=()=>stage.dataset.sceneV2==='native-fallback'&&!!stage.sceneV2Stats?.().failure&&stage.dataset.scenePainted==='true'&&stage.dataset.kitchenPresentation==='settled'&&!stage.classList.contains('layout-editing')&&!root.hidden&&!document.hidden;
 const update=()=>{root.dataset.staticPlateMembers=String([...active.values()].reduce((n,p)=>n+p.sources.length,0));root.dataset.staticPlateCount=String(active.size);};
 function restore(i,reason=null){
  const p=active.get(i);if(!p)return;
  active.delete(i);for(const s of p.sources){ownership.delete(s.el);if(s.visibility)s.el.style.visibility=s.visibility;else s.el.style.removeProperty('visibility');}
  p.plate.remove();p.plate.width=p.plate.height=0;
  if(reason){retired.set(i,reason);candidates[i].failed=reason;}update();
 }
 function restoreAll(reason=null){for(const i of [...active.keys()])restore(i,reason);}
 const queue=()=>{if(!queued&&!suspended){queued=true;requestSceneFrame(frame);}};
 const named=id=>id==='legacy-backing'?rig.base:rig.byId.get(id)?.sprite;
 function install(candidate){
  const els=candidate.ids.map(named);if(els.some(e=>!e||e.parentElement!==root||e.hidden))return false;
  const rootStyle=getComputedStyle(root),parent=root.getBoundingClientRect();if(!axis(rootStyle)||rootStyle.filter!=='none'||rootStyle.opacity!=='1')return false;
  const sorted=[...root.children].map((el,i)=>({el,i,style:getComputedStyle(el)})).filter(x=>!x.el.hidden&&x.style.display!=='none'&&!ownership.has(x.el)).sort((a,b)=>numericZ(a.style)-numericZ(b.style)||a.i-b.i);
  const indices=els.map(el=>sorted.findIndex(x=>x.el===el));
  if(indices.some((n,i)=>n<0||i&&n!==indices[0]+i))return false;
  for(const x of sorted)outsideKeys.set(x.el,x.el.style.zIndex+'|'+x.el.style.display);
  const sources=els.map(el=>{
   const style=getComputedStyle(el),r=el.getBoundingClientRect(),w=el.tagName==='IMG'?el.naturalWidth:el.width,h=el.tagName==='IMG'?el.naturalHeight:el.height;
   if(!(w>0&&h>0&&r.width>0&&r.height>0)||!axis(style)||style.opacity!=='1'||style.animationName!=='none'||style.clipPath!=='none'||style.maskImage!=='none'||style.filter!=='none'||style.mixBlendMode!=='normal'||style.objectFit&&style.objectFit!=='fill')return null;
   return {el,z:numericZ(style),rect:[Math.round(r.left),Math.round(r.top),Math.round(r.right),Math.round(r.bottom)],visibility:el.style.visibility,key:key(el),smoothing:style.imageRendering!=='pixelated'};
  });
  if(sources.some(s=>!s))return false;
  const raw=[Math.min(...sources.map(s=>s.rect[0])),Math.min(...sources.map(s=>s.rect[1])),Math.max(...sources.map(s=>s.rect[2])),Math.max(...sources.map(s=>s.rect[3]))],dpr=devicePixelRatio;
  const [x,y,r,b]=sceneV2Profile(runtimeOptions.batch)?.staticPixelAligned?physicalPlateBounds(raw,dpr):raw;
  const plate=document.createElement('canvas');plate.width=Math.round((r-x)*dpr);plate.height=Math.round((b-y)*dpr);
  if(!(plate.width>0&&plate.height>0)||plate.width*plate.height>2000000)return false;
  const g=plate.getContext('2d');if(!g)return false;
  const sx=plate.width/(r-x),sy=plate.height/(b-y);
  for(const s of sources){const [l,t,rr,bb]=s.rect;g.imageSmoothingEnabled=s.smoothing;g.drawImage(s.el,(l-x)*sx,(t-y)*sy,(rr-l)*sx,(bb-t)*sy);sourceDraws++;}
  plate.dataset.kitchenStaticPlate=String(candidate.i);plate.setAttribute('aria-hidden','true');
  Object.assign(plate.style,{position:'absolute',left:x-parent.left+'px',top:y-parent.top+'px',width:r-x+'px',height:b-y+'px',zIndex:String(sources[0].z),pointerEvents:'none'});
  const record={plate,sources,dpr,parent:[parent.left,parent.top,parent.width,parent.height]};active.set(candidate.i,record);
  plate.addEventListener('contextlost',()=>restore(candidate.i,'context lost'),{once:true});
  // Place before the first member at its original painter position. The
  // only skipped sources are originally contiguous in this stacking context.
  sources[0].el.before(plate);
  for(const s of sources){ownership.set(s.el,candidate.i);s.el.style.visibility='hidden';}
  installed++;paintPixels+=plate.width*plate.height;update();return true;
 }
 function frame(now){
  queued=false;if(suspended)return;
  if(!eligible())return;
  if(now-lastInput<350){queue();return;}
  const c=candidates.find(c=>!active.has(c.i)&&!retired.has(c.i));
  if(!c)return;
  try{if(!install(c)){retired.set(c.i,'unsupported or noncontiguous source run');c.failed=retired.get(c.i);}}catch(e){restore(c.i,String(e));retired.set(c.i,String(e));c.failed=String(e);}
  queue();
 }
 function check(){
  if(!eligible()){restoreAll();return;}
  const r=root.getBoundingClientRect(),box=[r.left,r.top,r.width,r.height];
  for(const [i,p] of active){
   if(p.dpr!==devicePixelRatio||p.parent.some((v,j)=>Math.abs(v-box[j])>.01)){restore(i);queue();continue;}
   if(p.sources.some(s=>s.el.parentElement!==root||s.el.style.visibility!=='hidden'||key(s.el)!==s.key)){restore(i,'source changed');continue;}
  }
 }
 const mut=new MutationObserver(records=>{
  // A newly appearing drawable may cross a previously contiguous group.
  // On structural/visibility changes outside its own presentation, restore
  // before the browser paints, then retain the original authored path.
  let relevant=false;
  for(const m of records){
   if(m.type==='childList'&&m.target===root&&[...m.addedNodes,...m.removedNodes].some(el=>el.nodeType===1&&el.dataset?.kitchenStaticPlate===undefined)){
    if(active.size)restoreAll('kitchen membership changed');return;
   }
   if(m.type!=='attributes')continue;
   if(m.target===root||ownership.has(m.target)){relevant=true;continue;}
   if(m.target.parentElement!==root||m.target.dataset?.kitchenStaticPlate!==undefined)continue;
   if(m.attributeName==='hidden'&&active.size){restoreAll('kitchen visibility changed');return;}
   if(m.attributeName==='style'){
    const k=m.target.style.zIndex+'|'+m.target.style.display,old=outsideKeys.get(m.target);
    if(old!==undefined&&old!==k&&active.size){restoreAll('kitchen painter order changed');return;}
    outsideKeys.set(m.target,k);
   }
  }
  if(relevant){check();if(eligible())queue();}
 });
 mut.observe(root,{childList:true,attributes:true,subtree:true,attributeFilter:['style','hidden','src','width','height']});
 new MutationObserver(()=>{if(!eligible())restoreAll();else queue();}).observe(stage,{attributes:true,attributeFilter:['class','data-scene-v2','data-kitchen-presentation','data-scene-painted']});
 onVisualPaint(el=>{const i=ownership.get(el);if(i!==undefined)restore(i,'source repainted');});
 for(const type of ['pointermove','pointerdown','keydown'])window.addEventListener(type,()=>{lastInput=performance.now();},{passive:true});
 const resize=()=>{lastInput=performance.now();restoreAll();queue();};
 window.addEventListener('resize',resize);window.visualViewport?.addEventListener('resize',resize);
 stage.addEventListener('layered-layout-change',()=>{restoreAll();queue();});
 root.addEventListener('kitchen-visibility',()=>restoreAll('authored visibility changed'));
 document.addEventListener('visibilitychange',()=>{if(document.hidden)restoreAll();else queue();});
 root.staticPlateStats=()=>({members:[...active.values()].reduce((n,p)=>n+p.sources.length,0),plates:active.size,installed,sourceDraws,paintPixels,groups:candidates.map(c=>({ids:c.ids,active:active.has(c.i),failed:c.failed}))});
 root.inspectKitchenNativePlates=()=>{suspended=true;restoreAll();};queue();update();
}
