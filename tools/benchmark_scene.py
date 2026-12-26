"""Measure cold/warm scene readiness and fixed-duration idle/movement windows.

Run revisions sequentially on the same machine, browser and viewport. Results
from headless Chromium describe that environment, not physical Windows hardware.
"""
from functools import partial
from http.server import SimpleHTTPRequestHandler, ThreadingHTTPServer
from pathlib import Path
from threading import Thread
import argparse
import json
import math
import platform
import os
import statistics
import time

class Quiet(SimpleHTTPRequestHandler):
    def log_message(self, *_):
        pass

def complete_scene(page, timestamp=True):
    # Keep the original ready mark available for historical comparisons,
    # while newer candidates report the first frame containing every
    # requested registered surface. Older artifacts have no such marker.
    if page.evaluate("typeof document.querySelector('#layered-stage')?.realmFoundationPartsReady==='function'"):
        page.wait_for_function("document.querySelector('#layered-stage').dataset.scenePainted==='true'",timeout=120000)
        if timestamp:return page.evaluate("performance.getEntriesByName('realm-scene-painted')[0].startTime")
    return None

def stats(gaps, elapsed):
    gaps=[g for g in gaps if g>0 and math.isfinite(g)]
    if not gaps:
        return {"frames":0,"elapsed_ms":round(elapsed,1),"sample_ok":False}
    ordered=sorted(gaps)
    def percentile(p):
        return round(ordered[min(len(ordered)-1,math.ceil(p*len(ordered))-1)],2)
    return {"frames":len(gaps),"elapsed_ms":round(elapsed,1),
            "fps":round(1000*len(gaps)/elapsed,1) if elapsed else None,
            "p50_ms":percentile(.50),"p95_ms":percentile(.95),
            "max_ms":round(max(gaps),2),
            "under_20ms_fraction":round(sum(g<=20 for g in gaps)/len(gaps),4),
            "over_100ms_fraction":round(sum(g>100 for g in gaps)/len(gaps),4),
            "missed_60hz":sum(max(0,round(g/(1000/60))-1) for g in gaps),
            # Below 60 samples, a percentile is effectively an extreme value.
            "sample_ok":len(gaps)>=60}

INIT="""()=>{
    window.__realmTrace={gaps:[],last:0,long:[]};
    const trace=window.__realmTrace;
    try{new PerformanceObserver(l=>{
        for(const e of l.getEntries())trace.long.push({start:e.startTime,duration:e.duration});
    }).observe({type:'longtask',buffered:true})}catch{}
    function sample(t){if(trace.last)trace.gaps.push(t-trace.last);
        trace.last=t;requestAnimationFrame(sample)}
    requestAnimationFrame(sample);
}"""
# Run a time-driven pointer route in-browser, avoiding CDP round-trip time in
# the sample. This exercises the site's actual pointer event handler.
WINDOW="""({duration,move})=>new Promise(resolve=>{
    const r=document.querySelector('#layered-stage').getBoundingClientRect();
    const trace=window.__realmTrace,start=performance.now();
    trace.gaps=[];trace.last=0;
    let delivered=0,timer=null;
    if(move)timer=setInterval(()=>{
        const t=(performance.now()-start)/1000;
        const clientX=r.left+r.width*(.48+.13*Math.sin(t*2.6));
        const clientY=r.top+r.height*(.63+.05*Math.sin(t*3.7));
        document.querySelector('#layered-stage').dispatchEvent(new PointerEvent('pointermove',
          {clientX,clientY,pointerType:'mouse',bubbles:true}));
        delivered++;
    },1000/60);
    setTimeout(()=>{if(timer!==null)clearInterval(timer);
      const end=performance.now();
      resolve({gaps:trace.gaps.slice(),elapsed:end-start,delivered,
               long:trace.long.filter(e=>e.start>=start&&e.start<end)});
    },duration);
})"""

def validate_input_protocol(pointer_mode, idle_pointer, profiles):
    if pointer_mode not in ('synthetic','trusted') or idle_pointer not in ('hidden','parked'):
        raise ValueError("Unknown pointer measurement protocol")
    if (pointer_mode=='trusted' or idle_pointer=='parked') and 'phone' in profiles:
        raise ValueError("Trusted or parked mouse windows require a desktop/windows profile")

