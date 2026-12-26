"""Measure first usable pointer response during real-art startup.

Separate from the idle/movement benchmark because dispatching an early input
intentionally adds work to initialization. Chromium headless results describe
that machine, not the physical Windows laptop.
"""
import argparse,json,statistics,platform,os
from functools import partial
from http.server import ThreadingHTTPServer
from pathlib import Path
from threading import Thread
from playwright.sync_api import sync_playwright
from benchmark_scene import Quiet,INIT,complete_scene

PROBE="""()=>{
 const probe=window.__realmStartupProbe={dispatch:null,lastDispatch:null,response:null,attempts:0};
 function tick(){
  const stage=document.querySelector('#layered-stage'),house=document.querySelector('#layered-house'),cursor=document.querySelector('#layered-player');
  if(probe.dispatch!==null&&cursor&&!cursor.hidden&&
      (cursor.style.left||cursor.style.getPropertyValue('--flight-x'))){
   probe.response=performance.now();
   return;
  }
  const now=performance.now();
  if(stage?.dataset.foundation==='raw'&&house&&!house.hidden&&cursor&&
     (probe.lastDispatch===null||now-probe.lastDispatch>=250)){
   const r=stage.getBoundingClientRect();
   if(r.width>0&&r.height>0){
    if(probe.dispatch===null)probe.dispatch=now;
    probe.lastDispatch=now;probe.attempts++;
    stage.dispatchEvent(new PointerEvent('pointermove',{pointerType:'mouse',bubbles:true,
       clientX:r.left+r.width*.70,clientY:r.top+r.height*.52}));
   }
  }
  requestAnimationFrame(tick);
 }
 requestAnimationFrame(tick);
}"""

