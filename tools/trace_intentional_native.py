"""Locate actual moving/idle costs of the intentional native static route.
Real hosted Chrome, exact staged runtime, trusted pointer input. Tracing and
debug instrumentation change frame cost; use untraced paired trials for FPS,
and never infer a physical-device result from this diagnostic.
"""
import argparse,gzip,json,platform
from pathlib import Path
from playwright.sync_api import sync_playwright
from renderer_acceptance import artifact,server_for,mark,trace_end
from renderer_acceptance_metrics import parse_trace
from benchmark_scene import INIT,WINDOW,park_pointer,trusted_window,stats
from trace_scene import trace_summary,cpu_summary

P=argparse.ArgumentParser();P.add_argument('--root',type=Path,required=True);P.add_argument('--out',type=Path,required=True);A=P.parse_args()
A.out.mkdir(parents=True,exist_ok=True);S=server_for(A.root.resolve())
R={'artifact':artifact(A.root),'host':platform.platform(),'physicalDeviceVerified':False,'instrumented':True,'samples':[]}
QUERY='view=full&render=light&input=frame&kitchenMasonry=baked&canvas2d=scene&kitchenComposite=flat&surface=offline-static-effects&measure=static-atlas-early-world&kitchenPresent=early-native-source&batch=scene-v2-static-native&debug=1'
CATEGORIES='devtools.timeline,blink.user_timing,cc,gpu,viz,disabled-by-default-devtools.timeline.frame'
def details(page):
 return page.evaluate("""()=>{const s=document.querySelector('#layered-stage'),cs=[...s.querySelectorAll('canvas')].filter(c=>!c.hidden&&c.checkVisibility({checkOpacity:true,checkVisibilityCSS:true})&&c.getBoundingClientRect().width>0);
 return {scene:s.sceneV2Stats(),static:s.staticEffectCoordinatorStats(),room:s.roomProfile,roomScheduler:s.roomScheduler,player:s.playerPerformance?.(),frames:s.sceneFrameStats?.(),surfaces:cs.map(c=>({id:c.id||c.dataset.kitchenPart||c.getAttribute('aria-label')||'',w:c.width,h:c.height})),kitchen:s.kitchenPresentationProgress}}""")
def valid(state):
 p=state['scene'];return p['nativeSelected'] and p['backend']=='native' and not p['failure'] and p['graphPrepares']==0 and state['static']['sourceOwners']==52 and all(x['members'] for x in state['static']['regions']) and state['kitchen']['earlyDirect']==35
def sample(page,phase,shape):
 cdp=page.context.new_cdp_session(page);done=[];cdp.on('Tracing.tracingComplete',lambda event:done.append(event['stream']))
 page.evaluate("""()=>{const s=document.querySelector('#layered-stage');Object.keys(s.roomProfile).forEach(k=>delete s.roomProfile[k])}""")
 before=details(page);assert valid(before),before
 cdp.send('Performance.enable');baseline={m['name']:m['value'] for m in cdp.send('Performance.getMetrics')['metrics']}
 cdp.send('Profiler.enable');cdp.send('Profiler.start')
 cdp.send('Tracing.start',{'categories':CATEGORIES,'transferMode':'ReturnAsStream'})
 mark(page,phase+'-start')
 window=trusted_window(page,6000) if phase=='move' else page.evaluate(WINDOW,{'duration':6000,'move':False})
 mark(page,phase+'-stop')
 metrics={m['name']:m['value']-baseline.get(m['name'],0) for m in cdp.send('Performance.getMetrics')['metrics']}
 cpu=cdp.send('Profiler.stop')['profile'];after=details(page)
 raw=trace_end(cdp,done,page);data=json.loads(raw)
 prefix=f'{shape}-{phase}';(A.out/f'{prefix}.trace.json.gz').write_bytes(gzip.compress(raw.encode(),mtime=0));(A.out/f'{prefix}.cpuprofile.json').write_text(json.dumps(cpu))
 row={'shape':shape,'phase':phase,'frames':stats(window['gaps'],window['elapsed']),'inputs':window.get('delivered',0),'untrusted':window.get('untrusted',0),'before':before,'after':after,'metrics':metrics,'topInclusive':trace_summary(data),'jsSelf':cpu_summary(cpu)}
 try:row['presented']=parse_trace(data['traceEvents'],phases=(phase,),primary_phase=phase)
 except ValueError as e:row['presentationUnavailable']=str(e)
 assert valid(after),after
 if phase=='move':assert row['inputs']>0 and row['untrusted']==0,row
 R['samples'].append(row);(A.out/'results.json').write_text(json.dumps(R,indent=2)+'\n')
 print(shape,phase,row['frames'],row.get('presented',{}),flush=True)
 print('paint ranking',sorted([(k,round(v.get('totalMs',0),2),v.get('n')) for k,v in after['room'].items()],key=lambda x:-x[1])[:12],flush=True)
 print('top trace',row['topInclusive'][:12],flush=True)
 cdp.detach()
try:
 with sync_playwright() as pw:
  b=pw.chromium.launch(channel='chrome');R['chrome']=b.version;R['gpu']=b.new_browser_cdp_session().send('SystemInfo.getInfo')['gpu']
  for shape,w,h,dpr in [('high',1536,791,2.5),('compact',1280,720,2)]:
   page=b.new_page(viewport={'width':w,'height':h},device_scale_factor=dpr);page.add_init_script('('+INIT+')()');errors=[];page.on('pageerror',lambda e:errors.append(str(e)))
   page.goto(f'http://127.0.0.1:{S.server_port}/?{QUERY}',wait_until='domcontentloaded',timeout=120000)
   page.wait_for_function("""()=>{const s=document.querySelector('#layered-stage');return s?.dataset.scenePainted==='true'&&s.dataset.sceneV2==='native-static'&&s.staticEffectCoordinatorStats?.()?.regions.every(r=>r.members>0)&&s.kitchenPresentationProgress?.earlyDirect===35}""",timeout=90000)
   assert R['artifact']['revision'] in page.locator('script[type=module]').last.get_attribute('src')
   page.evaluate("""()=>{for(const e of [...document.querySelectorAll('pre')].filter(x=>x.textContent.startsWith('RENDER PROFILE')).concat(document.getElementById('temporary-fps')||[]))e.style.setProperty('display','none','important')}""")
   park_pointer(page);page.wait_for_timeout(1000)
   sample(page,'idle',shape);sample(page,'move',shape)
   assert not errors,errors;page.close()
  b.close()
finally:S.shutdown();S.server_close()
assert len(R['samples'])==4
