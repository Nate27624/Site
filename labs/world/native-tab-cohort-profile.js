// Explicit ?profile=1 only. Same-origin event-only cohort evidence; no storage,
// network, animation loop, or heartbeat. An export may request one bounded census.
// Observed CPU counters are not compositor presentation, GPU timing or physical FPS.
const VERSION=1,MAX_PEERS=24,MAX_HISTORY=12,MAX_EVENTS=4,ID=/^[a-f0-9]{32}$/;
const KINDS=new Set(["preflight","visible","parked","draw","closed"]);
const STATUS=new Set(["new","waiting-visible","booting","first-frame","ready","recovering","waiting-recovery","context-lost","renderer-held","failed","disposed"]);
const COUNTERS=["requested","callbacks","simulated","schedulerSubmitted","hiddenCallbacks","submitted","updateCount","bootCount","recoveryCount","gpuFrames","gpuCalls","gpuUploads"];
const numeric=n=>Number.isSafeInteger(n)&&n>=0;
function counterCopy(v){if(!v||typeof v!=="object")return null;const q={};for(const k of COUNTERS){if(!numeric(v[k]))return null;q[k]=v[k];}return q;}
function cleanSample(v){
 if(!v||typeof v.hidden!=="boolean"||typeof v.pending!=="boolean"||typeof v.targetsParked!=="boolean"||!STATUS.has(v.status))return null;
 if(v.skyViewCachePixels!==undefined&&(!numeric(v.skyViewCachePixels)||v.skyViewCachePixels>2100000))return null;
 const counters=counterCopy(v.counters);return counters?{hidden:v.hidden,pending:v.pending,targetsParked:v.targetsParked,status:v.status,counters,...(v.skyViewCachePixels!==undefined?{skyViewCachePixels:v.skyViewCachePixels}:{})}:null;
}
function delta(a,b){if(!a||!b)return null;const out={};for(const k of COUNTERS){const n=b[k]-a[k];if(!numeric(n))return null;out[k]=n;}return out;}
const zero=d=>!!d&&COUNTERS.every(k=>d[k]===0);
function id(){const b=new Uint8Array(16);crypto.getRandomValues(b);return Array.from(b,n=>n.toString(16).padStart(2,"0")).join("");}
function validId(x){return typeof x==="string"&&ID.test(x);}
function cleanState(v){
 if(!v||typeof v!=="object"||!validId(v.tabId)||!numeric(v.seq)||!KINDS.has(v.phase)||typeof v.hidden!=="boolean"||!Number.isFinite(v.atMs)||v.atMs<0||typeof v.firstDraw!=="boolean"||!numeric(v.parks)||!numeric(v.returns)||!numeric(v.canceledReturns))return null;
 const sample=v.sample===null?null:cleanSample(v.sample),base=v.parked===null?null:cleanSample(v.parked?.sample);
 if(v.sample!==null&&!sample||v.parked!==null&&(!base||!Number.isFinite(v.parked?.atMs)||v.parked.atMs<0||!base.hidden||base.pending||!base.targetsParked||base.status!=="ready"))return null;
 const lastReturn=v.lastReturn===null?null:v.lastReturn;
 if(lastReturn&&(!Number.isFinite(lastReturn.delayMs)||lastReturn.delayMs<0||!Number.isFinite(lastReturn.parkedMs)||lastReturn.parkedMs<0||typeof lastReturn.zeroObservedWork!=="boolean"||typeof lastReturn.warm!=="boolean"))return null;
 return {tabId:v.tabId,seq:v.seq,phase:v.phase,hidden:v.hidden,atMs:v.atMs,firstDraw:v.firstDraw,parks:v.parks,returns:v.returns,canceledReturns:v.canceledReturns,sample,parked:base?{sample:base,atMs:v.parked.atMs}:null,lastReturn:lastReturn?{delayMs:lastReturn.delayMs,parkedMs:lastReturn.parkedMs,zeroObservedWork:lastReturn.zeroObservedWork,warm:lastReturn.warm}:null};
}
export function createNativeTabCohortProfile({doc,win,buildKey,read=()=>null,makeChannel=name=>new BroadcastChannel(name),makeId=id,now=()=>performance.now(),wallNow=()=>Date.now(),timer=setTimeout,cancelTimer=clearTimeout,deadlineMs=750}={}){
 if(!doc||!win||typeof buildKey!=="string"||!/^[a-z0-9-]{1,240}$/.test(buildKey)||!Number.isFinite(deadlineMs)||deadlineMs<50||deadlineMs>2000)throw Error("Invalid tab cohort diagnostic configuration");
 const tabId=makeId();if(!validId(tabId))throw Error("Invalid ephemeral tab identity");
 let channel=null,closed=false,seq=0,phase="preflight",firstDraw=false,parks=0,returns=0,canceledReturns=0,parked=null,returnPending=null,lastReturn=null,listen=false,pending=null,lastCensus=null,unavailable=null,overflow=0,rejected=0,sendFailures=0;
 const peers=new Map(),history=[],respondedAt=new Map();
 const safeRead=()=>{try{return cleanSample(read());}catch{return null;}};
 function state(sample=safeRead()){return {tabId,seq,phase,hidden:!!doc.hidden,atMs:wallNow(),firstDraw,parks,returns,canceledReturns,sample,parked,lastReturn};}
 function remember(kind){history.push({kind,atMs:wallNow()});if(history.length>MAX_HISTORY)history.shift();}
 function send(kind,fields={}){
  if(!channel||closed)return false;
  try{channel.postMessage({version:VERSION,buildKey,kind,sender:tabId,...fields});return true;}catch{sendFailures++;return false;}
 }
 function publish(kind="state"){seq++;send(kind,{state:state()});}
 function compact(row){
  const s=row.sample,base=row.parked?.sample,d=row.hidden&&s?.hidden&&base?delta(base.counters,s.counters):null;
  const parkedVerified=row.phase==="parked"&&row.firstDraw&&row.hidden&&s?.hidden&&s.status==="ready"&&!s.pending&&s.targetsParked&&!!base&&zero(d);
  return {...row,hiddenWorkDelta:d,parkedVerified,...(s?.skyViewCachePixels!==undefined?{skyCacheReleased:!!parkedVerified&&s.skyViewCachePixels===0&&base?.skyViewCachePixels===0}:{}),readinessScope:"Native runtime counters; no physical frame presentation or GPU completion proof"};
 }
 function transition(kind,sampleRaw){
  if(closed||!["visible","parked","draw"].includes(kind))return;
  const s=cleanSample(sampleRaw);if(!s)return;
  if(kind==="parked"){
   if(!s.hidden||!doc.hidden)return;
   if(returnPending){canceledReturns++;returnPending=null;}
   phase="parked";
   // Hidden preflight/failed states are not promoted to an actually parked ready runtime.
   parked=s.status==="ready"&&firstDraw&&s.targetsParked&&!s.pending?{atMs:now(),sample:s}:null;if(parked)parks++;
  }else if(kind==="visible"){
   if(s.hidden||doc.hidden)return;
   if(parked){const d=delta(parked.sample.counters,s.counters);returnPending={atMs:now(),parkedMs:Math.max(0,now()-parked.atMs),zeroObservedWork:zero(d),base:parked.sample.counters};}
   else returnPending=null;
   parked=null;phase="visible";
  }else {
   if(doc.hidden||s.hidden||s.status!=="ready")return;
   if(!firstDraw)firstDraw=true;
   else if(returnPending){const p=returnPending;returns++;lastReturn={delayMs:Math.max(0,now()-p.atMs),parkedMs:p.parkedMs,zeroObservedWork:p.zeroObservedWork,warm:s.counters.bootCount===p.base.bootCount&&s.counters.recoveryCount===p.base.recoveryCount};returnPending=null;}
   phase="draw";
  }
  remember(kind);seq++;send("state",{state:state(s)});
 }
 function store(row){
  if(row.tabId===tabId)return false;
  const prior=peers.get(row.tabId);
  if(prior&&row.seq<=prior.state.seq)return false;
  if(!prior&&peers.size>=MAX_PEERS){overflow++;return false;}
  const events=prior?.events??[];if(!prior||prior.state.phase!==row.phase){events.push({phase:row.phase,atMs:row.atMs});if(events.length>MAX_EVENTS)events.shift();}
  peers.set(row.tabId,{state:row,receivedAtMs:wallNow(),events});return true;
 }
 function receive(event){
  // Same-origin transport is diagnostic, not authentication. Only strictly
  // bounded sanitized fields are retained; no URL, UA, names, storage or raw event.
  const v=event.data;
  if(closed||!v||v.version!==VERSION||v.buildKey!==buildKey||!validId(v.sender)||v.sender===tabId){rejected++;return;}
  if(v.kind==="census-request"){
   if(!validId(v.requestId)||!peers.has(v.sender))return;
   const at=now(),priorAt=respondedAt.get(v.sender);if(priorAt!==undefined&&at-priorAt<500)return;respondedAt.set(v.sender,at);
   // Fresh local runtime state, not a stale last broadcast. No draw or wake.
   seq++;send("census-response",{requestId:v.requestId,to:v.sender,state:state()});return;
  }
  if(!["join","state","census-response"].includes(v.kind))return;
  const row=cleanState(v.state);if(!row||row.tabId!==v.sender){rejected++;return;}
  if(v.kind==="census-response"){
   if(!pending||v.to!==tabId||v.requestId!==pending.id)return;
   if(pending.rows.size<MAX_PEERS&&!pending.rows.has(row.tabId)&&store(row))pending.rows.set(row.tabId,row);
   return;
  }
  const fresh=store(row);
  if(v.kind==="join"&&fresh)publish();
 }
 function finish(reason){
  if(!pending)return;const p=pending;pending=null;cancelTimer(p.timer);
  const own=compact(state()),rows=[own,...[...p.rows.values()].map(compact)];
  const live=rows.filter(x=>x.phase!=="closed"),visible=live.filter(x=>!x.hidden),verified=live.filter(x=>x.parkedVerified);
  const unknown=[...peers.values()].filter(x=>x.state.phase!=="closed"&&!p.rows.has(x.state.tabId)).map(x=>x.state.tabId);
  lastCensus={id:p.id,reason,requestedAtMs:p.at,completedAtMs:wallNow(),responsiveTabs:live.length,observedVisibleTabs:visible.length,observedHiddenTabs:live.length-visible.length,observedParkedReadyZeroWorkTabs:verified.length,unknownPeerIds:unknown,observedWarmReturns:live.filter(x=>x.lastReturn?.warm&&x.lastReturn.zeroObservedWork).length,...(live.some(x=>x.sample?.skyViewCachePixels!==undefined)?{observedSkyCacheReleasedHiddenTabs:verified.filter(x=>x.skyCacheReleased).length}:{}),
    tenTabParkEvidence:reason==="deadline"&&overflow===0&&unknown.length===0&&own.hidden===false&&visible.length===1&&live.length>=10&&verified.length>=9,
    scope:"Only responding opted-in documents on this build; no claim of total browser tabs, physical FPS, measured VRAM/RAM, GPU completion or independently authenticated peers",rows};
  p.resolve(lastCensus);
 }
 function census(){
  if(pending)return pending.promise;
  if(closed||doc.hidden||!channel)return Promise.resolve(null);
  const requestId=makeId();if(!validId(requestId))return Promise.resolve(null);
  let resolve;const promise=new Promise(r=>resolve=r);pending={id:requestId,at:wallNow(),rows:new Map(),resolve,promise,timer:null};
  // The sole timer is a bounded, explicitly user-requested export response window.
  pending.timer=timer(()=>finish("deadline"),deadlineMs);
  if(!send("census-request",{requestId}))finish("send-failed");
  return promise;
 }
 function observedVisibility(){
  if(closed)return;
  // Native runtime emits authoritative post-park/first accepted draw itself.
  // While preflight has not created a runtime, this merely records real visibility.
  if(!safeRead()){phase="preflight";remember("preflight-visibility");publish();}
  if(doc.hidden&&pending)finish("interrupted-hidden");
 }
 function onPageHide(event){if(event?.persisted!==true)dispose();}
 function dispose(){
  if(closed)return;
  if(pending)finish("interrupted-pagehide");phase="closed";remember("pagehide");publish();closed=true;
  if(listen){doc.removeEventListener("visibilitychange",observedVisibility);win.removeEventListener("pagehide",onPageHide);listen=false;}
  if(channel){channel.removeEventListener("message",receive);channel.close();channel=null;}
 }
 try{channel=makeChannel("realm-native-tab-cohort-v1-"+buildKey);channel.addEventListener("message",receive);doc.addEventListener("visibilitychange",observedVisibility);win.addEventListener("pagehide",onPageHide);listen=true;remember("join");publish("join");}catch{unavailable="BroadcastChannel unavailable";try{channel?.close();}catch{}channel=null;}
 return Object.freeze({transition,census,dispose,snapshot:()=>({schema:"realm-native-tab-cohort-v1",buildKey,tabId,channelAvailable:!!channel,unavailable,peerLimit:MAX_PEERS,peerOverflow:overflow,rejectedMessages:rejected,sendFailures,local:compact(state()),recentLocalTransitions:history.slice(),knownPeers:[...peers.values()].map(x=>({state:compact(x.state),receivedAtMs:x.receivedAtMs,recentPhases:x.events.slice()})),lastCensus})});
}