def run(root,output,query,trials,latency_ms=0,download_kbps=0,viewport=None,dpr=1):
    viewport=viewport or {'width':1366,'height':768}
    output.mkdir(parents=True,exist_ok=True)
    server=ThreadingHTTPServer(('127.0.0.1',0),partial(Quiet,directory=str(root)))
    Thread(target=server.serve_forever,daemon=True).start()
    report={'profile':'synthetic-windows-headless','query':query,'trials':[],'complete':False,'latency_ms':latency_ms,'download_kbps':download_kbps}
    path=output/'startup.json'
    try:
        with sync_playwright() as p:
            browser=p.chromium.launch()
            report['chromium']=browser.version
            report['environment']={'system':platform.system(),'machine':platform.machine(),'cpu_count':os.cpu_count(),'chromium':browser.version,'viewport':viewport,'dpr':dpr}
            try:
                gpu=browser.new_browser_cdp_session().send('SystemInfo.getInfo')['gpu']
                report['environment']['gpu']=gpu.get('featureStatus',{});report['environment']['gpu_devices']=gpu.get('devices',[])
            except Exception:pass
            for trial in range(trials):
                context=browser.new_context(viewport=viewport,device_scale_factor=dpr)
                context.add_init_script("Object.defineProperty(navigator,'platform',{value:'Win32'})")
                context.add_init_script('('+INIT+')();('+PROBE+')()')
                page=context.new_page();errors=[]
                if latency_ms or download_kbps:
                    cdp=context.new_cdp_session(page);cdp.send('Network.enable')
                    throughput=download_kbps*1000/8 if download_kbps else -1
                    cdp.send('Network.emulateNetworkConditions',{'offline':False,'latency':latency_ms,
                        'downloadThroughput':throughput,'uploadThroughput':throughput})
                page.on('pageerror',lambda error:errors.append(str(error)))
                for cache in ('cold','warm'):
                    page.goto(f'http://127.0.0.1:{server.server_port}/?view=full'+('&'+query.lstrip('&?') if query else ''),wait_until='domcontentloaded',timeout=90000)
                    page.wait_for_function("window.__realmStartupProbe?.response!==null && window.__realmStartupProbe?.response!==undefined",timeout=120000)
                    page.wait_for_function("document.querySelector('#layered-stage')?.dataset.roomPainted==='true' && !!document.querySelector('#arched-kitchen [data-kitchen-part=gateway-stonework]')",timeout=120000)
                    # New builds expose an explicit full furniture readiness
                    # mark; older builds use the original status readout.
                    page.wait_for_function("""()=>{const stage=document.querySelector('#layered-stage');
                        return stage.dataset.furnitureReady==='true'||(document.querySelector('#layered-status')?.textContent||'').includes('14/14 scene object layers');
                    }""",timeout=120000)
                    data=page.evaluate("""()=>{const trace=window.__realmTrace,p=window.__realmStartupProbe;
                        const mark=name=>performance.getEntriesByName(name)[0]?.startTime??null;
                        return {house_ms:mark('realm-house-ready'),room_ms:mark('realm-room-painted'),
                            kitchen_rig_ms:mark('realm-kitchen-rig-ready'),kitchen_ready_ms:mark('realm-kitchen-ready'),
                            bistro_masonry_ms:mark('realm-bistro-masonry-ready')===null?null:mark('realm-bistro-masonry-ready')-mark('realm-bistro-masonry-start'),
                            furniture_ms:mark('realm-furniture-ready'),all_ready_ms:performance.now(),
                            first_content_ms:mark('first-contentful-paint'),probe_dispatch_ms:p.dispatch,
                            probe_state_response_ms:p.response,probe_delay_ms:p.response-p.dispatch,
                            probe_last_delay_ms:p.response-p.lastDispatch,probe_attempts:p.attempts,
                            max_startup_frame_gap_ms:Math.max(0,...trace.gaps),
                            long_tasks:trace.long.length,longest_task_ms:Math.max(0,...trace.long.map(e=>e.duration)),
                            transfer_bytes:performance.getEntriesByType('resource').reduce((n,e)=>n+e.transferSize,0)};
                    }""")
                    data['scene_painted_ms']=complete_scene(page)
                    data.update(page.evaluate("""()=>{const s=document.querySelector('#layered-stage'),body=document.querySelector('#layered-water-body'),flow=document.querySelector('#layered-water-flow');
                        return {water_preparation:body?.dataset.initialWaterPreparation??null,
                                ribbon_preparation:flow?.dataset.ribbonPreparation??null,water_initial_bottom:body?.dataset.initialWaterBottom?Number(body.dataset.initialWaterBottom):null,water_final_bottom:body?.dataset.ready?Number(body.dataset.ready):null,water_first_paint_max_ms:s?.roomProfile?.water?.max??null};}"""))
                    data.update({'trial':trial+1,'cache':cache,'errors':list(errors)})
                    report['trials'].append(data);path.write_text(json.dumps(report,indent=2)+'\n')
                    print(json.dumps(data),flush=True);assert not errors,errors
                    if cache=='cold':page.goto('about:blank')
                context.close()
            browser.close()
    finally:
        server.shutdown();server.server_close()
    report['complete']=True;report['medians']={}
    for cache in ('cold','warm'):
        rows=[r for r in report['trials'] if r['cache']==cache]
        report['medians'][cache]={key:statistics.median(v) if (v:=[r[key] for r in rows if isinstance(r[key],(int,float))]) else None
                                  for key in rows[0] if key not in ('trial','cache','errors')}
    path.write_text(json.dumps(report,indent=2)+'\n');print(json.dumps(report['medians'],indent=2))

if __name__=='__main__':
    p=argparse.ArgumentParser(description=__doc__)
    p.add_argument('--root',type=Path,required=True);p.add_argument('--output',type=Path,required=True)
    p.add_argument('--query',default='');p.add_argument('--trials',type=int,default=3)
    p.add_argument('--latency-ms',type=int,default=0);p.add_argument('--download-kbps',type=int,default=0)
    p.add_argument('--viewport',default='1366x768');p.add_argument('--dpr',type=float,default=1)
    a=p.parse_args()
    if a.trials<1 or a.latency_ms<0 or a.download_kbps<0:p.error('positive trials and nonnegative network settings required')
    try:w,h=map(int,a.viewport.lower().split('x'))
    except ValueError:p.error('Viewport must be WIDTHxHEIGHT')
    if min(w,h)<1 or not 0<a.dpr<float('inf'):p.error('Positive viewport and finite positive DPR required')
    run(a.root.resolve(),a.output,a.query,a.trials,a.latency_ms,a.download_kbps,{'width':w,'height':h},a.dpr)
