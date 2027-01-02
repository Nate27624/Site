// Compact diagnostics intended for chat paste. No raw event or peer history,
// private URLs, or unbounded source arrays. All times remain measured proxies.
const pick=(o,keys)=>Object.fromEntries(keys.filter(k=>o&&o[k]!==undefined).map(k=>[k,o[k]]));
const rounded=n=>Number.isFinite(n)?Math.round(n*1000)/1000:null;
const dist=a=>{const v=a.filter(n=>Number.isFinite(n)&&n>=0).sort((x,y)=>x-y),q=p=>v.length?rounded(v[Math.max(0,Math.ceil(p*v.length)-1)]):null;return{count:v.length,p50:q(.5),p95:q(.95),p99:q(.99),worst:v.length?rounded(v.at(-1)):null};};
const d=row=>row?{count:row.count,...(row.totalObserved!==undefined?{totalObserved:row.totalObserved}:{}),p50:rounded(row.p50),p95:rounded(row.p95),p99:rounded(row.p99),worst:rounded(row.worst)}:null;
const span=(a,b)=>Number.isFinite(a)&&Number.isFinite(b)&&b>=a?b-a:null;
const counts=o=>Object.fromEntries(Object.entries(o??{}).filter(([,x])=>typeof x==="boolean"||(typeof x==="number"&&Number.isFinite(x))).map(([k,x])=>[k,typeof x==="number"?rounded(x):x]));
const perfKeys=["callbackGapMs","callbackWorkMs","successfulSubmissionGapMs","uiOnlyCallbackGapMs","simulationPhaseCpuMs","uiServiceCpuMs","renderAttemptCpuMs","returnToFirstSubmissionMs"];
function rankPhases(rows){
 const groups=new Map();
 for(const r of rows){for(const [k,v] of Object.entries(r.phases??{})){if(!groups.has(k))groups.set(k,[]);groups.get(k).push(v.totalMs);}}
 return Object.fromEntries([...groups].map(([k,values])=>[k,dist(values)]).sort((a,b)=>(b[1].p95??-1)-(a[1].p95??-1)).slice(0,3));
}
function events(e){
 if(!e)return null;
 const rows=Array.isArray(e.samples)?e.samples:[],groups=new Map();
 for(const r of rows){const k=r.kind+"/"+r.action;if(!groups.has(k))groups.set(k,[]);groups.get(k).push(r);}
 return {...pick(e,["completed","dropped","canceled","failed","invalid"]),pendingCount:e.pending?.length??0,groups:Object.fromEntries([...groups].map(([k,all])=>{const submitted=all.filter(r=>r.outcome==="submitted");return[k,{count:all.length,submitted:submitted.length,beginToSubmitMs:dist(submitted.map(r=>span(r.beginAt,r.submitAt))),receiptToSubmitMs:dist(submitted.map(r=>span(r.receiptAt,r.submitAt))),acceptedToSubmitMs:dist(submitted.map(r=>span(r.acceptedAt,r.submitAt))),phaseTotalsMs:rankPhases(submitted)}];}))};
}
function owner(o){
 if(!o)return null;
 return {...pick(o,["sampleEvery","historyPerOwnerPhase","ownerCount","rejected"]),topByP95:Object.fromEntries(Object.entries(o.phases??{}).map(([p,values])=>[p,Object.fromEntries(Object.entries(values).sort((a,b)=>(b[1].p95??-1)-(a[1].p95??-1)).slice(0,3).map(([k,v])=>[k,d(v)]))]))};
}
function boundedTree(o,depth=0){
 if(o===null||typeof o==="boolean")return o;
 if(typeof o==="number")return rounded(o);
 if(typeof o==="string")return o.slice(0,220);
 if(Array.isArray(o))return o.length<=8&&o.every(x=>typeof x==="number"&&Number.isFinite(x))?o.map(rounded):undefined;
 if(!o||typeof o!=="object"||depth>=3)return undefined;
 return Object.fromEntries(Object.entries(o).slice(0,40).map(([k,v])=>[k,boundedTree(v,depth+1)]).filter(([,v])=>v!==undefined));
}
function cohort(c){
 if(!c)return null;
 const z=c.lastCensus;
 return {...pick(c,["channelAvailable","unavailable","peerLimit","peerOverflow","rejectedMessages","sendFailures"]),knownPeerCount:c.knownPeers?.length??0,lastCensus:z?{...pick(z,["reason","responsiveTabs","observedVisibleTabs","observedHiddenTabs","observedParkedReadyZeroWorkTabs","observedWarmReturns","tenTabParkEvidence"]),unknownPeerCount:z.unknownPeerIds?.length??0,warmReturnMs:dist((z.rows??[]).map(r=>r.lastReturn?.warm?r.lastReturn.delayMs:null))}:null};
}
function gpuPassSummary(g){
 if(g?.passTiming!==true)return {};
 // Names come from the renderer's sealed lane inventory, never from an
 // unbounded event history. Main world includes sky and avatar intervals;
 // each sample is independent and the medians must not be summed.
 const rows=Object.entries(g.passGpuElapsedMs??{}).filter(([k,r])=>k.length<=32&&Number.isSafeInteger(r?.count)&&r.count>0&&Number.isFinite(r.p50)&&r.p50>=0&&Number.isFinite(r.p95)&&r.p95>=r.p50).sort((a,b)=>b[1].p50-a[1].p50||a[0].localeCompare(b[0])).slice(0,5);
 return {passTiming:true,passScope:"GPU command intervals overlap (world includes sky and avatar subintervals); independent, non-additive medians, not physical FPS.",topPassesByP50:rows.map(([name,r])=>({name,count:r.count,p50:rounded(r.p50),p95:rounded(r.p95)}))};
}
export function createNativeCompactProfile(raw){
 if(raw?.schema!=="realm-native-profile-v3")throw Error("Compact profile requires native v3 source");
 const p=raw.profiler??{},input=p.inputDelivery?.categories;
 const important=/^(?:frames|draws|samples|uploads|bytes|uploadedBytes|uploadedPixels|allocatedBytes|allocatedPixels|residentBytes|residentPixels|targetCount|failures|guards|attempts|commits|monitorPaints|monitorUploads|monitorTransferCalls|monitorBytes|crtPaints|crtUploads|crtBytes|dirtyBatches|combinedBatches|acceptedBytes|puppyBytes|depthUploads|maxProjectedBytes|residentMaskUploads|residentImmutableMaskBytes|residentTransientBytes|residentPrograms|residentTargetAllocations|residentTargetParks|projectedUploads|projectedPixels|maxProjectedPixels|sheetPixels|residentProjected|retainedCpuSourcePixels|scopeUploads|scopeUploadBytes|displayPixelUploads|postPixels|staticUploads|geometryBytes|gpuCalls|cpuPixelUploads|cpuReadbacks|scratchPixels|vertexBytes|bufferBytes|acceptedRawBytes|acceptedWrites|acceptedPixels|attemptedPixels|projectedParts|atlasPixels|retainedBitmaps|retainedBitmapPixels|rawBytes|peakRawBytes|peakPrivateCompressedBytes|peakPrivateSourceBytes|allocations|releases|paintMs|uploadCallMs|lastPaintMs|lastUploadMs|maxWriteMs|lastDirtyPixels|lastUploadBytes|verified|decoded|uploaded|presentations|zeroWritePresents|geometryUploads|geometryUploadBytes|primitiveBytes|sourceUploads|sourceBytes|mipPixels|mipAllocations)$/i;
 const byOwner=Object.fromEntries(Object.entries(raw.sourceCounters??{}).filter(([,v])=>v&&typeof v==="object"&&!Array.isArray(v)).map(([k,v])=>[k,Object.fromEntries(Object.entries(counts(v)).filter(([name])=>(important.test(name)||/(?:uploads?|transfers?|bytes|pixels|guard(?:s|ms))$/i.test(name))))]).filter(([,v])=>Object.keys(v).length));
 const source={...counts(raw.sourceCounters),detailPolicy:"Selected transfer, allocation, guard, work and memory counters; full JSON has all owner fields.",byOwner};
 const out={schema:"realm-native-profile-compact-v1",scope:"CPU callback/submission and optional asynchronous WebGL GPU command interval proxies, not physical FPS or scanout. Use full JSON for detailed samples.",sourceSeal:boundedTree(pick(raw.sourceSeal,["rendererCommit","seatSourceCommit","buildCommit","buildTree","entryRevision","worldMapSHA256","artManifestSHA256","scope"])),device:boundedTree(raw.device),viewport:boundedTree(raw.viewport),entryBoot:boundedTree(raw.entryBoot),registryBoot:{scope:"Registry aggregate decode/upload durations; may overlap, not additive.",metrics:boundedTree(pick(raw.sourceCounters?.assetRegistry?.bootMetrics,["strategy","liveDecodedPixels","peakDecodedPixels","decodeAwaitMs","uploadCallMs"])),fetchBatch:pick(raw.sourceCounters?.assetRegistry?.startupFetchBatch,["limit","maxInFlight","verified","orderedDecode"])},authority:boundedTree(raw.authority),profiler:{...pick(p,["samples","returnAttempts","returnCompleted","returnCanceled","startupFromFirstVisibleMs","pendingReturn"]),phaseCounts:counts(p.phaseCounts),...Object.fromEntries(perfKeys.map(k=>[k,d(p[k])])),inputDelivery:input?Object.fromEntries(Object.entries(input).map(([k,v])=>[k,{...counts(v),deliveryMs:d(v.deliveryMs)}])):null},ownerCpu:owner(raw.ownerCpu),gpuElapsed:raw.gpuElapsed?{...pick(raw.gpuElapsed,["schema","supported","status","reason","attemptedVisibleDraws","sampleEvery","pending","disjointEvents"]),wholeFrameGpuElapsedMs:d(raw.gpuElapsed.wholeFrameGpuElapsedMs),portalPreparationGpuElapsedMs:d(raw.gpuElapsed.portalPreparationGpuElapsedMs),started:counts(raw.gpuElapsed.started),accepted:counts(raw.gpuElapsed.accepted),discarded:counts(raw.gpuElapsed.discarded),...gpuPassSummary(raw.gpuElapsed)}:null,events:events(raw.eventProfile),tabCohort:cohort(raw.tabCohort),tabCohortError:typeof raw.tabCohortError==="string"?raw.tabCohortError.slice(0,220):null,visualCapture:counts(raw.visualCapture),actions:counts(raw.actions),sourceCounters:source,memoryEstimate:counts(raw.memoryEstimate)};
 // Typical compact reports are much smaller; retain critical data even if
 // new owner/counter fields expand the summary. Explicitly report omission.
 let json=JSON.stringify(out);
 if(new TextEncoder().encode(json).length>12000){out.sourceCounters={...counts(raw.sourceCounters),detailPolicy:"Only essential transfer and allocation counters retained; full JSON has details.",byOwner:Object.fromEntries(Object.entries(byOwner).map(([k,v])=>[k,Object.fromEntries(Object.entries(v).filter(([name])=>/bytes|upload|allocated|resident|pixel|guard|failure/i.test(name)))]).filter(([,v])=>Object.keys(v).length))};json=JSON.stringify(out);}
 if(new TextEncoder().encode(json).length>12000){for(const group of Object.values(out.events?.groups??{}))delete group.phaseTotalsMs;out.eventPhaseDetailsOmitted=true;json=JSON.stringify(out);}
 if(new TextEncoder().encode(json).length>12000){out.sourceCounters={...counts(raw.sourceCounters),detailOmitted:true};json=JSON.stringify(out);}
 if(new TextEncoder().encode(json).length>12000)throw Error("Compact summary exceeds safe paste size; use full JSON download");
 return json;
}
