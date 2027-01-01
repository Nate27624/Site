import assert from "node:assert/strict";
import {readFile} from "node:fs/promises";
import {createNativeAssetRegistry} from "../labs/world/native-asset-registry.js";
import {measurePrivateBootView} from "../labs/world/native-static-projected-boot.js";
import {planDenseImmutableTexturePages} from "../labs/world/gpu-dense-immutable-atlas.js";
import {planProjectedStaticPlates} from "../labs/world/native-static-projected-plates.js";
import {packedSkyF32SampleProbe,packedSkySampleProbe} from "../labs/world/native-packed-yuv-sky-probe.js";
import {PACKED_SKY_RAW as R,readBoundedPackedSkyPayload} from "../labs/world/native-packed-sky-raw-source.js";
const KEYS=["deskCompact","base-consolidated-0","base-0","playerCompact","sky","house-consolidated-1","house-3","orreryAtlas","journalAtlas","blueAtlas","exteriorAtlas","pond-0","sofa-0","pond-1","shelfAtlas","waterfallVeil","waterfallStreaks","mail-glyph-interior-fill","mail-glyph-interior-stroke","mail-door","mailbox","shelfSource","mail-glyph-letter-body-fill","mail-glyph-letter-body-stroke","mail-glyph-letter-fold-fill","mail-glyph-letter-fold-stroke","mail-glyph-flag-fill","mail-glyph-flag-stroke","beanbag","mail-glyph-pole-dark","mail-glyph-pole-light","kitchen-pan-1","kitchen-pan-0","cup-left","kitchen-pan-3","cat","kitchen-pan-2","clockFace","cup-right","mail-glyph-seal","mail-glyph-star","table-consolidated-2","kitchenFridge","orangeAtlas","stool-0","stool-2","stool-1","scopeAtlas","rails-0","coffee-table","table-clean-left","table-clean-right","lilies","branches","deskMonitors"];
const stage="http://127.0.0.1/stage/",manifestPath="frozen-art-manifest.json",skyPath="assets/layered/sky.webp";
const opts={fixture:{id:"packed-yuv-sky-boot-inventory",inputKeys:["worldMap",...KEYS]},capabilities:["sprite"]};
const sha=async b=>Array.from(new Uint8Array(await crypto.subtle.digest("SHA-256",b)),x=>x.toString(16).padStart(2,"0")).join("");
function imageDimensions(bytes){
 const d=new DataView(bytes.buffer,bytes.byteOffset,bytes.byteLength),text=(i,n)=>String.fromCharCode(...bytes.subarray(i,i+n));
 if(bytes[0]===137&&text(1,3)==="PNG"){assert.equal(text(12,4),"IHDR");return [d.getUint32(16),d.getUint32(20)];}
 assert.equal(text(0,4),"RIFF");assert.equal(text(8,4),"WEBP");
 for(let i=12;i+8<=bytes.length;){const key=text(i,4),n=d.getUint32(i+4,true),j=i+8;assert(j+n<=bytes.length);
  if(key==="VP8X")return [1+bytes[j+4]+256*bytes[j+5]+65536*bytes[j+6],1+bytes[j+7]+256*bytes[j+8]+65536*bytes[j+9]];
  if(key==="VP8L"){assert.equal(bytes[j],47);const v=d.getUint32(j+1,true);return [1+(v&16383),1+((v>>>14)&16383)];}
  if(key==="VP8 "){assert.deepEqual([...bytes.subarray(j+3,j+6)],[157,1,42]);return [d.getUint16(j+6,true)&16383,d.getUint16(j+8,true)&16383];}
  i=j+n+(n&1);
 }
 throw Error("No genuine image header");
}
function fakeGL({failAt=0,errorAt=0,lostAt=0}={}){
 const names=["UNPACK_ALIGNMENT","UNPACK_ROW_LENGTH","UNPACK_IMAGE_HEIGHT","UNPACK_SKIP_PIXELS","UNPACK_SKIP_ROWS","UNPACK_SKIP_IMAGES","UNPACK_FLIP_Y_WEBGL","UNPACK_PREMULTIPLY_ALPHA_WEBGL","UNPACK_COLORSPACE_CONVERSION_WEBGL","ACTIVE_TEXTURE","TEXTURE_BINDING_2D","PIXEL_UNPACK_BUFFER_BINDING","PIXEL_UNPACK_BUFFER","TEXTURE0","TEXTURE_2D","RGBA8","RGBA","UNSIGNED_BYTE","BROWSER_DEFAULT_WEBGL","NONE","TEXTURE_MIN_FILTER","TEXTURE_MAG_FILTER","LINEAR","TEXTURE_WRAP_S","TEXTURE_WRAP_T","CLAMP_TO_EDGE"];const gl=Object.fromEntries(names.map((n,i)=>[n,i+1]));gl.NO_ERROR=0;
 const state=new Map(names.slice(0,9).map((n,i)=>[gl[n],i===0?8:i===6||i===7?true:i===8?gl.NONE:i+1]));
 let active=gl.TEXTURE0+100,pbo={priorPbo:true},row=0,raw=null,reported=false;const prior0={prior0:true},prior1={prior1:true},bindings=new Map([[gl.TEXTURE0,prior0],[active,prior1]]),initialActive=active,initialPbo=pbo,initialState=[...state],created=[],deleted=[],alloc=[];
 Object.assign(gl,{getParameter(k){if(k===gl.ACTIVE_TEXTURE)return active;if(k===gl.PIXEL_UNPACK_BUFFER_BINDING)return pbo;if(k===gl.TEXTURE_BINDING_2D)return bindings.get(active)??null;return state.get(k);},activeTexture(x){active=x;},bindTexture(_t,x){bindings.set(active,x);},bindBuffer(_t,x){pbo=x;},pixelStorei(k,v){state.set(k,v);},createTexture(){const t={page:created.length};created.push(t);return t;},deleteTexture(t){deleted.push(t);},texParameteri(){},texImage2D(...a){assert.equal(a[2],gl.RGBA8);alloc.push(a.slice(3,5));},
  texSubImage2D(...a){row++;assert.equal(pbo,null);assert.equal(active,gl.TEXTURE0);if(a.length===9){assert.equal(a[2],2054);assert.equal(a[3],721);assert.equal(a[4],1344);assert.equal(a[5],756);assert.equal(state.get(gl.UNPACK_ALIGNMENT),1);assert.equal(state.get(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL),false);assert.equal(state.get(gl.UNPACK_COLORSPACE_CONVERSION_WEBGL),gl.NONE);assert.equal(state.get(gl.UNPACK_FLIP_Y_WEBGL),false);for(const k of names.slice(1,6))assert.equal(state.get(gl[k]),0);raw=a[8];assert.equal(raw.byteLength,4064256);assert.deepEqual([...raw.slice(0,4)],[40,153,119,255]);}else{assert.equal(a.length,7);assert.equal(state.get(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL),true);}
   if(row===failAt)throw Error("injected row failure");
  },isContextLost(){return lostAt>0&&row>=lostAt;},getError(){if(errorAt>0&&row>=errorAt&&!reported){reported=true;return 1282;}return 0;}});
 return {gl,result(){assert.equal(active,initialActive);assert.equal(pbo,initialPbo);assert.equal(bindings.get(gl.TEXTURE0),prior0);assert.equal(bindings.get(initialActive),prior1);assert.deepEqual([...state],initialState);assert.equal(created.length,deleted.length);assert.deepEqual(alloc,[[3695,3340],[1910,2846]]);if(raw)assert(raw.every(x=>x===0));return {row,hadRaw:!!raw};}};
}
const frozen=v=>{if(v&&typeof v==="object"){for(const x of Object.values(v))frozen(x);Object.freeze(v);}return v;};
function rootSequence(view){const s=view.skyScale,w=1344*s,h=756*s,x=(1344-w)/2,y=(756-h)/2;return frozen([{key:"sky",source:[0,0,1344,756],quad:[x,y,x+w,y,x,y+h,x+w,y+h],alpha:1,parentLocal:null},{key:"base-0"}]);}
export async function runPackedSkyBootTests({readStage,payload}){
 const origDecode=globalThis.createImageBitmap,origCanvas=globalThis.OffscreenCanvas,origFetch=globalThis.fetch;
 let opened=0,closed=0,skyDecode=0,cacheOpened=0,cacheClosed=0,ordinary=false,previous=null;
 // Source-only ImageBitmap stand-in reads genuine dimensions from exact
 // verified PNG/WebP headers. No fake raw sky bitmap or actual DOM claim.
 globalThis.createImageBitmap=async blob=>{const b=new Uint8Array(await blob.arrayBuffer()),[width,height]=imageDimensions(b);if(await sha(b)===R.sourceSHA256){skyDecode++;assert(ordinary,"RAW sky must not enter DOM decoder");}opened++;let done=false;return {width,height,close(){assert(!done);done=true;closed++;}};};
 globalThis.OffscreenCanvas=class{constructor(w,h){this.width=w;this.height=h;}getContext(){return {setTransform(){},drawImage(){}};}transferToImageBitmap(){cacheOpened++;let done=false;return {width:this.width,height:this.height,close(){assert(!done);done=true;cacheClosed++;}};}};
 globalThis.fetch=async(url,options)=>{assert.equal(url,stage+R.path);assert.equal(options.credentials,"same-origin");return new Response(payload,{headers:{"content-length":String(payload.length)}});};
 const fetchBytes=async url=>{assert(url.startsWith(stage));const b=Uint8Array.from(await readStage(url.slice(stage.length)));if(previous&&!ordinary)previous.fill(0);previous=b;return b;};
 function registry(raw=true){previous=null;return createNativeAssetRegistry({stageRoot:stage,manifestURL:manifestPath,mailboxRoot:"test/mail-glyphs/",privateProjectionBorrow:true,privatePackedSkyBootInventory:raw,hidden:()=>false,visibilityTarget:new EventTarget(),fetchBytes});}
 try{
  assert.equal(KEYS.length,55);const begin=performance.now();
  for(const rawView of [{w:1920,h:1080,dpr:1},{w:390,h:844,dpr:2}]){
   const start=opened,reg=registry(),a=await reg.load(opts);assert.equal(a.snapshot().decoded,54);assert.equal(a.snapshot().uploaded,false);assert.equal(a.rawSkySnapshot().rawBytes,4064256);assert(!("rawSkySource" in a));assert.equal(opened-start,54);
   const view=measurePrivateBootView(rawView).view,p=await a.inspectPackedSkyBootInventory(view);assert(p.sourceOnly&&Object.isFrozen(p)&&Object.isFrozen(p.inventory)&&!p.commit);assert.equal(p.logicalCount,55);assert.equal(p.logicalImages,54);assert.equal(p.rawRows,1);assert.equal(p.atlasPixels,17777160);assert.equal(p.atlasPages,2);assert.equal(p.mode,rawView.w===390?"projected":"linear");assert.equal(p.physicalRows,rawView.w===390?58:55);
   const row=p.inventory.filter(r=>r.kind==="packed-sky-raw");assert.equal(row.length,1);assert.deepEqual(row[0].rect,[2054,721,1344,756]);assert.equal(row[0].page,0);assert.equal(row[0].bytes,4064256);assert.equal(row[0].sha256,R.rawSHA256);assert(!("image" in row[0]));assert.equal(a.rawSkySnapshot().rawBytes,0);assert.equal(opened,closed);assert.equal(cacheOpened,cacheClosed);await reg.drainRawSky();
   await assert.rejects(a.inspectPackedSkyBootInventory(view),/blocked/);
  }
  assert.equal(skyDecode,0);
  // Exact inward f32 bounds protect adjacent texels on both plane edges;
  // source witness only, actual driver f32/sampler output remains held.
  for(const [u,v] of [[-100,-100],[1344,756],[12.5,7.25],[835.6434,147.968],[0,0],[1343,755]]){const f=packedSkyF32SampleProbe(u,v),d=packedSkySampleProbe(u,v);for(const k of ["luma","chroma"]){const [w,h]=k==="luma"?[1344,756]:[672,378];assert(f[k][0]*3695>=2054+.5&&f[k][0]*3695<=2054+w-.5);assert(f[k][1]*3340>=721+.5&&f[k][1]*3340<=721+h-.5);assert(Math.abs((f[k][0]-d[k][0])*3695)<.001&&Math.abs((f[k][1]-d[k][1])*3340)<.001);}}
  // Actual internal typed physical writer held, fakeGL only. All 55/58 rows
  // accepted atomically or zero accepted; typed payload erased on every path.
  for(const rawView of [{w:1920,h:1080,dpr:1},{w:390,h:844,dpr:2}]){
   const view=measurePrivateBootView(rawView).view,root=rootSequence(view),g=fakeGL(),reg=registry(),assets=await reg.load(opts);const nine=planProjectedStaticPlates(assets.json("worldMap"),planDenseImmutableTexturePages(assets.textureSizes,{includeBlossom:true,includeMonitor:true}),view);assert.equal(nine.rows.length,9);assert(!nine.rows.some(r=>r.id==="sky"));const p=await assets.inspectPackedSkyBootTransfer(view,g.gl,root);const n=rawView.w===390?58:55;
   assert.equal(p.transfer.acceptedLogical,55);assert.equal(p.transfer.acceptedRows,n);assert.equal(p.transfer.acceptedRawBytes,4064256);assert.equal(p.transfer.draws,0);assert(p.transfer.normalRouteHeld&&!p.transfer.shaderPlan.shaderExecutable);assert.equal(p.transfer.shaderPlan.textureReads,2);assert.deepEqual(g.result(),{row:n,hadRaw:true});assert.equal(assets.rawSkySnapshot().rawBytes,0);assert.equal(opened,closed);
  }
  for(const fault of [{failAt:2},{failAt:5},{failAt:6},{errorAt:55},{lostAt:55}]){
   const view=measurePrivateBootView({w:1920,h:1080,dpr:1}).view,g=fakeGL(fault),reg=registry(),assets=await reg.load(opts);await assert.rejects(assets.inspectPackedSkyBootTransfer(view,g.gl,rootSequence(view)),e=>e.sourceTransfer?.acceptedLogical===0&&e.sourceTransfer?.acceptedRows===0&&e.sourceTransfer?.acceptedRawBytes===0&&e.sourceTransfer?.terminal===true);g.result();assert.equal(assets.rawSkySnapshot().rawBytes,0);assert.equal(opened,closed);
  }
  {const view=measurePrivateBootView({w:1920,h:1080,dpr:1}).view,g=fakeGL(),reg=registry(),assets=await reg.load(opts),roots=rootSequence(view);await assert.rejects(assets.inspectPackedSkyBootTransfer(view,g.gl,frozen([...roots,{key:"sky"}])),/foreign\/nested sky reference/);assert.equal(assets.rawSkySnapshot().rawBytes,0);}
  const bad=registry(),ba=await bad.load(opts);assert.throws(()=>ba.upload(()=>{throw Error("backend must not be called");}),/no upload/);assert.equal(ba.rawSkySnapshot().rawBytes,0);
  // Bounded Response reader normal, wrong header, overrun, truncation, cancellation.
  const body=new ReadableStream({start(c){c.enqueue(payload.subarray(0,4000));c.enqueue(payload.subarray(4000));c.close();}});const got=await readBoundedPackedSkyPayload(new Response(body),{hidden:()=>false});assert.equal(await sha(got),R.payloadSHA256);
  await assert.rejects(readBoundedPackedSkyPayload(new Response(payload,{headers:{"content-length":"1"}}),{hidden:()=>false}),/content length/);
  await assert.rejects(readBoundedPackedSkyPayload(new Response(payload.subarray(0,-1)),{hidden:()=>false}),/truncated/);
  await assert.rejects(readBoundedPackedSkyPayload(new Response(Uint8Array.from([...payload,0])),{hidden:()=>false}),/overflow/);
  const controller=new AbortController();let canceled=false;const delayed=new ReadableStream({start(c){c.enqueue(payload.subarray(0,1000));},cancel(){canceled=true;}});
  const reading=readBoundedPackedSkyPayload(new Response(delayed),{signal:controller.signal,hidden:()=>false});await Promise.resolve();controller.abort();await assert.rejects(reading,/canceled/);assert(canceled);
  // Actual registry cancellation while its bounded sidecar response is live.
  let beganResponse,canceledResponse=false;const responseEntered=new Promise(r=>{beganResponse=r;});
  globalThis.fetch=async()=>new Response(new ReadableStream({start(c){c.enqueue(payload.subarray(0,1000));beganResponse();},cancel(){canceledResponse=true;}}));
  const pending=registry(),loading=pending.load(opts);await responseEntered;pending.dispose();await assert.rejects(loading,/canceled|blocked/);await pending.drainRawSky();assert(canceledResponse);
  ordinary=true;const normal=registry(false),na=await normal.load({...opts,fixture:{...opts.fixture,id:"ordinary-full55-registry"}});assert.equal(na.snapshot().decoded,55);assert.equal(skyDecode,1);assert(!("inspectPackedSkyBootInventory" in na));normal.dispose();assert.equal(opened,closed);
  console.log("PASS actual full55 source registry/boot inventory: 54 bitmap stand-ins from genuine source headers + one typed RAW row; source-only linear/projected, no DOM/GL claim",performance.now()-begin,"ms total fixture");
 }finally{globalThis.fetch=origFetch;globalThis.createImageBitmap=origDecode;globalThis.OffscreenCanvas=origCanvas;}
}
if(process.argv[2])await runPackedSkyBootTests({readStage:p=>readFile(process.argv[2]+"/"+p),payload:new Uint8Array(await readFile(process.argv[3]))});
