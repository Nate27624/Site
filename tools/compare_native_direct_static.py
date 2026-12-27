"""Counterbalanced offline workshop pilot diagnostic on hosted Windows Chrome.

Never force SwiftShader or permit software GL in the retained renderer. A
successful software-host sample must use native fallback, expose all native
layers and provide actual trusted pointer events. This measures browser
callbacks, not display scanout or physical device FPS.
"""
import argparse
import asyncio
import json
import math
import platform
import statistics
import time
from pathlib import Path
from playwright.async_api import async_playwright
from renderer_acceptance import artifact, server_for
from startup_input_metrics import match_scheduled_inputs

INIT = """(()=>{const t=window.nativeProbe={timeOrigin:performance.timeOrigin,events:[],frames:[],tasks:[],phase:'startup',firstVisible:null};
addEventListener('pointermove',e=>{if(!e.isTrusted)return;const c=e.getCoalescedEvents?.()??[];t.events.push({at:performance.now(),timestamp:e.timeStamp,coalesced:c.map(v=>v.timeStamp),phase:t.phase})},true);
let previous;requestAnimationFrame(function frame(ms){
 const p=document.querySelector('#layered-player');
 if(t.firstVisible===null&&t.events.length&&p&&!p.hidden&&p.getClientRects().length){const s=getComputedStyle(p);if(s.visibility!=='hidden'&&s.display!=='none'&&Number(s.opacity)>0)t.firstVisible=performance.now()}
 if(previous!==undefined)t.frames.push({at:ms,gap:ms-previous,phase:t.phase});
 previous=ms;requestAnimationFrame(frame);
});
try{new PerformanceObserver(l=>t.tasks.push(...l.getEntries().map(e=>[e.startTime,e.duration]))).observe({type:'longtask',buffered:true})}catch{}
window.nativeProbePhase=phase=>{t.phase=phase;previous=undefined;return performance.now()};
})()"""

def p95(v):
    return sorted(v)[min(len(v)-1,math.ceil(.95*len(v))-1)] if v else None

async def replay(cdp,viewport,hz,seconds):
    count=round(hz*seconds);base=time.monotonic();epoch=time.time();drift=[];tasks=[]
    async def send(i,scheduled):
        drift.append((time.monotonic()-scheduled)*1000)
        t=i/hz
        await cdp.send('Input.dispatchMouseEvent',{'type':'mouseMoved','x':viewport[0]*(.51+.09*math.sin(t*2.2)),'y':viewport[1]*(.62+.035*math.sin(t*2.9)),'button':'none','pointerType':'mouse','timestamp':epoch+t})
    try:
        for i in range(count):
            deadline=base+i/hz
            await asyncio.sleep(max(0,deadline-time.monotonic()))
            tasks.append(asyncio.create_task(send(i,deadline)))
        await asyncio.wait_for(asyncio.gather(*tasks),timeout=30)
        await asyncio.sleep(.5)
    finally:
        for task in tasks:
            if not task.done():task.cancel()
        if tasks:await asyncio.gather(*tasks,return_exceptions=True)
    return {'count':count,'epoch':epoch,'driftP95Ms':p95(drift),'elapsedMs':(time.monotonic()-base)*1000}

def phase_metrics(trace,phase,replay,hz):
    events=[e for e in trace['events'] if e['phase']==phase]
    frames=[f['gap'] for f in trace['frames'] if f['phase']==phase]
    source_start=replay['epoch']*1000-trace['timeOrigin'] if replay else None
    matches=match_scheduled_inputs(events,source_start,replay['count'],hz) if replay else {}
    return {'callbackCount':len(frames),'callbackP95Ms':p95(frames),'worstGapMs':max(frames or [0]),
            'latestEventP95Ms':p95([max(0,e['at']-e['timestamp']) for e in events]),'events':len(events),
            'producer':replay,**matches}

