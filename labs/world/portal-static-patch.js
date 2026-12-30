// Unqualified opt-in experiment, exact frozen portal stage only.
// Keep opaque base -> animated portal -> separate partial-alpha house and
// sofa in original z-order. Never read scene pixels or create a visible layer.
export const ASSET_SET="52ebfb90bd7099b67988573db218a8180e5e086f3a940341301cc1eba3d2f091";
export const PATCH_PLATES=Object.freeze(["base-consolidated-0","house-3","sofa-0"]);
export const PORTAL_BOX=Object.freeze([417.50666666666666,198.06027397260272,64.50333333333333,138.81643835616438]);
const ORDER={
 base:["base-0","sky-city","base-consolidated-0","kitchen-pan-0","kitchen-pan-1","kitchen-pan-2","kitchen-pan-3","kitchen-fridge","stool-0","stool-1","stool-2","wall-clock","desk-chair-model"],
 pond:["pond-0","pond-surface","pond-flight","pond-1"],
 house:["house-consolidated-1","water-crest","frog-splash","windmill","orrery","house-3","observatory-library","library-east","open-journal"],
 sofa:["sofa-0","cat","cat-dreams"],
 table:["coffee-table","table-consolidated-2","brass-scope","frog","frog-flight","mountain-screen","beanbag","printer","mailbox","mail-door","mail-flag","mail-letter","turtle"],
 rails:["rails-0"]
};
export function staticPortalPlan(map,box,assetSet){
 if(assetSet!==ASSET_SET||!Array.isArray(box)||box.length!==4||
    box.some((v,i)=>!Number.isFinite(v)||Math.abs(v-PORTAL_BOX[i])>.001))return null;
 if(!map.painterBands||Object.keys(map.painterBands).length!==Object.keys(ORDER).length)return null;
 for(const [band,ids]of Object.entries(ORDER)){
  const slots=map.painterBands[band];
  if(!Array.isArray(slots)||slots.length!==ids.length||slots.some((s,i)=>(s.plate??s.effect)!==ids[i]))return null;
 }
 // Exact asset fingerprint + audited layer order are both mandatory.
 const dynamic=Object.values(map.painterBands).flat().filter(s=>s.effect).map(s=>map.boxes[s.effect]);
 for(const id of ["blossom-sway","water-flow","reading-lamp"])dynamic.push(map.boxes[id]);
 dynamic.push([152,393,123,186]);
 if(dynamic.some(b=>!Array.isArray(b)||b.length!==4||!b.every(Number.isFinite)))return null;
 return {box:box.slice(),dynamic};
}
export function projectBox([x,y,w,h],[sx,sy,tx,ty],[vw,vh]){
 const l=Math.max(0,Math.floor(x*sx+tx)),t=Math.max(0,Math.floor(y*sy+ty));
 const r=Math.min(vw,Math.ceil((x+w)*sx+tx)),b=Math.min(vh,Math.ceil((y+h)*sy+ty));
 return [l,t,Math.max(0,r-l),Math.max(0,b-t)];
}
export function projectOrdinaryDamage([x,y,w,h],{left,top,unit,sx,sy}){
 // Preserve the existing math/order exactly, not merely an algebraically
 // equivalent affine transform (floating-boundary errors matter).
 return [Math.floor((left+x*unit)*sx),Math.floor((top+y*unit)*sy),
         Math.ceil(w*unit*sx)+2,Math.ceil(h*unit*sy)+2];
}
export const overlap=(a,b)=>a[2]>0&&a[3]>0&&b[2]>0&&b[3]>0&&
 a[0]<b[0]+b[2]&&a[0]+a[2]>b[0]&&a[1]<b[1]+b[3]&&a[1]+a[3]>b[1];
export function staticPortalEligibility(plan,view,viewport,damage,actors=[]){
 const {left,top,unit,sx,sy}=view,m=[sx*unit,sy*unit,sx*left,sy*top];
 const box=projectBox(plan.box,m,viewport);
 if(!box[2]||!box[3])return {box,m,reason:"offscreen"};
 // Clip bounds are half-open backing pixels. Mobile cat dream clip overlaps.
 if(plan.dynamic.some(b=>overlap(box,projectBox(b,m,viewport))))return {box,m,reason:"dynamic-support"};
 if([...damage,...actors].some(b=>overlap(box,projectOrdinaryDamage(b,view))))return {box,m,reason:"ordinary-damage"};
 return {box,m,reason:null};
}
export function createStaticPortalPatch(plan,{maxPixels=100000,makeSurface=(w,h)=>new OffscreenCanvas(w,h)}={}){
 let cache=null,attemptedKey=null,builds=0,uses=0,releases=0,failures=0;
 const reasons={};
 function reset(){if(cache){for(const b of cache.bitmaps)b.close();releases++}cache=null;attemptedKey=null}
 function reject(reason){reasons[reason]=(reasons[reason]??0)+1;return false}
 function prepare(view,viewport,damage,actors,sprites,rects){
  const e=staticPortalEligibility(plan,view,viewport,damage,actors);
  if(e.reason)return reject(e.reason);
  const [l,t,w,h]=e.box,[sx,sy,tx,ty]=e.m,key=[...e.m,...viewport,...e.box].join("/");
  if(cache?.key===key)return true;
  if(attemptedKey===key)return reject("cache-unavailable");
  reset();attemptedKey=key;
  if(w*h*PATCH_PLATES.length>maxPixels)return reject("budget");
  const bitmaps=[];
  try{
   for(const name of PATCH_PLATES){
    if(!sprites[name]||!rects[name])throw Error("Unaudited source plate");
    const scratch=makeSurface(w,h),g=scratch.getContext("2d",{alpha:true});
    if(!g)throw Error("Unavailable patch context");
    // Same registered source-to-viewport affine as existing viewport cache.
    g.setTransform(sx,0,0,sy,tx-l,ty-t);g.drawImage(sprites[name],...rects[name]);
    bitmaps.push(scratch.transferToImageBitmap());scratch.width=scratch.height=1;
   }
   cache={key,box:e.box,m:e.m,bitmaps};builds++;return true;
  }catch{for(const b of bitmaps)b.close();failures++;return reject("build-failed")}
 }
 function draw(ctx,paintPortal){
  if(!cache)throw Error("Portal patch unavailable");
  const [l,t,w,h]=cache.box,[sx,sy,tx,ty]=cache.m,[base,house,sofa]=cache.bitmaps;
  ctx.save();
  try{
   ctx.setTransform(1,0,0,1,0,0);ctx.beginPath();ctx.rect(l,t,w,h);ctx.clip();
   ctx.drawImage(base,l,t);ctx.setTransform(sx,0,0,sy,tx,ty);paintPortal();
   ctx.setTransform(1,0,0,1,0,0);ctx.drawImage(house,l,t);ctx.drawImage(sofa,l,t);uses++;
  }finally{ctx.restore();}
  return {draws:4,patchSourcePixels:w*h*3};
 }
 return {prepare,draw,reset,snapshot:()=>({builds,uses,releases,failures,reasons:{...reasons},
   pixels:cache?cache.box[2]*cache.box[3]*cache.bitmaps.length:0,box:cache?.box.slice()??null,maxPixels})};
}
