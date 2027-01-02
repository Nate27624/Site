import {GEAR_PLATE_ROW} from "./native-original-lab-gear.js";
import {STEW_SELECTED} from "./native-kitchen-stew-room.js";
import {SAKURA_CLEAN,SAKURA_BYTES,SAKURA_DEST} from "./native-sakura-isle-room.js";
import {OUTER_PARENT,OUTER_CLEAN,OUTER_BYTES,OUTER_DEST} from "./native-original-west-isle.js";
// Optional source-only projected immutable plate ownership. No renderer entry
// uses it yet. Preserve original slots, source math and one GPU atlas/clock.
import {VAULT_PARENT} from "./native-study-vault-room.js";
import {NATIVE_PLATES,NATIVE_ASSET_ALIASES,C75_MANIFEST_SHA} from "./native-asset-contract.js";
import {PROJECTOR_CLEAN,PROJECTOR_BYTES,PROJECTOR_DEST} from "./native-star-projector-room.js";
import {COFFEE_COMPOSED_TABLE_PLATE_ROW} from "./native-coffee-table-composed-source.js";
import {COMPOSED_TABLE_PLATE_ROW} from "./native-study-workshop-table.js";
import {createViewportPlateCache,viewportPlateBounds} from "./viewport-plate-cache.js";
import {plateSubrects} from "./plate-subrect.js";
const F=Object.freeze,verifiedGenerations=new WeakMap();
const require=(ok,why)=>{if(!ok)throw Error("Projected plate HOLD: "+why);};
const eq=(a,b)=>Array.isArray(a)&&Array.isArray(b)&&a.length===b.length&&a.every((x,i)=>Object.is(x,b[i]));
export const PROJECTED_STATIC_LIMITS=F({maxProjectedPixels:1800000,maxParts:32,maxScratchPixels:650000,maxFullSourcePixels:6902860,maxAtlasPixels:20000000,minSourcePerDevice:2});
const rectQuad=([x,y,w,h])=>[x,y,x+w,y,x,y+h,x+w,y+h];
const sizeOf=image=>[image?.naturalWidth??image?.width,image?.naturalHeight??image?.height];
const positiveInt=x=>Number.isSafeInteger(x)&&x>0;
const inside=([x,y,w,h],[X,Y,W,H])=>x>=X&&y>=Y&&x+w<=X+W&&y+h<=Y+H;
const overlaps=([x,y,w,h],[X,Y,W,H])=>x<X+W&&X<x+w&&y<Y+H&&Y<y+h;
const sumPixels=rows=>rows.reduce((n,[,,w,h])=>n+w*h,0);
const svgRect=([,l,t,r,b])=>[l/1.5-28,t/1.5-53,(r-l)/1.5,(b-t)/1.5];
export function plateViewKey(view){
 require(view&&[view.w,view.h,view.width,view.height].every(positiveInt)&&Array.isArray(view.projection)&&view.projection.length===4&&view.projection.every(Number.isFinite)&&view.projection[0]>0&&view.projection[1]>0&&Number.isFinite(view.unit)&&view.unit>0&&Number.isFinite(view.left)&&Number.isFinite(view.top)&&Number.isFinite(view.skyScale)&&view.skyScale>0&&Array.isArray(view.rects)&&view.rects.length>0&&view.rects.every(r=>Array.isArray(r)&&r.length===4&&r.every(Number.isFinite)),"invalid view");
 return JSON.stringify([view.w,view.h,view.width,view.height,view.unit,view.left,view.top,...view.projection,view.skyScale,view.rects]);
}
function projectedGeometry(rect,m,viewport,support){
 const bounds=viewportPlateBounds(rect,m,viewport),[l,t,w,h]=bounds;
 require(w>0&&h>0,"empty projected plate");
 const [x,y,rw,rh]=rect,[sx,sy,tx,ty]=m;
 // Same source transform/support math as literal viewport-plate-cache.js;
 // actual preparation below cross-checks every integer part and returned copy.
 const projected=support?.map(([u,v,uw,vh])=>{
  const lx=Math.floor((x+u*rw)*sx+tx)-3,ty0=Math.floor((y+v*rh)*sy+ty)-3;
  const rx=Math.ceil((x+(u+uw)*rw)*sx+tx)+3,by=Math.ceil((y+(v+vh)*rh)*sy+ty)+3;
  return [lx,ty0,rx-lx,by-ty0];
 });
 const cuts=projected&&plateSubrects(bounds,w,h,projected,{guard:0,maxRegions:4,drawPenalty:0}),area=cuts?.reduce((sum,{source:[,,a,b]})=>sum+a*b,0),pack=area>0&&area*2<=w*h;
 const parts=(pack?cuts.map(c=>c.dest):[bounds]).map(b=>F({bounds:F([...b]),copies:F(plateSubrects(b,b[2],b[3],projected??null,projected?{maxRegions:6}:undefined).map(c=>F({source:F([...c.source]),dest:F([...c.dest]),full:c.full})))}));
 return F({bounds:F(bounds),parts:F(parts),pixels:sumPixels(parts.map(p=>p.bounds)),scratchPixels:w*h});
}
export function planProjectedStaticPlates(map,atlas,view,limits=PROJECTED_STATIC_LIMITS){
 const key=plateViewKey(view),[sx,sy]=view.projection,ratio=Math.min(1.5/sx,1.5/sy);
 require((atlas.locations.size===54||atlas.locations.size===55)&&atlas.pages.length===2&&atlas.pixels<=limits.maxAtlasPixels&&NATIVE_PLATES.length===9,"exact original dense atlas scope");
 if(atlas.locations.size===55){const monitor=atlas.locations.get("deskMonitors");require(monitor?.page===1&&monitor.x===505&&monitor.y===2505&&monitor.width===771&&monitor.height===287&&atlas.pixels===17777160,"exact monitor slot retained");}
 const viewport=[view.width,view.height],rows=[];
 let sourcePixels=0,projectedPixels=0,partCount=0,peakScratch=0,reason=null;
 require(Array.isArray(view.rects)&&view.rects.length>0&&view.rects.every(r=>r.length===4&&r.every(Number.isFinite)),"invalid committed backing rects");
 for(const id of NATIVE_PLATES){
  const m=map.layers.filter(r=>r[0]===id);require(m.length===1,"missing original "+id);
  const rect=svgRect(m[0]),loc=atlas.locations.get(id);require(loc&&loc.width===m[0][3]-m[0][1]&&loc.height===m[0][4]-m[0][2],"source slot dimension drift "+id);
  const original=F({id,rect:F(rect),loc:F({...loc}),sizes:F([loc.width,loc.height]),support:map.alphaSupport?.[id]?F(map.alphaSupport[id].map(r=>F([...r]))):undefined});
  sourcePixels+=loc.width*loc.height;
  if(ratio<limits.minSourcePerDevice){rows.push(original);continue;}
  try{
   const g=projectedGeometry(rect,view.projection,viewport,original.support),[x,y,w,h]=g.bounds;
   require(w<=loc.width&&h<=loc.height,"projection exceeds original content slot "+id);
   projectedPixels+=g.pixels;partCount+=g.parts.length;peakScratch=Math.max(peakScratch,g.scratchPixels);
   const parts=g.parts.map((p,i)=>{
    const [dx,dy,pw,ph]=p.bounds,upload=[loc.x+dx-x,loc.y+dy-y,pw,ph];
    require(inside(upload,[loc.x,loc.y,loc.width,loc.height]),"upload escaped owner "+id);
    for(const prior of g.parts.slice(0,i))require(!overlaps(p.bounds,prior.bounds),"overlapping sparse original parts "+id);
    const copies=p.copies.map(c=>{
      require(c.source.every(Number.isInteger)&&c.dest.every(Number.isInteger)&&inside(c.source,[0,0,pw,ph])&&inside(c.dest,p.bounds)&&c.source[2]===c.dest[2]&&c.source[3]===c.dest[3],"noninteger sparse copy "+id);
      return F({...c,slotSource:F([dx-x+c.source[0],dy-y+c.source[1],c.source[2],c.source[3]])});
    });
    return F({...p,upload:F(upload),copies:F(copies)});
   });
   rows.push(F({...original,bounds:g.bounds,parts:F(parts)}));
  }catch(e){reason=String(e?.message??e);rows.push(original);}
 }
 require(sourcePixels===limits.maxFullSourcePixels,"source inventory drift");
 if(projectedPixels>limits.maxProjectedPixels||partCount>limits.maxParts||peakScratch>limits.maxScratchPixels)reason="projection preparation cap";
 const minified=ratio>=limits.minSourcePerDevice&&!reason;
 // Fallback must prepare full originals, never reuse projected contents as
 // if they were full-resolution. No actor/sky location is ever touched.
 const normalized=rows.map(r=>minified?r:F({id:r.id,rect:r.rect,loc:r.loc,sizes:r.sizes,support:r.support}));
 return F({viewKey:key,view:F({...view,projection:F([...view.projection]),rects:F(view.rects.map(r=>F([...r])))}),mode:minified?"projected":"linear",eligible:ratio>=limits.minSourcePerDevice,reason:reason??null,ratio,
  rows:F(normalized),sourcePixels,projectedPixels:minified?projectedPixels:0,partCount:minified?partCount:0,peakScratch:minified?peakScratch:0,atlasPixels:atlas.pixels,atlasPages:atlas.pages.length});
}
const sameCopy=(a,b)=>eq(a.source,b.source)&&eq(a.dest,b.dest)&&a.full===b.full;
export function prepareProjectedStaticPlate(plan,row,image,cache){
 require(plan.mode==="projected"&&eq(sizeOf(image),row.sizes),"wrong source texture "+row.id);
 const actual=cache.prepareFullFrame(image,row.rect,plan.view.projection,[plan.view.width,plan.view.height],row.support);
 require(actual&&eq(actual.bounds,row.bounds)&&actual.parts.length===row.parts.length,"actual production cache part layout drift "+row.id);
 return F(actual.parts.map((p,i)=>{
  const expected=row.parts[i];require(eq(p.bounds,expected.bounds)&&eq(sizeOf(p.bitmap),p.bounds.slice(2))&&p.copies.length===expected.copies.length&&p.copies.every((c,j)=>sameCopy(c,expected.copies[j])),"actual production cache copy drift "+row.id);
  return F({id:row.id,page:row.loc.page,rect:expected.upload,image:p.bitmap});
 }));
}
export function transformProjectedStaticCommands(commands,plan,maxCommands){
 if(plan.mode==="linear")return commands;
 const rows=new Map(plan.rows.map(r=>[r.id,r])),seen=new Set(),out=[],[sx,sy,tx,ty]=plan.view.projection;
 for(const c of commands){
  const r=rows.get(c.key);if(!r){out.push(c);continue;}
  require(!seen.has(c.key)&&(c.kind===undefined||c.kind==="sprite")&&eq(c.source,[0,0,...r.sizes])&&eq(c.quad,rectQuad(r.rect))&&c.alpha===1&&c.parentLocal==null,"foreign or changed original plate "+c.key);
  seen.add(c.key);
  for(const p of r.parts)for(const copy of p.copies){
   // Original full painter order and 1:1 integer backing pixels. Normal
   // packed shader samples its existing atlas; no new shader or draw surface.
   const q=rectQuad(copy.dest).map((v,i)=>i%2?(v-ty)/sy:(v-tx)/sx);
   const roundtrip=q.map((v,i)=>Math.fround(i%2?v*sy+ty:v*sx+tx)),target=rectQuad(copy.dest);
   require(roundtrip.every((v,i)=>Math.abs(v-target[i])<1e-6),"integer backing roundtrip");
   out.push(F({...c,source:copy.slotSource,quad:F(q)}));
  }
 }
 require(seen.size===rows.size&&out.length<=maxCommands,"missing plate or command cap");
 return out;
}
// Reacquire only these nine exact frozen compressed sources on a visible
// layout change. Caller supplies same-origin force-cache fetch; this adapter
// verifies bytes independently before decoding, with no retained byte/bitmap
// cache. Browser decoding can finish after cancel; close that stale image.
const defaultSHA=async b=>Array.from(new Uint8Array(await crypto.subtle.digest("SHA-256",b)),x=>x.toString(16).padStart(2,"0")).join("");
import {DIAL_CLEAN,DIAL_PARENT} from "./native-star-dial-room.js";
export async function createVerifiedPlateAcquirer({manifestBytes,fetchBytes,decode=(b,path)=>createImageBitmap(new Blob([b],{type:"image/webp"}),{premultiplyAlpha:"premultiply",colorSpaceConversion:"default"}),sha=defaultSHA,hidden=()=>false,privateRackVariant=false,privateStudyBooksVariant=false,privateWorkshopVariant=false,privateStarBeam=false,privateTableLightVariant=false,privateStudyVaultVariant=false,privateStarProjector=false,privateGearVariant=false,privateStarDial=false,privateSakura=false,privateWestIsle=false,privateStewMotion=false}){
 require(typeof fetchBytes==="function"&&typeof decode==="function"&&typeof sha==="function"&&!hidden(),"missing or hidden source acquisition");
 require(await sha(manifestBytes)===C75_MANIFEST_SHA&&!hidden(),"exact frozen manifest drift");
 const m=JSON.parse(new TextDecoder().decode(manifestBytes));require(m.files.length===83,"canonical art count");
 const rows=new Map();
 for(const id of NATIVE_PLATES){const path=NATIVE_ASSET_ALIASES[id].path,found=m.files.filter(r=>r.destination===path);require(found.length===1&&/^[a-f0-9]{64}$/.test(found[0].sha256)&&positiveInt(found[0].bytes)&&found[0].dimensions?.length===2&&found[0].dimensions.every(positiveInt),"missing verified plate row");rows.set(id,F({...found[0]}));}
 if(privateStarDial){const row=rows.get("house-consolidated-1");require(privateStudyVaultVariant&&row?.sha256===DIAL_PARENT&&row.dimensions?.[0]===1156&&row.dimensions?.[1]===817,"exact canonical dial predecessor");rows.set("house-consolidated-1",DIAL_CLEAN);}
 if(privateStarBeam){const row=rows.get("house-3");require(privateRackVariant&&row?.sha256==="86e9c2f7e845f7bc9c631dcdca47fa2d7f78b7e475ce9dedd2b28f8f681033b7","exact canonical beam predecessor");rows.set("house-3",F({...row,...(privateStarProjector?{destination:PROJECTOR_DEST,bytes:PROJECTOR_BYTES,sha256:PROJECTOR_CLEAN}:{destination:"test/beam-variant/house-3.webp",bytes:164296,sha256:"e1afd64cb00001709b7a9ff307a1b4fb0b26aa63bc3197a7d6896dfc9fad4aed"})}));}
 if(privateRackVariant){const base=rows.get("table-consolidated-2");require(base?.sha256==="7ce457cd2820383513842c34cdf34fd3faf6e18e0c05f60f4d81394563efd425"&&eq(base.dimensions,[1793,957]),"exact canonical rack predecessor");rows.set("table-consolidated-2",F({...base,destination:"test/rack-variant/table-consolidated-2.webp",bytes:594260,sha256:"2249e092ca03b3de40c211508702c6f277846f5b69393fd2e7d59d6d130fa46c"}));}
 if(privateStudyBooksVariant||privateWorkshopVariant){
  const base=rows.get("table-consolidated-2");require(privateRackVariant&&base?.sha256==="2249e092ca03b3de40c211508702c6f277846f5b69393fd2e7d59d6d130fa46c","exact original rack predecessor");
  require(!privateTableLightVariant||privateStudyBooksVariant&&privateWorkshopVariant,"exact final coffee table composition");
  const row=privateGearVariant?GEAR_PLATE_ROW:privateTableLightVariant?COFFEE_COMPOSED_TABLE_PLATE_ROW:privateStudyBooksVariant&&privateWorkshopVariant?COMPOSED_TABLE_PLATE_ROW:privateStudyBooksVariant?{destination:"test/study-variant/table-consolidated-2.webp",bytes:585058,sha256:"0175ddc75687ef1499a4052f54c63860fe11fbdef8e15fd8be2b3c6f63841682"}:{destination:"test/workshop-variant/table-consolidated-2.webp",bytes:593876,sha256:"7f7156fd2b262a6fdb94b1f9ed2ae75976d51c97d783849050c4fba4731e2ba7"};
  rows.set("table-consolidated-2",F({...base,...row}));
 }
 if(privateStudyVaultVariant){const base=rows.get("base-consolidated-0");require(privateStudyBooksVariant&&privateWorkshopVariant&&base?.sha256===VAULT_PARENT&&eq(base.dimensions,[1997,1240]),"exact final clean base predecessor");}
 if(privateSakura){const base=rows.get("base-consolidated-0");require(privateStudyVaultVariant&&privateStarProjector&&base?.sha256===VAULT_PARENT,"exact disjoint island predecessor");rows.set("base-consolidated-0",F({...base,destination:SAKURA_DEST,bytes:SAKURA_BYTES,sha256:SAKURA_CLEAN}));}
 if(privateStewMotion){const base=rows.get("base-consolidated-0");require(privateSakura&&base?.sha256===SAKURA_CLEAN&&eq(base.dimensions,STEW_SELECTED.dimensions),"exact composed stew predecessor");rows.set("base-consolidated-0",F({...base,...STEW_SELECTED}));}
 if(privateWestIsle){const base=rows.get("base-0");require(privateSakura&&base?.sha256===OUTER_PARENT&&eq(base.dimensions,[1990,276]),"exact separate west predecessor");rows.set("base-0",F({...base,destination:OUTER_DEST,bytes:OUTER_BYTES,sha256:OUTER_CLEAN}));}
 return async function acquire(id,{signal}={}){
  const row=rows.get(id);require(row,"foreign reacquisition "+id);
  const gate=()=>require(!hidden()&&!signal?.aborted,"hidden or canceled plate source");
  gate();const b=await fetchBytes(row.destination,{signal,cache:"force-cache",credentials:"same-origin",redirect:"error"});gate();
  require(b?.byteLength===row.bytes&&await sha(b)===row.sha256,"reacquired frozen art drift "+id);gate();
  const im=await decode(b,row.destination);
  try{gate();require(eq(sizeOf(im),row.dimensions),"reacquired source dimensions "+id);return im;}catch(e){im?.close?.();throw e;}
 };
}

