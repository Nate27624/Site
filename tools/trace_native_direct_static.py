"""Exact selected artifact, two ordinary presentation paths; trace diagnostically.

Instrumented callback gaps and CDP timings are not hardware FPS. Use actual
trusted scheduled mouse events, identical viewport and authored scene. Trace
one path per process and retain raw, categorized inclusive and JS self costs.
"""
import argparse,asyncio,base64,gzip,json,math,platform,time
from pathlib import Path
from playwright.async_api import async_playwright
from renderer_acceptance import artifact,server_for
from startup_input_metrics import match_scheduled_inputs
from trace_scene import trace_summary,cpu_summary

p=argparse.ArgumentParser(description=__doc__)
p.add_argument('--root',type=Path,required=True);p.add_argument('--out',type=Path,required=True)
p.add_argument('--mode',choices=['native','retained'],required=True);p.add_argument('--extra-query',default='');p.add_argument('--require-bistro',action='store_true');p.add_argument('--require-legacy-bands',action='store_true');p.add_argument('--require-workshop',action='store_true');p.add_argument('--seconds',type=float,default=6);p.add_argument('--hz',type=int,default=12);a=p.parse_args()
assert a.seconds>0 and a.hz>0
a.out.mkdir(parents=True,exist_ok=True)
server=server_for(a.root.resolve())
report={'artifact':artifact(a.root),'mode':a.mode,'host':platform.platform(),'viewport':[1536,791],'dpr':2.5,'instrumented':True,'physicalDeviceVerified':False,'errors':[]}
INIT="""(()=>{const t=window.pathTrace={enabled:false,timeOrigin:performance.timeOrigin,events:[],frames:[]};let prior;
addEventListener('pointermove',e=>{if(t.enabled&&e.isTrusted)t.events.push({at:performance.now(),timestamp:e.timeStamp,coalesced:(e.getCoalescedEvents?.()??[]).map(x=>x.timeStamp)})},true);
requestAnimationFrame(function frame(ms){if(t.enabled&&prior!==undefined)t.frames.push(ms-prior);prior=ms;requestAnimationFrame(frame)});
window.startPathTrace=()=>{t.enabled=true;t.events=[];t.frames=[];prior=undefined;return performance.now()};})()"""
def percentile(values,p=.95):
    return sorted(values)[max(0,math.ceil(p*len(values))-1)] if values else None
