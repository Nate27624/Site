"""Repeatable exact-artifact renderer A/B. Chrome trace, not an FPS overlay.
Run on a controlled browser; simulated viewport is not physical Windows proof.
"""
from argparse import ArgumentParser
from functools import partial
from hashlib import sha256
from http.server import SimpleHTTPRequestHandler, ThreadingHTTPServer
from pathlib import Path
from threading import Thread
import gzip
import json
import math
import platform
import time

from playwright.sync_api import sync_playwright, TimeoutError as PlaywrightTimeout
from renderer_acceptance_metrics import aggregate, lab_checks, parse_trace

INIT = """(() => {
 performance.mark('realm-accept-startup-start');
 const t = window.__realmAcceptance = {moves:0, firstMove:null, firstVisible:null, fallback:[]};
 addEventListener('pointermove',e=>{
  if(!e.isTrusted)return;
  t.moves++;
  if(t.firstMove!==null)return;
  t.firstMove=performance.now();
  const sample=()=>{
   const player=document.querySelector('#layered-player');
   if(player && !player.hidden && (player.checkVisibility?.({checkOpacity:true,checkVisibilityCSS:true})??(getComputedStyle(player).visibility!=='hidden'&&Number(getComputedStyle(player).opacity)>0))){
    t.firstVisible=performance.now();return;
   }
   if(performance.now()-t.firstMove<5000)requestAnimationFrame(sample);
  };
  requestAnimationFrame(sample);
 },true);
})()"""
CATEGORIES = 'devtools.timeline,blink.user_timing,disabled-by-default-devtools.timeline,disabled-by-default-devtools.timeline.frame'

class Quiet(SimpleHTTPRequestHandler):
    # Reuse loopback connections so startup's many parallel asset requests
    # are not artificially dominated by Python's default HTTP/1.0 closes.
    protocol_version = 'HTTP/1.1'
    def log_message(self, *_): pass

class BenchmarkHTTPServer(ThreadingHTTPServer):
    # A browser can begin dozens of image/module requests at once. The
    # default listen backlog of five on Python 3.12 is especially prone
    # to connection refusals on hosted Windows; this is not a site bug.
    request_queue_size = 128
    daemon_threads = True

def server_for(path):
    # Test-only exact-stage opt-in: preserve all original query flags and
    # select the experimental renderer for the named candidate directory.
    import os
    from urllib.parse import urlsplit,urlunsplit,parse_qsl,urlencode
    class CacheAwareQuiet(Quiet):
        def do_GET(self):
            parsed=urlsplit(self.path)
            pairs=parse_qsl(parsed.query,keep_blank_values=True)
            enabled=any(k=='cache-plates' for k,v in pairs)
            if os.environ.get('REALM_CACHE_STAGE') and Path(path).resolve()==Path(os.environ['REALM_CACHE_STAGE']).resolve() and parsed.path in ('/test','/test/','/test/index.html') and not enabled:
                target=urlunsplit(('','',parsed.path,urlencode([*pairs,('cache-plates','1')]),''))
                self.send_response(302);self.send_header('Location',target);self.send_header('Content-Length','0');self.end_headers();return
            super().do_GET()
    server=BenchmarkHTTPServer(('127.0.0.1',0),partial(CacheAwareQuiet,directory=str(path)))
    Thread(target=server.serve_forever,daemon=True).start()
    return server

def artifact(path):
    info=json.loads((path/'build-info.json').read_text())
    return dict(info, main_sha256=sha256((path/info['main']).read_bytes()).hexdigest(),
                style_sha256=sha256((path/info['style']).read_bytes()).hexdigest())

def mark(page,name):
    page.evaluate("(name)=>performance.mark('realm-accept-'+name)",name)

