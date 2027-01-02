// Optional native WebGL2 GPU command-interval witness. This is intentionally
// separate from CPU callback/submission profiling. The WebGL extension reports
// elapsed GPU time between commands, not active GPU utilization, compositor
// presentation, display refresh, or physical FPS. Khronos extension contract:
// https://registry.khronos.org/webgl/extensions/EXT_disjoint_timer_query_webgl2/
const EXTENSION="EXT_disjoint_timer_query_webgl2";
export const NATIVE_GPU_PASS_LANES=Object.freeze({actor:"Shared screen/typed gesture/puppy transfer preparation",printer:"Original printer raster preparation",catDream:"Original cat sleep raster preparation",projector:"Original projector preparation",sakura:"Original cherry tree preparation",beam:"Original star beam preparation",dial:"Original star dial preparation",constellation:"Original coffee-table constellation preparation",shore:"Original shoreline effects preparation",study:"Original vault and study-books preparation",workshop:"Original two workshop display/scope preparations",stew:"Original bounded kitchen stew source transfer",shadows:"Native sprite shadow body/filter preparation",world:"Complete main ordered scene render, avatar depth and active portal passage/flight",sky:"Packed sky first painter draw and state restoration",avatarDepth:"Avatar depth-mask and local avatar target preparation; if unmasked, just mask preparation",beforeAvatar:"Masked avatar path: ordered pre-avatar scene draw only",avatarComposite:"Masked avatar path: final depth compositing only",afterAvatar:"Masked avatar path: ordered post-avatar scene draw only"});
export const NATIVE_GPU_ELAPSED_LIMITS=Object.freeze({sampleEvery:4,pollEvery:2,maxPending:8,maxAgeDraws:240,historyPerLane:256});
function distribution(rows){
 const v=rows.slice().sort((a,b)=>a-b),q=p=>v.length?v[Math.max(0,Math.ceil(p*v.length)-1)]:null;
 return Object.freeze({count:v.length,p50:q(.5),p95:q(.95),p99:q(.99),worst:v.length?v.at(-1):null});
}
export function createNativeGpuElapsedProfiler(gl,{hidden=()=>document.hidden,sampleEvery=NATIVE_GPU_ELAPSED_LIMITS.sampleEvery,pollEvery=NATIVE_GPU_ELAPSED_LIMITS.pollEvery,maxPending=NATIVE_GPU_ELAPSED_LIMITS.maxPending,maxAgeDraws=NATIVE_GPU_ELAPSED_LIMITS.maxAgeDraws,historyPerLane=NATIVE_GPU_ELAPSED_LIMITS.historyPerLane,passTiming=false}={}){
 if(typeof passTiming!=="boolean"||![sampleEvery,pollEvery,maxPending,maxAgeDraws,historyPerLane].every(Number.isSafeInteger)||sampleEvery<1||pollEvery<1||maxPending<1||maxPending>16||maxAgeDraws<1||historyPerLane<1||historyPerLane>1024)throw Error("Invalid native GPU timing bounds");
 let ext=null,bits=null,supported=false,status="unsupported",reason=null,closed=false,parked=false,frame=null,active=null,attempts=0,opportunities=0,polls=0,peakPending=0,disjointEvents=0,parks=0;
 const laneNames=["frame","portal",...(passTiming?Object.keys(NATIVE_GPU_PASS_LANES):[])],pending=[],rings=Object.fromEntries(laneNames.map(k=>[k,[]])),indices=Object.fromEntries(laneNames.map(k=>[k,0])),counts=Object.fromEntries(laneNames.map(k=>[k,0])),started=Object.fromEntries(laneNames.map(k=>[k,0])),skipped={capacity:0,foreignQuery:0,disjoint:0,allocation:0},discarded={disjoint:0,hidden:0,failed:0,expired:0,invalid:0,contextLost:0,disposed:0,error:0,missingPortal:0,...(passTiming?{missingPass:0}:{})};
 const live=()=>gl.isContextLost()!==true;
 // Only the explicitly enabled profile path creates an instance; unsupported
 // extensions never allocate a query and are reported without invented times.
 try{
  if(hidden()||!live()){reason="Context hidden or lost at initialization";}
  else if(["getExtension","getQuery","createQuery","beginQuery","endQuery","getQueryParameter","deleteQuery","getParameter"].some(k=>typeof gl[k]!=="function"))reason="WebGL2 query API unavailable";
  else{
   ext=gl.getExtension(EXTENSION);
   if(!ext)reason="Timer query extension unavailable";
   else{
    bits=gl.getQuery(ext.TIME_ELAPSED_EXT,ext.QUERY_COUNTER_BITS_EXT);
    if(!Number.isSafeInteger(bits)||bits<=0){reason="Elapsed timer counter unavailable";bits=null;}
    else{
     const d=gl.getParameter(ext.GPU_DISJOINT_EXT);
     if(typeof d!=="boolean")reason="Disjoint status unavailable";
     else{if(d)disjointEvents++;supported=true;status="ready";}
    }
   }
  }
 }catch(_){reason="Timer query initialization failed";}
 function release(row,why=null,canDelete=true){
  if(!row||!row.query)return;
  const q=row.query;row.query=null;if(why)discarded[why]++;
  if(canDelete)try{gl.deleteQuery(q);}catch(_){}
 }
 function discardPending(why,canDelete=true){for(const r of pending)release(r,why,canDelete);pending.length=0;}
 function endActive(row){
  if(active!==row)return row?.ended===true;
  active=null;
  if(!live())return false;
  try{gl.endQuery(ext.TIME_ELAPSED_EXT);row.ended=true;return true;}catch(_){try{if(live()&&gl.getQuery(ext.TIME_ELAPSED_EXT,gl.CURRENT_QUERY)===row.query)gl.endQuery(ext.TIME_ELAPSED_EXT);}catch(_){}return false;}
 }
 function retire(why,canDelete){
  if(active){const q=active;if(canDelete)endActive(q);else active=null;}
  if(frame)release(frame,why,canDelete);frame=null;
  discardPending(why,canDelete);
 }
 function contextLost(){
  status="context-lost";reason="WebGL context lost; this backend lifetime ended";retire("contextLost",false);
 }
 function fault(){
  status="disabled-after-error";reason="GPU timing API operation failed; no additional measurements";
  let canDelete=false;try{canDelete=live();}catch(_){}
  retire("error",canDelete);
 }
 function checkDisjoint(){
  const d=gl.getParameter(ext.GPU_DISJOINT_EXT);
  if(typeof d!=="boolean")throw Error("Invalid GPU disjoint flag");
  if(d){disjointEvents++;discardPending("disjoint");return true;}return false;
 }
 function push(row,ns){
  if(!Number.isSafeInteger(ns)||ns<0){discarded.invalid++;return;}
  const lane=row.mode,values=rings[lane];
  values[indices[lane]]=ns/1e6;indices[lane]=(indices[lane]+1)%historyPerLane;counts[lane]++;
 }
 // Poll ONLY a query from a prior draw after the browser has regained control.
 // Availability first, then disjoint status, then result iff available and
 // reliable. Never wait, flush, finish, read pixels, consume getError, or loop
 // over pending results. A single flagged disjoint invalidates all outstanding
 // query intervals, not measurements already accepted before that check.
 function poll(){
  if(!pending.length)return false;
  const oldest=pending[0];polls++;
  const available=gl.getQueryParameter(oldest.query,gl.QUERY_RESULT_AVAILABLE)===true;
  if(checkDisjoint())return true;
  if(available){const raw=gl.getQueryParameter(oldest.query,gl.QUERY_RESULT);pending.shift();push(oldest,raw);release(oldest);}
  else if(attempts-oldest.attempt>=maxAgeDraws){pending.shift();release(oldest,"expired");}
  return false;
 }
 function start(row){
  if(!row||frame!==row||row.query||active||status!=="ready")return false;
  if(!live()){contextLost();return false;}
  // Timer queries are exclusive per TIME_ELAPSED target. Do not disturb a
  // foreign/instrumentation-owned query; no begin/end on conflict.
  if(gl.getQuery(ext.TIME_ELAPSED_EXT,gl.CURRENT_QUERY)!==null){skipped.foreignQuery++;return false;}
  const q=gl.createQuery();if(!q){skipped.allocation++;return false;}
  row.query=q;
  try{gl.beginQuery(ext.TIME_ELAPSED_EXT,q);active=row;started[row.mode]++;return true;}
  catch(_){
   // A host exception could occur after the begin was delivered. On the
   // exceptional path end only our own query if it became active; never end
   // a foreign query, poll its result, or swallow a renderer GL error.
   try{if(live()&&gl.getQuery(ext.TIME_ELAPSED_EXT,gl.CURRENT_QUERY)===q)gl.endQuery(ext.TIME_ELAPSED_EXT);}catch(_){}
   release(row,"error");fault();return false;
  }
 }
 function beginFrame(hasPortal=false,availablePasses=[]){
  if(closed||!supported||status!=="ready")return null;
  try{
   if(hidden()){park();return null;}
   if(!live()){contextLost();return null;}
   parked=false;
   if(frame||active){fault();return null;}
   attempts++;
   let checked=false,disjoint=false;
   if(pending.length&&attempts%pollEvery===0){disjoint=poll();checked=true;}
   if(attempts%sampleEvery!==0)return null;
   opportunities++;
   if(!checked)disjoint=checkDisjoint();
   if(disjoint){skipped.disjoint++;return null;}
   if(pending.length>=maxPending){skipped.capacity++;return null;}
   // Portal-preparation sampling alternates on eligible sampled draws; never
   // nest it inside the whole-frame query. This captures the resident portal
   // shader preparation, not its final texture painter or other world draws.
   const lanes=passTiming?["frame",...(hasPortal?["portal"]:[]),...availablePasses.filter((k,i,a)=>Object.hasOwn(NATIVE_GPU_PASS_LANES,k)&&a.indexOf(k)===i)]:null;
   const mode=lanes?lanes[(opportunities-1)%lanes.length]:hasPortal&&opportunities%2===0?"portal":"frame",row={mode,attempt:attempts,query:null,ended:false,passAttempted:false,passEnded:false};
   frame=row;
   if(mode==="frame"&&!start(row)){if(frame===row)frame=null;return null;}
   return row;
  }catch(_){fault();return null;}
 }
 function beginPass(mode){
  if(closed||status!=="ready"||frame?.mode!==mode||mode==="frame"||frame.query||frame.passAttempted)return null;
  const row=frame;row.passAttempted=true;
  try{return start(row)?row:null;}catch(_){fault();return null;}
 }
 function endPass(row){
  if(!row||row!==frame||row.mode==="frame"||row.passEnded)return;
  try{if(!endActive(row)){if(!live())contextLost();else fault();}else row.passEnded=true;}catch(_){fault();}
 }
 function beginPortal(){return beginPass("portal");}
 function endPortal(row){endPass(row);}
 function finishFrame(row,accepted){
  if(!row||frame!==row)return;
  try{
   if(!live()){contextLost();return;}
   if(active===row&&!endActive(row)){fault();return;}
   if(!row.query){if(accepted&&!row.passAttempted){if(row.mode==="portal")discarded.missingPortal++;else if(row.mode!=="frame")discarded.missingPass++;}frame=null;return;}
   frame=null;
   if(hidden()){release(row,"hidden");park();return;}
   if(!accepted||!row.ended){release(row,"failed");return;}
   if(row.mode!=="frame"&&!row.passEnded){release(row,row.mode==="portal"?"missingPortal":"missingPass");return;}
   pending.push(row);peakPending=Math.max(peakPending,pending.length);
  }catch(_){fault();}
 }
 function park(){
  if(closed||!supported||status!=="ready"||parked)return;
  parked=true;parks++;
  try{if(!live()){contextLost();return;}retire("hidden",true);}catch(_){fault();}
 }
 function dispose(){
  if(closed)return;closed=true;
  let canDelete=false;try{canDelete=live();}catch(_){}
  if(supported){if(canDelete)retire("disposed",true);else contextLost();if(status==="ready"){status="disposed";reason="Backend disposed";}}
 }
 function snapshot(){
  return Object.freeze({schema:passTiming?"realm-native-gpu-elapsed-v2":"realm-native-gpu-elapsed-v1",scope:"Current native backend lifetime; sampled WebGL GPU command interval elapsed milliseconds, not active GPU utilization, presentation, GPU scanout, or physical FPS; no timer queries outside explicit profile mode",extension:EXTENSION,supported,status,reason,counterBits:bits,parked,attemptedVisibleDraws:attempts,sampleOpportunities:opportunities,sampleEvery,pollEvery,maxPending,maxAgeDraws,historyPerLane,polls,pending:pending.length,peakPending,active:!!active,parks,disjointEvents,started:Object.freeze({...started}),accepted:Object.freeze({...counts}),skipped:Object.freeze({...skipped}),discarded:Object.freeze({...discarded}),wholeFrameGpuElapsedMs:distribution(rings.frame),portalPreparationGpuElapsedMs:distribution(rings.portal),...(passTiming?{passTiming:true,passMode:"One nonnested query per sampled draw, rotating available authored contiguous intervals; missing intervals are not measurements. Intervals are independent and not additive; may overlap logically across different draws.",passGpuElapsedMs:Object.freeze(Object.fromEntries(Object.entries(NATIVE_GPU_PASS_LANES).map(([k,description])=>[k,Object.freeze({description,...distribution(rings[k])})])))}:{}),portalScope:"Alternating sampled draws; only original portal GPU preparation (including resident shader), excludes final painter sample and other world draws. Not additive to whole-frame samples."});
 }
 return Object.freeze({beginFrame,beginPortal,endPortal,beginPass,endPass,finishFrame,park,dispose,snapshot});
}
