"""Matched startup input and first-player visibility from navigation commit.

Dispatch a fixed schedule of actual CDP pointer inputs without waiting for
DOMContentLoaded or a blocking mouse move. Record browser coalescing,
transport drift, first trusted event and first visible player observed in
requestAnimationFrame. These are hosted diagnostics, not scanout timings.
"""
import argparse
import asyncio
import json
import math
import platform
import time
from pathlib import Path
from playwright.async_api import async_playwright
from renderer_acceptance import artifact,server_for
from startup_input_metrics import match_scheduled_inputs

p=argparse.ArgumentParser(description=__doc__)
p.add_argument('--baseline',type=Path,required=True);p.add_argument('--candidate',type=Path,required=True)
p.add_argument('--out',type=Path,required=True);p.add_argument('--rounds',type=int,default=3)
p.add_argument('--seconds',type=float,default=8);p.add_argument('--hz',type=int,default=10)
p.add_argument('--chrome-channel');p.add_argument('--viewport',type=int,nargs=2,default=[1536,791])
p.add_argument('--dpr',type=float,default=2.5)
p.add_argument('--baseline-query',default='canvas2d=scene')
p.add_argument('--candidate-query',default='canvas2d=scene')
p.add_argument('--baseline-mode',default='scene-v2-sharp-gpu-composite-lab')
p.add_argument('--candidate-mode',default='scene-v2-sharp-gpu-composite-lab')
a=p.parse_args();assert a.rounds>0 and a.seconds>0 and a.hz>0
servers={n:server_for(r.resolve()) for n,r in [('baseline',a.baseline),('candidate',a.candidate)]}
result={'artifacts':{n:artifact(r) for n,r in [('baseline',a.baseline),('candidate',a.candidate)]},
        'softwareGL':True,'host':platform.platform(),'browserChannel':a.chrome_channel,
        'viewport':a.viewport,'dpr':a.dpr,'seconds':a.seconds,'hz':a.hz,'samples':[]}