async def run(a,out,servers):
    async with async_playwright() as pw:
        for pair in range(1,a.rounds+1):
            for role in (('baseline','candidate') if pair%2 else ('candidate','baseline')):
                browser=await pw.chromium.launch(channel='chrome')
                try:
                    info=await (await browser.new_browser_cdp_session()).send('SystemInfo.getInfo')
                    gpu=info.get('gpu',{})
                    page=await browser.new_page(viewport={'width':a.viewport[0],'height':a.viewport[1]},device_scale_factor=a.dpr)
                    await page.add_init_script(INIT)
                    errors=[];requests=[]
                    page.on('pageerror',lambda e:errors.append(str(e)))
                    page.on('requestfailed',lambda r:requests.append({'url':r.url,'failure':r.failure}))
                    page.on('response',lambda r:requests.append({'url':r.url,'status':r.status}) if r.status>=400 and not r.url.endswith('favicon.ico') else None)
                    cdp=await page.context.new_cdp_session(page)
                    url=f"http://127.0.0.1:{servers[role].server_port}/?view=full&render=light&input=frame&kitchenMasonry=baked&"+out['queries'][role]
                    for cache in ('cold','warm'):
                        errors.clear();requests.clear()
                        row={'pair':pair,'role':role,'cache':cache,'browser':browser.version,'gpu':gpu}
                        try:
                            await page.goto(url,wait_until='commit',timeout=120000)
                            early=await replay(cdp,a.viewport,a.hz,a.seconds)
                            await page.wait_for_function("""()=>{const s=document.querySelector('#layered-stage');return s?.dataset.scenePainted==='true'&&['active','native-fallback'].includes(s.dataset.sceneV2)}""",timeout=120000)
                            state_expr="""()=>{const s=document.querySelector('#layered-stage'),mark=n=>performance.getEntriesByName(n).at(-1)?.startTime??null;return {mode:s.dataset.sceneV2,hidden:s.querySelectorAll('[data-scene-v2-source]').length,kitchen:s.dataset.kitchenPresentation,scenePainted:mark('realm-scene-painted'),kitchenReady:mark('realm-kitchen-ready'),kitchenPresented:mark('realm-kitchen-presented'),nativeFallbackSettled:mark('realm-kitchen-native-fallback-settled'),progress:s.kitchenPresentationProgress??null,failure:s.sceneV2Stats?.().failure??null,bistro:document.querySelector('#arched-kitchen')?.bistroCompositeStats?.()??null,legacyBands:document.querySelector('#kitchen-sprites')?.legacyKitchenBandStats?.()??null,workshop:s.workshopStaticEffectsStats?.()??null,study:s.studyStaticEffectsStats?.()??null,coordinator:s.staticEffectCoordinatorStats?.()??null,revision:document.documentElement.dataset.realmBuild}}"""
                            state=await page.evaluate(state_expr)
                            # Never silently compare retained with native.
                            row['state']=state
                            assert state['mode']=='native-fallback' and state['hidden']==0,state
                            # The candidate initially presents existing canvas art, then
                            # converts it when input is idle. The prior mark is
                            # after conversion. Neither is an equivalent final
                            # readiness marker until both native kitchens settle.
                            await page.evaluate("nativeProbePhase('settling')")
                            await page.wait_for_function("document.querySelector('#layered-stage')?.dataset.kitchenPresentation==='settled'",timeout=120000)
                            settled=await page.evaluate(state_expr)
                            if a.require_bistro_both or (a.require_bistro and role=='candidate'):
                                await page.wait_for_function("document.querySelector('#arched-kitchen')?.bistroCompositeStats?.().members>=15",timeout=30000)
                                settled=await page.evaluate(state_expr)
                            if a.require_legacy_bands and role=='candidate':
                                await page.wait_for_function("document.querySelector('#kitchen-sprites')?.legacyKitchenBandStats?.().bands>=4",timeout=30000)
                                settled=await page.evaluate(state_expr)
                            if role=='candidate':
                                await page.wait_for_function("(()=>{const s=document.querySelector('#layered-stage');return s?.workshopStaticEffectsStats?.().members===17&&s?.studyStaticEffectsStats?.().members===9})()",timeout=30000)
                                settled=await page.evaluate(state_expr)
                            row['settled']=settled
                            assert settled['mode']=='native-fallback' and settled['hidden']==0 and settled['kitchen']=='settled',settled
                            row['nativeKitchenSettledMs']=settled['nativeFallbackSettled'] if settled['nativeFallbackSettled'] is not None else settled['kitchenPresented']
                            assert row['nativeKitchenSettledMs'] is not None
                            await page.evaluate("nativeProbePhase('parked')")
                            await asyncio.sleep(a.seconds)
                            await page.evaluate("nativeProbePhase('moving')")
                            moving=await replay(cdp,a.viewport,a.hz,a.seconds)
                            trace=await page.evaluate("()=>{nativeProbePhase('done');return nativeProbe}")
                            endstate=await page.evaluate(state_expr)
                            assert endstate['kitchen']=='settled' and endstate['mode']=='native-fallback' and endstate['hidden']==0,endstate
                            if a.require_bistro_both:
                                assert endstate['bistro'] is not None and endstate['bistro']['members']==20 and not endstate['bistro']['failed'],endstate
                            elif a.require_bistro:
                                assert (endstate['bistro'] is not None and endstate['bistro']['members']>=15 and not endstate['bistro']['failed']) if role=='candidate' else endstate['bistro'] is None,endstate
                            if a.require_legacy_bands:
                                assert (endstate['legacyBands'] and endstate['legacyBands']['bands']>=4 and not endstate['legacyBands']['disabled']) if role=='candidate' else endstate['legacyBands'] is None,endstate
                            for proof in (settled,endstate):
                                assert (proof['workshop'] and proof['workshop']['members']==17 and proof['workshop']['controllers']==8 and proof['workshop']['commands']==10 and proof['workshop']['staticImageInstalls']==1 and not proof['workshop']['failed'] and proof['study'] and proof['study']['members']==9 and proof['study']['controllers']==5 and proof['study']['commands']==8 and proof['study']['staticImageInstalls']==1 and not proof['study']['failed'] and proof['workshop']['direct'] and proof['workshop']['presentedSurfaces']==11 and proof['study']['direct'] and proof['study']['presentedSurfaces']==9 and proof['coordinator']['sourceOwners']==26 and proof['coordinator']['frameSubscribers']==1 and proof['coordinator']['paintSubscribers']==1) if role=='candidate' else proof['workshop'] is None and proof['study'] is None and proof['coordinator'] is None,proof
                            row['endstate']=endstate
                            row.update(firstVisibleAfterCommitMs=None if trace['firstVisible'] is None else trace['firstVisible']-(early['epoch']*1000-trace['timeOrigin']),
                                       early=phase_metrics(trace,'startup',early,a.hz),parked=phase_metrics(trace,'parked',None,a.hz),
                                       moving=phase_metrics(trace,'moving',moving,a.hz),trace=trace)
                            row['valid']=bool(not errors and not requests and row['firstVisibleAfterCommitMs'] is not None and row['early']['matchedSourceCount']==early['count'] and row['moving']['matchedSourceCount']==moving['count'] and row['early']['duplicateSourceCount']==row['moving']['duplicateSourceCount']==0 and state['revision']==out['artifacts'][role]['revision'])
                        except Exception as exc:
                            row.update(valid=False,error=str(exc))
                        row.update(errors=errors.copy(),failedRequests=requests.copy())
                        out['samples'].append(row)
                        a.out.write_text(json.dumps(out,indent=2)+'\n')
                        print({k:v for k,v in row.items() if k not in ('trace','gpu')},flush=True)
                        await page.goto('about:blank',wait_until='commit',timeout=30000)
                finally:
                    await browser.close()