def travel(page,rect,points,seconds):
    start=time.monotonic();n=0
    while (elapsed:=time.monotonic()-start)<seconds:
        phase=elapsed/seconds*(len(points)-1)
        i=min(len(points)-2,int(phase));t=phase-i
        x=points[i][0]+(points[i+1][0]-points[i][0])*t
        y=points[i][1]+(points[i+1][1]-points[i][1])*t
        page.mouse.move(rect['x']+rect['width']*x,rect['y']+rect['height']*y)
        n+=1
        time.sleep(max(0,min(start+seconds,start+n/60)-time.monotonic()))
    return n

def wait_check(page, expression, timeout=4000):
    """Record a failed interaction without discarding unrelated frame timing."""
    try:
        page.wait_for_function(expression,timeout=timeout)
        return True
    except PlaywrightTimeout:
        return False

def stats(page):
    return page.evaluate("""()=>{const s=document.querySelector('#layered-stage');
      return {scene:s?.sceneV2Stats?.()??null,frame:s?.sceneFrameStats?.()??null,stage:s?.dataset.sceneV2??null,surface:s?.dataset.surfacePresentation??null,painted:s?.dataset.scenePainted==='true',profile:document.documentElement.dataset.sceneRender,
      pointer:(()=>{const p=document.querySelector('#layered-player');return !!p&&!p.hidden&&(p.checkVisibility?.({checkOpacity:true,checkVisibilityCSS:true})??(getComputedStyle(p).visibility!=='hidden'&&Number(getComputedStyle(p).opacity)>0));})()};}""")

def trace_end(cdp,done,page):
    cdp.send('Tracing.end')
    for _ in range(400):
        if done:break
        page.wait_for_timeout(50)
    if not done:raise RuntimeError('Chrome trace did not finish')
    parts=[]
    while True:
        result=cdp.send('IO.read',{'handle':done[0]})
        parts.append(result['data'])
        if result.get('eof'):break
    cdp.send('IO.close',{'handle':done[0]})
    return ''.join(parts)