def pointer_route(rect,elapsed):
    """Shared analytic route; host dispatch is deliberately not a hardware emulator."""
    return (rect['x']+rect['width']*(.48+.13*math.sin(elapsed*2.6)),
            rect['y']+rect['height']*(.63+.05*math.sin(elapsed*3.7)))

def trusted_window(page,duration):
    # Mouse movement goes through Chromium's input path rather than DOM
    # dispatch. Count actual trusted events and host-issued calls separately;
    # a saturated browser may coalesce events or delay the next call.
    rect=page.locator('#layered-stage').bounding_box()
    if not rect:raise RuntimeError("Cannot measure pointer without visible stage")
    page.evaluate("""()=>{const t=window.__realmTrace;t.gaps=[];t.last=0;
        const w={start:performance.now(),delivered:0,untrusted:0,listener:null};
        w.listener=e=>{if(e.pointerType==='mouse'){if(e.isTrusted)w.delivered++;else w.untrusted++}};
        window.addEventListener('pointermove',w.listener,true);window.__realmTrustedWindow=w;
    }""")
    started=time.monotonic();deadline=started+duration/1000;issued=0
    while time.monotonic()<deadline:
        now=time.monotonic()
        page.mouse.move(*pointer_route(rect,now-started))
        issued+=1
        time.sleep(max(0,min(deadline,now+1/60)-time.monotonic()))
    result=page.evaluate("""()=>{const w=window.__realmTrustedWindow,t=window.__realmTrace,end=performance.now();
        window.removeEventListener('pointermove',w.listener,true);delete window.__realmTrustedWindow;
        return {gaps:t.gaps.slice(),elapsed:end-w.start,delivered:w.delivered,untrusted:w.untrusted,
                long:t.long.filter(e=>e.start>=w.start&&e.start<end)};
    }""")
    result['issued']=issued
    return result

def park_pointer(page):
    rect=page.locator('#layered-stage').bounding_box()
    if not rect:raise RuntimeError("Cannot park pointer without visible stage")
    # Move toward the central landing so heading and floor shadow settle.
    for y in (.532,.591):
        page.mouse.move(rect['x']+.481*rect['width'],rect['y']+y*rect['height'])
        page.wait_for_timeout(100)
    page.wait_for_timeout(1200)
    state=page.evaluate("""()=>{const c=document.querySelector('#layered-player');
        return {visible:!!c&&!c.hidden,drive:c?.dataset.drive??null,shadow:c?.dataset.shadowSurface??null};
    }""")
    if not state['visible']:raise RuntimeError("Parked pointer did not become visible")
    return state

def startup_check(page):
    # Record the actual observation time, not pretend all included frames
    # ended exactly on the readiness mark. Polling can lag the mark.
    return page.evaluate("""()=>{const t=window.__realmTrace;
      return {check_ms:performance.now(),max_gap_ms:Math.max(0,...t.gaps),
              long_tasks:t.long.length,longest_task_ms:Math.max(0,...t.long.map(e=>e.duration))};
    }""")

def cpu_rate(value):
    """CDP slowdown factor for synthetic CPU sensitivity testing."""
    try:rate=float(value)
    except (ValueError,TypeError):raise argparse.ArgumentTypeError("CPU rate must be between 1 and 10")
    if not 1<=rate<=10:raise argparse.ArgumentTypeError("CPU rate must be between 1 and 10")
    return rate