def summarize(out):
    rows=out['samples'];summaries=[]
    for cache in ('cold','warm'):
        for role in ('baseline','candidate'):
            subset=[r for r in rows if r['valid'] and r['role']==role and r['cache']==cache]
            sums={'cache':cache,'role':role,'count':len(subset)}
            for phase in ('early','parked','moving'):
                sums[phase]={key:statistics.median(v) if (v:=[r[phase][key] for r in subset if isinstance(r[phase].get(key),(int,float))]) else None for key in ('callbackP95Ms','worstGapMs','matchedSourceP95Ms','latestEventP95Ms')}
            for key in ('scenePainted','kitchenReady','kitchenPresented'):
                values=[r['state'][key] for r in subset if r['state'].get(key) is not None];sums[key]=statistics.median(values) if values else None
            sums['nativeKitchenSettledMs']=statistics.median([r['nativeKitchenSettledMs'] for r in subset]) if subset else None
            sums['firstVisibleAfterCommitMs']=statistics.median([r['firstVisibleAfterCommitMs'] for r in subset]) if subset else None
            summaries.append(sums)
    pairs=[]
    for cache in ('cold','warm'):
        for pair in range(1,out['rounds']+1):
            arms={r['role']:r for r in rows if r['cache']==cache and r['pair']==pair and r['valid']}
            for phase in ('early','moving'):
                p={'cache':cache,'pair':pair,'phase':phase,'comparable':False}
                if set(arms)=={'baseline','candidate'}:
                    b,c=(arms[k][phase] for k in ('baseline','candidate'))
                    bd,cd=b['producer']['driftP95Ms'],c['producer']['driftP95Ms']
                    p.update(driftP95Ms=[bd,cd],comparable=max(bd,cd)<=2000/out['hz'] and abs(bd-cd)<=1000/out['hz'],sourceP95Ms=[b['matchedSourceP95Ms'],c['matchedSourceP95Ms']],callbackP95Ms=[b['callbackP95Ms'],c['callbackP95Ms']])
                pairs.append(p)
    out.update(summaries=summaries,pairedProducerReview=pairs,physicalDeviceVerified=False)

