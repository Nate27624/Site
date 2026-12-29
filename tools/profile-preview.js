(() => {
  'use strict';
  // Explicit opt-in, local-only diagnostic. No network requests or coordinates.
  const start = performance.now(), frames = [], input = [], longTasks = [], longFrames = [], visibility = [], milestones = {};
  const supported = PerformanceObserver.supportedEntryTypes || [];
  const observers = [];
  let active = true, raf = 0, previous = start, panel, status, stopButton, downloadButton, report;
  const finite = n => Number.isFinite(n) ? Math.round(n * 100) / 100 : null;
  const pathOnly = url => { try { const u = new URL(url, location.href); return u.origin === location.origin ? u.pathname : '(external)'; } catch { return '(unknown)'; } };
  function observe(type, target, map) {
    if (!supported.includes(type)) return;
    try {
      const o = new PerformanceObserver(list => { if (active) for (const e of list.getEntries()) if (target.length < 2000) target.push(map(e)); });
      o.observe({type, buffered: true}); observers.push({o,target,map});
    } catch {}
  }
  observe('longtask', longTasks, e => ({t:finite(e.startTime),duration:finite(e.duration)}));
  observe('long-animation-frame', longFrames, e => ({
    t:finite(e.startTime),duration:finite(e.duration),blocking:finite(e.blockingDuration),
    renderStart:finite(e.renderStart),styleLayoutStart:finite(e.styleAndLayoutStart),
    scripts:Array.from(e.scripts || []).slice(0,12).map(s=>({source:pathOnly(s.sourceURL),duration:finite(s.duration),forcedStyle:finite(s.forcedStyleAndLayoutDuration),invoker:String(s.invokerType||'')}))
  }));
  const onVisibility = () => visibility.push({t:finite(performance.now()),hidden:document.hidden});
  const onInput = e => { if (active && e.isTrusted && input.length < 6000 && !panel?.contains(e.target)) input.push({t:finite(performance.now()),eventTime:finite(e.timeStamp),type:e.type}); };
  document.addEventListener('visibilitychange',onVisibility);
  window.addEventListener('pointermove',onInput,{passive:true,capture:true});
  window.addEventListener('pointerdown',onInput,{passive:true,capture:true});
  function tick(now) {
    if (!active) return;
    if (frames.length < 5000) frames.push([finite(now),finite(now-previous)]);
    previous=now;
    const s=document.getElementById('layered-stage');
    if (s) {
      if (s.dataset.foundation==='raw' && milestones.foundation==null) milestones.foundation=finite(now);
      if (s.dataset.scenePainted==='true' && milestones.scenePainted==null) milestones.scenePainted=finite(now);
      if (s.dataset.kitchenPresentation==='settled' && milestones.kitchenSettled==null) milestones.kitchenSettled=finite(now);
      if (s.dataset.sceneV2==='native-static' && milestones.nativeStatic==null) milestones.nativeStatic=finite(now);
    }
    raf=requestAnimationFrame(tick);
  }
  raf=requestAnimationFrame(tick);
  function summarize(rows) {
    const v=rows.map(r=>r[1]).filter(n=>Number.isFinite(n)&&n>0).sort((a,b)=>a-b);
    return {count:v.length,rafFps:v.length?finite(1000*v.length/v.reduce((a,b)=>a+b,0)):null,p50:v.length?v[Math.floor(.5*(v.length-1))]:null,p95:v.length?v[Math.floor(.95*(v.length-1))]:null,max:v.at(-1)??null,over34ms:v.filter(n=>n>34).length,over50ms:v.filter(n=>n>50).length};
  }
  function gpuInfo() {
    try { const c=document.createElement('canvas'),g=c.getContext('webgl',{powerPreference:'default'}); if(!g) return null;
      const ext=g.getExtension('WEBGL_debug_renderer_info'),out={renderer:ext?g.getParameter(ext.UNMASKED_RENDERER_WEBGL):g.getParameter(g.RENDERER),vendor:ext?g.getParameter(ext.UNMASKED_VENDOR_WEBGL):g.getParameter(g.VENDOR),note:'Separate WebGL context queried after capture; not compositor proof'};
      g.getExtension('WEBGL_lose_context')?.loseContext();return out;
    } catch {return null;}
  }
  function finish() {
    if(!active)return; active=false; cancelAnimationFrame(raf);clearTimeout(timer);
    document.removeEventListener('visibilitychange',onVisibility);
    window.removeEventListener('pointermove',onInput,true);window.removeEventListener('pointerdown',onInput,true);
    for(const {o,target,map} of observers){for(const e of o.takeRecords())if(target.length<2000)target.push(map(e));o.disconnect();}
    const end=performance.now(),s=document.getElementById('layered-stage'),nav=performance.getEntriesByType('navigation')[0];
    const call=name=>{try{return s?.[name]?.()??null;}catch{return null;}};
    const movementStart=input.find(e=>e.type==='pointermove'&&e.t>start+5000)?.t??null;
    const phaseStart=milestones.scenePainted??start;
    const resources=performance.getEntriesByType('resource').filter(e=>pathOnly(e.name)!=='(external)').map(e=>({path:pathOnly(e.name),t:finite(e.startTime),duration:finite(e.duration),transfer:e.transferSize,decoded:e.decodedBodySize})).sort((a,b)=>b.duration-a.duration).slice(0,100);
    const surfaces=s?Array.from(s.querySelectorAll('canvas,img')).filter(e=>!e.hidden&&getComputedStyle(e).visibility!=='hidden'&&getComputedStyle(e).display!=='none'&&Number(getComputedStyle(e).opacity)>0):[];
    report={schema:'personal-realm-local-profile-v1',build:document.documentElement.dataset.realmBuild||null,elapsedMs:finite(end-start),captureStart:finite(start),device:{userAgent:navigator.userAgent,viewport:[innerWidth,innerHeight],screen:[screen.width,screen.height],dpr:devicePixelRatio,physicalViewport:[Math.round(innerWidth*devicePixelRatio),Math.round(innerHeight*devicePixelRatio)],cores:navigator.hardwareConcurrency,memoryGB:navigator.deviceMemory??null,renderer:gpuInfo()},milestones,visibility,summary:{startup:summarize(frames.filter(r=>r[0]<=phaseStart)),idle:summarize(frames.filter(r=>r[0]>phaseStart&&r[0]<start+5000)),afterMovement:summarize(movementStart==null?[]:frames.filter(r=>r[0]>=movementStart)),movementStart,all:summarize(frames)},frames,input,longTasks,longFrames,observerTypes:supported,navigation:nav?{responseStart:finite(nav.responseStart),domContentLoaded:finite(nav.domContentLoadedEventEnd),loadEnd:finite(nav.loadEventEnd)}:null,resources,surfaceInventory:{canvases:surfaces.filter(e=>e.tagName==='CANVAS').length,images:surfaces.filter(e=>e.tagName==='IMG').length,canvasPixels:surfaces.filter(e=>e.tagName==='CANVAS').reduce((n,e)=>n+e.width*e.height,0)},state:{scene:call('sceneV2Stats'),regions:call('staticEffectCoordinatorStats'),kitchen:s?.kitchenPresentationProgress??null},limitations:'requestAnimationFrame timing, not actual compositor presentation; no DevTools/GPU trace. No coordinates, keyboard entries, page content or external uploads.'};
    status.textContent='Done. Download the report and send it to Pip.';
    stopButton.hidden=true;downloadButton.hidden=false;
  }
  function setup(){
    panel=document.createElement('aside');panel.id='realm-local-profile';panel.setAttribute('aria-label','Local performance capture');
    Object.assign(panel.style,{position:'fixed',top:'12px',right:'12px',zIndex:'2147483647',padding:'12px',borderRadius:'9px',background:'#17223bf2',color:'#fff',font:'14px system-ui',width:'248px',boxShadow:'0 2px 8px #0004',pointerEvents:'auto'});
    status=document.createElement('div');status.textContent='Recording startup. Wait 5 seconds, then move around normally.';
    stopButton=document.createElement('button');stopButton.textContent='Finish recording';stopButton.style.marginTop='8px';stopButton.addEventListener('click',finish);
    downloadButton=document.createElement('button');downloadButton.textContent='Download report';downloadButton.hidden=true;downloadButton.style.marginTop='8px';downloadButton.addEventListener('click',()=>{
      const blob=new Blob([JSON.stringify(report,null,2)],{type:'application/json'}),url=URL.createObjectURL(blob);const a=document.createElement('a');a.href=url;a.download='personal-realm-profile.json';a.click();setTimeout(()=>URL.revokeObjectURL(url),2000);
    });
    panel.append(status,stopButton,downloadButton);document.body.append(panel);
    setTimeout(()=>{if(active)status.textContent='Now move the character around normally. Recording ends automatically.';},Math.max(0,start+5000-performance.now()));
  }
  if(document.body)setup();else document.addEventListener('DOMContentLoaded',setup,{once:true});
  const timer=setTimeout(()=>{if(panel)finish();else document.addEventListener('DOMContentLoaded',finish,{once:true});},25000);
})();
