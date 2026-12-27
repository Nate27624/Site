import {canvas2D} from '../canvas-context.js';
import {createSourceGradeCache} from './grade-cache.js';
import {sceneOrder} from './retained-scene.js';
import {planWorldTiles,projectWorldDamage,projectWorldRect,worldSourceBounds} from './dirty-world-plan.js';

const keyOf=r=>r.id+':'+r.generation+':'+r.revision+':'+r.geometryRevision;
const gradientGrade='saturate(.76) brightness(.97) contrast(.91)';
const clipBox=(b,w,h)=>{const x=Math.max(0,Math.floor(b[0])),y=Math.max(0,Math.floor(b[1])),r=Math.min(w,Math.ceil(b[0]+b[2])),d=Math.min(h,Math.ceil(b[1]+b[3]));return r>x&&d>y?[x,y,r-x,d-y]:null;};
function regionOf(commands,w,h){
 const x=Math.min(...commands.map(c=>c.box[0])),y=Math.min(...commands.map(c=>c.box[1])),r=Math.max(...commands.map(c=>c.box[0]+c.box[2])),b=Math.max(...commands.map(c=>c.box[1]+c.box[3]));
 return clipBox([x,y,r-x,b-y],w,h);
}
const sameShadow=(a,b)=>a===b||a&&b&&['u','v','rx','ry','alpha'].every(k=>a[k]===b[k]);
function transform(g,r,x=0,y=0){
 const [x0,y0,x1,y1,x2,y2]=r.geometry;
 g.setTransform((x1-x0)/r.w,(y1-y0)/r.w,(x2-x0)/r.h,(y2-y0)/r.h,x0-x,y0-y);
}
function applyClip(g,r){
 const c=r.effects?.clip??[0,0,1,1];
 if(c[0]||c[1]||c[2]!==1||c[3]!==1){g.beginPath();g.rect(c[0]*r.w,c[1]*r.h,(c[2]-c[0])*r.w,(c[3]-c[1])*r.h);g.clip();}
}
// The only world presentation surface. Immutable ordered runs live in
// detached, bounded caches; source mutations invalidate old and new tiles.
// Moving effects never copy an entire world-sized intermediate surface.
export function createDirtyWorldBackend(canvas,registry,{fullFrames=false}={}){
 const ctx=canvas2D(canvas);if(!ctx)return null;
 const {width,height}=canvas,grade=createSourceGradeCache(width*height*2),masks=new Map(),cache=new Map(),history=new Map();
 let cachePixels=0,priorRuns=new Map(),prior=new Map(),priorShadows=new Map(),lastCommands=[],initialized=false,epoch=0;
 let totalPixels=0,fullCount=0,partialCount=0,skipped=0,cacheBuilds=0,cacheHits=0,sourceDraws=0,lastPlan=null;
 // Alpha-ramp raster is reusable, independent of the world transform.
 function masked(r){
  const ramp=r.effects?.ramp??[0,0];if(!(ramp[1]>ramp[0]))return null;
  const key=r.generation+':'+r.revision+':'+r.w+':'+r.h+':'+ramp.join(','),prev=masks.get(r.id);
  if(prev?.key===key)return prev.canvas;
  if(prev)prev.canvas.width=prev.canvas.height=0;
  const c=document.createElement('canvas');c.width=r.w;c.height=r.h;const g=canvas2D(c);if(!g)throw Error('World mask context unavailable');
  g.drawImage(r.element,0,0);g.globalCompositeOperation='destination-in';
  const gradient=g.createLinearGradient(0,0,r.w,0);gradient.addColorStop(0,'transparent');gradient.addColorStop(ramp[0],'transparent');gradient.addColorStop(ramp[1],'black');gradient.addColorStop(1,'black');
  g.fillStyle=gradient;g.fillRect(0,0,r.w,r.h);masks.set(r.id,{key,canvas:c});return c;
 }
 function draw(g,r,x=0,y=0){
  g.save();try{
   transform(g,r,x,y);applyClip(g,r);g.globalAlpha=r.alpha;
   const mask=masked(r),graded=r.grade&&!mask?grade.get(r):null;
   g.filter=r.grade&&!graded?gradientGrade:'none';g.drawImage(mask||graded||r.element,0,0);sourceDraws++;
  }finally{g.restore();}
 }
 function shadowBox(r,s){
  const [x,y,w,h]=projectWorldRect(r,[(s.u-s.rx)/100,(s.v-s.ry)/100,(s.u+s.rx)/100,(s.v+s.ry)/100]);
  return [x-2,y-2,w+4,h+4];
 }
 // Only allocate the small receiver-local footprint of the existing
 // gradient; no readback, full-sprite mask or full-screen intermediate.
 const shadeCanvas=document.createElement('canvas');
 function drawShadow(g,r,s,x=0,y=0){
  const u=s.u*r.w/100,v=s.v*r.h/100,rx=s.rx*r.w/100,ry=s.ry*r.h/100;
  const box=clipBox([u-rx-1,v-ry-1,2*rx+2,2*ry+2],r.w,r.h);if(!box)return;
  const [l,t,w,h]=box;shadeCanvas.width=w;shadeCanvas.height=h;const sg=canvas2D(shadeCanvas);if(!sg)throw Error('World shadow context unavailable');
  sg.save();sg.translate(u-l,v-t);sg.scale(rx,ry);
  const gradient=sg.createRadialGradient(0,0,0,0,0,1);gradient.addColorStop(0,'rgba(25,20,34,'+s.alpha+')');gradient.addColorStop(.55,'rgba(32,25,39,'+s.alpha*.45+')');gradient.addColorStop(1,'rgba(32,25,39,0)');
  sg.fillStyle=gradient;sg.fillRect(-1,-1,2,2);sg.restore();sg.globalCompositeOperation='destination-in';sg.drawImage(r.element,l,t,w,h,0,0,w,h);
  g.save();try{transform(g,r,x,y);applyClip(g,r);g.drawImage(shadeCanvas,l,t);sourceDraws++;}finally{g.restore();}
 }
 function release(id){const e=cache.get(id);if(!e)return;e.canvas.width=e.canvas.height=0;cachePixels-=e.pixels;cache.delete(id);}
 function currentCommands(records,shadows){
  const commands=[];
  for(const r of records){
   const signature=keyOf(r),h=history.get(r.id),quiet=h?.key===signature?h.quiet+1:0;
   history.set(r.id,{key:signature,quiet,changed:h&&h.key!==signature?epoch:h?.changed??-Infinity});
   const box=worldSourceBounds(r),fixed=quiet>=3&&epoch-(history.get(r.id).changed??epoch)>90;
   commands.push({r,box,fixed,key:signature});
   const shade=shadows.get(r.element);if(shade?.alpha>0)commands.push({r,box:shadowBox(r,shade),shadow:shade,fixed:false});
  }
  return commands;
 }
 function runs(commands){
  const out=[];
  for(const c of commands){
   const prev=out.at(-1);
   if(c.fixed&&prev?.fixed&&prev.children.length<24)prev.children.push(c);
   else out.push({fixed:c.fixed,children:[c]});
  }
  return out.flatMap(run=>{
   const box=regionOf(run.children,width,height);if(!box)return [];
   return [{...run,box,key:run.fixed&&run.children.length>1?run.children.map(c=>c.key).join('|'):null}];
  });
 }
 function build(run){
  const [x,y,w,h]=run.box,pixels=w*h;
  if(pixels>width*height*1.5)return false;
  while(cachePixels+pixels>width*height*2&&cache.size)release(cache.keys().next().value);
  const tile=document.createElement('canvas');tile.width=w;tile.height=h;const g=canvas2D(tile);if(!g)return false;
  for(const c of run.children)draw(g,c.r,x,y);
  cache.set(run.key,{canvas:tile,box:run.box,pixels});cachePixels+=pixels;cacheBuilds++;return true;
 }
 function paint(pass,commands){
  if(!pass.rects.length)return 0;
  let draws=0;ctx.save();try{
   ctx.resetTransform();ctx.globalAlpha=1;ctx.filter='none';ctx.beginPath();
   for(const rect of pass.rects)ctx.rect(...rect);ctx.clip();ctx.clearRect(0,0,width,height);
   for(const i of pass.indices){
    const run=commands[i],e=cache.get(run.key);
    if(e){ctx.resetTransform();ctx.globalAlpha=1;ctx.filter='none';ctx.drawImage(e.canvas,e.box[0],e.box[1]);draws++;cacheHits++;continue;}
    for(const c of run.children){if(c.shadow)drawShadow(ctx,c.r,c.shadow);else draw(ctx,c.r);draws++;}
   }
  }finally{ctx.restore();}
  return draws;
 }
 return {
  kind:'retained-dirty-canvas',prime:()=>true,progress:()=>({loaded:registry.count,total:registry.count}),
  cacheStats:()=>({runs:cache.size,pixels:cachePixels,builds:cacheBuilds,hits:cacheHits,sourceDraws,grade:grade.stats(),totalPixels,fullCount,partialCount,skipped,lastPlan}),
  render(){
   epoch++;
   const records=registry.records.filter(r=>r.visible).sort(sceneOrder),shadows=registry.shadows??new Map(),notices=new Map((registry.retained?.takeTextures()??[]).map(e=>[e.record,e.rect]));
   registry.retained?.takeGeometry();grade.retain(records);
   const damage=[],next=new Map(),nextShadows=new Map();
   for(const r of records){
    const old=prior.get(r.id),box=worldSourceBounds(r),order=[r.z,r.localZ,r.nestedZ,r.order].join(':'),snapshot={generation:r.generation,revision:r.revision,geometry:r.geometryRevision,box,order};
    next.set(r.id,snapshot);
    if(!old||old.generation!==snapshot.generation||old.geometry!==snapshot.geometry||old.order!==order){if(old)damage.push(old.box);damage.push(box);}
    else if(old.revision!==r.revision)damage.push(...projectWorldDamage(r,notices.get(r)));
    const shade=shadows.get(r.element),previous=priorShadows.get(r.id);
    if(shade?.alpha>0){const box=shadowBox(r,shade);nextShadows.set(r.id,{shade:{...shade},box});if(!sameShadow(previous?.shade,shade)||old?.geometry!==r.geometryRevision||old?.revision!==r.revision){if(previous)damage.push(previous.box);damage.push(box);}}
    else if(previous)damage.push(previous.box);
   }
   for(const [id,r] of prior)if(!next.has(id))damage.push(r.box);
   for(const [id,r] of priorShadows)if(!nextShadows.has(id))damage.push(r.box);
   for(const [id,e] of masks)if(!next.has(id)){e.canvas.width=e.canvas.height=0;masks.delete(id);}
   for(const id of history.keys())if(!next.has(id))history.delete(id);
   const commands=runs(currentCommands(records,shadows));
   let plan=planWorldTiles(width,height,(!initialized||fullFrames)?null:damage,commands);
   // At most one cache build per frame; never rebuild unchanged runs.
   // Defer new run construction to a frame that already has damage.
   const candidate=plan.rects.length?commands.filter(c=>c.key&&!cache.has(c.key)).sort((a,b)=>b.children.length/(b.box[2]*b.box[3])-a.children.length/(a.box[2]*a.box[3]))[0]:null;
   const built=candidate&&build(candidate)?candidate.children.length:0;
   const newRuns=new Map(commands.filter(c=>cache.has(c.key)).map(c=>[c.key,c.box]));
   for(const [id,box] of priorRuns)if(!newRuns.has(id))damage.push(box);
   for(const [id,box] of newRuns)if(!priorRuns.has(id))damage.push(box);
   if(!plan.full)plan=planWorldTiles(width,height,damage,commands);
   priorRuns=newRuns;
   const draws=paint(plan,commands);
   prior=next;priorShadows=nextShadows;initialized=true;lastCommands=commands;
   totalPixels+=plan.pixels;if(plan.full)fullCount++;else if(plan.rects.length)partialCount++;else skipped++;
   lastPlan={pixels:plan.pixels,rects:plan.rects.length,commands:plan.indices.length,full:plan.full};
   return {drawCalls:draws,uploads:0,cacheBuildDraws:built};
  },
  // Compare partial and complete replay at an identical frozen pose using
  // identical source/runs. No test-only publication on the ordinary path.
  fullPaintProof(){if(!initialized)throw Error('World not initialized');paint(planWorldTiles(width,height,null,lastCommands),lastCommands);},
  dispose(){grade.dispose();for(const i of cache.keys())release(i);for(const e of masks.values())e.canvas.width=e.canvas.height=0;masks.clear();history.clear();shadeCanvas.width=shadeCanvas.height=0;}
 };
}
