// Source-only typed RAW sky ownership prerequisite; no GPU consumer exists.
// The sidecar path is intentionally absent from the normal asset manifest.
const F=Object.freeze,need=(ok,s)=>{if(!ok)throw Error("Packed sky raw HOLD: "+s);};
const W=1344,H=756,CW=672,CH=378,Y=W*H,C=CW*CH,N=Y+2*C,RAW=Y*4;
export const PACKED_SKY_RAW=F({path:"test/private/packed-yuv-sky-rowdelta.zlib",payloadBytes:595474,payloadSHA256:"4aa0955c27a62cfa57c84e757817df393da9989c73270ac3c7003ac070d2dc7a",sourceBytes:161628,sourceSHA256:"89d1d7d6e8ba25e8a73052bad11d002be57f082e218da30ea29bf5a7821e2458",manifestSHA256:"2662c414a513a902d4f039a6708715f03e03b0d529cc1c98e5c50bca37e64630",rawBytes:RAW,rawSHA256:"f93164eb5ae3aafa61bd492afa0527fb92bf7f4fe57f895de54d64567a203ac2",planeBytes:N,width:W,height:H,sourceOnly:true});
const sha=async b=>Array.from(new Uint8Array(await crypto.subtle.digest("SHA-256",b)),x=>x.toString(16).padStart(2,"0")).join("");
const leases=new WeakMap();
export function consumePackedSkySource(token,consumer){
 const owner=leases.get(token);need(owner&&owner.live&&!owner.consumed&&typeof consumer==="function","foreign, retired or reused RAW lease");
 try{owner.gate();}catch(e){owner.retire();throw e;}owner.consumed=true;leases.delete(token);
 const raw=owner.raw;owner.raw=null;
 try{need(consumer(raw,PACKED_SKY_RAW)===true,"RAW consumer must complete synchronously");owner.gate();return true;}
 finally{raw.fill(0);owner.retire();}
}
// Pure bounded sink: testable independently, never establishes source
// authority. Mutable bytes stay private to this sink and are never imaged.
export function createPackedSkyRowSink(){
 let raw=new Uint8Array(RAW),at=0,prev=0,closed=false;
 for(let i=3;i<RAW;i+=4)raw[i]=255;
 function append(chunk){
  need(!closed&&chunk instanceof Uint8Array&&at+chunk.byteLength<=N,"RAW plane overflow or closed sink");
  for(const d of chunk){
   const plane=at<Y?0:at<Y+C?1:2,off=plane===0?at:plane===1?at-Y:at-Y-C,w=plane===0?W:CW,col=off%w,row=Math.floor(off/w);
   prev=col===0?d:(prev+d)&255;raw[4*(row*W+col)+plane]=prev;at++;
  }
 }
 return F({append,finish(){need(!closed&&at===N,"RAW plane truncation or closed sink");closed=true;const out=raw;raw=null;return out;},discard(){closed=true;raw?.fill(0);raw=null;}});
}
// Only exact original manifest + sky bytes + exact sidecar + exact produced
// raw SHA can mint a lease. No injectable decoder, color path, or hash.
export async function prepareVerifiedPackedSkySource({source,manifest,payload,signal,hidden=()=>document.hidden}){
 const gate=()=>need(!signal?.aborted&&!hidden(),"RAW source canceled/hidden");
 const identity=async(b,n,h,label)=>{gate();need(b instanceof Uint8Array&&b.byteLength===n&&await sha(b)===h,label);gate();};
 let reader=null,sink=null,raw=null,privatePayload=null,privateSource=null,privateManifest=null;
 const cancel=()=>{try{void reader?.cancel().catch(()=>{});}catch{}};
 signal?.addEventListener("abort",cancel,{once:true});
 try{
  gate();need(source instanceof Uint8Array&&source.byteLength===PACKED_SKY_RAW.sourceBytes&&manifest instanceof Uint8Array,"source/manifest shape");source=privateSource=Uint8Array.from(source);manifest=privateManifest=Uint8Array.from(manifest);
  await identity(source,PACKED_SKY_RAW.sourceBytes,PACKED_SKY_RAW.sourceSHA256,"original source identity");
  gate();need(manifest instanceof Uint8Array&&await sha(manifest)===PACKED_SKY_RAW.manifestSHA256,"original manifest identity");gate();
  const rows=JSON.parse(new TextDecoder("utf-8",{fatal:true}).decode(manifest)).files.filter(r=>r.destination==="assets/layered/sky.webp");
  need(rows.length===1&&rows[0].bytes===PACKED_SKY_RAW.sourceBytes&&rows[0].sha256===PACKED_SKY_RAW.sourceSHA256&&rows[0].dimensions?.[0]===W&&rows[0].dimensions?.[1]===H,"original manifest row");
  gate();need(payload instanceof Uint8Array&&payload.byteLength===PACKED_SKY_RAW.payloadBytes,"sidecar length/hash");privatePayload=Uint8Array.from(payload);await identity(privatePayload,PACKED_SKY_RAW.payloadBytes,PACKED_SKY_RAW.payloadSHA256,"sidecar length/hash");
  // Match exact digest before any inflate; no unpinned stream/trailing data.
  need(typeof DecompressionStream==="function","exact bounded deflate unavailable");
  sink=createPackedSkyRowSink();const compressed=privatePayload;
  const stream=new ReadableStream({start(c){c.enqueue(compressed);c.close();}}).pipeThrough(new DecompressionStream("deflate"));
  reader=stream.getReader();
  for(;;){gate();const {done,value}=await reader.read();gate();if(done)break;sink.append(value);}
  raw=sink.finish();sink=null;gate();need(await sha(raw)===PACKED_SKY_RAW.rawSHA256,"packed RAW identity");gate();
  const owner={raw,live:true,consumed:false,gate,retire:null},token=F({});raw=null;
  const retire=()=>{leases.delete(token);signal?.removeEventListener("abort",retire);owner.live=false;owner.raw?.fill(0);owner.raw=null;};owner.retire=retire;
  leases.set(token,owner);signal?.addEventListener("abort",retire,{once:true});
  return F({token,retire,snapshot:()=>F({live:owner.live,consumed:owner.consumed,rawBytes:owner.raw?.byteLength??0,peakRawBytes:RAW,peakPrivateCompressedBytes:PACKED_SKY_RAW.payloadBytes,peakPrivateSourceBytes:PACKED_SKY_RAW.sourceBytes})});
 }finally{
  signal?.removeEventListener("abort",cancel);if(reader){try{await reader.cancel();}catch{}try{reader.releaseLock();}catch{}}
  sink?.discard();raw?.fill(0);privatePayload?.fill(0);privateSource?.fill(0);privateManifest?.fill(0);source=manifest=payload=privatePayload=privateSource=privateManifest=null;reader=null;
 }
}

