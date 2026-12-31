// Experimental viewport-resolution immutable plate textures. No extra DOM canvas,
// no independent render loop, no readback. Release on resize and backgrounding
// unless a bounded, explicit same-projection parked retention experiment is selected.
import {plateSubrects} from "./plate-subrect.js";
export function viewportPlateBounds(rect,m,viewport){
  const [x,y,w,h]=rect,[sx,sy,tx,ty]=m,[vw,vh]=viewport;
  const l=Math.max(0,Math.floor(x*sx+tx)-1),t=Math.max(0,Math.floor(y*sy+ty)-1);
  const r=Math.min(vw,Math.ceil((x+w)*sx+tx)+1),b=Math.min(vh,Math.ceil((y+h)*sy+ty)+1);
  return [l,t,Math.max(0,r-l),Math.max(0,b-t)];
}
// A short-lived estimate, not GPU timing. Use a lower median of at most five
// actual successful allocations. Bound first-sample spikes relative to the
// measured density of substantial entries, plus a fixed safety ceiling.
function costAwareOrder(candidates,samples,limit){
  const measured=candidates.map(([image,entry],index)=>{
    const sorted=(samples.get(image)??[]).slice().sort((a,b)=>a-b);
    const ms=sorted.length?sorted[Math.floor((sorted.length-1)/2)]:null;
    return {image,entry,index,ms};
  });
  const rates=measured.filter(x=>x.ms!==null&&x.entry.size>=65536)
    .map(x=>x.ms/x.entry.size).sort((a,b)=>a-b);
  const rate=rates.length?rates[Math.floor((rates.length-1)/2)]:null;
  if(!measured.some(x=>x.ms!==null))return candidates;
  // Estimate unmeasured entries using a conservative density only when a
  // reference exists. No permanent penalties or OS/asset-name magic.
  for(const item of measured){
    const estimate=item.ms??(rate===null?0:rate*item.entry.size*0.5);
    const bounded=rate===null?estimate:Math.min(estimate,Math.max(2,rate*item.entry.size*4));
    item.score=Math.round(Math.min(100,Math.max(0,bounded))*4);
  }
  // Ten actual entries today; bound enumeration even if more art is added.
  // Tie-break by less memory, then stable largest-first order. Large future sets
  // use deterministic density-greedy, still bounded by the same exact cap.
  let selected=[];
  if(measured.length<=14){
    let bestScore=-1,bestPixels=Infinity,chosen=[];
    function visit(i,pixels,score){
      if(i===measured.length){
        if(score>bestScore||(score===bestScore&&pixels<bestPixels)){
          bestScore=score;bestPixels=pixels;selected=chosen.slice();
        }
        return;
      }
      const item=measured[i],next=pixels+item.entry.size;
      if(next<=limit){chosen.push(item);visit(i+1,next,score+item.score);chosen.pop();}
      visit(i+1,pixels,score);
    }
    visit(0,0,0);
  }else{
    let pixels=0;
    for(const item of measured.slice().sort((a,b)=>b.score/b.entry.size-a.score/a.entry.size||a.index-b.index)){
      if(pixels+item.entry.size<=limit){selected.push(item);pixels+=item.entry.size;}
    }
  }
  // Fill residual capacity in the original largest-first order. This avoids
  // needlessly evicting zero-timer entries and preserves exact pixel accounting.
  const chosen=new Set(selected.map(x=>x.image));
  return [...selected.map(({image,entry})=>[image,entry]),...candidates.filter(([image])=>!chosen.has(image))];
}
export function createViewportPlateCache({enabled=false,maxPixels=6000000,profileBuild=null,costAwarePark=false,holdEvictedOnRestore=false}={}){
  const entries=new Map(),costSamples=costAwarePark?new Map():null;let pixels=0,count=0,parkedKey=null,holdMissing=false;
  function reset(){
    for(const entry of entries.values())if(entry)for(const part of entry.parts)part.bitmap.close();
    entries.clear();costSamples?.clear();pixels=0;count=0;parkedKey=null;holdMissing=false;
  }
  // Keep whole immutable entries only. Default opt-in remains largest-first;
  // the separate cost-aware experiment selects measured rebuild savings.
  // Retain denied (null) records for this exact projection so resume cannot
  // change the original admission order or resurrect a denied plate.
  function park(key,limit){
    if(typeof key!=="string"||!Number.isSafeInteger(limit)||limit<=0){reset();return null;}
    limit=Math.min(limit,maxPixels);
    const largestFirst=[...entries].filter(([,entry])=>entry).sort((a,b)=>b[1].size-a[1].size);
    const candidates=costSamples?costAwareOrder(largestFirst,costSamples,limit):largestFirst;
    const kept=new Set();let retainedPixels=0;const retained=[];
    for(const [image,entry] of candidates){
      if(retainedPixels+entry.size>limit)continue;
      kept.add(image);retainedPixels+=entry.size;
      retained.push({name:(image.src??image.url??"").split("/").at(-1),pixels:entry.size});
    }
    for(const [image,entry] of candidates)if(!kept.has(image)){
      for(const part of entry.parts)part.bitmap.close();
      if(holdEvictedOnRestore)entries.set(image,null);
      else entries.delete(image);
    }
    pixels=retainedPixels;count=kept.size;parkedKey=key;
    // No synchronous admission on resumed projection; no deferred queue.
    holdMissing=holdEvictedOnRestore;
    return {pixels,count,limit,retained};
  }
  function invalidateParked(key){
    if(parkedKey===null||parkedKey===key)return false;
    reset();return true;
  }
  function restore(key){
    if(parkedKey!==null&&parkedKey===key){parkedKey=null;return true;}
    reset();return false;
  }
  function get(image,rect,m,viewport,support){
    if(!enabled||typeof OffscreenCanvas!=="function")return null;
    if(entries.has(image))return entries.get(image);
    if(holdMissing)return null;
    const bounds=viewportPlateBounds(rect,m,viewport);
    const [l,t,w,h]=bounds;
    if(!w||!h){entries.set(image,null);return null;}
    const parts=[];
    try{
      // Offline tile supports cover every nonzero source alpha sample.
      // Project once to backing pixels, with guard for interpolation.
      const [x,y,rw,rh]=rect,[sx,sy,tx,ty]=m;
      const projected=support?.map(([u,v,uw,vh])=>{
        const lx=Math.floor((x+u*rw)*sx+tx)-3,ty0=Math.floor((y+v*rh)*sy+ty)-3;
        const rx=Math.ceil((x+(u+uw)*rw)*sx+tx)+3,by=Math.ceil((y+(v+vh)*rh)*sy+ty)+3;
        return [lx,ty0,rx-lx,by-ty0];
      });
      // Project once, then crop disjoint integer copies of the original
      // raster. Only split plates when this at least halves retained area.
      const cuts=projected && plateSubrects(bounds,w,h,projected,{guard:0,maxRegions:4,drawPenalty:0});
      const area=cuts?.reduce((sum,{source:[,,a,b]})=>sum+a*b,0);
      const pack=area>0 && area*2<=w*h;
      const size=pack?area:w*h;
      if(pixels+size>maxPixels){entries.set(image,null);return null;}
      const scratch=new OffscreenCanvas(w,h),context=scratch.getContext("2d",{alpha:true});
      if(!context)return null;
      context.setTransform(sx,0,0,sy,tx-l,ty-t);
      context.drawImage(image,...rect);
      if(pack){
        for(const {source:[a,b,p,q],dest} of cuts){
          const tile=new OffscreenCanvas(p,q);
          const brush=tile.getContext("2d",{alpha:true});
          if(!brush)throw new Error("Plate tile unavailable");
          brush.drawImage(scratch,a,b,p,q,0,0,p,q);
          parts.push({bounds:dest,bitmap:tile.transferToImageBitmap()});
        }
        scratch.width=scratch.height=1;
      }else parts.push({bounds,bitmap:scratch.transferToImageBitmap()});
      const entry={parts,bounds,support:projected,size};
      entries.set(image,entry);pixels+=size;count++;
      return entry;
    }catch{
      for(const part of parts)part.bitmap.close();
      entries.set(image,null);return null;}
  }
  function draw(ctx,image,rect,m,viewport,dirty,support){
    if(parkedKey!==null)return null;
    const start=(profileBuild||costSamples)&&enabled&&typeof OffscreenCanvas==="function"&&!holdMissing&&!entries.has(image)?performance.now():null;
    const entry=get(image,rect,m,viewport,support);
    if(start!==null){
      const elapsed=performance.now()-start;
      profileBuild?.(elapsed,image,entry?.size??0);
      if(costSamples&&entry&&Number.isFinite(elapsed)&&elapsed>0){
        const recent=costSamples.get(image)??[];
        if(recent.length===5)recent.shift();
        recent.push(Math.min(100,elapsed));costSamples.set(image,recent);
      }
    }
    if(!entry)return null;
    const [sx,sy,tx,ty]=m;
    // Backing-pixel aligned integer copy. Preserve existing device-space clip.
    let damage=dirty?.map(([x,y,bw,bh])=>[Math.floor(x*sx+tx),Math.floor(y*sy+ty),Math.ceil(bw*sx)+2,Math.ceil(bh*sy)+2])??null;
    if(entry.support){
      if(damage){
        const intersections=[];
        for(const [a,b,aw,ah] of damage)for(const [c,d,cw,ch] of entry.support){
          const x=Math.max(a,c),y=Math.max(b,d),r=Math.min(a+aw,c+cw),v=Math.min(b+ah,d+ch);
          if(r>x&&v>y)intersections.push([x,y,r-x,v-y]);
        }
        damage=intersections;
      }else damage=entry.support;
    }
    let sourcePixels=0,draws=0;
    ctx.setTransform(1,0,0,1,0,0);
    try{
      for(const {bitmap,bounds} of entry.parts){
        const [l,t,w,h]=bounds;
        const crops=plateSubrects(bounds,w,h,damage,entry.support?{maxRegions:6}:undefined);
        draws+=crops.length;
        for(const crop of crops){
          if(crop.full)ctx.drawImage(bitmap,l,t);
          else ctx.drawImage(bitmap,...crop.source,...crop.dest);
          sourcePixels+=crop.source[2]*crop.source[3];
        }
      }
    }finally{ctx.setTransform(sx,0,0,sy,tx,ty);}
    return {sourcePixels,draws,sparse:!!entry.support};
  }
  return {draw,reset,park,invalidateParked,restore,snapshot:()=>({pixels,count,maxPixels})};
}
