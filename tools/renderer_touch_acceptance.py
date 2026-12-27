"""Matched phone/tablet exact-build touch presentation diagnostic.

Chromium trace captures actual presentation events, not pointer callback FPS.
Viewport/touch emulation does not reproduce physical GPU or touchscreen
latency. A two-pair diagnostic is not a release certification.
"""
from argparse import ArgumentParser
from pathlib import Path
import gzip,json,platform,time
from playwright.sync_api import sync_playwright
from renderer_acceptance import INIT,CATEGORIES,server_for,artifact,mark,wait_check,stats,trace_end
from renderer_acceptance_metrics import parse_trace

PROFILES={'phone':(390,844,3),'tablet':(768,1024,2)}
PHASES=('startup','idle','feed','overlap','quiet')
WATCH="""(()=>{window.__touchFallback=[];let seen=false;new MutationObserver(()=>{
 const s=document.querySelector('#layered-stage');
 if(s?.dataset.sceneV2==='active')seen=true;
 if(seen&&s?.dataset.sceneV2==='native-fallback')window.__touchFallback.push(performance.now());
}).observe(document,{childList:true,subtree:true,attributes:true,attributeFilter:['data-scene-v2']});})()"""

def run(page,url,trial,cache,label,out):
    errors=[];checks={};done=[]
    on_error=lambda e:errors.append(str(e))
    def on_response(r):
        if r.url.startswith(url.split('/try/')[0]) and r.status>=400 and not r.url.endswith('favicon.ico'):
            errors.append(f'HTTP {r.status}: {r.url}')
    page.on('pageerror',on_error);page.on('response',on_response)
    cdp=page.context.new_cdp_session(page);cdp.on('Tracing.tracingComplete',lambda e:done.append(e['stream']))
    cdp.send('Tracing.start',{'categories':CATEGORIES,'transferMode':'ReturnAsStream'})
    try:
        start=time.monotonic()
        page.goto(url,wait_until='domcontentloaded',timeout=90000)
        page.wait_for_url('**/?*batch=*',timeout=30000)
        checks['room_ready']=wait_check(page,"document.querySelector('#layered-stage')?.dataset.scenePainted==='true'",30000)
        checks['shared_ready']=wait_check(page,"document.querySelector('#layered-stage')?.sceneV2Stats?.().active===true",12000)
        ready_wall_ms=round((time.monotonic()-start)*1000,2)
        ready_ms=page.evaluate("performance.getEntriesByName('realm-v2-presented').at(-1)?.startTime??null")
        mark(page,'startup-stop')
        mark(page,'idle-start');page.wait_for_timeout(5000);mark(page,'idle-stop')
        b=page.locator('#layered-stage').bounding_box(timeout=30000)
        tap=lambda x,y:page.touchscreen.tap(b['x']+b['width']*x/1344,b['y']+b['height']*y/756)
        mark(page,'feed-start');tap(298,574)
        checks['pond_feed']=wait_check(page,"document.querySelector('#layered-stage').dataset.pondFeeding==='true'")
        page.wait_for_timeout(2600);mark(page,'feed-stop')
        trigger=page.locator('#daily-deep-dive').locator('.trigger').bounding_box(timeout=10000)
        mark(page,'overlap-start');page.touchscreen.tap(trigger['x']+trigger['width']/2,trigger['y']+trigger['height']/2)
        checks['menu_open']=wait_check(page,"document.querySelector('#daily-deep-dive').shadowRoot.querySelector('dialog').open")
        page.wait_for_timeout(1150);tap(1020,550)
        checks['menu_close']=wait_check(page,"!document.querySelector('#daily-deep-dive').shadowRoot.querySelector('dialog').open") and checks['menu_open']
        mark(page,'overlap-stop')
        mark(page,'quiet-start');page.wait_for_timeout(1000);mark(page,'quiet-stop')
        end=stats(page);fallbacks=page.evaluate('window.__touchFallback')
        raw=trace_end(cdp,done,page)
        metrics=parse_trace(json.loads(raw)['traceEvents'],PHASES,primary_phase='idle')
        failures=[]
        if ready_ms is None or ready_ms>(2000 if cache=='cold' else 1500):failures.append('shared readiness')
        if errors or fallbacks or not all(checks.values()) or not end['scene'] or not end['scene']['active']:failures.append('interaction or renderer correctness')
        for phase in ('idle','feed','overlap'):
            m=metrics[phase]['presentation']
            if m['fps']<55 or m['p95_ms'] is None or m['p95_ms']>33.4 or m['worst_ms'] is None or m['worst_ms']>100:
                failures.append(phase+' presentation budget')
        rec={'trial':trial,'cache':cache,'profile':label,'ready_ms':ready_ms,'ready_wall_ms':ready_wall_ms,
            'trace':metrics,'checks':checks,'errors':errors,'fallbacks':fallbacks,'final':end,'failures':failures}
        if failures:
            with gzip.open(out,'wt') as f:f.write(raw)
        return rec
    finally:
        page.remove_listener('pageerror',on_error);page.remove_listener('response',on_response);cdp.detach()

