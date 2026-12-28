// One device-pixel damage transaction for the retained world. The source
// graph owns transforms and paint revisions; the planner owns only pixels.
const overlaps=(a,b)=>a[0]<b[0]+b[2]&&b[0]<a[0]+a[2]&&a[1]<b[1]+b[3]&&b[1]<a[1]+a[3];
export function projectWorldRect(r,local=[0,0,1,1]){
 const [x,y,x1,y1,x2,y2]=r.geometry,[l,t,rr,b]=local;
 const points=[[l,t],[rr,t],[l,b],[rr,b]].map(([u,v])=>[x+(x1-x)*u+(x2-x)*v,y+(y1-y)*u+(y2-y)*v]);
 const xs=points.map(p=>p[0]),ys=points.map(p=>p[1]),a=Math.min(...xs),c=Math.min(...ys);
 return [a,c,Math.max(...xs)-a,Math.max(...ys)-c];
}
export function worldSourceBounds(r){
 const a=r.effects?.clip??[0,0,1,1],b=r.coverage??[0,0,1,1],clip=[Math.max(a[0],b[0]),Math.max(a[1],b[1]),Math.min(a[2],b[2]),Math.min(a[3],b[3])];
 if(clip[2]<=clip[0]||clip[3]<=clip[1])return [0,0,0,0];
 // Two physical pixels cover source sampling and transformed edges.
 const [x,y,w,h]=projectWorldRect(r,clip);
 return [x-2,y-2,w+4,h+4];
}
export function projectWorldDamage(r,dirty){
 if(!dirty)return [worldSourceBounds(r)];
 const list=Array.isArray(dirty[0])?dirty:[dirty];
 if(!list.length||list.some(d=>!Array.isArray(d)||d.length!==4||!d.every(Number.isFinite)))return [worldSourceBounds(r)];
 return list.map(([x,y,w,h])=>{
  const [l,t,a,b]=projectWorldRect(r,[x/r.w,y/r.h,(x+w)/r.w,(y+h)/r.h]);
  return [l-2,t-2,a+4,b+4];
 });
}
// A single disjoint clip made of tile row runs; vertical adjacency is
// merged only when the horizontal runs are identical. Nothing is painted
// more than once, and a command touching many tiles still replays once.
export function planWorldTiles(width,height,damage,commands,{tile=32,fullRatio=.65}={}){
 const full=[0,0,width,height],cols=Math.ceil(width/tile),rows=Math.ceil(height/tile),bits=new Uint8Array(cols*rows);
 if(damage===null)return {rects:[full],indices:commands.map((_,i)=>i),pixels:width*height,full:true};
 for(const [x,y,w,h] of damage){
  if(!(w>0&&h>0))continue;
  const l=Math.max(0,Math.floor(x/tile)),t=Math.max(0,Math.floor(y/tile)),r=Math.min(cols,Math.ceil((x+w)/tile)),b=Math.min(rows,Math.ceil((y+h)/tile));
  if(r<=l||b<=t)continue;
  for(let yy=t;yy<b;yy++)bits.fill(1,yy*cols+l,yy*cols+r);
 }
 let prev=new Map(),rects=[],pixels=0;
 for(let y=0;y<rows;y++){
  const next=new Map();
  for(let x=0;x<cols;){
   if(!bits[y*cols+x]){x++;continue;}
   const l=x;while(x<cols&&bits[y*cols+x])x++;
   const key=l+':'+x,h=Math.min(tile,height-y*tile),w=Math.min(width,x*tile)-l*tile;
   const old=prev.get(key),rect=old??[l*tile,y*tile,w,0];
   if(!old)rects.push(rect);rect[3]+=h;pixels+=w*h;next.set(key,rect);
  }
  prev=next;
 }
 if(pixels>=width*height*fullRatio)return {rects:[full],indices:commands.map((_,i)=>i),pixels:width*height,full:true};
 return {rects,indices:commands.flatMap((c,i)=>rects.some(r=>overlaps(r,c.box))?[i]:[]),pixels,full:false};
}

// Keep committed world pixels independent of the mutable source records.
// Geometry and order changes invalidate old AND new output footprints.
// Paint notices carry authored partial rectangles, never sampled alpha.
function shadowBox(r,s){
 if(!s||!(s.alpha>0&&s.rx>0&&s.ry>0))return null;
 const [x,y,w,h]=projectWorldRect(r,[(s.u-s.rx)/100,(s.v-s.ry)/100,(s.u+s.rx)/100,(s.v+s.ry)/100]);
 return [x-2,y-2,w+4,h+4];
}
const shadeKey=s=>s&&s.alpha>0?[s.u,s.v,s.rx,s.ry,s.alpha].join('|'):null;
export function createGpuWorldDamageTracker(width,height,{tile=32,fullRatio=.68}={}){
 let prior=new Map(),priorOrder=null;
 return {
  plan(records,notices,shadows=new Map(),orderVersion=0){
   const current=new Map(),textureChanges=new Map(notices.map(n=>[n.record,n.rect])),damage=[];
   const full=priorOrder===null||priorOrder!==orderVersion;
   for(const r of records){
    if(!r.visible)continue;
    const shade=shadows.get(r.element),state={revision:r.revision,geometry:r.geometryRevision,box:worldSourceBounds(r),shade:shadeKey(shade),shadowBox:shadowBox(r,shade)};
    current.set(r,state);const old=prior.get(r);
    if(!old||old.geometry!==state.geometry){if(old)damage.push(old.box);damage.push(state.box);}
    else if(old.revision!==state.revision||textureChanges.has(r))damage.push(...projectWorldDamage(r,textureChanges.get(r)));
    if(!old||old.shade!==state.shade||old.geometry!==state.geometry){
     if(old?.shadowBox)damage.push(old.shadowBox);if(state.shadowBox)damage.push(state.shadowBox);
    }
   }
   for(const [r,old] of prior)if(!current.has(r)){damage.push(old.box);if(old.shadowBox)damage.push(old.shadowBox);}
   const mask=planWorldTiles(width,height,full?null:damage,[],{tile,fullRatio});
   // Commit only after successful GPU publication. Context loss/failure can
   // discard the target without leaving its shadow state half-updated.
   return {...mask,commit(){prior=current;priorOrder=orderVersion;}};
  },
  invalidate(){prior=new Map();priorOrder=null;}
 };
}