// Prepare all required immutable writes before the first GL mutation. One
// transient cache owns projected bitmaps. Original registry borrow is never
// closed here; owned reacquisition is always disposed, including cancellation.
export async function prepareStaticPlateGeneration(plan,{acquire,borrow=undefined,cacheFactory=()=>createViewportPlateCache({enabled:true,maxPixels:PROJECTED_STATIC_LIMITS.maxProjectedPixels}),gate=()=>{},signal}={}){
 require(typeof acquire==="function"||borrow,"missing exact source ownership");
 let closed=false,cache=plan.mode==="projected"?cacheFactory():null,held=[],writes=[],stage=null;
 const dispose=()=>{if(closed)return;closed=true;if(stage)verifiedGenerations.delete(stage);try{cache?.reset();}finally{for(const im of held)im.close?.();held=[];writes=[];cache=null;}};
 try{
  for(const row of plan.rows){
   gate();require(!signal?.aborted,"generation canceled");
   let im=borrow?borrow[row.id]:await acquire(row.id,{signal}),owned=!borrow;
   try{
    gate();require(!signal?.aborted&&eq(sizeOf(im),row.sizes),"stale or wrong original source "+row.id);
    if(plan.mode==="projected")writes.push(...prepareProjectedStaticPlate(plan,row,im,cache));
    else {writes.push(F({id:row.id,page:row.loc.page,rect:F([row.loc.x,row.loc.y,row.loc.width,row.loc.height]),image:im}));if(owned){held.push(im);im=null;}}
   }finally{if(owned)im?.close?.();}
  }
  gate();require(!signal?.aborted,"canceled complete generation");
  require(writes.length===(plan.mode==="projected"?plan.partCount:9)&&(!cache||cache.snapshot().pixels===plan.projectedPixels),"exact prepared generation inventory");
  stage=F({plan,writes:F([...writes]),dispose});verifiedGenerations.set(stage,plan);validatePreparedStaticPlateGeneration(stage,plan);return stage;
 }catch(e){dispose();throw e;}
}
// Actual generation writer admission. Every row must be the exact prepared
// original-slot owner and order. A shape alone cannot borrow image authority.
export function validatePreparedStaticPlateGeneration(stage,plan){
 require(verifiedGenerations.get(stage)===plan&&stage.plan===plan,"foreign or disposed prepared generation");
 const expected=plan.rows.flatMap(r=>plan.mode==="projected"?r.parts.map(p=>({id:r.id,page:r.loc.page,rect:p.upload})): [{id:r.id,page:r.loc.page,rect:[r.loc.x,r.loc.y,r.loc.width,r.loc.height]}]);
 require(stage.writes.length===expected.length&&stage.writes.every((w,i)=>w.id===expected[i].id&&w.page===expected[i].page&&eq(w.rect,expected[i].rect)&&eq(sizeOf(w.image),w.rect.slice(2))),"prepared generation exact physical row mismatch");
 return true;
}

