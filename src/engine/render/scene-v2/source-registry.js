import {isRegisteredVisual,onVisualPaint} from '../visual-paint-signal.js';

const drawable=el=>el.tagName==='IMG'||el.tagName==='CANVAS';
const numericZ=s=>s.zIndex==='auto'?0:Number(s.zIndex);
const dimensions=el=>el.tagName==='IMG'?[el.naturalWidth,el.naturalHeight]:[el.width,el.height];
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
export function createSceneSourceRegistry({stage,width,height,scope='upper',progressive=false,incremental=false}){
 const full=scope==='full',low=full?10:330,high=full?1210:1190;
 const records=[],byElement=new Map(),pending=new Set(),unregistered=[],animations=new Set();
 let kitchen=full?stage.querySelector('#kitchen-sprites'):null;
 const bounds=()=>full?{left:0,top:0,width:innerWidth,height:innerHeight}:stage.getBoundingClientRect();
 let visibilityDirty=false,view=bounds(),serial=0,geometrySerial=0,rebuild=false,active=false,scanUntil=-Infinity,order=0,structureDirty=false,sequence=0,structureUpdates=0,reads=0;
 function read(r,initial){
  reads++;
  const {element:el,root,section}=r,style=getComputedStyle(el),[w,h]=dimensions(el);
  const z=numericZ(root?getComputedStyle(root):style),localZ=root?numericZ(getComputedStyle(section||el)):0;
  const nestedZ=section?numericZ(style):0,inRange=Number.isFinite(z)&&z>=low&&z<=high;
  const alpha=initial?Number(style.opacity):el.style.opacity!==''?Number(el.style.opacity):r.originalAlpha;
  // The old kitchen image contains retired decorations. During the
  // partial startup world, leave that part of the shell empty until the
  // actual prepared kitchen is installed.
  const retiredLoadingArt=progressive&&el.id==='layered-kitchen'&&stage.dataset.kitchenReady!=='true';
  const visible=!retiredLoadingArt&&inRange&&!el.hidden&&!root?.hidden&&!section?.hidden&&ready(el)&&style.display!=='none'&&style.visibility!=='hidden'&&alpha>0;
  return {z,localZ,nestedZ,inRange,visible,alpha:Number.isFinite(alpha)?Math.max(0,Math.min(1,alpha)):1,
   geometry:quad(el.getBoundingClientRect(),view,width,height,style,el),w,h};
 }
 function add(el,root=null,section=null){
  if(!drawable(el)||el.id==='layered-player-fx'||el.id==='layered-sky')return;
  const z=numericZ(getComputedStyle(root||el)),[w,h]=dimensions(el);
  if((z<low||z>high)&&el.id!=='realm-cushion-deformation'||((!w||!h)&&!((progressive||incremental)&&el.tagName==='IMG')))return;
  const r={element:el,root,section,grade:section?.id==='arched-kitchen',id:el.id||'scene-v2-'+(incremental?sequence:order),
   order:order++,revision:0,generation:incremental?++sequence:0,geometryRevision:0,registered:isRegisteredVisual(el),originalAlpha:Number(getComputedStyle(el).opacity)};
  Object.assign(r,read(r,true));records.push(r);byElement.set(el,r);
  // The nested kitchen's static unregistered canvases do not redraw.
  // Room and bistro animations signal changed pixels; only unregistered
  // direct effect sources need conservative refreshes.
  if(!root&&el.tagName==='CANVAS'&&!isRegisteredVisual(el))unregistered.push(r);
 }
 for(const el of stage.children){
  if(el===kitchen){
   for(const child of kitchen.children){
    if(child.id==='arched-kitchen'){for(const leaf of child.children)add(leaf,kitchen,child);}
    else add(child,kitchen);
   }
  }else add(el);
 }
 function nativeVisibility(r){
  if(active&&r.inRange){if(!r.element.hasAttribute('data-scene-v2-source'))r.element.setAttribute('data-scene-v2-source','');}
  else if(r.element.hasAttribute('data-scene-v2-source'))r.element.removeAttribute('data-scene-v2-source');
 }
 function remeasure(r){
  const next=read(r,false);
  const sizeChanged=next.w!==r.w||next.h!==r.h;
  if(sizeChanged&&!progressive&&!incremental){rebuild=true;return;}
  if(sizeChanged){r.revision++;serial++;}
  if(sizeChanged||next.z!==r.z||next.localZ!==r.localZ||next.nestedZ!==r.nestedZ||next.visible!==r.visible||next.alpha!==r.alpha||next.inRange!==r.inRange||!same(next.geometry,r.geometry)){
   const changedRange=next.inRange!==r.inRange;
   Object.assign(r,next);r.geometryRevision++;serial++;geometrySerial++;
   if(changedRange)nativeVisibility(r);
  }
 }
 function attributeChanges(mutations){
  for(const m of mutations){
   const r=byElement.get(m.target);
   if(!r){for(const child of records)if(child.root===m.target||child.section===m.target)pending.add(child);continue;}
   if(m.attributeName==='src'){r.revision++;serial++;}
   pending.add(r);
  }
 }
 const observer=new MutationObserver(attributeChanges);
 const load=el=>{const r=byElement.get(el);if(r){r.revision++;serial++;pending.add(r);}};
 const imageLoads=new Map();
 function observeRecord(r){
  observer.observe(r.element,{attributes:true,attributeFilter:['style','hidden','src','class','width','height']});
  if(r.element.tagName==='IMG'){
   const fn=()=>load(r.element);r.element.addEventListener('load',fn);imageLoads.set(r.element,fn);
  }
 }
 for(const r of records)observeRecord(r);
 for(const parent of new Set(records.flatMap(r=>[r.root,r.section]).filter(Boolean)))observer.observe(parent,{attributes:true,attributeFilter:['style','hidden','class']});
 const stopPaint=onVisualPaint(el=>{const r=byElement.get(el);if(r){r.revision++;serial++;}});
 function childChanges(changes){
  for(const m of changes)for(const el of [...m.addedNodes,...m.removedNodes]){
   if(incremental){
    if(el.nodeType===1&&(el.id==='kitchen-sprites'||el.id==='arched-kitchen'||drawable(el)&&el.id!=='realm-v2-scene'&&el.id!=='layered-player-fx'))structureDirty=true;
    continue;
   }
   if(el.nodeType===1&&el.id==='kitchen-sprites'&&progressive){rebuild=true;continue;}
   if(el.nodeType!==1||!drawable(el)||el.id==='realm-v2-scene'||el.id==='layered-player-fx')continue;
   if(byElement.has(el)){rebuild=true;continue;}
   if(kitchen?.contains(el)){rebuild=true;continue;}
   const z=numericZ(getComputedStyle(el));
   if(z>=low&&z<=high)rebuild=true;
  }
 }
 const children=new MutationObserver(childChanges);
 children.observe(stage,{childList:true});
 if(kitchen)children.observe(kitchen,{childList:true,subtree:true});
 // The 2D world owns a persistent graph. Reconcile only membership on
 // child changes; do not discard every source/cached run when an image or
 // kitchen leaf arrives. Native lab/GPU paths retain their existing policy.
 function synchronize(){
  structureDirty=false;structureUpdates++;visibilityDirty=true;
  const prior=records.slice(),oldKitchen=kitchen;kitchen=full?stage.querySelector('#kitchen-sprites'):null;
  const ordered=[];
  const accept=(el,root=null,section=null)=>{
   if(!drawable(el)||el.id==='realm-v2-scene'||el.id==='layered-player-fx'||el.id==='layered-sky')return;
   let r=byElement.get(el);
   if(!r){add(el,root,section);r=byElement.get(el);if(r)observeRecord(r);}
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
  const retained=new Set(ordered);
  for(const r of records)if(!retained.has(r)){
   byElement.delete(r.element);pending.delete(r);animations.delete(r);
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
   oldKitchen?.removeAttribute('data-scene-v2-source');children.disconnect();
   children.observe(stage,{childList:true});if(kitchen)children.observe(kitchen,{childList:true,subtree:true});
  }
  if(ordered.length!==prior.length||ordered.some((r,i)=>r!==prior[i])){
   records.splice(0,records.length,...ordered);ordered.forEach((r,i)=>r.order=i);
   order=records.length;serial++;geometrySerial++;
  }
 }
 function rescale(){view=bounds();for(const r of records)pending.add(r);serial++;}

 function interaction(){scanUntil=performance.now()+1200;}
 stage.addEventListener('pointerdown',interaction,true);
 stage.addEventListener('click',interaction,true);
 stage.addEventListener('layered-layout-change',rescale);
 globalThis.addEventListener('resize',rescale);
 return {
  records,
  poll(ms){
   if(incremental){
    attributeChanges(observer.takeRecords());childChanges(children.takeRecords());
    if(structureDirty)synchronize();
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
   for(const r of pending)remeasure(r);pending.clear();
   return rebuild;
  },
  seal(){for(const r of records)if(r.element.id==='layered-kitchen')pending.add(r);},
  resize(nextWidth,nextHeight){width=nextWidth;height=nextHeight;rescale();},
  diagnostics:()=>({structureUpdates,reads}),
  sourceSnapshot:()=>records.map(r=>({id:r.id,elementId:r.element.id,kind:r.element.tagName,registered:r.registered,conservative:unregistered.includes(r),visible:r.visible,revision:r.revision,geometryRevision:r.geometryRevision,width:r.w,height:r.h})),
  touchUnregistered(){for(const r of unregistered)if(r.visible){r.revision++;serial++;}},
  get needsActivation(){return visibilityDirty;},
  activate(){
   active=true;visibilityDirty=false;
   for(const r of records)nativeVisibility(r);
   if(kitchen&&!kitchen.hasAttribute('data-scene-v2-source'))kitchen.setAttribute('data-scene-v2-source','');
  },
  dispose(){
   active=false;for(const r of records)nativeVisibility(r);
   if(kitchen)kitchen.removeAttribute('data-scene-v2-source');
   observer.disconnect();children.disconnect();stopPaint();
   for(const [el,fn] of imageLoads)el.removeEventListener('load',fn);
   stage.removeEventListener('pointerdown',interaction,true);stage.removeEventListener('click',interaction,true);
   stage.removeEventListener('layered-layout-change',rescale);
   globalThis.removeEventListener('resize',rescale);
  },
  get serial(){return serial;},
  get geometrySerial(){return geometrySerial;},
  get count(){return records.filter(r=>r.inRange).length;},
  get visible(){return records.filter(r=>r.visible).length;}
 };
}
