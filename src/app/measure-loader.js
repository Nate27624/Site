// Very small parser-time opt-in. The ordinary homepage has no probe loop.
(()=>{
 if(!document.documentElement.classList.contains('layered-home')||new URLSearchParams(location.search).get('measure')!=='1')return;
 const probe={started:performance.now(),gaps:[],long:[],finished:null,backgrounded:document.hidden,timedOut:false};
 globalThis.realmMeasurement=probe;
 document.addEventListener('visibilitychange',()=>{if(document.hidden&&probe.finished===null)probe.backgrounded=true});
 try{new PerformanceObserver(list=>{
  for(const e of list.getEntries())if(probe.long.length<20000)probe.long.push({start:e.startTime,duration:e.duration});
 }).observe({type:'longtask',buffered:true})}catch{}
 let last=null;
 function tick(t){
  if(last!==null&&t>last)probe.gaps.push(t-last);last=t;
  const stage=document.getElementById('layered-stage');
  const ready=stage?.dataset.scenePainted==='true';
  if(ready||t-probe.started>120000){
   probe.timedOut=!ready;probe.finished=performance.now();
   const resources=performance.getEntriesByType('resource');
   probe.startupResources={count:resources.length,transferBytes:resources.reduce((n,r)=>n+r.transferSize,0)};
   probe.startupViewport={width:innerWidth,height:innerHeight,dpr:devicePixelRatio};
   load();return;
  }
  requestAnimationFrame(tick);
 }
 const load=()=>import('./device-measurement.js');
 requestAnimationFrame(tick);
})();