def run(root, output, profiles, trials, duration, query="", latency_ms=0, download_kbps=0, viewport_size=None, dpr=None, settle_ms=0, settle_kitchen=False, cpu_throttle=1.0, pointer_mode="synthetic", idle_pointer="hidden"):
    from playwright.sync_api import sync_playwright
    cpu_throttle=cpu_rate(cpu_throttle)
    validate_input_protocol(pointer_mode,idle_pointer,profiles)
    output.mkdir(parents=True, exist_ok=True)
    server=ThreadingHTTPServer(("127.0.0.1",0),partial(Quiet,directory=str(root)))
    Thread(target=server.serve_forever,daemon=True).start()
    url=f"http://127.0.0.1:{server.server_port}/?view=full"+("&"+query.lstrip("&?") if query else "")
    data={"environment":{"system":platform.system(),"machine":platform.machine(),
                         "root":str(root),"duration_ms":duration,"trials":trials,"query":query,"latency_ms":latency_ms,"download_kbps":download_kbps,"viewport":viewport_size,"dpr":dpr,"settle_ms":settle_ms,"settle_kitchen":settle_kitchen,"cpu_throttle":cpu_throttle,"pointer_mode":pointer_mode,"idle_pointer":idle_pointer,"cpu_count":os.cpu_count()},"profiles":{}}
    try:
        with sync_playwright() as p:
            browser=p.chromium.launch()
            data["environment"]["chromium"]=browser.version
            try:
                gpu=browser.new_browser_cdp_session().send("SystemInfo.getInfo")["gpu"]
                data["environment"]["gpu"]={"devices":[{"vendor":d.get("vendorString"),"device":d.get("deviceString"),
                    "driverVersion":d.get("driverVersion")} for d in gpu.get("devices",[])],
                    "featureStatus":gpu.get("featureStatus",{})}
            except Exception as exc:
                data["environment"]["gpu_error"]=str(exc)
            for name in profiles:
                results=[]
                mobile=name=="phone"
                viewport={"width":viewport_size[0],"height":viewport_size[1]} if viewport_size else ({"width":390,"height":844} if mobile else {"width":1366,"height":768})
                for trial in range(trials):
                    # A fresh context is the cold run; re-navigation in that
                    # same context preserves the browser cache for the warm run.
                    ctx=browser.new_context(viewport=viewport,device_scale_factor=dpr if dpr is not None else (2 if mobile else 1),
                                            is_mobile=mobile,has_touch=mobile)
                    if name=="windows":
                        ctx.add_init_script("Object.defineProperty(navigator,'platform',{value:'Win32'})")
                    ctx.add_init_script("("+INIT+")()")
                    page=ctx.new_page()
                    if cpu_throttle!=1 or latency_ms or download_kbps:
                        cdp=ctx.new_cdp_session(page)
                    if cpu_throttle!=1:
                        cdp.send("Emulation.setCPUThrottlingRate",{"rate":cpu_throttle})
                    if latency_ms or download_kbps:
                        cdp.send("Network.enable")
                        throughput=download_kbps*1000/8 if download_kbps else -1
                        cdp.send("Network.emulateNetworkConditions",{"offline":False,
                            "latency":latency_ms,"downloadThroughput":throughput,"uploadThroughput":throughput})
                    errors=[]
                    page.on("pageerror",lambda e:errors.append(str(e)))
                    for mode in ("cold","warm"):
                        page.goto(url,wait_until="domcontentloaded",timeout=90000)
                        page.wait_for_function("document.querySelector('#layered-stage')?.dataset.roomPainted==='true'",timeout=120000)
                        page.wait_for_function("!!document.querySelector('#arched-kitchen [data-kitchen-part=gateway-stonework]')",timeout=120000)
                        page.wait_for_function("""()=>['kitchen','rug','sofa','coffee-table','workstation',
                            'desk-monitors','desk-chair','potted-plant','blossom-tree','koi-pond',
                            'stair-rail-left','stair-rail-right','terrace-fence','rocket'].every(id=>{
                                const im=document.getElementById('layered-'+id);
                                return !im||im.complete&&im.naturalWidth>0&&!im.hidden;
                            })""",timeout=120000)
                        initial=page.evaluate("""()=>({room_ms:performance.getEntriesByName('realm-room-painted')[0].startTime,
                            all_ready_ms:performance.now(),kitchen_rig_ms:performance.getEntriesByName('realm-kitchen-rig-ready')[0]?.startTime??null,
                            kitchen_ready_ms:performance.getEntriesByName('realm-kitchen-ready')[0]?.startTime??null,
                            kitchen_preparation:document.querySelector('#layered-stage').dataset.kitchenPreparation??null,
                            furniture_ready_ms:performance.getEntriesByName('realm-furniture-ready')[0]?.startTime??null,
                            furniture_encoding:document.querySelector('#layered-stage').dataset.furnitureEncoding??null,fcp_ms:performance.getEntriesByName('first-contentful-paint')[0]?.startTime??null,
                            max_gap_ms:Math.max(0,...window.__realmTrace.gaps),
                            long_tasks:window.__realmTrace.long.length,
                            transfer_bytes:performance.getEntriesByType('resource').reduce((n,e)=>n+e.transferSize,0),
                            resources:performance.getEntriesByType('resource').length})""")
                        initial['scene_painted_ms']=complete_scene(page)
                        initial['scene_check']=startup_check(page)
                        if settle_kitchen:
                            page.wait_for_function("""()=>{const s=document.querySelector('#layered-stage'),p=s.kitchenPresentationProgress;
                                return ['canvas','direct','settled'].includes(s.dataset.kitchenPresentation) &&
                                  (!p||p.converted===p.total&&p.skipped===0);}""",timeout=120000)
                        if settle_ms:page.wait_for_timeout(settle_ms)
                        settled=page.evaluate("""()=>{const s=document.querySelector('#layered-stage');
                            return {elapsed_ms:performance.now(),kitchen_presentation:s.dataset.kitchenPresentation??null,
                              kitchen_presented_ms:performance.getEntriesByName('realm-kitchen-presented')[0]?.startTime??null,
                              kitchen_progress:s.kitchenPresentationProgress??null,
                              snapshots:s.dataset.staticSnapshots??null,live_batches:s.dataset.liveBatchMembers??null,
                              bistro_composite:document.querySelector('#arched-kitchen')?.bistroCompositeStats?.()??null}}""")
                        settled['check']=startup_check(page)
                        if idle_pointer=='parked':settled['parked_pointer']=park_pointer(page)
                        idle=page.evaluate(WINDOW,{"duration":duration,"move":False})
                        moving=trusted_window(page,duration) if pointer_mode=='trusted' else page.evaluate(WINDOW,{"duration":duration,"move":True})
                        surfaces=page.evaluate("""()=>{const cs=[...document.querySelectorAll('#layered-stage canvas')].filter(
                            c=>!c.hidden&&c.checkVisibility({checkOpacity:true,checkVisibilityCSS:true})&&c.getBoundingClientRect().width>0&&c.getBoundingClientRect().height>0);
                            return {count:cs.length,pixels:cs.reduce((n,c)=>n+c.width*c.height,0),
                            profile:document.documentElement.dataset.sceneRender,
                            images:[...document.querySelectorAll('#layered-stage img')].filter(i=>!i.hidden&&getComputedStyle(i).visibility!=='hidden'&&getComputedStyle(i).display!=='none').length,
                            static_snapshots:Number(document.querySelector('#layered-stage').dataset.staticSnapshots||0),
                            live_batch_members:Number(document.querySelector('#layered-stage').dataset.liveBatchMembers||0),
                            kitchen_presentation:document.querySelector('#layered-stage').dataset.kitchenPresentation??null,
                            coherent:document.querySelector('#layered-stage').coherentPresentationStats?.()??null,
                            kitchen_progress:document.querySelector('#layered-stage').kitchenPresentationProgress??null}}""")
                        sample={"trial":trial+1,"cache":mode,"startup":initial,"settled":settled,
                                "idle":stats(idle["gaps"],idle["elapsed"]),
                                "pointer":stats(moving["gaps"],moving["elapsed"]),
                                "pointer_events":moving["delivered"],"pointer_issued":moving.get("issued"),"pointer_untrusted":moving.get("untrusted"),
                                "pointer_input_ok":pointer_mode=='synthetic' or (moving["issued"]>=60 and moving["delivered"]>=60 and moving["untrusted"]==0),"canvases":surfaces,"errors":list(errors),
                                "idle_gaps_ms":[round(g,2) for g in idle["gaps"]],
                                "pointer_gaps_ms":[round(g,2) for g in moving["gaps"]],
                                "idle_long_tasks":idle["long"],"pointer_long_tasks":moving["long"]}
                        results.append(sample)
                        data["profiles"][name]=results
                        (output/"metrics.json").write_text(json.dumps(data,indent=2)+"\n")
                        print(name,json.dumps(sample),flush=True)
                        assert not errors,errors
                        if mode=="cold":
                            page.goto("about:blank")
                    ctx.close()
            browser.close()
    finally:
        server.shutdown()
        server.server_close()
    # Don't collapse cold and warm measurements into an average.
    data["medians"]={}
    for name,samples in data["profiles"].items():
        data["medians"][name]={}
        for mode in ("cold","warm"):
            group=[s for s in samples if s["cache"]==mode]
            data["medians"][name][mode]={
                "room_ms":statistics.median(s["startup"]["room_ms"] for s in group),
                "idle_fps":statistics.median(s["idle"].get("fps",0) for s in group),
                "pointer_fps":statistics.median(s["pointer"].get("fps",0) for s in group),
                "all_samples_ok":all(s["idle"]["sample_ok"] and s["pointer"]["sample_ok"] and s["pointer_input_ok"] for s in group)}
    (output/"metrics.json").write_text(json.dumps(data,indent=2)+"\n")

