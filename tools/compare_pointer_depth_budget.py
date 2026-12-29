"""Uninstrumented ordinary native depth-budget A/B, no forced stalls."""
import argparse,json,statistics,time
from pathlib import Path
from playwright.sync_api import sync_playwright
from renderer_acceptance import artifact,server_for,travel,trace_end
from renderer_acceptance_metrics import parse_trace,percentile
from native_device_gate import QUERY,READY
ap=argparse.ArgumentParser()
ap.add_argument('--root',type=Path,required=True);ap.add_argument('--out',type=Path,required=True)
args=ap.parse_args();args.out.mkdir(parents=True,exist_ok=True)
art=artifact(args.root)
assert art['revision']=='2e456276cfbf' and art['main_sha256']=='612f1e58b095e653109e1074d340388222a181982e3a009b9309d682f1fc1b93',art
server=server_for(args.root.resolve())
rows=[]
INIT="""(()=>{window.sample={times:[],tasks:[],moves:0};let prior=performance.now();
 function frame(t){sample.times.push([t,t-prior]);prior=t;requestAnimationFrame(frame)}requestAnimationFrame(frame);
 addEventListener('pointermove',e=>{if(e.isTrusted)sample.moves++},{passive:true});
 new PerformanceObserver(l=>{for(const e of l.getEntries())sample.tasks.push({t:e.startTime,duration:e.duration})}).observe({type:'longtask',buffered:true});
})()"""
POINTS=[(.09,.52),(.48,.59),(.42,.78),(.66,.52),(.82,.64),(.78,.25),(.54,.31),(.21,.51),(.48,.59)]*2
try:
 with sync_playwright() as p:
  for shape,w,h,dpr in [('high',1536,791,2.5),('compact',1280,720,2)]:
   for mode in (['atlas-view','depth-budget'] if shape=='high' else ['depth-budget','atlas-view']):
    b=p.chromium.launch(channel='chrome')
    sig={'version':b.version,'gpu':b.new_browser_cdp_session().send('SystemInfo.getInfo')['gpu']}
    ctx=b.new_context(viewport={'width':w,'height':h},device_scale_factor=dpr)
    ctx.add_init_script(INIT)
    try:
     for cache in ('cold','warm'):
      page=ctx.new_page();errors=[]
      page.on('pageerror',lambda e:errors.append(str(e)))
      page.on('requestfailed',lambda r:errors.append(str(r.failure)+' '+r.url))
      cdp=ctx.new_cdp_session(page);done=[]
      cdp.on('Tracing.tracingComplete',lambda e:done.append(e['stream']))
      cdp.send('Tracing.start',{'categories':'devtools.timeline,blink.user_timing,disabled-by-default-devtools.timeline.frame','transferMode':'ReturnAsStream'})
      page.add_init_script("performance.mark('realm-accept-startup-start')")
      times={}
      def mark(phase,part):
       times[phase+'-'+part]=page.evaluate("(n)=>{performance.mark('realm-accept-'+n);return performance.now()}",phase+'-'+part)
      try:
       page.goto(f'http://127.0.0.1:{server.server_port}/?'+QUERY.replace('atlas-view',mode),wait_until='domcontentloaded',timeout=120000)
       page.wait_for_function(READY,timeout=90000);times['startup-start']=0;mark('startup','stop')
       assert page.evaluate('document.documentElement.dataset.realmBuild')==art['revision']
       rect=page.locator('#layered-stage').bounding_box()
       page.mouse.move(rect['x']+.48*rect['width'],rect['y']+.63*rect['height'])
       page.wait_for_function("!document.querySelector('#layered-player').hidden")
       page.wait_for_timeout(800)
       mark('idle','start');page.wait_for_timeout(6000);mark('idle','stop')
       mark('move','start');sent=travel(page,rect,POINTS,10);mark('move','stop')
       sample=page.evaluate('window.sample')
       frame={}
       for phase in ('startup','idle','move'):
        a,z=times[phase+'-start'],times[phase+'-stop']
        gaps=[d for t,d in sample['times'] if a<=t<z and d>0]
        task=[r['duration'] for r in sample['tasks'] if a<=r['t']<z]
        frame[phase]={'rafFPS':round(len(gaps)*1000/(z-a),2),'p95':percentile(gaps,.95),'max':max(gaps,default=None),'longTasks':len(task),'longTaskMs':sum(task)}
       # Reset pointer via same path to stable lounge bookshelf. Exact idle
       # occlusion still required, independent of any free-motion fallback.
       page.mouse.move(rect['x']+647*rect['width']/1344,rect['y']+390*rect['height']/756)
       page.wait_for_timeout(80)
       page.mouse.move(rect['x']+647*rect['width']/1344,rect['y']+447*rect['height']/756)
       page.wait_for_timeout(1400)
       state=page.evaluate("""()=>{const s=document.querySelector('#layered-stage'),p=document.querySelector('#layered-player');return {mode:s.sceneV2Stats().mode,owners:s.staticEffectCoordinatorStats(),depth:s.playerDepthBudgetStats?.(),phases:s.playerPhaseStats?.(),mask:p.style.maskImage,hidden:p.hidden,paths:[...document.querySelectorAll('#pointer-depth path')].map(p=>p.getAttribute('d'))}}""")
       raw=trace_end(cdp,done,page)
       trace=parse_trace(json.loads(raw)['traceEvents'],('startup','idle','move'))
       assert state['mode']=='scene-v2-static-native-'+mode and state['mask'] and not state['hidden'] and any(state['paths']) and state['owners']['sourceOwners']==52 and sent>100 and not errors,(state,sent,errors)
       row={'shape':shape,'cache':cache,'mode':mode,'browser':sig,'sent':sent,'frame':frame,'trace':trace,'state':state,'errors':errors}
       rows.append(row)
       print(shape,cache,mode,frame['idle'],frame['move'],state['depth'],flush=True)
      finally:
       (args.out/'ordinary.json').write_text(json.dumps({'artifact':art,'physicalDeviceVerified':False,'rows':rows},indent=2));page.close()
    finally:b.close()
finally:server.shutdown();server.server_close()
assert len(rows)==8
