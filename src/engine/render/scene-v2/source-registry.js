import {createDirectComposite} from './direct-composite.js';
import {directRoomProjection,roomGeometryKey,roomSourceId,directBistroProjection,bistroGeometryKey,snapCssQuad,snapRotatedCssQuad,canonicalRoomRegistration} from './direct-room-node.js';
import {createRetainedScene} from './retained-scene.js';
import {sourceEffects,sameSourceEffects} from './source-effects.js';
import {isRegisteredVisual,onVisualPaint,visualComposite,onVisualCompositeTransform} from '../visual-paint-signal.js';

const drawable=el=>el.tagName==='IMG'||el.tagName==='CANVAS';
const numericZ=s=>s.zIndex==='auto'?0:Number(s.zIndex);
const dimensions=el=>el.tagName==='IMG'?[el.naturalWidth,el.naturalHeight]:[el.width,el.height];
// Only the exact build-fingerprinted immutable raster can carry an
// offline alpha footprint. Dynamic canvases, SVGs, unversioned development
// sources, different dimensions and external URLs use the complete quad.
export function immutableAlphaBounds(el,w,h){
 if(el.tagName!=='IMG'||!el.complete||!el.currentSrc)return null;
 const base=new URL('assets/',document.baseURI),url=new URL(el.currentSrc,document.baseURI);
 if(url.origin!==base.origin||!url.pathname.startsWith(base.pathname))return null;
 const name=url.pathname.slice(base.pathname.length),bounds=globalThis.realmAssetAlphaBounds?.[name];
 if(!bounds||globalThis.realmAssetVersions?.[name]!==url.searchParams.get('v')||bounds[0]!==w||bounds[1]!==h)return null;
 return [bounds[2]/w,bounds[3]/h,bounds[4]/w,bounds[5]/h];
}
const ready=el=>el.tagName!=='IMG'||el.complete&&el.naturalWidth>0;
function rotation(value){
 if(!value||value==='none')return 0;
 const v=value.split(' ').at(-1),n=parseFloat(v);
 return !Number.isFinite(n)?0:v.endsWith('rad')?n:v.endsWith('turn')?n*Math.PI*2:n*Math.PI/180;
}
function quad(rect,view,width,height,style,el){
 const sx=width/view.width,sy=height/view.height;
 let corners=[[rect.left,rect.top],[rect.right,rect.top],[rect.left,rect.bottom],[rect.right,rect.bottom]];
 const m=style.transform&&style.transform!=='none'?new globalThis.DOMMatrixReadOnly(style.transform):null;
 const angle=rotation(style.rotate);
 const scale=style.scale&&style.scale!=='none'?style.scale.split(' ').map(parseFloat):[1,1];
 if(angle||(m?.is2D&&(Math.abs(m.b)>.00001||Math.abs(m.c)>.00001))){
  const w=parseFloat(style.width)||el.offsetWidth,h=parseFloat(style.height)||el.offsetHeight;
  const c=Math.cos(angle),s=Math.sin(angle),ux=scale[0]||1,uy=scale[1]??ux;
  const transformed=[[0,0],[w,0],[0,h],[w,h]].map(([x,y])=>{
   const a=(m?m.a*x+m.c*y:x)*ux,b=(m?m.b*x+m.d*y:y)*uy;
   return [a*c-b*s,a*s+b*c];
  });
  const left=Math.min(...transformed.map(p=>p[0])),top=Math.min(...transformed.map(p=>p[1]));
  corners=transformed.map(([x,y])=>[rect.left+x-left,rect.top+y-top]);
 }
 return corners.flatMap(([x,y])=>[(x-view.left)*sx,(y-view.top)*sy]);
}
const same=(a,b)=>a&&b&&a.length===b.length&&a.every((v,i)=>Math.abs(v-b[i])<.0001);
// One canonical ordered source graph. The full scope includes the kitchen's
// actual drawable leaf sprites; its nested stack becomes a local z key,
// rather than a separate browser compositor. The player and accessibility
// controls remain native above the scene output.
export function createSceneSourceRegistry({stage,width,height,scope='upper',progressive=false,incremental=false,sharpGpu=false,directComposites=false,snapNativeGeometry=false,trustInitialGeometry=false,clipImmutableAlpha=false,reuseGpuResize=false,reuseComputedStyles=true,objects=[]}){
 const full=scope==='full',low=full?10:330,high=full?1210:1190;
 const retained=sharpGpu?createRetainedScene():null;
 const authored=sharpGpu?new Map(objects.filter(o=>o.c&&o.definition).map(o=>[o.c,o.definition])):new Map();
 const records=[],byElement=new Map(),pending=new Set(),unregistered=[],animations=new Set();
 const parentRects=new Map();
 const stageStyle=trustInitialGeometry?getComputedStyle(stage):null;
 const plainStage=!!stageStyle&&(!stageStyle.transform||stageStyle.transform==='none'||stageStyle.transform==='matrix(1, 0, 0, 1, 0, 0)')&&['paddingLeft','paddingRight','paddingTop','paddingBottom','borderLeftWidth','borderRightWidth','borderTopWidth','borderBottomWidth'].every(k=>parseFloat(stageStyle[k])===0);
 let kitchen=full?stage.querySelector('#kitchen-sprites'):null;
 const bounds=()=>full?{left:0,top:0,width:innerWidth,height:innerHeight}:stage.getBoundingClientRect();
 let visibilityDirty=false,view=bounds(),serial=0,geometrySerial=0,rebuild=false,rebuildReason=null,active=false,scanUntil=-Infinity,order=0,structureDirty=false,sequence=0,structureUpdates=0,reads=0,styleReads=0,layoutReads=0,directReads=0,kitchenDirectReads=0,initialDirectReads=0,parentLayoutReads=0,stageRect=sharpGpu?stage.getBoundingClientRect():null;
 function styleFor(element,cache=null){
  if(reuseComputedStyles&&cache?.has(element))return cache.get(element);
  const style=getComputedStyle(element);styleReads++;if(reuseComputedStyles)cache?.set(element,style);return style;
 }
 function bistroParentRect(r,rootStyle,sectionStyle){
  if(!r.section||!r.root)return null;
  if(parentRects.has(r.section))return parentRects.get(r.section);
  // Only a translation-free, unscaled parent hierarchy has the same
  // local coordinate axes as the canonical atlas. Never guess a skew.
  const plain=style=>{
   if(['rotate','scale','translate'].some(k=>style[k]&&style[k]!=='none')||style.animationName&&style.animationName!=='none')return false;
   const t=style.transform;if(!t||t==='none')return true;
   const m=new globalThis.DOMMatrixReadOnly(t);return m.isIdentity;
  };
  const result=plain(rootStyle)&&plain(sectionStyle)?r.section.getBoundingClientRect():null;
  if(result)parentLayoutReads++;
  parentRects.set(r.section,result);return result;
 }
 function read(r,initial,styles=null){
  reads++;
  const {element:el,root,section}=r,style=styleFor(el,styles),[w,h]=dimensions(el);
  const rootStyle=root?styleFor(root,styles):style,sectionStyle=section?styleFor(section,styles):style;
  const z=numericZ(rootStyle),localZ=root?numericZ(sectionStyle):0;
  const nestedZ=section?numericZ(style):0,inRange=Number.isFinite(z)&&z>=low&&z<=high;
  const alpha=initial?Number(style.opacity):el.style.opacity!==''?Number(el.style.opacity):r.originalAlpha;
  // The old kitchen image contains retired decorations. During the
  // partial startup world, leave that part of the shell empty until the
  // actual prepared kitchen is installed.
  const retiredLoadingArt=progressive&&el.id==='layered-kitchen'&&stage.dataset.kitchenReady!=='true';
  const visible=w>0&&h>0&&!retiredLoadingArt&&inRange&&!el.hidden&&!root?.hidden&&!section?.hidden&&ready(el)&&style.display!=='none'&&style.visibility!=='hidden'&&alpha>0;
  let geometry;
  const directCandidate=r.definition&&!r.definition.host;
  const key=directCandidate?roomGeometryKey(el):null;
  const direct=directCandidate?directRoomProjection({definition:r.definition,layout:stage.realmSceneLayout,stage:stageRect,view,width,height,style}):null;
  const bistroCandidate=sharpGpu&&section?.id==='arched-kitchen'&&Array.isArray(el.atlasBox);
  const parent=bistroCandidate?bistroParentRect(r,rootStyle,sectionStyle):null,angle=bistroCandidate?rotation(style.rotate):0;
  const bistro=parent?directBistroProjection({element:el,style,angle,parent,view,width,height}):null;
  // A changing rotation does not alter the proof key; upright and nonzero
  // angle families are proven separately. Parent/grid/origin changes do.
  const bistroKey=bistro?[bistroGeometryKey(el),parent.left,parent.top,parent.width,parent.height,width,height,style.transformOrigin,Math.abs(angle)>1e-6?'rotated':'axis'].join('|'):null;
  if(initial&&plainStage&&direct&&canonicalRoomRegistration({element:el,definition:r.definition,layout:stage.realmSceneLayout,style})){
   geometry=direct;r.directProof=true;r.directKey=key;initialDirectReads++;
  }else if(initial&&plainStage&&bistro&&Math.abs(angle)<=1e-6){
   // This atlas rectangle already verifies inline percentages, origin, and
   // untransformed parents. A new nonzero rotation is still measured once.
   geometry=bistro;r.bistroProof=true;r.bistroKey=bistroKey;initialDirectReads++;
  }else if(direct&&r.directProof&&key===r.directKey){geometry=direct;directReads++;}
  else if(bistro&&r.bistroProof&&bistroKey===r.bistroKey){geometry=bistro;kitchenDirectReads++;}
  else{
   geometry=quad(el.getBoundingClientRect(),view,width,height,style,el);layoutReads++;
   // Prove this particular room node agrees with the established native
   // placement before subsequent updates use the authored geometry.
   r.directProof=!!direct&&geometry.every((value,i)=>Math.abs(value-direct[i])<=.08);r.directKey=key;
   if(r.directProof)geometry=direct;
   r.bistroProof=!!bistro&&geometry.every((value,i)=>Math.abs(value-bistro[i])<=.08);r.bistroKey=bistroKey;
   if(r.bistroProof)geometry=bistro;
  }
  if(snapNativeGeometry){
   // The native compositor transforms the rasterized paint box. Snap
   // only verified axis/pure-rotation cases before applying transforms.
   // Other transforms retain their exact measured pose.
   const rotate=rotation(style.rotate),scale=style.scale&&style.scale!=='none'?style.scale.split(' ').map(parseFloat):[1,1];
   const translate=style.translate&&style.translate!=='none'?style.translate.split(' ').map(parseFloat):[0,0];
   if(scale.every(n=>n===1)&&translate.every(n=>n===0)){
    const transform=style.transform,matrix=transform&&transform!=='none'&&transform!=='matrix(1, 0, 0, 1, 0, 0)'?new globalThis.DOMMatrixReadOnly(transform):null;
    const identity=!matrix||matrix.isIdentity;
    if(!rotate&&identity)geometry=snapCssQuad(geometry,view,width,height);
    else if(!rotate&&matrix?.is2D&&Math.abs(matrix.b)<1e-5&&Math.abs(matrix.c)<1e-5){
     const [ox,oy]=style.transformOrigin.split(' ').map(parseFloat);
     if(Number.isFinite(ox)&&Number.isFinite(oy))geometry=snapCssQuad(geometry,view,width,height,{a:matrix.a,d:matrix.d,e:matrix.e,f:matrix.f,ox,oy});
    }else{
     // Only pure rotation, with untransformed ancestors; preserve the
     // fractional pivot and snap the paint box before the rotation.
     const plain=s=>['rotate','scale','translate'].every(k=>!s[k]||s[k]==='none')&&(!s.transform||s.transform==='none'||s.transform==='matrix(1, 0, 0, 1, 0, 0)');
     const rotationMatrix=!rotate&&matrix?.is2D&&Math.abs(matrix.a-matrix.d)<1e-5&&Math.abs(matrix.b+matrix.c)<1e-5&&Math.abs(matrix.a**2+matrix.b**2-1)<1e-5&&Math.abs(matrix.e)<1e-5&&Math.abs(matrix.f)<1e-5;
     if((!root||plain(rootStyle)&&(!section||plain(sectionStyle)))&&(rotate&&identity||rotationMatrix)){
      const origin=style.transformOrigin.split(' ').slice(0,2).map(v=>v.endsWith('px')?parseFloat(v):NaN);
      geometry=snapRotatedCssQuad(geometry,view,width,height,rotate||Math.atan2(matrix.b,matrix.a),origin);
     }
    }
   }
  }
  return {z,localZ,nestedZ,inRange,visible,alpha:Number.isFinite(alpha)?Math.max(0,Math.min(1,alpha)):1,
   effects:sharpGpu?sourceEffects(style):null,
   coverage:clipImmutableAlpha?immutableAlphaBounds(el,w,h):null,
   geometry,w,h};
 }
 function add(el,root=null,section=null,styles=new Map()){
  if(!drawable(el)||el.id==='layered-player-fx'||el.id==='layered-sky'||sharpGpu&&el.id==='layered-water-crest')return;
  const z=numericZ(styleFor(root||el,styles)),[w,h]=dimensions(el);
  if((z<low||z>high)&&el.id!=='realm-cushion-deformation'||((!w||!h)&&!incremental&&!(progressive&&el.tagName==='IMG')))return;
  const definition=authored.get(el)??null;
  const r={element:el,root,section,grade:section?.id==='arched-kitchen',id:roomSourceId(el.id,definition,'scene-v2-'+(incremental?sequence:order)),
   definition,order:order++,revision:0,generation:incremental?++sequence:0,geometryRevision:0,registered:isRegisteredVisual(el),originalAlpha:Number(styleFor(el,styles).opacity)};
  Object.assign(r,read(r,true,styles));records.push(r);byElement.set(el,r);
  const effects=r.effects,plain=!effects||!effects.error&&effects.clip.join(',')==='0,0,1,1'&&effects.ramp.join(',')==='0,0';
  if(directComposites&&plain&&retained){r.composite=createDirectComposite(r,visualComposite(el),retained);}
  if(!r.composite)retained?.add(r);
  // The nested kitchen's static unregistered canvases do not redraw.
  // Room and bistro animations signal changed pixels; only unregistered
  // direct effect sources need conservative refreshes.
  if(!root&&el.tagName==='CANVAS'&&!isRegisteredVisual(el))unregistered.push(r);
 }
 // One style object per source and shared parent per discovery pass. All
 // canonical geometry, effects and painter order read from that same snapshot.
 const initialStyles=new Map();
 for(const el of stage.children){
  if(el===kitchen){
   for(const child of kitchen.children){
    if(child.id==='arched-kitchen'){for(const leaf of child.children)add(leaf,kitchen,child,initialStyles);}
    else add(child,kitchen,null,initialStyles);
   }
  }else add(el,null,null,initialStyles);
 }
 const initialStyleReads=styleReads,initialLayoutReads=layoutReads;
 initialStyles.clear();
 function nativeVisibility(r){
  r.composite?.setActive(active&&r.inRange);
  if(active&&r.inRange){if(!r.element.hasAttribute('data-scene-v2-source'))r.element.setAttribute('data-scene-v2-source','');}
  else if(r.element.hasAttribute('data-scene-v2-source'))r.element.removeAttribute('data-scene-v2-source');
 }
 function textureChanged(r,dirty=null){r.revision++;serial++;if(r.composite){if(r.composite.synchronize())geometrySerial++;}else retained?.textureChanged(r,dirty);}
 function remeasure(r,styles){
  const next=read(r,false,styles);
  const sizeChanged=next.w!==r.w||next.h!==r.h;
  if(sizeChanged&&!progressive&&!incremental&&!(reuseGpuResize&&r.element.id==='layered-water-body')){rebuild=true;rebuildReason="source dimensions: "+r.id;return;}
  if(sizeChanged)textureChanged(r);
  if(sizeChanged||next.z!==r.z||next.localZ!==r.localZ||next.nestedZ!==r.nestedZ||next.visible!==r.visible||next.alpha!==r.alpha||next.inRange!==r.inRange||!same(next.geometry,r.geometry)||!sameSourceEffects(next.effects,r.effects)||!same(next.coverage??[],r.coverage??[])){
   const changedRange=next.inRange!==r.inRange,orderChanged=next.z!==r.z||next.localZ!==r.localZ||next.nestedZ!==r.nestedZ,visibleChanged=next.visible!==r.visible;
   Object.assign(r,next);r.geometryRevision++;serial++;geometrySerial++;if(r.composite){r.composite.synchronize();if(r.effects?.clip.join(',')!=='0,0,1,1'||r.effects?.ramp.join(',')!=='0,0'){rebuild=true;rebuildReason='compound effects: '+r.id;}}else retained?.geometryChanged(r,{order:orderChanged,visible:visibleChanged});
   if(changedRange){if(incremental)visibilityDirty=true;else nativeVisibility(r);}
  }
 }
 function attributeChanges(mutations){
  for(const m of mutations){
   const r=byElement.get(m.target);
   if(!r){for(const child of records)if(child.root===m.target||child.section===m.target){pending.add(child);parentRects.delete(child.section);}continue;}
   if(m.attributeName==='src')textureChanged(r);
   pending.add(r);
  }
 }
 const observer=new MutationObserver(attributeChanges);
 const load=el=>{const r=byElement.get(el);if(r){textureChanged(r);pending.add(r);}};
 const imageLoads=new Map();
 function observeRecord(r){
  observer.observe(r.element,{attributes:true,attributeFilter:['style','hidden','src','class','width','height']});
  if(r.element.tagName==='IMG'){
   const fn=()=>load(r.element);r.element.addEventListener('load',fn);imageLoads.set(r.element,fn);
  }
 }
 for(const r of records)observeRecord(r);
 for(const parent of new Set(records.flatMap(r=>[r.root,r.section]).filter(Boolean)))observer.observe(parent,{attributes:true,attributeFilter:['style','hidden','class']});
 const stopPaint=onVisualPaint((el,dirty)=>{const r=byElement.get(el);if(r)textureChanged(r,dirty);});
 const stopComposite=onVisualCompositeTransform(el=>{const r=byElement.get(el);if(r?.composite?.synchronize()){serial++;geometrySerial++;}});
 function childChanges(changes){
  for(const m of changes)for(const el of [...m.addedNodes,...m.removedNodes]){
   if(incremental){
    if(el.nodeType===1&&(el.id==='kitchen-sprites'||el.id==='arched-kitchen'||drawable(el)&&el.id!=='realm-v2-scene'&&el.id!=='layered-player-fx'))structureDirty=true;
    continue;
   }
   if(el.nodeType===1&&el.id==='kitchen-sprites'&&progressive){rebuild=true;rebuildReason='kitchen topology';continue;}
   if(el.nodeType!==1||!drawable(el)||el.id==='realm-v2-scene'||el.id==='layered-player-fx')continue;
   if(byElement.has(el)){rebuild=true;rebuildReason='removed source: '+byElement.get(el).id;continue;}
   if(kitchen?.contains(el)){rebuild=true;rebuildReason='added kitchen source: '+(el.id||el.dataset.kitchenPart);continue;}
   const z=numericZ(styleFor(el));
   if(z>=low&&z<=high){rebuild=true;rebuildReason='added source: '+el.id;}
  }
 }
 const children=new MutationObserver(childChanges);
 children.observe(stage,{childList:true});
 if(kitchen)children.observe(kitchen,{childList:true,subtree:true});
 // The 2D world owns a persistent graph. Reconcile only membership on
 // child changes; do not discard every source/cached run when an image or
 // kitchen leaf arrives. Native lab/GPU paths retain their existing policy.
 function synchronize(){
  structureDirty=false;structureUpdates++;
  const prior=records.slice(),oldKitchen=kitchen;kitchen=full?stage.querySelector('#kitchen-sprites'):null;
  const ordered=[],styles=new Map();
  const accept=(el,root=null,section=null)=>{
   if(!drawable(el)||el.id==='realm-v2-scene'||el.id==='layered-player-fx'||el.id==='layered-sky'||sharpGpu&&el.id==='layered-water-crest')return;
   let r=byElement.get(el);
   if(!r){add(el,root,section,styles);r=byElement.get(el);if(r)observeRecord(r);}
   else if(r.root!==root||r.section!==section){Object.assign(r,{root,section,grade:section?.id==='arched-kitchen'});pending.add(r);}
   if(r)ordered.push(r);
  };
  // Boot CSS masks the source stack. Temporarily suspend the mask during
  // discovery so new sources retain their true authored opacity.
  const boot=stage.hasAttribute('data-scene-v2-booting');
  if(boot)delete stage.dataset.sceneV2Booting;
  try{
   for(const el of stage.children){
    if(el===kitchen){for(const child of kitchen.children){
     if(child.id==='arched-kitchen'){for(const leaf of child.children)accept(leaf,kitchen,child);}
     else accept(child,kitchen);
    }}else accept(el);
   }
  }finally{if(boot)stage.dataset.sceneV2Booting='true';}
  const kept=new Set(ordered);
  for(const r of records)if(!kept.has(r)){
   byElement.delete(r.element);pending.delete(r);animations.delete(r);if(r.composite)r.composite.dispose();else retained?.remove(r);
   const index=unregistered.indexOf(r);if(index>=0)unregistered.splice(index,1);
   const fn=imageLoads.get(r.element);if(fn){r.element.removeEventListener('load',fn);imageLoads.delete(r.element);}
   r.element.removeAttribute('data-scene-v2-source');
  }
  // Refresh observation targets on infrequent structural changes to avoid
  // retaining detached elements. This does not read existing geometry.
  attributeChanges(observer.takeRecords());observer.disconnect();
  for(const r of ordered){
   observer.observe(r.element,{attributes:true,attributeFilter:['style','hidden','src','class','width','height']});
   if(r.root)observer.observe(r.root,{attributes:true,attributeFilter:['style','hidden','class']});
   if(r.section)observer.observe(r.section,{attributes:true,attributeFilter:['style','hidden','class']});
  }
  if(oldKitchen!==kitchen){
   visibilityDirty=true;
   oldKitchen?.removeAttribute('data-scene-v2-source');children.disconnect();
   children.observe(stage,{childList:true});if(kitchen)children.observe(kitchen,{childList:true,subtree:true});
  }
  if(ordered.length!==prior.length||ordered.some((r,i)=>r!==prior[i])){
   visibilityDirty=true;
   records.splice(0,records.length,...ordered);ordered.forEach((r,i)=>{if(r.order!==i){r.order=i;retained?.geometryChanged(r,{order:true});}});
   order=records.length;serial++;geometrySerial++;
  }
 }
 function rescale(){parentRects.clear();view=bounds();stageRect=sharpGpu?stage.getBoundingClientRect():null;for(const r of records)pending.add(r);serial++;}

 function interaction(){scanUntil=performance.now()+1200;}
 stage.addEventListener('pointerdown',interaction,true);
 stage.addEventListener('click',interaction,true);
 stage.addEventListener('layered-layout-change',rescale);
 globalThis.addEventListener('resize',rescale);
 return {
  records,retained,
  get gpuRecords(){return retained?retained.ordered:records;},
  poll(ms){
   if(incremental||sharpGpu){
    attributeChanges(observer.takeRecords());childChanges(children.takeRecords());
    if(incremental&&structureDirty)synchronize();
   }
   // One subtree query replaces hundreds of per-source style flushes
   // after a click. Only animated scene records need fresh geometry.
   if(ms<scanUntil)for(const a of stage.getAnimations({subtree:true})){
    if(a.playState!=='running')continue;
    const r=byElement.get(a.effect?.target);if(r)animations.add(r);
   }
   for(const r of animations){
    pending.add(r);if(!r.element.getAnimations().some(a=>a.playState==='running'))animations.delete(r);
   }
   if(pending.size){const styles=new Map();for(const r of pending)remeasure(r,styles);pending.clear();}
   if(directComposites){const changed=records.find(r=>r.composite?.needsRebuild());if(changed){rebuild=true;rebuildReason='compound topology: '+changed.id;}}
   return rebuild;
  },
  get rebuildReason(){return rebuildReason;},
  seal(){for(const r of records)if(r.element.id==='layered-kitchen')pending.add(r);},
  resize(nextWidth,nextHeight){width=nextWidth;height=nextHeight;rescale();},
  diagnostics:()=>({structureUpdates,reads,styleReads,initialStyleReads,layoutReads,initialLayoutReads,directReads,alphaClipped:records.filter(r=>r.visible&&r.coverage).map(r=>({id:r.id,coverage:r.coverage,geometry:r.geometry})),...(sharpGpu?{kitchenDirectReads,initialDirectReads,parentLayoutReads,kitchenDirectNodes:records.filter(r=>r.bistroProof).length,directNodes:records.filter(r=>r.directProof).length,authoredNodes:authored.size,compositeSources:records.filter(r=>r.composite).length,compositeNodes:records.reduce((n,r)=>n+(r.composite?.children.length??0),0),directCandidates:[...authored.values()].filter(d=>!d.host).length,unregistered:unregistered.filter(r=>r.visible).map(r=>({id:r.id,width:r.w,height:r.h,kind:r.element.dataset.motion??r.element.dataset.layer??null}))}:{})}),
  touchUnregistered(){for(const r of unregistered)if(r.visible)textureChanged(r)},
  get needsActivation(){return visibilityDirty;},
  activate(){
   active=true;visibilityDirty=false;
   for(const r of records)nativeVisibility(r);
   if(kitchen&&!kitchen.hasAttribute('data-scene-v2-source'))kitchen.setAttribute('data-scene-v2-source','');
  },
  dispose(){
   active=false;for(const r of records)nativeVisibility(r);
   if(kitchen)kitchen.removeAttribute('data-scene-v2-source');
   observer.disconnect();children.disconnect();stopPaint();stopComposite();
   for(const [el,fn] of imageLoads)el.removeEventListener('load',fn);
   stage.removeEventListener('pointerdown',interaction,true);stage.removeEventListener('click',interaction,true);
   stage.removeEventListener('layered-layout-change',rescale);
   globalThis.removeEventListener('resize',rescale);
  },
  get serial(){return serial+(sharpGpu?(stage.sceneV2ShadowRevision??0):0);},
  get shadowSerial(){return sharpGpu?(stage.sceneV2ShadowRevision??0):0;},
  get shadows(){return sharpGpu?stage.sceneV2ShadowSamples:null;},
  get unsupportedEffects(){return records.filter(r=>r.visible&&r.effects?.error).map(r=>r.id+': '+r.effects.error);},
  get geometrySerial(){return geometrySerial;},
  get count(){return records.filter(r=>r.inRange).length;},
  get visible(){return records.filter(r=>r.visible).length;}
 };
}
