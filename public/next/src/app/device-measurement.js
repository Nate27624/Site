import {selectedRuntimeOptions,requestedRuntimeOptions,runtimePreset} from './runtime-options.js';
// Local-only physical-device report. No remote analytics or personal identifiers.
export function frameStatistics(gaps,elapsed){
 const values=gaps.filter(n=>Number.isFinite(n)&&n>0).sort((a,b)=>a-b),n=values.length;
 if(!n||elapsed<=0)return {frames:n,elapsedMs:elapsed,sampleOk:false};
 const pct=p=>values[Math.min(n-1,Math.ceil(p*n)-1)];
 return {frames:n,elapsedMs:elapsed,fps:n*1000/elapsed,p50Ms:pct(.5),p95Ms:pct(.95),
  worstMs:values[n-1],under20:values.filter(n=>n<=20).length/n,
  missed60:values.reduce((sum,gap)=>sum+Math.max(0,Math.round(gap/(1000/60))-1),0),sampleOk:n>=60};
}
function taskStats(entries){
 return {count:entries.length,longestMs:Math.max(0,...entries.map(e=>e.duration))};
}
function mark(name){return performance.getEntriesByName(name)[0]?.startTime??null}
function environment(){
 const root=document.documentElement,flags=selectedRuntimeOptions();
 return {revision:root.dataset.realmBuild||'development',platform:navigator.userAgentData?.platform||navigator.platform,
  brands:navigator.userAgentData?.brands??null,logicalProcessors:navigator.hardwareConcurrency??null,
  viewport:{width:innerWidth,height:innerHeight,dpr:devicePixelRatio},renderProfile:root.dataset.sceneRender,
  roomIdleRetention:document.getElementById('layered-stage')?.dataset.roomIdleRetention??null,
  reducedMotion:matchMedia('(prefers-reduced-motion: reduce)').matches,visibility:document.visibilityState,
  preset:runtimePreset(requestedRuntimeOptions,root.dataset.sceneRender),flags,requestedFlags:selectedRuntimeOptions(requestedRuntimeOptions)};
}
// Run only when the user downloads the completed report: creating a GPU
// context before or during the timing windows could perturb the measurement.
// This stays local, and a successful no-major-caveat probe is not proof of
// hardware acceleration for every Canvas2D/compositing path.
function graphicsProbe(){
 const canvas=document.createElement('canvas');
 canvas.width=canvas.height=1;
 let gl=null,api=null;
 try{
  for(const kind of ['webgl2','webgl']){
   gl=canvas.getContext(kind,{failIfMajorPerformanceCaveat:true,antialias:false});
   if(gl){api=kind;break;}
  }
  if(!gl)return {noMajorCaveatContext:false,api:null};
  const debug=gl.getExtension('WEBGL_debug_renderer_info');
  return {noMajorCaveatContext:true,api,renderer:debug?gl.getParameter(debug.UNMASKED_RENDERER_WEBGL):gl.getParameter(gl.RENDERER),
   vendor:debug?gl.getParameter(debug.UNMASKED_VENDOR_WEBGL):gl.getParameter(gl.VENDOR)};
 }catch{return {noMajorCaveatContext:false,api:null};}
 finally{try{gl?.getExtension('WEBGL_lose_context')?.loseContext();}catch{}}
}
function startupReport(probe){
 const stage=document.getElementById('layered-stage');
 return {timedOut:probe.timedOut,backgrounded:probe.backgrounded,completeMs:probe.finished,
  houseMs:mark('realm-house-ready'),roomMs:mark('realm-room-painted'),sceneMs:mark('realm-scene-painted'),furnitureMs:mark('realm-furniture-ready'),
  kitchenRigMs:mark('realm-kitchen-rig-ready'),kitchenMs:mark('realm-kitchen-ready'),
  kitchenPresentedMs:mark('realm-kitchen-presented'),firstContentMs:mark('first-contentful-paint'),
  navigationType:performance.getEntriesByType('navigation')[0]?.type??null,
  transferBytes:probe.startupResources?.transferBytes??null,resources:probe.startupResources?.count??null,viewport:probe.startupViewport,
  frames:frameStatistics(probe.gaps,probe.finished-probe.started),
  tasks:taskStats(probe.long.filter(e=>e.start<probe.finished)),
  kitchenPreparation:stage?.dataset.kitchenPreparation,furnitureEncoding:stage?.dataset.furnitureEncoding};
}
function sample(probe,duration,move){
 return new Promise(resolve=>{
  const stage=document.getElementById('layered-stage'),r=stage.getBoundingClientRect(),gaps=[];
  const start=performance.now();let last=null,delivered=0,backgrounded=document.hidden,resized=false,timer=null,raf=null,done=false;
  const hide=()=>{if(document.hidden){backgrounded=true;finish();}};
  const resize=()=>{resized=true;finish();};
  document.addEventListener('visibilitychange',hide);window.addEventListener('resize',resize);
  if(move)timer=setInterval(()=>{
   const t=(performance.now()-start)/1000;
   stage.dispatchEvent(new PointerEvent('pointermove',{pointerType:'mouse',bubbles:true,
    clientX:r.left+r.width*(.48+.13*Math.sin(t*2.6)),clientY:r.top+r.height*(.63+.05*Math.sin(t*3.7))}));
   delivered++;
  },1000/60);
  function finish(){
   if(done)return;done=true;
   const end=performance.now();if(timer!==null)clearInterval(timer);if(raf!==null)cancelAnimationFrame(raf);
   document.removeEventListener('visibilitychange',hide);window.removeEventListener('resize',resize);
   resolve({backgrounded,resized,delivered,frames:frameStatistics(gaps,end-start),
    tasks:taskStats(probe.long.filter(e=>e.start>=start&&e.start<end))});
  }
  function tick(t){if(last!==null&&t>last)gaps.push(t-last);last=t;raf=requestAnimationFrame(tick)}
  raf=requestAnimationFrame(tick);setTimeout(finish,duration);
 });
}
function mount(probe){
 const panel=document.createElement('section');panel.id='realm-device-measurement';
 panel.style.cssText='position:fixed;top:12px;left:12px;z-index:2147483647;max-width:min(300px,90vw);background:#171421ed;color:#fff;border:1px solid #766d7d;border-radius:12px;padding:12px;font:13px system-ui;display:grid;gap:7px';
 const status=document.createElement('div');status.setAttribute('role','status');status.textContent='Recording startup…';
 const run=document.createElement('button');run.type='button';run.textContent='Run 30-second performance test';run.disabled=true;
 const save=document.createElement('button');save.type='button';save.textContent='Download local JSON report';save.hidden=true;
 const caption=document.createElement('div');caption.textContent='Keep this tab visible and leave the mouse still. The test moves the character automatically; nothing is sent.';
 panel.append(status,run,save,caption);document.body.append(panel);
 let report=null;
 const readiness=setInterval(()=>{
  if(probe.finished===null)return;
  clearInterval(readiness);
  status.textContent=probe.timedOut?'Scene did not finish loading within 2 minutes.':'Startup recorded. Run idle and movement test.';
  run.disabled=probe.timedOut;save.hidden=false;
  report={environment:environment(),startup:startupReport(probe),idle:null,movement:null};
 },250);
 run.addEventListener('click',async()=>{
  if(run.disabled||document.hidden)return;
  run.disabled=true;save.hidden=true;
  status.textContent='Idle sample: stay on this tab for 15 seconds.';
  const idle=await sample(probe,15000,false);
  if(idle.backgrounded||idle.resized){report={environment:environment(),startup:startupReport(probe),idle,movement:null};status.textContent='Tab was hidden or resized. Run again for a comparable sample.';run.disabled=false;save.hidden=false;return;}
  status.textContent='Movement sample: automatic pointer path for 15 seconds.';
  const movement=await sample(probe,15000,true);
  report={environment:environment(),startup:startupReport(probe),idle,movement};
  const stage=document.getElementById('layered-stage');
  report.presentation={kitchen:stage?.dataset.kitchenPresentation,kitchenProgress:stage?.kitchenPresentationProgress??null,staticImages:stage?.dataset.staticSnapshots??null,
    liveBatches:stage?.dataset.liveBatchMembers??null};
  const invalid=idle.backgrounded||movement.backgrounded||idle.resized||movement.resized||!idle.frames.sampleOk||!movement.frames.sampleOk;
  status.textContent=invalid?'Sample incomplete, tab hidden or resized. Run again.':
    'Idle: '+idle.frames.fps.toFixed(1)+' FPS · moving: '+movement.frames.fps.toFixed(1)+' FPS';
  run.disabled=false;save.hidden=false;
 });
 save.addEventListener('click',()=>{
  if(!report)return;
  report.environment.graphicsProbe=graphicsProbe();
  const url=URL.createObjectURL(new Blob([JSON.stringify(report,null,2)+'\n'],{type:'application/json'}));
  const a=document.createElement('a');a.href=url;a.download='personalrealm-performance-'+report.environment.revision+'.json';
  a.click();setTimeout(()=>URL.revokeObjectURL(url),1000);
 });
}
if(globalThis.realmMeasurement)mount(globalThis.realmMeasurement);