// External runtime adapter contract: suspend synchronously freezes scheduler,
// UI gestures and view authority; commitLayoutAndPresent must apply layout,
// hit-map, immutable texture mode and one new authoritative composition in
// one synchronous turn. It must not call user input while suspended. Any
// partial upload failure invalidates the old source frame and fails closed.
export function createStaticPlateViewTransaction({planFor,prepare,upload,guard,commitLayoutAndPresent,suspend,resume,failClosed,hidden=()=>false,initialPlan=null,isCurrent=()=>true,onStale=()=>{},validateStage=()=>true}){
 require([planFor,prepare,upload,guard,commitLayoutAndPresent,suspend,resume,failClosed,hidden,isCurrent,onStale,validateStage].every(x=>typeof x==="function"),"missing transaction port");
 require(initialPlan===null||typeof initialPlan.viewKey==="string"&&["linear","projected"].includes(initialPlan.mode),"invalid seeded committed source generation");
 let committed=initialPlan,pending=null,epoch=0,closed=false,paused=false,invalid=false,commits=0,writes=0,acceptedWrites=0,attemptedWrites=0,canceled=0,failed=0,tail=Promise.resolve();
 function pause(){if(!paused){paused=true;suspend();}}
 function unpause(){if(paused&&!closed&&!invalid&&!hidden()&&!pending){paused=false;resume();}}
 function cancelPending(){if(pending){pending.abort.abort();pending=null;epoch++;canceled++;}}
 function fatal(e){cancelPending();invalid=true;committed=null;failed++;pause();failClosed(e);}
 function request(view){
  if(closed||invalid||hidden())return Promise.resolve(false);
  let plan;try{plan=planFor(view);}catch(e){fatal(e);return Promise.resolve(false);}
  if(pending?.plan.viewKey===plan.viewKey)return pending.promise;
  cancelPending();
  const sameView=committed?.viewKey===plan.viewKey;
  if(sameView&&!paused)return Promise.resolve(true);
  pause();const gen=++epoch,abort=new AbortController(),token={plan,gen,abort,promise:null};pending=token;
  const gate=()=>require(!closed&&!invalid&&!hidden()&&pending===token&&!abort.signal.aborted&&epoch===gen&&isCurrent(plan),"stale pending view");
  // Serialize preparation generations. A canceled decode may still resolve;
  // a newer view waits through its cleanup so transient budgets cannot overlap.
  token.promise=tail.then(async()=>{
   let stage=null,mutation=false,generationWrites=0;
   try{
    gate();
    const needWrites=!sameView&&(!committed||committed.mode==="projected"||plan.mode==="projected");
    // Linear→linear changed viewport requires no texture mutation.
    if(needWrites){stage=await prepare(plan,{signal:abort.signal,gate});gate();require(stage?.plan===plan&&Array.isArray(stage.writes)&&typeof stage.dispose==="function"&&validateStage(stage,plan)===true,"wrong generation stage");}
    gate();require(guard()===true,"GPU pre-commit failure");
    if(stage){
     mutation=true;
     for(const row of stage.writes){attemptedWrites++;require(upload(row)===true,"GPU write rejected "+row.id);writes++;generationWrites++;}
     require(guard()===true,"GPU post-commit failure");
     stage.dispose();stage=null;
    }
    // No await is allowed between first mutation and publishing new layout.
    mutation=true;
    const value=commitLayoutAndPresent(plan,{sameView});require(value===true,"layout/presentation rejected");
    committed=plan;commits++;acceptedWrites+=generationWrites;pending=null;unpause();return true;
   }catch(e){
    if(mutation)fatal(e);
    else if(pending===token&&!abort.signal.aborted&&!hidden()){let stale=false;try{stale=!isCurrent(plan);}catch(error){fatal(error);return false;}if(stale){cancelPending();queueMicrotask(onStale);}else fatal(e);}
    else if(pending===token){pending=null;unpause();}
    return false;
   }finally{stage?.dispose?.();}
  });
  tail=token.promise.catch(()=>false);
  return token.promise;
 }
 function park(){if(closed)return;cancelPending();pause();}
 function contextLost(){if(closed)return;cancelPending();invalid=true;committed=null;pause();}
 function dispose(){if(closed)return;cancelPending();closed=true;committed=null;pause();}
 return F({request,park,contextLost,dispose,drain:()=>tail,allowsInput:()=>!closed&&!invalid&&!paused&&!pending&&!hidden()&&!!committed,
   snapshot:()=>F({committedKey:committed?.viewKey??null,mode:committed?.mode??null,pendingKey:pending?.plan.viewKey??null,paused,invalid,closed,commits,writes,acceptedWrites,attemptedWrites,canceled,failed})});
}