def main():
    p=ArgumentParser(description=__doc__)
    p.add_argument('--baseline',type=Path,required=True);p.add_argument('--candidate',type=Path,required=True)
    p.add_argument('--profile',choices=list(PROFILES),action='append');p.add_argument('--runs',type=int,default=2)
    p.add_argument('--output',type=Path,required=True);a=p.parse_args()
    if a.runs<1:p.error('At least one pair required')
    a.output.mkdir(parents=True,exist_ok=True)
    roots={'baseline':a.baseline.resolve(),'candidate':a.candidate.resolve()}
    servers={k:server_for(v) for k,v in roots.items()}
    chosen=a.profile or list(PROFILES)
    result={'hardware':{'os':platform.platform(),'machine':platform.machine()},'profiles':{k:PROFILES[k] for k in chosen},
            'artifacts':{k:artifact(v) for k,v in roots.items()},'runs':{'baseline':[],'candidate':[]},'aborted':[],
            'notice':'Touch viewport emulation; actual physical device performance is not established.'}
    def save():
        (a.output/'results.json').write_text(json.dumps(result,indent=2)+'\n')
    try:
        with sync_playwright() as pw:
            browser=pw.chromium.launch();result['hardware']['chrome']=browser.version
            try:
                cdp=browser.new_browser_cdp_session()
                info=cdp.send('SystemInfo.getInfo').get('gpu',{});cdp.detach()
                result['hardware']['gpu']={'devices':info.get('devices',[]),'featureStatus':info.get('featureStatus',{})}
            except Exception as e:result['hardware']['gpu_error']=str(e)
            for profile in chosen:
                w,h,dpr=PROFILES[profile]
                for trial in range(a.runs):
                    for k in ('baseline','candidate') if trial%2==0 else ('candidate','baseline'):
                        context=browser.new_context(viewport={'width':w,'height':h},device_scale_factor=dpr,is_mobile=True,has_touch=True)
                        context.add_init_script(INIT);context.add_init_script(WATCH);page=context.new_page()
                        try:
                            for cache in ('cold','warm'):
                                url=f'http://127.0.0.1:{servers[k].server_port}/try/'
                                row=run(page,url,trial,cache,profile,a.output/f'{profile}-{trial}-{k}-{cache}.json.gz')
                                result['runs'][k].append(row);save()
                                print(profile,k,trial,cache,row['ready_ms'],{p:row['trace'][p]['presentation'] for p in ('idle','feed','overlap')},row['checks'],row['failures'],flush=True)
                        except Exception as e:
                            result['aborted'].append({'profile':profile,'trial':trial,'build':k,'cache':cache,'error':str(e)})
                            save();print('ABORTED',profile,k,trial,cache,str(e),flush=True)
                        finally:context.close()
            browser.close()
    finally:
        for s in servers.values():s.shutdown();s.server_close()
        save()
    if result['aborted'] or any(r['failures'] for r in result['runs']['candidate']):raise SystemExit(1)

if __name__=='__main__':main()
