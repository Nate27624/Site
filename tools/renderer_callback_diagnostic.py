"""Same exact workload without Chrome tracing; callback cadence is NOT
presented-frame rate. Supports WebKit and Firefox for device diagnostics."""
import argparse,json,platform
from pathlib import Path
from playwright.sync_api import sync_playwright
from renderer_acceptance import INIT,artifact,server_for,exercise
from renderer_acceptance_metrics import PHASES,frame_metrics

CALLBACK_INIT="""(()=>{const d=window.__realmCallbacks={ticks:[],tasks:[]};
 const tick=t=>{d.ticks.push(t);requestAnimationFrame(tick);};requestAnimationFrame(tick);
 if(globalThis.PerformanceObserver?.supportedEntryTypes?.includes('longtask')){
  new PerformanceObserver(list=>d.tasks.push(...list.getEntries().map(x=>[x.startTime,x.duration]))).observe({type:'longtask',buffered:true});
 }
})()"""

def run(page,url,i,cache,duration,shared=True):
    errors=[];on_error=lambda e:errors.append(str(e))
    on_response=lambda r:errors.append(f'HTTP {r.status}: {r.url}') if r.status>=400 and not r.url.endswith('favicon.ico') else None
    page.on('pageerror',on_error);page.on('response',on_response)
    try:
        record=exercise(page,url,i,cache,shared,duration,errors)
        data=page.evaluate("""()=>({ticks:window.__realmCallbacks.ticks,tasks:window.__realmCallbacks.tasks,
            marks:Object.fromEntries(performance.getEntriesByType('mark').filter(x=>x.name.startsWith('realm-accept-')).map(x=>[x.name.replace('realm-accept-',''),x.startTime]))})""")
        metrics={}
        for phase in PHASES:
            start=data['marks'][phase+'-start'];stop=data['marks'][phase+'-stop']
            frames=frame_metrics([t*1000 for t in data['ticks']],start*1000,stop*1000)
            frames['callbacks']=frames.pop('frames');frames['callback_fps']=frames.pop('fps');frames['first_callback_ms']=frames.pop('first_present_ms')
            frames['long_tasks']=sum(t<stop and t+d>start for t,d in data['tasks'])
            metrics[phase]=frames
        record['callback_metrics']=metrics
        return record
    finally:
        page.remove_listener('pageerror',on_error);page.remove_listener('response',on_response)

def main():
    p=argparse.ArgumentParser(description=__doc__);p.add_argument('--baseline',type=Path,required=True);p.add_argument('--candidate',type=Path,required=True)
    p.add_argument('--baseline-route',default='/try/');p.add_argument('--candidate-route',default='/try/');p.add_argument('--native',action='store_true',help='Require native scene readiness for both artifacts')
    p.add_argument('--engine',choices=('chromium','webkit','firefox'),default='chromium');p.add_argument('--chrome-channel')
    p.add_argument('--runs',type=int,default=2);p.add_argument('--duration',type=float,default=6);p.add_argument('--output',type=Path,required=True)
    a=p.parse_args();a.output.mkdir(parents=True,exist_ok=True)
    if any(not u.startswith('/') or u.startswith('//') for u in (a.baseline_route,a.candidate_route)):p.error('Expected local URL path')
    roots={'baseline':a.baseline.resolve(),'candidate':a.candidate.resolve()};servers={k:server_for(r) for k,r in roots.items()}
    routes={'baseline':a.baseline_route,'candidate':a.candidate_route}
    results={'notice':'Trace-free animation callbacks and optional long tasks, not actual presentation or physical-device certification.',
             'artifacts':{k:artifact(r) for k,r in roots.items()},'engine':a.engine,'os':platform.platform(),'runs':{'baseline':[],'candidate':[]},'aborted':[]}
    def save():(a.output/'callback-results.json').write_text(json.dumps(results,indent=2)+'\n')
    try:
        with sync_playwright() as pw:
            browser=getattr(pw,a.engine).launch(**({'channel':a.chrome_channel} if a.chrome_channel else {}))
            results['browser']=browser.version
            for i in range(a.runs):
                for k in (('baseline','candidate') if i%2==0 else ('candidate','baseline')):
                    ctx=browser.new_context(viewport={'width':1536,'height':791},device_scale_factor=2.5)
                    ctx.add_init_script(INIT);ctx.add_init_script(CALLBACK_INIT);page=ctx.new_page()
                    try:
                        for cache in ('cold','warm'):
                            record=run(page,f'http://127.0.0.1:{servers[k].server_port}{routes[k]}',i,cache,a.duration,not a.native)
                            results['runs'][k].append(record);save()
                            print('CALLBACK_METRICS',json.dumps({'build':k,'trial':i,'cache':cache,'startup':record['startup'],'phases':record['callback_metrics'],'interactions':record['interactions'],'errors':record['errors'],'fallbacks':record['fallbacks']}),flush=True)
                    except Exception as e:
                        results['aborted'].append({'build':k,'trial':i,'cache':cache,'error':str(e)});save();print('ABORTED',k,i,cache,str(e),flush=True)
                    finally:ctx.close()
            browser.close()
    finally:
        for server in servers.values():server.shutdown();server.server_close()
        save()
    if results['aborted'] or any(len(v)!=a.runs*2 for v in results['runs'].values()) or any(r['errors'] or r['fallbacks'] or not all(r['interactions'].values()) for v in results['runs'].values() for r in v):
        raise SystemExit(1)
if __name__=='__main__':main()