def exercise(page,url,trial,cache,candidate,duration,errors):
    """The same trusted input workload, independent of trace collection."""
    interactions={}
    navigation_started=time.monotonic()
    page.goto(url,wait_until='domcontentloaded',timeout=90000)
    if '/try/' in url:page.wait_for_url('**/?*view=full*',timeout=30000)
    stage=page.locator('#layered-stage');rect=stage.bounding_box(timeout=30000)
    first_input_wall_ms=round((time.monotonic()-navigation_started)*1000,2)
    if not rect:raise RuntimeError('No stage')
    initial_issued=travel(page,rect,[(.49,.6),(.59,.55),(.45,.66),(.25,.78)],3.2)
    page.wait_for_function("document.querySelector('#layered-stage')?.dataset.scenePainted==='true'",timeout=90000)
    if candidate:page.wait_for_function("document.querySelector('#layered-stage')?.sceneV2Stats?.().active===true",timeout=45000)
    mark(page,'startup-stop')
    startup=page.evaluate("""candidate=>{const t=window.__realmAcceptance;
     const ready=performance.getEntriesByName(candidate?'realm-v2-presented':'realm-scene-painted').at(-1);
     const s=document.querySelector('#layered-stage');
     new MutationObserver(()=>{if(s.dataset.sceneV2==='native-fallback')t.fallback.push(performance.now())})
       .observe(s,{attributes:true,attributeFilter:['data-scene-v2']});
     return {ready_ms:ready?.startTime??null,first_pointer_ms:t.firstVisible===null?null:t.firstVisible-t.firstMove,moves:t.moves};}""",candidate)
    startup['navigation_to_first_input_ms']=first_input_wall_ms
    rect=stage.bounding_box()
    mark(page,'move-start')
    issued=travel(page,rect,[(.18,.72),(.44,.61),(.68,.54),(.83,.73),(.52,.76),(.23,.42),(.50,.54)],duration)
    mark(page,'move-stop')
    move_count=page.evaluate('window.__realmAcceptance.moves')-startup['moves']
    interactions['trusted_motion']=move_count>=duration*20 and stats(page)['pointer']
    mark(page,'quiet-start');page.wait_for_timeout(1000);mark(page,'quiet-stop')
    mark(page,'idle-start');page.wait_for_timeout(5000);mark(page,'idle-stop')
    # Feed fish while opening/closing the water UI, not isolated toy workloads.
    page.mouse.click(rect['x']+298*rect['width']/1344,rect['y']+574*rect['height']/756)
    interactions['pond_feed']=wait_check(page,"document.querySelector('#layered-stage').dataset.pondFeeding==='true'")
    page.wait_for_timeout(700)
    box=page.locator('#daily-deep-dive').locator('.trigger').bounding_box()
    mark(page,'overlap-start')
    page.mouse.move(box['x']+box['width']/2,box['y']+box['height']/2)
    interactions['menu_open']=wait_check(page,"document.querySelector('#daily-deep-dive').shadowRoot.querySelector('dialog').open")
    page.wait_for_timeout(1150)
    page.mouse.move(rect['x']+.76*rect['width'],rect['y']+.72*rect['height'])
    interactions['menu_close']=wait_check(page,"!document.querySelector('#daily-deep-dive').shadowRoot.querySelector('dialog').open") and interactions['menu_open']
    mark(page,'overlap-stop')
    # A mug lift exercises depth/source switching; check the exact production route.
    page.mouse.click(rect['x']+464*rect['width']/1344,rect['y']+448*rect['height']/756)
    interactions['mug_lift']=wait_check(page,"document.querySelector('#layered-stage').dataset.loungeLiftedMug==='left'")
    interactions['mug_return']=wait_check(page,"!document.querySelector('#layered-stage').dataset.loungeLiftedMug") and interactions['mug_lift']
    end=stats(page)
    fallbacks=page.evaluate('window.__realmAcceptance.fallback')
    record={'trial':trial,'cache':cache,'url':page.url,'errors':errors,'expected_renderer':'shared' if candidate else 'native','candidate_active':bool(end['scene'] and end['scene']['active']) if candidate else end['surface']=='native' and end['painted'],
            'fallbacks':fallbacks,'interactions':interactions,'startup':startup,'initial_issued':initial_issued,
            'move_issued':issued,'move_received':move_count,'final':end}
    return record

def run(page, url, trial, cache, candidate, output, duration, keep):
    errors=[];done=[]
    on_error=lambda e:errors.append(str(e))
    on_response=lambda r:errors.append(f'HTTP {r.status}: {r.url}') if r.status>=400 and r.url.startswith(url.split('/?')[0].split('/try/')[0]) and not r.url.endswith('favicon.ico') else None
    page.on('pageerror',on_error);page.on('response',on_response)
    cdp=page.context.new_cdp_session(page)
    cdp.on('Tracing.tracingComplete',lambda e:done.append(e['stream']))
    cdp.send('Tracing.start',{'categories':CATEGORIES,'transferMode':'ReturnAsStream'})
    try:
        record=exercise(page,url,trial,cache,candidate,duration,errors)
        raw=trace_end(cdp,done,page)
        record['trace']=parse_trace(json.loads(raw)['traceEvents'])
        record['lab_failures']=lab_checks(record)
        if keep or record['lab_failures']:
            with gzip.open(output,'wt') as f:f.write(raw)
        return record
    finally:
        page.remove_listener('pageerror',on_error);page.remove_listener('response',on_response)
        cdp.detach()