async def run():
    async with async_playwright() as pw:
        gl=a.mode=='retained';browser=await pw.chromium.launch(channel='chrome',**({'args':['--use-gl=angle','--use-angle=swiftshader','--enable-unsafe-swiftshader']} if gl else {}))
        try:
            gpu=(await (await browser.new_browser_cdp_session()).send('SystemInfo.getInfo'))['gpu']
            report['browser']=browser.version;report['gpu']={'renderer':gpu.get('auxAttributes',{}).get('glRenderer'),'features':gpu.get('featureStatus'),'devices':gpu.get('devices')}
            page=await browser.new_page(viewport={'width':1536,'height':791},device_scale_factor=2.5)
            page.on('pageerror',lambda e:report['errors'].append(str(e)))
            page.on('requestfailed',lambda r:report['errors'].append(r.url+' '+str(r.failure)))
            await page.add_init_script(INIT);cdp=await page.context.new_cdp_session(page)
            mode='scene-v2-sharp-gpu-composite'+('-lab' if gl else '')
            query=f'view=full&render=light&input=frame&kitchenMasonry=baked&batch={mode}&canvas2d=scene'
            query+=('&'+a.extra_query.lstrip('&?')) if a.extra_query else ''
            report['query']=query
            await page.goto(f'http://127.0.0.1:{server.server_port}/?{query}',wait_until='domcontentloaded',timeout=120000)
            if gl:await page.wait_for_function("document.querySelector('#layered-stage')?.dataset.sceneV2==='active'",timeout=120000)
            else:await page.wait_for_function("document.querySelector('#layered-stage')?.dataset.sceneV2==='native-fallback'&&document.querySelector('#layered-stage')?.dataset.kitchenPresentation==='settled'",timeout=120000)
            if a.require_bistro:await page.wait_for_function("document.querySelector('#arched-kitchen')?.bistroCompositeStats?.().members===20",timeout=30000)
            if a.require_legacy_bands:await page.wait_for_function("document.querySelector('#kitchen-sprites')?.legacyKitchenBandStats?.().bands===5",timeout=30000)
            await page.mouse.move(780,485);await page.wait_for_timeout(500)
            if a.require_workshop:await page.wait_for_function("(()=>{const s=document.querySelector('#layered-stage');return s?.workshopStaticEffectsStats?.().members===17&&s?.studyStaticEffectsStats?.().members===9})()",timeout=30000)
            state="""()=>{const s=document.querySelector('#layered-stage');return {mode:s.dataset.sceneV2,kitchen:s.dataset.kitchenPresentation,stats:s.sceneV2Stats?.(),hidden:s.querySelectorAll('[data-scene-v2-source]').length,player:s.playerPerformance?.(),roomProfile:s.roomProfile??null,bistro:document.querySelector('#arched-kitchen')?.bistroCompositeStats?.()??null,legacyBands:document.querySelector('#kitchen-sprites')?.legacyKitchenBandStats?.()??null,workshop:s.workshopStaticEffectsStats?.()??null,study:s.studyStaticEffectsStats?.()??null,coordinator:s.staticEffectCoordinatorStats?.()??null,revision:document.documentElement.dataset.realmBuild}}"""
            report['before']=await page.evaluate(state)
            assert report['before']['revision']==report['artifact']['revision']=='a7cc01bceae2'
            done=asyncio.get_running_loop().create_future()
            cdp.on('Tracing.tracingComplete',lambda e:done.set_result(e) if not done.done() else None)
            await cdp.send('Performance.enable');await cdp.send('Profiler.enable');await cdp.send('Profiler.start')
            await cdp.send('Tracing.start',{'categories':'devtools.timeline,blink,cc,gpu,viz,disabled-by-default-devtools.timeline.frame','transferMode':'ReturnAsStream'})
            before=await cdp.send('Performance.getMetrics')
            await page.evaluate('startPathTrace()')
            count=round(a.seconds*a.hz);start=time.monotonic();epoch=time.time();drift=[];tasks=[]
            async def send(i,deadline):
                drift.append((time.monotonic()-deadline)*1000);t=i/a.hz
                await cdp.send('Input.dispatchMouseEvent',{'type':'mouseMoved','x':1536*(.51+.09*math.sin(t*2.2)),'y':791*(.62+.035*math.sin(t*2.9)),'button':'none','pointerType':'mouse','timestamp':epoch+t})
            for i in range(count):
                deadline=start+i/a.hz
                await asyncio.sleep(max(0,deadline-time.monotonic()));tasks.append(asyncio.create_task(send(i,deadline)))
            await asyncio.wait_for(asyncio.gather(*tasks),timeout=30);await asyncio.sleep(.5)
            trace=await page.evaluate("()=>{pathTrace.enabled=false;return pathTrace}")
            report['after']=await page.evaluate(state)
            report['input']={'scheduled':count,'producerDriftP95Ms':percentile(drift),**match_scheduled_inputs(trace['events'],epoch*1000-trace['timeOrigin'],count,a.hz)}
            report['gaps']=trace['frames'];report['events']=trace['events']
            after=await cdp.send('Performance.getMetrics')
            old={m['name']:m['value'] for m in before['metrics']}
            report['metricsDelta']={m['name']:m['value']-old.get(m['name'],0) for m in after['metrics']}
            cpu=(await cdp.send('Profiler.stop'))['profile']
            await cdp.send('Tracing.end')
            complete=await asyncio.wait_for(done,timeout=60)
            stream=complete['stream'];chunks=[]
            while True:
                r=await cdp.send('IO.read',{'handle':stream})
                chunks.append(base64.b64decode(r['data']) if r.get('base64Encoded') else r['data'].encode())
                if r.get('eof'):break
            await cdp.send('IO.close',{'handle':stream})
            data=b''.join(chunks);(a.out/'chromium.trace.json.gz').write_bytes(gzip.compress(data,mtime=0))
            (a.out/'javascript.cpuprofile.json').write_text(json.dumps(cpu))
            report['traceTopInclusive']=trace_summary(json.loads(data));report['javascriptTopSelf']=cpu_summary(cpu)
            assert report['after']['mode']==report['before']['mode'] and not report['errors'],report
            if a.require_bistro:assert report['before']['bistro']['members']==report['after']['bistro']['members']==20 and not report['after']['bistro']['failed'],report
            if a.require_legacy_bands:assert report['before']['legacyBands']['bands']==report['after']['legacyBands']['bands']==5 and not report['after']['legacyBands']['disabled'],report
            for proof in (report['before'],report['after']):
                assert (proof['workshop'] and proof['workshop']['members']==17 and proof['workshop']['controllers']==8 and proof['workshop']['commands']==10 and proof['workshop']['staticImageInstalls']==1 and not proof['workshop']['failed'] and proof['study'] and proof['study']['members']==9 and proof['study']['controllers']==5 and proof['study']['commands']==8 and proof['study']['staticImageInstalls']==1 and not proof['study']['failed'] and proof['workshop']['direct'] and proof['workshop']['presentedSurfaces']==11 and proof['study']['direct'] and proof['study']['presentedSurfaces']==9 and proof['coordinator']['sourceOwners']==26 and proof['coordinator']['frameSubscribers']==1 and proof['coordinator']['paintSubscribers']==1) if a.require_workshop else proof['workshop'] is None and proof['study'] is None and proof['coordinator'] is None,proof
            assert report['input']['matchedSourceCount']==count and report['input']['duplicateSourceCount']==0,report['input']
        finally:await browser.close()
try:asyncio.run(run())
finally:
    (a.out/'summary.json').write_text(json.dumps(report,indent=2)+'\n')
    server.shutdown();server.server_close()
