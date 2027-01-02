/* Test-only nominal resource ledger. Never estimates device RSS/VRAM. */
(()=>{"use strict";
const ids=new WeakMap(),records=new Map(),contexts=new WeakMap(),refs=[],canvasIds=new WeakSet(),unknown=new Set();
let serial=0,allocations=0,deletes=0,bitmapCreated=0,bitmapClosed=0,peakBytes=0;
const id=o=>{if(!ids.has(o))ids.set(o,++serial);return ids.get(o)};
const state=g=>{if(!contexts.has(g)){contexts.set(g,{id:id(g),unit:g.TEXTURE0,bindings:new Map(),buffers:new Map(),rb:null});g.canvas.addEventListener?.("webglcontextlost",()=>{const ctx=contexts.get(g)?.id; for(const [i,r] of records)if(r.ctx===ctx)records.delete(i);});}return contexts.get(g)};
const stack=()=>String(new Error().stack||"").split("\n").slice(3,7).map(x=>x.trim()).join(" | ");
const bytesPer=(f,t)=>({[0x8229]:1,[0x822b]:2,[0x8051]:3,[0x8058]:4,[0x8c43]:4,[0x81a5]:2,[0x81a6]:3,[0x88f0]:4,[0x8cad]:8,[0x822d]:2,[0x822f]:4,[0x881b]:6,[0x881a]:8,[0x822e]:4,[0x8230]:8,[0x8815]:12,[0x8814]:16,[0x1903]:1,[0x8227]:2,[0x1907]:3,[0x1908]:4}[f]??(unknown.add("format "+f+" type "+t),0));
function update(o,ctx,kind,key,bytes,info){if(!o)return;const i=id(o);let r=records.get(i);if(!r){r={id:i,ctx,kind,owner:stack(),parts:{}};records.set(i,r);allocations++;}r.parts[key]={bytes,...info};}
function del(o){if(o&&records.delete(id(o)))deletes++;}
function peak(){let n=0;for(const r of records.values())for(const p of Object.values(r.parts))n+=p.bytes;peakBytes=Math.max(peakBytes,n);}
const proto=WebGL2RenderingContext.prototype;
function wrap(name,after){const old=proto[name];if(typeof old!=="function")throw Error("No GL "+name);proto[name]=function(...a){const v=Reflect.apply(old,this,a);after(this,a,v);return v;};}
wrap("activeTexture",(g,a)=>state(g).unit=a[0]);
wrap("bindTexture",(g,a)=>{const s=state(g);s.bindings.set(s.unit+":"+a[0],a[1]);});
const bound=(g,target)=>{const s=state(g);return s.bindings.get(s.unit+":"+target);};
wrap("texImage2D",(g,a)=>{let [target,level,format,w,h,border,srcFormat,type]=a;if(a.length===6){let src=a[5];w=src.width??src.videoWidth;h=src.height??src.videoHeight;type=a[4];}if(!Number.isFinite(w)||!Number.isFinite(h)){unknown.add("texImage2D shape "+a.length);return;}const b=bytesPer(format,type);update(bound(g,target),state(g).id,"texture",level,w*h*b,{w,h,format,type});peak();});
wrap("texStorage2D",(g,a)=>{let [target,levels,format,w,h]=a;for(let j=0;j<levels;j++){let x=Math.max(1,w>>j),y=Math.max(1,h>>j);update(bound(g,target),state(g).id,"texture",j,x*y*bytesPer(format,null),{w:x,h:y,format});}peak();});
wrap("deleteTexture",(g,a)=>del(a[0]));
wrap("bindBuffer",(g,a)=>state(g).buffers.set(a[0],a[1]));
wrap("bufferData",(g,a)=>{let b=typeof a[1]==="number"?a[1]:a[1]?.byteLength??0;if(a.length>3&&typeof a[3]==="number"&&a[1]?.BYTES_PER_ELEMENT)b=(a[4]??a[1].length-a[3])*a[1].BYTES_PER_ELEMENT;update(state(g).buffers.get(a[0]),state(g).id,"buffer",0,b,{target:a[0]});peak();});
wrap("deleteBuffer",(g,a)=>del(a[0]));
wrap("bindRenderbuffer",(g,a)=>state(g).rb=a[1]);
wrap("renderbufferStorage",(g,a)=>{let [target,format,w,h]=a;update(state(g).rb,state(g).id,"renderbuffer",0,w*h*bytesPer(format,null),{w,h,format});peak()});
wrap("renderbufferStorageMultisample",(g,a)=>{let [target,samples,format,w,h]=a;update(state(g).rb,state(g).id,"renderbuffer",0,w*h*samples*bytesPer(format,null),{w,h,format,samples});peak()});
wrap("deleteRenderbuffer",(g,a)=>del(a[0]));
for(const C of [HTMLCanvasElement,globalThis.OffscreenCanvas].filter(Boolean)){const old=C.prototype.getContext;C.prototype.getContext=function(...a){const ret=Reflect.apply(old,this,a);if(ret&&!canvasIds.has(this)){canvasIds.add(this);refs.push({type:a[0],ref:new WeakRef(this),owner:stack()});}return ret;};}
const oldBitmap=window.createImageBitmap;window.createImageBitmap=async function(...a){let b=await Reflect.apply(oldBitmap,this,a);bitmapCreated++;update(b,null,"bitmap",0,b.width*b.height*4,{w:b.width,h:b.height});peak();return b;};
const oldClose=ImageBitmap.prototype.close;ImageBitmap.prototype.close=function(){bitmapClosed++;del(this);return Reflect.apply(oldClose,this,[]);};
window.__memoryLedger=()=>{const items=[...records.values()].map(r=>({kind:r.kind,owner:r.owner,parts:Object.values(r.parts),bytes:Object.values(r.parts).reduce((n,x)=>n+x.bytes,0)})).sort((a,b)=>b.bytes-a.bytes);let totals={};for(const r of items)totals[r.kind]=(totals[r.kind]??0)+r.bytes;
 const canvases=refs.map(x=>{let c=x.ref.deref();return c?{type:x.type,owner:x.owner,w:c.width,h:c.height,nominalRGBA:c.width*c.height*4}:null}).filter(Boolean).sort((a,b)=>b.nominalRGBA-a.nominalRGBA);return {scope:"Observed GL and ImageBitmap logical allocations; canvas base RGBA estimate, not RSS, driver overhead or physical VRAM",totals,items,canvases,allocations,deletes,bitmapCreated,bitmapClosed,peakBytes,unknown:[...unknown]};};
})();
window.__ledgerCompact=()=>{const q=window.__memoryLedger();return {totals:q.totals,unknown:q.unknown,allocations:q.allocations,deletes:q.deletes,bitmapCreated:q.bitmapCreated,bitmapClosed:q.bitmapClosed,peakBytes:q.peakBytes,large:q.items.slice(0,12).map(r=>({kind:r.kind,bytes:r.bytes,owner:r.owner.slice(0,200),parts:r.parts})),canvases:q.canvases.slice(0,8).map(r=>({...r,owner:r.owner.slice(0,120)}))};};