def main():
    p=ArgumentParser(description=__doc__)
    p.add_argument('--baseline',type=Path,required=True)
    p.add_argument('--candidate',type=Path,required=True)
    p.add_argument('--baseline-route',help='Explicit baseline URL path; defaults to /try/ when --baseline-shared is set')
    p.add_argument('--candidate-route',default='/try/')
    p.add_argument('--candidate-native',action='store_true',help='Require the exact native renderer and native scene-paint mark rather than the shared-world compositor')
    p.add_argument('--baseline-shared',action='store_true',help='Baseline is also a shared-renderer build; require its actual presentation-ready mark')
    p.add_argument('--runs',type=int,default=5)
    p.add_argument('--duration',type=float,default=10)
    p.add_argument('--output',type=Path,required=True)
    p.add_argument('--headed',action='store_true')
    p.add_argument('--chrome-channel')
    p.add_argument('--keep-traces',action='store_true')
    a=p.parse_args()
    if a.runs<1 or a.duration<=0 or a.runs>=5 and a.duration<10:p.error("Formal sampling requires ten seconds of movement and at least five pairs")
    a.output.mkdir(parents=True,exist_ok=True)
    roots={'baseline':a.baseline.resolve(),'candidate':a.candidate.resolve()}
    servers={k:server_for(v) for k,v in roots.items()}
    routes={'baseline':a.baseline_route or ('/try/' if a.baseline_shared else '/?view=full&render=light'),'candidate':a.candidate_route}
    if any(not route.startswith('/') or route.startswith('//') for route in routes.values()):p.error('Browser routes must be local URL paths beginning with /')
    print('ARTIFACTS',json.dumps({k:artifact(v) for k,v in roots.items()}),flush=True)
    results={'hardware':{'os':platform.platform(),'machine':platform.machine(),'viewport':[1536,791],'device_scale_factor':2.5},
             'artifacts':{k:artifact(v) for k,v in roots.items()},'runs':{'baseline':[],'candidate':[]},'aborted':[],
             'notice':'Controlled local-network Chrome benchmark; cannot certify the user’s physical Windows device.'}
    def save():
        results['gate']={k:aggregate(v,a.runs) for k,v in results['runs'].items()}
        (a.output/'results.json').write_text(json.dumps(results,indent=2)+'\n')
    try:
        with sync_playwright() as pw:
            browser=pw.chromium.launch(headless=not a.headed,**({'channel':a.chrome_channel} if a.chrome_channel else {}))
            results['hardware']['chrome']=browser.version
            try:
                s=browser.new_browser_cdp_session()
                results['hardware']['gpu']=s.send('SystemInfo.getInfo').get('gpu')
                print('HARDWARE',json.dumps(results['hardware']),flush=True)
                s.detach()
            except Exception as e:results['hardware']['gpu_error']=str(e)
            for i in range(a.runs):
                for k in (('baseline','candidate') if i%2==0 else ('candidate','baseline')):
                    ctx=browser.new_context(viewport={'width':1536,'height':791},device_scale_factor=2.5)
                    ctx.add_init_script(INIT)
                    page=ctx.new_page()
                    try:
                        for cache in ('cold','warm'):
                            url=f'http://127.0.0.1:{servers[k].server_port}{routes[k]}'
                            record=run(page,url,i,cache,(not a.candidate_native) if k=='candidate' else a.baseline_shared,a.output/f'{i}-{k}-{cache}.json.gz',a.duration,a.keep_traces)
                            results['runs'][k].append(record);save()
                            print(k,i,cache,record['startup'],record['trace']['move']['presentation'],record['interactions'],record['lab_failures'],flush=True)
                            print('PHASE_METRICS',json.dumps({'build':k,'trial':i,'cache':cache,'readiness':record['startup'],'phases':{s:row['presentation'] for s,row in record['trace'].items()},'errors':record['errors'],'fallbacks':record['fallbacks'],'interactions':record['interactions']}),flush=True)
                    except Exception as e:
                        results['aborted'].append({'build':k,'trial':i,'cache':cache,'error':str(e)})
                        save();print('ABORTED',k,i,cache,str(e),flush=True)
                    finally:ctx.close()
            browser.close()
    finally:
        for server in servers.values():server.shutdown();server.server_close()
        save()
    if not results['gate']['candidate']['lab_gate_pass']:raise SystemExit(1)

if __name__=='__main__':main()