// Bounded same-origin sidecar response reader. It never calls arrayBuffer(),
// accepts exact byte count, retires partial storage, and drains cancellation.
export async function readBoundedPackedSkyPayload(response,{signal,hidden=()=>document.hidden}={}){
 const gate=()=>need(!signal?.aborted&&!hidden(),"RAW sidecar response canceled/hidden");
 let buffer=null,offset=0,reader=null;
 const cancel=()=>{try{void reader?.cancel().catch(()=>{});}catch{}};
 try{
  gate();need(response instanceof Response&&response.ok&&response.body,"RAW sidecar response");
  // Fetch exposes the decoded body, but Content-Length describes the wire
  // representation when GitHub Pages applies an HTTP content coding. Keep
  // the identity length check; for encoded HTTP, admit only a numeric wire
  // length, then enforce the exact decoded cap, length and pinned hash.
  const declared=response.headers.get("content-length"),encoding=response.headers.get("content-encoding");
  const identity=!encoding||encoding.split(",").every(x=>x.trim().toLowerCase()==="identity");
  need(declared===null||(identity?declared===String(PACKED_SKY_RAW.payloadBytes):/^[0-9]+$/.test(declared)&&Number.isSafeInteger(Number(declared))&&Number(declared)>0),"RAW sidecar content length");
  buffer=new Uint8Array(PACKED_SKY_RAW.payloadBytes);reader=response.body.getReader();signal?.addEventListener("abort",cancel,{once:true});
  for(;;){gate();const {done,value}=await reader.read();gate();if(done)break;need(value instanceof Uint8Array&&offset+value.byteLength<=buffer.length,"RAW sidecar response overflow");buffer.set(value,offset);offset+=value.byteLength;}
  need(offset===buffer.length,"RAW sidecar response truncated");const result=buffer;buffer=null;return result;
 }finally{
  signal?.removeEventListener("abort",cancel);
  if(reader){try{await reader.cancel();}catch{}try{reader.releaseLock();}catch{}}
  else{try{await response?.body?.cancel();}catch{}}
  buffer?.fill(0);
 }
}