INIT="""(()=>{const t=window.startupInputTrace={events:[],gaps:[],tasks:[],firstPlayer:null,firstActive:null};
 addEventListener('pointermove',e=>{if(!e.isTrusted)return;const c=e.getCoalescedEvents?.()??[];t.events.push({at:performance.now(),timestamp:e.timeStamp,coalesced:c.map(v=>v.timeStamp),x:e.clientX,y:e.clientY})},true);
 let previous;requestAnimationFrame(function frame(ms){
  const stage=document.querySelector('#layered-stage'),player=document.querySelector('#layered-player');
  if(t.firstActive===null){
   if(previous!==undefined)t.gaps.push([ms,ms-previous]);
   if(stage?.dataset.sceneV2==='active')t.firstActive=performance.now();
  }
  if(t.events.length&&t.firstPlayer===null&&player&&!player.hidden&&player.getClientRects().length){
   const style=getComputedStyle(player);
   if(style.visibility!=='hidden'&&style.display!=='none'&&Number(style.opacity)>0)t.firstPlayer=performance.now();
  }
  previous=ms;requestAnimationFrame(frame);
 });
 try{new PerformanceObserver(l=>t.tasks.push(...l.getEntries().map(e=>[e.startTime,e.duration]))).observe({type:'longtask',buffered:true})}catch{}
})()"""
def pct(v,p=.95):return sorted(v)[max(0,math.ceil(len(v)*p)-1)] if v else None
async def arm(pw,name,trial):
    b=await pw.chromium.launch(args=['--use-gl=angle','--use-angle=swiftshader','--enable-unsafe-swiftshader'],**({'channel':a.chrome_channel} if a.chrome_channel else {}))
    try:
        page=await b.new_page(viewport={'width':a.viewport[0],'height':a.viewport[1]},device_scale_factor=a.dpr)
        await page.add_init_script(INIT)
        errors=[];console=[];requests=[]
        page.on('pageerror',lambda e:errors.append(str(e)))
        page.on('console',lambda m:console.append({'type':m.type,'text':m.text[:1000]}) if m.type in ('warning','error') and len(console)<30 else None)
        page.on('requestfailed',lambda r:requests.append({'url':r.url,'failure':r.failure}) if len(requests)<30 else None)
        cdp=await page.context.new_cdp_session(page)
        query=a.baseline_query if name=='baseline' else a.candidate_query
        mode=a.baseline_mode if name=='baseline' else a.candidate_mode
        url=f'http://127.0.0.1:{servers[name].server_port}/?view=full&render=light&input=frame&kitchenMasonry=baked&batch={mode}&'+query.lstrip('&?')
        for cache in ('cold','warm'):
            errors.clear();console.clear();requests.clear()
            phase_error=None;epoch=None;tasks=[];drift=[];count=round(a.seconds*a.hz)
            try:
                await page.goto(url,wait_until='commit',timeout=120000)
                base=time.monotonic();epoch=time.time()
                async def send(i,deadline):
                    now=time.monotonic();drift.append((now-deadline)*1000)
                    t=i/a.hz
                    await cdp.send('Input.dispatchMouseEvent',{'type':'mouseMoved','x':a.viewport[0]*(.51+.09*math.sin(t*2.2)),'y':a.viewport[1]*(.62+.035*math.sin(t*2.9)),'button':'none','pointerType':'mouse','timestamp':epoch+t})
                for i in range(count):
                    deadline=base+i/a.hz
                    await asyncio.sleep(max(0,deadline-time.monotonic()))
                    tasks.append(asyncio.create_task(send(i,deadline)))
                await asyncio.wait_for(asyncio.gather(*tasks),timeout=30)
                # Native fallback is a terminal diagnostic outcome too. Do
                # not poll a costly full statistics snapshot on every RAF.
                await page.wait_for_function("['active','native-fallback'].includes(document.querySelector('#layered-stage')?.dataset.sceneV2)",timeout=120000)
                await asyncio.wait_for(page.evaluate('new Promise(r=>requestAnimationFrame(()=>r()))'),timeout=10)
            except Exception as exc:
                phase_error=str(exc)
                for task in tasks:
                    if not task.done():task.cancel()
                if tasks:await asyncio.gather(*tasks,return_exceptions=True)
            # Even when the prior renderer cannot activate, preserve the
            # early input and observed fallback; continue the other arms.
            # Failed arms remain failures and never count as GPU samples.
            try:
                row=await asyncio.wait_for(page.evaluate("""()=>{const t=window.startupInputTrace??{events:[],gaps:[],tasks:[],firstPlayer:null,firstActive:null},s=document.querySelector('#layered-stage'),v=s?.sceneV2Stats?.(),mark=n=>performance.getEntriesByName(n).at(-1)?.startTime??null;
                    return {...t,timeOrigin:performance.timeOrigin,gpuReady:v?.readyAt??null,scenePainted:mark('realm-scene-painted'),kitchen:mark('realm-kitchen-presented'),active:v?.active??false,failure:v?.failure??null,stage:s?{...s.dataset}:null,readyState:document.readyState}}"""),timeout=5)
            except Exception as exc:
                row={'events':[],'gaps':[],'tasks':[],'firstPlayer':None,'firstActive':None,'timeOrigin':None,'gpuReady':None,'scenePainted':None,'kitchen':None,'active':False,'failure':None,'stateError':str(exc)}
            scheduledTime=epoch*1000-row['timeOrigin'] if epoch is not None and row['timeOrigin'] is not None else None
            eventDelays=[max(0,e['at']-e['timestamp']) for e in row['events']]
            sourceDelays=[max(0,e['at']-x) for e in row['events'] for x in (e['coalesced'] or [e['timestamp']])]
            matches=match_scheduled_inputs(row['events'],scheduledTime,count,a.hz) if scheduledTime is not None else {'matchedSourceCount':0,'missingSourceCount':count,'duplicateSourceCount':0,'unmatchedSourceCount':0,'matchedSourceP95Ms':None}
            row.update(round=trial,artifact=name,cache=cache,scheduled=count,commitAtMs=scheduledTime,
                       dispatchDriftP95Ms=pct(drift),delivered=len(eventDelays),sourceCount=len(sourceDelays),
                       inputP95Ms=pct(eventDelays),sourceP95Ms=pct(sourceDelays),**matches,
                       firstPlayerAfterCommitMs=None if row['firstPlayer'] is None or scheduledTime is None else row['firstPlayer']-scheduledTime,
                       worstGap=max([r[1] for r in row['gaps']] or [0]),gapP95Ms=pct([r[1] for r in row['gaps']]),
                       errors=errors.copy(),console=console.copy(),failedRequests=requests.copy(),phaseError=phase_error,
                       validGPU=bool(row['active'] and not row['failure'] and not errors and not phase_error and eventDelays))
            result['samples'].append(row);a.out.parent.mkdir(parents=True,exist_ok=True)
            a.out.write_text(json.dumps(result,indent=2));print({k:v for k,v in row.items() if k not in ('events','gaps','tasks')},flush=True)
            try:await page.goto('about:blank',wait_until='commit',timeout=20000)
            except Exception as exc:
                row['blankNavigationError']=str(exc);a.out.write_text(json.dumps(result,indent=2))
                break
    finally:await b.close()
async def main():
    async with async_playwright() as pw:
        for i in range(a.rounds):
            for name in (('baseline','candidate') if i%2==0 else ('candidate','baseline')):
                await arm(pw,name,i+1)
try:
    asyncio.run(main())
    if len(result['samples'])!=a.rounds*4 or not all(r['validGPU'] for r in result['samples']):raise SystemExit(1)
finally:
    for s in servers.values():s.shutdown();s.server_close()
