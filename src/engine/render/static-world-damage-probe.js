import {isRegisteredVisual,onVisualPaint} from './visual-paint-signal.js';
import {onSceneFrameComplete} from '../animation/frame-dispatcher.js';

// Diagnostic only: account for actual native source paint notifications and
// geometry changes. No raster readback. Full-source bounds are conservative
// when a source has not explicitly declared an authored damage region.
export function installStaticWorldDamageProbe(stage){
 let nextUid=1,envelopes=new Map();
 let active=false,phase='idle',frames=[],sources=new Map(),pending=new Map(),geometry=new Set(),anonymous=0,full=new Set(),animated=new Set(),structure=false,totals=new Map();
 const sizes=[16,32,64,128];
 let W=0,H=0,sx=1,sy=1,position=null;
 function read(el){
  const par=el.closest('#kitchen-sprites'),root=par??el,style=getComputedStyle(el),r=el.getBoundingClientRect(),z=Number(getComputedStyle(root).zIndex);
  const visible=!el.hidden&&!par?.hidden&&style.visibility==='visible'&&style.display!=='none'&&Number(style.opacity)>0&&Number.isFinite(z)&&z>=10&&z<=1210&&r.width>0&&r.height>0;
  const rotate=style.rotate&&style.rotate!=='none'&&parseFloat(style.rotate)!==0;
  const matrix=style.transform&&style.transform!=='none'?new globalThis.DOMMatrixReadOnly(style.transform):null;
  const axis=!rotate&&(!matrix||matrix.is2D&&Math.abs(matrix.b)<1e-5&&Math.abs(matrix.c)<1e-5);
  const idx=e=>[...e.parentElement.children].indexOf(e),zi=e=>Number(getComputedStyle(e).zIndex)||0;
  const order=par?[z,idx(par),zi(el.parentElement===par?el:el.parentElement),idx(el.parentElement===par?el:el.parentElement),zi(el),idx(el)]:[z,idx(el),0,0,0,0];
  return {order,visible,axis,alpha:Number(style.opacity),cssAnimated:style.animationName!=='none',rect:[r.left*sx,r.top*sy,r.right*sx,r.bottom*sy],w:el.tagName==='IMG'?el.naturalWidth:el.width,h:el.tagName==='IMG'?el.naturalHeight:el.height};
 }
 function id(el){return el.id||el.dataset?.visualSource||el.dataset?.kitchenPart||el.dataset?.motion||el.dataset?.bistroComposite&&'bistro-composite'||'anonymous-'+anonymous++;}
 function inventory(){
  const chosen=new Set();
  for(const child of stage.children){
   if(child.id==='kitchen-sprites')for(const el of child.querySelectorAll('canvas,img'))chosen.add(el);
   else if(child.matches('canvas,img'))chosen.add(child);
  }
  for(const el of chosen){
   if(el.id==='layered-sky'||el.id==='realm-v2-scene'||el.id==='layered-player-fx')continue;
   if(!sources.has(el)){const r={uid:String(nextUid++),id:id(el),...read(el)};sources.set(el,r);if(r.visible)envelopes.set(el,r.rect.slice());}
   if(el.tagName==='CANVAS'&&!isRegisteredVisual(el)&&!el.id.startsWith('offline-'))full.add(el);
   if(sources.get(el).cssAnimated)animated.add(el);
  }
  for(const el of sources.keys())if(!chosen.has(el)){geometry.add(el);full.delete(el);animated.delete(el);}
 }
 function dirtyRects(r,dirty){
  if(!r.visible)return [];
  if(!r.axis||!dirty||!r.w||!r.h)return [r.rect];
  const rr=Array.isArray(dirty[0])?dirty:[dirty];
  if(rr.some(x=>!Array.isArray(x)||x.length!==4||!x.every(Number.isFinite)))return [r.rect];
  const [l,t,rt,b]=r.rect,x=(rt-l)/r.w,y=(b-t)/r.h;
  return rr.map(([dx,dy,w,h])=>[l+dx*x,t+dy*y,l+(dx+w)*x,t+(dy+h)*y]);
 }
 function note(el,rects,damage){
  const source=sources.get(el);if(!source)return;
  const v=totals.get(source.id)??{paints:0,rects:0,area:0};v.paints++;v.rects+=rects.length;
  for(const box of rects){
   const [l,t,r,b]=[Math.max(0,Math.floor(box[0]-2)),Math.max(0,Math.floor(box[1]-2)),Math.min(W,Math.ceil(box[2]+2)),Math.min(H,Math.ceil(box[3]+2))];
   if(r<=l||b<=t)continue;
   damage.push([l,t,r,b]);v.area+=(r-l)*(b-t);
  }
  totals.set(source.id,v);
 }
 function mutations(list){
  if(!active)return;
  for(const m of list){
   if(m.type==='childList'){structure=true;continue;}
   if(sources.has(m.target))geometry.add(m.target);
   else if(m.target.id==='arched-kitchen'||m.target.id==='kitchen-sprites')for(const el of sources.keys())if(m.target.contains(el))geometry.add(el);
  }
 }
 const observer=new MutationObserver(mutations);
 onVisualPaint((el,dirty)=>{if(!active)return;const values=pending.get(el)??[];values.push(dirty);pending.set(el,values);});
 onSceneFrameComplete(()=>{
  if(!active)return;
  if(innerWidth!==position[0]||innerHeight!==position[1]){active=false;return;}
  mutations(observer.takeRecords());
  if(structure){inventory();structure=false;}
  for(const el of animated)geometry.add(el);
  const damage=[];
  for(const el of geometry){
   const before=sources.get(el);if(!before)continue;
   const after=el.isConnected?{uid:before.uid,id:before.id,...read(el)}:{...before,visible:false};
   const same=before.visible===after.visible&&before.axis===after.axis&&before.rect.every((x,i)=>Math.abs(x-after.rect[i])<.01);
   if(!same)note(el,[...(before.visible?[before.rect]:[]),...(after.visible?[after.rect]:[])],damage);
   // Opacity, transforms and other style changes can alter pixels inside an
   // unchanged bounding rectangle; retain a conservative full bound.
   else if(after.visible)note(el,[after.rect],damage);
   if(after.visible){const e=envelopes.get(el)??after.rect;envelopes.set(el,[Math.min(e[0],after.rect[0]),Math.min(e[1],after.rect[1]),Math.max(e[2],after.rect[2]),Math.max(e[3],after.rect[3])]);}
   sources.set(el,after);
  }
  for(const [el,values] of pending){const r=sources.get(el);if(!r)continue;
   note(el,values.flatMap(d=>dirtyRects(r,d)),damage);
  }
  for(const el of full){const r=sources.get(el);if(r?.visible&&!pending.has(el))note(el,[r.rect],damage);}
  const rows=[];
  for(const size of sizes){
   const cols=Math.ceil(W/size),rowsN=Math.ceil(H/size),tiles=new Set();
   for(const [l,t,r,b] of damage)for(let y=Math.floor(t/size);y<Math.ceil(b/size);y++)for(let x=Math.floor(l/size);x<Math.ceil(r/size);x++)tiles.add(y*cols+x);
   let area=0;for(const i of tiles){const x=i%cols,y=Math.floor(i/cols);area+=Math.min(size,W-x*size)*Math.min(size,H-y*size);}
   const draws=[...sources.values()].filter(r=>{
    if(!r.visible)return false;const [l,t,rt,b]=r.rect;
    for(let y=Math.max(0,Math.floor(t/size));y<Math.min(rowsN,Math.ceil(b/size));y++)for(let x=Math.max(0,Math.floor(l/size));x<Math.min(cols,Math.ceil(rt/size));x++)if(tiles.has(y*cols+x))return true;
    return false;
   }).length;
   rows.push({size,tiles:tiles.size,area,ratio:area/(W*H),replaySources:draws});
  }
  frames.push({phase,paintSources:pending.size,geometrySources:geometry.size,dirtyRects:damage.length,tiles:rows});
  geometry.clear();pending.clear();
 });
 stage.worldDamageProbe={
  start(){active=true;phase='idle';frames=[];sources.clear();envelopes.clear();nextUid=1;pending.clear();geometry.clear();full.clear();animated.clear();totals.clear();structure=false;
   position=[innerWidth,innerHeight];W=Math.min(1920,innerWidth*devicePixelRatio);H=Math.round(W*innerHeight/innerWidth);sx=W/innerWidth;sy=H/innerHeight;
   inventory();observer.observe(stage,{attributes:true,childList:true,subtree:true,attributeFilter:['style','hidden','width','height','src']});
  },
  phase(value){phase=value;},
  stop(){active=false;observer.disconnect();
   const barriers=[...stage.children].flatMap((el,i)=>{
    if(el.matches('canvas,img')&&el.id!=='layered-player-fx'||el.id==='kitchen-sprites')return [];
    const style=getComputedStyle(el),z=Number(style.zIndex),receiver=el.dataset.receiver?document.getElementById('layered-'+el.dataset.receiver):null;
    if(!Number.isFinite(z)||z<10||z>1210)return [];
    const r=(receiver??el).getBoundingClientRect();
    const broad=el.id==='layered-player'||el.id==='layered-player-fx';
    const box=broad?[0,0,W,H]:[r.left*sx,r.top*sy,r.right*sx,r.bottom*sy];
    if(box[2]<=box[0]||box[3]<=box[1])return [];
    return [{uid:'barrier-'+i,id:el.id||'shadow-'+el.dataset.receiver,order:[z,i,0,0,0,0],rect:box,fixed:false}];
   });
   return {barriers,size:[W,H],sourceCount:sources.size,visible:[...sources.values()].filter(x=>x.visible).length,unregistered:[...full].map(el=>sources.get(el)?.id),inventory:[...sources.entries()].map(([el,r])=>({uid:r.uid,id:r.id,order:r.order,envelope:envelopes.get(el)??r.rect,everVisible:envelopes.has(el),axis:r.axis,alpha:r.alpha,tag:el.tagName,registered:isRegisteredVisual(el),parent:el.parentElement?.id,visible:r.visible,rect:r.rect,animation:r.cssAnimated})),frames,sourceTotals:[...totals.entries()].map(([id,v])=>({id,...v}))};}
 };
}