if __name__=='__main__':
    p=argparse.ArgumentParser(description=__doc__)
    p.add_argument('--baseline',type=Path,required=True);p.add_argument('--candidate',type=Path,required=True);p.add_argument('--out',type=Path,required=True)
    p.add_argument('--viewport',type=int,nargs=2,default=[1536,791]);p.add_argument('--dpr',type=float,default=2.5);p.add_argument('--rounds',type=int,default=3);p.add_argument('--hz',type=int,default=12);p.add_argument('--seconds',type=float,default=6)
    p.add_argument('--baseline-query',default='batch=scene-v2-sharp-gpu&canvas2d=native')
    p.add_argument('--candidate-query',default='batch=scene-v2-sharp-gpu-composite&canvas2d=scene')
    p.add_argument('--require-bistro',action='store_true');p.add_argument('--require-bistro-both',action='store_true');p.add_argument('--require-legacy-bands',action='store_true')
    a=p.parse_args();assert min(a.viewport)>0 and a.dpr>0 and a.rounds>0 and a.hz>0 and a.seconds>0
    roots={'baseline':a.baseline.resolve(),'candidate':a.candidate.resolve()}
    out={'artifacts':{k:artifact(v) for k,v in roots.items()},'queries':{'baseline':a.baseline_query,'candidate':a.candidate_query},'rounds':a.rounds,'hz':a.hz,'seconds':a.seconds,'viewport':a.viewport,'dpr':a.dpr,'host':platform.platform(),'forcedSoftwareGL':False,'physicalDeviceVerified':False,'settledBeforeSteady':True,'samples':[]}
    assert out['artifacts']['baseline']==out['artifacts']['candidate'] and out['artifacts']['baseline']['revision']=='a7cc01bceae2'
    a.out.parent.mkdir(parents=True,exist_ok=True)
    servers={k:server_for(v) for k,v in roots.items()}
    try:asyncio.run(run(a,out,servers))
    finally:
        summarize(out);a.out.write_text(json.dumps(out,indent=2)+'\n')
        for s in servers.values():s.shutdown();s.server_close()
    assert len(out['samples'])==a.rounds*4 and all(r['valid'] for r in out['samples']), 'Incomplete or invalid native-fallback comparison'
