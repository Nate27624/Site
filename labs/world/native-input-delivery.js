// Optional event-queue delivery proxy. Only genuine browser trusted Events
// in this realm, never synthetic/replayed input or display latency.
const CATEGORIES=["native-scene","daily-trigger","daily-guide"];
const TYPES=["pointerenter","pointerleave","pointermove","pointerdown","pointerup","pointercancel","click","keydown","keyup"];
export function normalizeNativeEventTimestamp(stamp,receipt,timeOrigin){
 if(!Number.isFinite(stamp)||stamp<=0||!Number.isFinite(receipt)||receipt<0)return null;
 // Modern DOMHighResTimeStamp is relative to the event realm's time origin.
 if(stamp<=receipt)return {lagMs:receipt-stamp,basis:"relative"};
 // Legacy epoch timestamps are accepted only if plausibly in this specific
 // realm's epoch and not in the future. No arbitrary scaling or negative clamp.
 if(Number.isFinite(timeOrigin)&&timeOrigin>=1e12&&stamp>=timeOrigin){
  const relative=stamp-timeOrigin;if(relative>=0&&relative<=receipt)return {lagMs:receipt-relative,basis:"epoch-normalized"};
 }
 return null;
}
function ring(limit){return {limit,values:[],next:0};}
function push(r,v){r.values[r.next]=v;r.next=(r.next+1)%r.limit;}
function dist(r){const a=r.values.slice().sort((x,y)=>x-y),q=p=>a.length?a[Math.max(0,Math.ceil(a.length*p)-1)]:null;return {count:a.length,p50:q(.5),p95:q(.95),p99:q(.99),worst:a.length?a.at(-1):null};}
export function createNativeInputDeliveryProbe({limit=512,perTypeLimit=128}={}){
 if(!Number.isSafeInteger(limit)||limit<1||limit>2048||!Number.isSafeInteger(perTypeLimit)||perTypeLimit<1||perTypeLimit>512)throw Error("Invalid bounded event delivery profile");
 const groups=new Map(CATEGORIES.map(key=>[key,{total:0,untrusted:0,invalidTimestamp:0,hidden:0,relative:0,epochNormalized:0,lag:ring(limit),types:new Map(TYPES.map(t=>[t,{total:0,lag:ring(perTypeLimit)}]))}]));
 function record(category,event){
  const g=groups.get(category);
  if(!g)return false;
  // A plain object with an isTrusted property cannot enter this profile.
  if(typeof Event!=="function"||!(event instanceof Event)||event.isTrusted!==true){g.untrusted++;return false;}
  if(globalThis.document?.hidden){g.hidden++;return false;}
  const type=g.types.get(event.type);if(!type)return false;
  try{
   // Read actual handler receipt time, not a simulation/manual fixture clock.
   const value=normalizeNativeEventTimestamp(event.timeStamp,performance.now(),performance.timeOrigin);
   if(!value){g.invalidTimestamp++;return false;}
   g.total++;type.total++;if(value.basis==="relative")g.relative++;else g.epochNormalized++;
   push(g.lag,value.lagMs);push(type.lag,value.lagMs);return true;
  }catch{g.invalidTimestamp++;return false;}
 }
 function snapshot(){
  return {scope:"Trusted browser event timestamp to receipt by existing JavaScript source handler; event-queue/delivery proxy, not processing, physical input-to-display latency or scanout",
   limit,perTypeLimit,categories:Object.fromEntries([...groups].map(([key,g])=>[key,{accepted:g.total,ignoredUntrusted:g.untrusted,ignoredInvalidTimestamp:g.invalidTimestamp,ignoredHidden:g.hidden,relative:g.relative,epochNormalized:g.epochNormalized,
    deliveryMs:dist(g.lag),byEventType:Object.fromEntries([...g.types].map(([t,v])=>[t,{accepted:v.total,deliveryMs:dist(v.lag)}]))}]))};
 }
 return Object.freeze({record,snapshot});
}
