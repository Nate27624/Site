// Offline assessment of the exact G6 export. Never loaded by the web app.
// An input is diagnostic data, not proof of an authenticated physical device.
import fs from 'node:fs';
import {pathToFileURL} from 'node:url';
const seal={
 rendererCommit:'4912ce6da2e8f4c931facf7c3e6b469d33fa7a5e',
 seatSourceCommit:'98c9ec90f6bf28e844e3f964dfa006e5f1da17c2',
 buildCommit:'7828befd3f7a7a09ef71d52bc876b0c5a534ff2b',
 buildTree:'418bd25e62fb04d57046991e2022e28298cb1d8b',
 entryRevision:'private-normal-full54-packed-sky-regressions-seats-cursor-ui-tab-cohort-2027-01-01',
 worldMapSHA256:'2e0d8ef969e028270e086a205462d98bf7541941ad2d9bb51c793958a4786aa0',
 artManifestSHA256:'2662c414a513a902d4f039a6708715f03e03b0d529cc1c98e5c50bca37e64630',
 packedSkySidecarSHA256:'4aa0955c27a62cfa57c84e757817df393da9989c73270ac3c7003ac070d2dc7a',
 packedSkyRawSHA256:'f93164eb5ae3aafa61bd492afa0527fb92bf7f4fe57f895de54d64567a203ac2'
};
const historySeal={...seal,buildCommit:'607ee5a03b0454346e5adce69d3cf59b968f63d5',buildTree:'4eb9d0fb0820eb7d36d478295e0e3e1c5750be8c',entryRevision:'private-normal-full54-packed-sky-regressions-seats-cursor-ui-tab-cohort-bfcache-2027-01-01'};
const knownSeals=[seal,historySeal];
const counterKeys=['requested','callbacks','simulated','schedulerSubmitted','hiddenCallbacks','submitted','updateCount','bootCount','recoveryCount','gpuFrames','gpuCalls','gpuUploads'];
const num=n=>typeof n==='number'&&Number.isFinite(n)&&n>=0;
const integer=n=>Number.isSafeInteger(n)&&n>=0;
const object=v=>v!==null&&typeof v==='object'&&!Array.isArray(v);
const id=v=>typeof v==='string'&&/^[a-f0-9]{32}$/.test(v);
const invalid=msg=>({status:'invalid',reason:msg});
const unknown=msg=>({status:'unknown',reason:msg});
function dist(d){
 if(!object(d)||!integer(d.count))return null;
 const a=[d.p50,d.p95,d.p99,d.worst];
 if(!d.count)return a.every(x=>x===null)?{count:0,p50:null,p95:null,p99:null,worst:null}:null;
 return a.every(num)&&a.every((x,i)=>!i||a[i-1]<=x)?{count:d.count,p50:a[0],p95:a[1],p99:a[2],worst:a[3]}:null;
}
function assessDist(v,min,limits){
 const d=dist(v);if(!d)return invalid('Malformed or missing distribution');
 if(d.count<min)return {...unknown('Insufficient samples'),distribution:d};
 const misses=Object.entries(limits).filter(([k,max])=>d[k]>max).map(([k,max])=>({metric:k,actual:d[k],maximum:max}));
 return {status:misses.length?'miss':'within-target',distribution:d,misses};
}
const readyPark=s=>object(s)&&s.status==='ready'&&s.hidden===true&&s.pending===false&&s.targetsParked===true&&object(s.counters)&&counterKeys.every(k=>integer(s.counters[k]));
function rowParked(row){
 const a=row.parked?.sample,b=row.sample,d=row.hiddenWorkDelta;
 return row.phase==='parked'&&row.firstDraw===true&&row.hidden===true&&readyPark(a)&&readyPark(b)&&object(d)&&counterKeys.every(k=>d[k]===0&&b.counters[k]===a.counters[k])&&row.parkedVerified===true;
}
function cohort(v,seal){
 if(!object(v)||v.schema!=='realm-native-tab-cohort-v1'||v.channelAvailable!==true)return unknown('No same-build tab channel');
 const key=seal.rendererCommit+'-'+seal.buildCommit+'-'+seal.entryRevision+'-'+seal.artManifestSHA256;
 if(v.buildKey!==key||!id(v.tabId))return invalid('Wrong cohort build or local ID');
 const c=v.lastCensus;
 if(!object(c))return unknown('No census collected');
 if(c.reason!=='deadline')return unknown('Census did not complete normally');
 if(!Array.isArray(c.rows)||c.rows.length>25||!Array.isArray(c.unknownPeerIds)||!c.unknownPeerIds.every(id)||!integer(v.peerOverflow)||!integer(v.sendFailures)||!num(c.requestedAtMs)||!num(c.completedAtMs)||c.completedAtMs<c.requestedAtMs)return invalid('Malformed census');
 if(c.rows.some(r=>!object(r)||!id(r.tabId)||typeof r.hidden!=='boolean'||typeof r.parkedVerified!=='boolean'||!['preflight','visible','parked','draw','closed'].includes(r.phase)))return invalid('Malformed census rows');
 const ids=new Set(c.rows.map(r=>r.tabId));
 if(ids.size!==c.rows.length)return invalid('Duplicate tab identities');
 const live=c.rows.filter(r=>r.phase!=='closed'),visible=live.filter(r=>!r.hidden),parked=live.filter(rowParked),own=live.find(r=>r.tabId===v.tabId);
 if(!own||own.hidden||visible.length!==c.observedVisibleTabs||live.length!==c.responsiveTabs||live.length-visible.length!==c.observedHiddenTabs||parked.length!==c.observedParkedReadyZeroWorkTabs)return invalid('Census aggregate contradicts actual rows');
 if(live.some(r=>r.parkedVerified!==rowParked(r)))return invalid('Parking claim contradicts actual counter receipts');
 const count={responsive:live.length,visible:visible.length,parkedZeroWork:parked.length,unknown:c.unknownPeerIds.length,
 warmReturns:live.filter(r=>r.lastReturn?.warm===true&&r.lastReturn?.zeroObservedWork===true&&num(r.lastReturn?.delayMs)&&num(r.lastReturn?.parkedMs)).length};
 if(v.peerOverflow||v.sendFailures||count.unknown)return {...unknown('Coverage incomplete, not zero work'),...count};
 if(visible.length!==1||live.length<10||parked.length<9)return {...unknown('Need at least ten responding opted-in tabs, one foreground and nine proven parked'),...count};
 if(c.tenTabParkEvidence!==true)return invalid('Census parking witness contradicted');
 return {status:'within-target',...count,scope:'Observed source counters only; no browser-wide tab count, measured VRAM or physical screen presentation'};
}
function ui(v){
 if(!object(v)||!Array.isArray(v.samples))return unknown('No event timing samples');
 const rows={};
 for(const kind of ['dailyDive','mailbox','journal']){
  const samples=v.samples.filter(r=>r?.kind===kind&&r.outcome==='submitted');
  const accepted=samples.filter(r=>num(r.receiptAt)&&num(r.acceptedAt)&&num(r.submitAt)&&r.receiptAt<=r.acceptedAt&&r.acceptedAt<=r.submitAt&&integer(r.acceptedRevision)&&integer(r.submitRevision)&&r.submitRevision>=r.acceptedRevision);
  const latencies=accepted.map(r=>r.submitAt-r.receiptAt);
  rows[kind]={observedSubmitted:samples.length,validReceipt:accepted.length,maximumReceiptToSubmitMs:latencies.length?Math.max(...latencies):null,status:latencies.length!==samples.length?'invalid':!latencies.length?'unknown':latencies.some(v=>v>250)?'miss':'within-target'};
 }
 return rows;
}
export function assessProfile(p){
 const result={scope:'Offline CPU and source-counter diagnostics of exact G6; no automatic physical FPS or release approval',sealMatches:false,physicalWindows60FPS:false,releaseQualified:false};
 if(!object(p)||p.schema!=='realm-native-profile-v3'||!object(p.sourceSeal))return {...result,status:'wrong-build'};
 const acceptedSeal=knownSeals.find(s=>Object.entries(s).every(([k,v])=>p.sourceSeal[k]===v));
 if(!acceptedSeal)return {...result,status:'wrong-build'};
 result.exactBuild=acceptedSeal.buildCommit;
 result.sealMatches=true;
 const renderer=p.device?.gpuWitness?.renderer,vendor=p.device?.gpuWitness?.vendor,ua=p.device?.userAgent;
 const software=typeof renderer!=='string'||typeof vendor!=='string'||/(^|\W)(warp|swiftshader|llvmpipe|softpipe|software|basic render driver|virtualbox|svga3d|virgl)(\W|$)/i.test(renderer+' '+vendor)||!/(intel|nvidia|amd|radeon|apple|adreno|mali|powervr|tegra|qualcomm|arc|geforce)/i.test(renderer+' '+vendor)||p.device?.gpuWitness?.physicalCandidate!==true||p.device?.gpuWitness?.correctnessOnly!==false||p.device?.gpuWitness?.reason!==null;
 result.device={reportedRenderer:typeof renderer==='string'?renderer:null,windowsChrome:typeof ua==='string'&&/Windows NT/i.test(ua)&&/Chrome\//.test(ua)&&!/Edg\//.test(ua),acceleratedIdentityReported:!software,sourceNotAuthenticated:true};
 result.status=software?'software-or-unknown-device':p.authority?.status!=='ready'||p.authority?.blocked!==false||p.authority?.inputLocked!==false||p.device?.visibility!=='visible'?'not-ready':'diagnostic';
 const f=p.profiler??{};
 // Conservative diagnostic targets, not monitor refresh measurements.
 result.callbackGap=assessDist(f.callbackGapMs,120,{p50:18,p95:20,p99:33.4,worst:50});
 result.successfulSubmissionGap=assessDist(f.successfulSubmissionGapMs,120,{p50:18,p95:20,p99:33.4,worst:50});
 result.callbackWork=assessDist(f.callbackWorkMs,120,{p95:16.7,p99:25,worst:50});
 result.returnToFirstSubmission=assessDist(f.returnToFirstSubmissionMs,1,{worst:250});
 result.startupMs=num(p.entryBoot?.visibleToFirstSubmissionWallMs)?p.entryBoot.visibleToFirstSubmissionWallMs:null;
 result.tabCohort=cohort(p.tabCohort,acceptedSeal);
 result.interactions=ui(p.eventProfile);
 result.note='Check subjective movement, original animations and interaction fidelity separately. A profile cannot authenticate hardware, prove scanout, or establish ten-tab physical stability by itself.';
 return result;
}
if(process.argv[1]&&import.meta.url===pathToFileURL(process.argv[1]).href){
 const path=process.argv[2];if(!path)throw Error('Usage: node tools/assess-g6-export.mjs <realm-native-profile.json>');
 const data=fs.readFileSync(path);if(data.length>4_000_000)throw Error('Unexpectedly large diagnostic export');
 const result=assessProfile(JSON.parse(data));console.log(JSON.stringify(result,null,2));if(result.status!=='diagnostic')process.exitCode=2;
}