if __name__=="__main__":
    p=argparse.ArgumentParser(description=__doc__)
    p.add_argument("--root",type=Path,default=Path(__file__).resolve().parents[1])
    p.add_argument("--output",type=Path,default=Path("test-results/benchmark"))
    p.add_argument("--profile",choices=["desktop","windows","phone"],action="append")
    p.add_argument("--trials",type=int,default=3)
    p.add_argument("--duration-ms",type=int,default=5000)
    p.add_argument("--query",default="",help="Additional query parameters for a controlled experiment, e.g. kitchen=owner")
    p.add_argument("--latency-ms",type=int,default=0,help="Optional synthetic network latency")
    p.add_argument("--download-kbps",type=int,default=0,help="Optional synthetic throughput; local server serves uncompressed assets")
    p.add_argument("--viewport",help="CSS viewport WIDTHxHEIGHT, defaults to 1366x768 desktop")
    p.add_argument("--dpr",type=float,help="Optional device scale factor")
    p.add_argument("--settle-ms",type=int,default=0,help="Wait this long after initial readiness before idle/movement windows")
    p.add_argument("--settle-kitchen",action="store_true",help="Wait for the exact finished kitchen presentation before measuring steady frames")
    p.add_argument("--cpu-throttle",type=cpu_rate,default=1.0,help="Synthetic CDP CPU slowdown (1 = unthrottled; not a physical device emulation)")
    p.add_argument("--pointer-mode",choices=["synthetic","trusted"],default="synthetic",help="In-page dispatch or trusted CDP mouse movement; protocols are not interchangeable")
    p.add_argument("--idle-pointer",choices=["hidden","parked"],default="hidden",help="Measure initial idle with no cursor, or a visible parked cursor after settling")
    args=p.parse_args()
    if args.trials<1 or args.duration_ms<1000 or args.latency_ms<0 or args.download_kbps<0 or args.settle_ms<0:p.error("positive trials and at least 1000 ms required")
    viewport=None
    if args.viewport:
        try:
            viewport=tuple(map(int,args.viewport.lower().split('x')))
            if len(viewport)!=2 or min(viewport)<300:raise ValueError()
        except ValueError:p.error("viewport must be WIDTHxHEIGHT with both dimensions >=300")
    if args.dpr is not None and not .5<=args.dpr<=4:p.error("DPR must be .5–4")
    profiles=args.profile or ["desktop","windows","phone"]
    try:validate_input_protocol(args.pointer_mode,args.idle_pointer,profiles)
    except ValueError as exc:p.error(str(exc))
    run(args.root.resolve(),args.output,profiles,args.trials,args.duration_ms,args.query,args.latency_ms,args.download_kbps,viewport,args.dpr,args.settle_ms,args.settle_kitchen,args.cpu_throttle,args.pointer_mode,args.idle_pointer)
