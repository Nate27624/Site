// Private initial-view projection owner. Synchronous verified registry borrow,
// exact original cache and existing atlas pages. No responsive/runtime route.
import {claimNativeVerifiedPlateBorrow} from "./native-asset-registry.js";
import {NATIVE_PLATES,C75_MANIFEST_SHA} from "./native-asset-contract.js";
import {createViewportPlateCache} from "./viewport-plate-cache.js";
import {planProjectedStaticPlates,prepareProjectedStaticPlate,transformProjectedStaticCommands,PROJECTED_STATIC_LIMITS,plateViewKey} from "./native-static-projected-plates.js";
const F=Object.freeze,ids=new Set(NATIVE_PLATES);
const need=(ok,why)=>{if(!ok)throw Error("Private boot projection HOLD: "+why);};
const eq=(a,b)=>Array.isArray(a)&&Array.isArray(b)&&a.length===b.length&&a.every((v,i)=>Object.is(v,b[i]));
const imageSize=im=>[im?.naturalWidth??im?.width,im?.naturalHeight??im?.height];
const within=(r,l)=>r[0]>=l.x&&r[1]>=l.y&&r[0]+r[2]<=l.x+l.width&&r[1]+r[3]<=l.y+l.height;
const intersects=(a,b)=>a[0]<b[0]+b[2]&&b[0]<a[0]+a[2]&&a[1]<b[1]+b[3]&&b[1]<a[1]+a[3];
// Protect all uses of the nine overwritten original slots, including
// nested depth, stencil, native target/mesh, and actor state. A projected key
// is legal only as the key of its canonical top-level original plate command;
// transform verifies that source/quad/alpha/uniqueness before any draw.
function guardReferences(commands){
 function visit(v,allowKey=false,ancestors=new Set()){
  if(typeof v==="string"){need(!ids.has(v)||allowKey,"nested or foreign projected texture reference "+v);return;}
  if(!v||typeof v!=="object")return;
  need(!ancestors.has(v),"cycle in native command");ancestors.add(v);
  for(const [k,value] of Object.entries(v))visit(value,allowKey&&k==="key",ancestors);
  ancestors.delete(v);
 }
 need(Array.isArray(commands),"missing canonical ordered commands");
 for(const c of commands){
  need(c&&typeof c==="object","invalid command");
  for(const [k,value] of Object.entries(c))visit(value,k==="key"&&ids.has(c.key)&&(c.kind===undefined||c.kind==="sprite"));
 }
}
export function transformPrivateBootProjection(commands,plan,projection,rects,canvas,maxCommands){
 need(plan.mode==="projected"&&canvas.width===plan.view.width&&canvas.height===plan.view.height&&eq(projection,plan.view.projection)&&rects.length===1&&eq(rects[0],[0,0,canvas.width,canvas.height]),"changed backing or partial projected draw");
 guardReferences(commands);return transformProjectedStaticCommands(commands,plan,maxCommands);
}
export function preparePrivateBootProjection({map,atlas,view,images,sizes,borrowToken,hidden=()=>false,includeMonitor=false,allowLinear=false,rawSkyInventoryOnly=false,rawSkyTransferOnly=false,rawSkyWriter=null,rawSkyRuntime=false}){
 need(!hidden(),"hidden before source preparation");
 const rawSkyMode=rawSkyInventoryOnly||rawSkyRuntime,rawTransferMode=rawSkyTransferOnly||rawSkyRuntime;
 let borrow=claimNativeVerifiedPlateBorrow(borrowToken,images,sizes,map,{rawSkyInventoryOnly:rawSkyMode,rawSkyTransferOnly:rawTransferMode,rawSkyRuntime});need(borrow.manifestSHA256===C75_MANIFEST_SHA,"canonical manifest seal");
 const logicalCount=includeMonitor?55:54,rawPixels=16476022+(includeMonitor?771*287:0);
 need(typeof includeMonitor==="boolean"&&atlas.pages.length===2&&atlas.pixels===17777160&&atlas.sourcePixels===rawPixels&&atlas.locations.size===logicalCount&&eq(atlas.pages.map(p=>p.width),[3695,1910])&&eq(atlas.pages.map(p=>p.height),[3340,2846]),"exact dense atlas and optional monitor slot");
 need(Object.keys(sizes).length===logicalCount&&Object.keys(images).length===logicalCount-(rawSkyMode?1:0)&&(!rawSkyMode||includeMonitor&&!Object.hasOwn(images,"sky")),"exact borrowed texture inventory");
 for(const [id,loc] of atlas.locations){need(eq(sizes[id],[loc.width,loc.height])&&(rawSkyMode&&id==="sky"||eq(imageSize(images[id]),sizes[id])),"borrowed texture dimensions "+id);}
 const rawSky=rawSkyMode?borrow.rawSkyInventory():null;need(!rawSkyTransferOnly||rawSkyInventoryOnly&&rawSkyWriter&&typeof rawSkyWriter.transfer==="function"&&typeof borrow.consumeRawSky==="function","held typed RAW writer required");
 need(Object.isFrozen(view)&&Object.isFrozen(view.projection)&&Object.isFrozen(map),"mutable boot view or unsealed source map");
 const plan=planProjectedStaticPlates(map,atlas,view);need(plan.mode==="projected"||allowLinear===true&&plan.mode==="linear","ineligible initial view/projection cap; use separate verified linear arm");
 const projected=plan.mode==="projected";
 const stats={viewKey:plan.viewKey,sourceManifestSHA256:C75_MANIFEST_SHA,mode:allowLinear?"private-responsive-seed":"private-boot-only",logicalSources:0,logicalOriginals:0,logicalProjected:0,attemptedWrites:0,attemptedPixels:0,...(rawSkyRuntime?{attemptedRawBytes:0,acceptedRawBytes:0}:{}),acceptedWrites:0,acceptedPixels:0,projectedPixels:plan.projectedPixels,projectedParts:plan.partCount,atlasPixels:atlas.pixels,atlasPages:2,complete:false,disposed:false,firstComposeAccepted:false};
 let cache=projected?createViewportPlateCache({enabled:true,maxPixels:PROJECTED_STATIC_LIMITS.maxProjectedPixels}):null,writes=[],disposed=false,begun=false;
 const dispose=()=>{if(disposed)return;disposed=true;stats.disposed=true;try{cache?.reset();}finally{cache=null;writes=[];borrow=null;images=null;sizes=null;map=null;borrowToken=null;}};
 const gate=()=>{need(!disposed&&!hidden(),"borrow hidden or disposed");borrow.assertActive();};
 try{
  const prepared=new Map(),rows=new Map(plan.rows.map(r=>[r.id,r]));
  if(projected)for(const row of plan.rows){gate();const partWrites=prepareProjectedStaticPlate(plan,row,images[row.id],cache);need(!prepared.has(row.id)&&partWrites.length===row.parts.length,"projected source duplication");prepared.set(row.id,partWrites);}
  if(projected)need(cache.snapshot().count===9&&cache.snapshot().pixels===plan.projectedPixels,"actual cache inventory drift");
  // Validate the complete physical write inventory before any GL mutation.
  // Original sources remain registry-owned; projected parts are cache-owned.
  const rects=new Map(),bitmaps=new Set(),projectedSourceImages=new Set(Object.values(images));
  for(const [id,loc] of atlas.locations){
   const group=rawSkyMode&&id==="sky"?[F({id,page:loc.page,rect:F([loc.x,loc.y,loc.width,loc.height]),rawSky})]:projected&&ids.has(id)?prepared.get(id):[F({id,page:loc.page,rect:F([loc.x,loc.y,loc.width,loc.height]),image:images[id]})];
   need(group?.length>0,"missing source owner "+id);
   if(projected&&ids.has(id))need(group.length===rows.get(id).parts.length,"projected source owner count");
   for(let i=0;i<group.length;i++){
    const r=group[i];
    need(r.id===id&&r.page===loc.page&&r.rect.length===4&&r.rect.every(Number.isSafeInteger)&&r.rect[2]>0&&r.rect[3]>0&&within(r.rect,loc)&&(rawSkyMode&&id==="sky"?!Object.hasOwn(r,"image")&&r.rawSky===rawSky&&r.page===0&&eq(r.rect,[2054,721,1344,756])&&rawSky.bytes===r.rect[2]*r.rect[3]*4:eq(imageSize(r.image),r.rect.slice(2))),"invalid original slot physical write "+id);
    if(rawSkyMode&&id==="sky"){need(group.length===1&&r.rawSky.type==="packed-sky-raw","exact one typed RAW row");}
    else if(projected&&ids.has(id)){
     need(eq(r.rect,rows.get(id).parts[i].upload)&&!projectedSourceImages.has(r.image)&&!bitmaps.has(r.image),"foreign/duplicate projected bitmap "+id);bitmaps.add(r.image);
    }else need(r.image===images[id]&&eq(r.rect,[loc.x,loc.y,loc.width,loc.height]),"untouched source changed "+id);
    const pageRects=rects.get(r.page)??[];for(const prev of pageRects)need(!intersects(r.rect,prev),"overlapping physical source writes "+id);
    pageRects.push(r.rect);rects.set(r.page,pageRects);writes.push(r);
   }
  }
  need(prepared.size===(projected?9:0)&&writes.length===(projected?logicalCount-9+plan.partCount:logicalCount)&&writes.reduce((n,r)=>n+r.rect[2]*r.rect[3],0)===(projected?atlas.sourcePixels-plan.sourcePixels+plan.projectedPixels:atlas.sourcePixels),"exact physical write inventory");
  gate();
  if(rawSkyInventoryOnly){
   // A physical inventory witness only; never return image/raw handles, a
   // commit method, or any backend authority from this held branch.
   const inventory=F(writes.map(r=>F({id:r.id,page:r.page,rect:r.rect,kind:r.rawSky?"packed-sky-raw":"image",...(r.rawSky?{bytes:r.rawSky.bytes,sha256:r.rawSky.sha256}:{})}))),rows=inventory.filter(r=>r.kind==="packed-sky-raw");
   need(rows.length===1&&rows[0].id==="sky","one exact RAW sky");const transfer=rawSkyTransferOnly?rawSkyWriter.transfer({writes,consumeRawSky:borrow.consumeRawSky,assertActive:borrow.assertActive,logicalCount,physicalCount:inventory.length}):null;const result=F({sourceOnly:true,logicalCount,logicalImages:logicalCount-1,rawRows:1,mode:plan.mode,projectedParts:plan.partCount,atlasPixels:atlas.pixels,atlasPages:2,physicalRows:inventory.length,inventory,...(transfer?{transfer}:{})});dispose();return result;
  }
 }catch(e){dispose();throw e;}
 // Guard the actual upload transaction once before/after; do not claim any
 // accepted physical writes when GL reports error or a source call throws.
 function commit(write,guard,writeRaw=null){
  need(!begun&&!disposed&&typeof write==="function"&&typeof guard==="function"&&(!rawSkyRuntime||typeof writeRaw==="function"),"invalid/repeated transaction");
  begun=true;
  try{
   gate();need(guard()===true,"pre-mutation GPU guard");
   for(const r of writes){gate();stats.attemptedWrites++;stats.attemptedPixels+=r.rect[2]*r.rect[3];if(rawSkyRuntime&&r.rawSky){need(borrow.consumeRawSky(raw=>{stats.attemptedRawBytes=raw.byteLength;return writeRaw(r,raw);})===true,"typed RAW sky upload rejected");}else need(write(r)===true,"source upload rejected "+r.id);}
   gate();need(guard()===true,"post-upload GPU guard");
   stats.acceptedWrites=stats.attemptedWrites;stats.acceptedPixels=stats.attemptedPixels;if(rawSkyRuntime)stats.acceptedRawBytes=stats.attemptedRawBytes;stats.logicalSources=logicalCount;stats.logicalOriginals=logicalCount-(projected?9:0);stats.logicalProjected=projected?9:0;stats.complete=true;
   return true;
  }finally{dispose();}
 }
 function acceptedCompose(){need(stats.complete,"compose before accepted source upload");stats.firstComposeAccepted=true;}
 return F({plan,commit,dispose,acceptedCompose,snapshot:()=>F({...stats,attemptedBytes:stats.attemptedPixels*4,acceptedBytes:stats.acceptedPixels*4})});
}
// Pure boot view measurement. The pinned CSS/backing signature includes raw
// DPR and visual viewport; a change never reprojects hit authority in place.
export function measurePrivateBootView({w,h,dpr,visual=[w,h,1,0,0],rasterPolicy="balanced"}){
 need(rasterPolicy==="balanced"||rasterPolicy==="css-native","unknown raster policy");
 need([w,h].every(x=>Number.isSafeInteger(x)&&x>0)&&Number.isFinite(dpr)&&dpr>0&&Array.isArray(visual)&&visual.length===5&&visual.every(Number.isFinite),"invalid layout measurement");
 // One viewport-size/detail budget on every platform. Tiny presented
 // details need more device samples when the CSS short side is narrow.
 // Smoothstep from 2.1M (<=600 CSS px, original ceiling) to the measured 1.6M desktop
 // preference (>=780 px); the explicit CSS-native diagnostic selects 1.2M.
 // Both are platform-independent, retain native CSS as a floor and the
 // original 2.1M cap; the default measurement identity is unchanged.
 const short=Math.min(w,h),u=Math.max(0,Math.min(1,(short-600)/180)),preferred=2100000-(rasterPolicy==="css-native"?900000:500000)*u*u*(3-2*u);
 const area=Math.max(1,w*h),density=Math.min(dpr,Math.max(1,Math.sqrt(preferred/area)),Math.sqrt(2100000/area)),width=Math.max(1,Math.floor(w*density)),height=Math.max(1,Math.floor(h*density)),unit=Math.min((w-2*Math.min(26,Math.max(8,w*.012)))/1344,h/862),left=(w-1344*unit)/2,top=(h-756*unit)/2;
 const view=F({w,h,width,height,unit,left,top,skyScale:Math.max(w/1344,h/756)/unit,projection:F([width/w*unit,height/h*unit,width/w*left,height/h*top]),rects:F([F([0,0,width,height])])});
 return F({view,key:JSON.stringify([plateViewKey(view),dpr,visual,...(rasterPolicy==="css-native"?[rasterPolicy]:[])]),dpr,visual:F([...visual]),...(rasterPolicy==="css-native"?{rasterPolicy}:{})});
}
export function createPrivateBootViewGuard({measure,stop}){
 need(typeof measure==="function"&&typeof stop==="function","missing private view guard ports");
 const initial=measure();let invalid=false,checks=0;
 function check(){if(invalid)return false;checks++;let next;try{next=measure();}catch(e){invalid=true;stop(e);return false;}if(next.key!==initial.key){invalid=true;stop(Error("Private boot-only layout changed; reload required"));return false;}return true;}
 return F({initial,check,read(){need(check(),"stale boot view");return initial.view;},allowInput:check,snapshot:()=>F({key:initial.key,invalid,checks})});
}
