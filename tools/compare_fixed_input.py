"""Counterbalanced fixed-count trusted CDP pointer replay, hosted diagnostics only.

Unlike synchronous mouse moves blocked by slow callback/transport delivery,
dispatch the same scheduled count and trajectory in each arm. Report
coalescing, dispatch drift and actual event delivery rather than treating
an acknowledged input command as a displayed frame or hardware FPS.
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
from renderer_acceptance import artifact,server_for
from startup_input_metrics import match_scheduled_inputs

p=argparse.ArgumentParser(description=__doc__)
p.add_argument("--baseline",type=Path,required=True);p.add_argument("--candidate",type=Path,required=True);p.add_argument("--out",type=Path,required=True)
p.add_argument("--chrome-channel",help="Explicit installed browser channel, e.g. chrome")
p.add_argument("--viewport",type=int,nargs=2,default=[1536,791]);p.add_argument("--dpr",type=float,default=2.5)
p.add_argument("--rounds",type=int,default=3);p.add_argument("--seconds",type=float,default=6);p.add_argument("--hz",type=int,default=30)
p.add_argument("--baseline-mode",default="scene-v2-sharp-gpu-composite-lab");p.add_argument("--candidate-mode",default="scene-v2-sharp-gpu-composite-lab")
p.add_argument("--baseline-query",default="canvas2d=scene");p.add_argument("--candidate-query",default="canvas2d=scene")
a=p.parse_args();assert a.hz>0 and a.seconds>0 and a.rounds>0
servers={k:server_for(v.resolve()) for k,v in [("baseline",a.baseline),("candidate",a.candidate)]}
result={"artifacts":{"baseline":artifact(a.baseline),"candidate":artifact(a.candidate)},"softwareGL":True,"viewport":a.viewport,"dpr":a.dpr,"scheduledHz":a.hz,"scheduledSeconds":a.seconds,"modes":{"baseline":a.baseline_mode,"candidate":a.candidate_mode},"extraQueries":{"baseline":a.baseline_query,"candidate":a.candidate_query},"samples":[],"host":{"platform":platform.platform(),"machine":platform.machine(),"browserChannel":a.chrome_channel}}
INIT="""(()=>{const trace=window.fixedInputTrace={enabled:false,start:0,timeOrigin:performance.timeOrigin,events:[],frames:[]};
addEventListener('pointermove',e=>{if(!trace.enabled||!e.isTrusted)return;const coalesced=e.getCoalescedEvents?.()??[];trace.events.push({at:performance.now(),timestamp:e.timeStamp,x:e.clientX,y:e.clientY,coalesced:coalesced.length,coalescedTimestamps:coalesced.map(v=>v.timeStamp)});},true);
let prev;requestAnimationFrame(function tick(t){if(trace.enabled&&prev!==undefined)trace.frames.push({at:t,gap:t-prev});prev=t;requestAnimationFrame(tick);});
window.beginFixedReplay=()=>{trace.events=[];trace.frames=[];trace.start=performance.now();prev=undefined;trace.enabled=true;};
})()"""
def percentile(values,p=.95):
    return sorted(values)[min(len(values)-1,math.ceil(len(values)*p)-1)] if values else None
async def state(page):
    return await page.evaluate("document.querySelector('#layered-stage').sceneV2Stats()")
async def run_arm(pw,name,trial):
    browser=await pw.chromium.launch(args=["--use-gl=angle","--use-angle=swiftshader","--enable-unsafe-swiftshader"],**({"channel":a.chrome_channel} if a.chrome_channel else {}))
    try:
        gpu={"version":browser.version}
        try:
            g=(await (await browser.new_browser_cdp_session()).send("SystemInfo.getInfo"))["gpu"]
            gpu.update(renderer=g.get("auxAttributes",{}).get("glRenderer"),features=g.get("featureStatus"),devices=g.get("devices"))
        except Exception as e:gpu["metadataError"]=str(e)
        page=await browser.new_page(viewport={"width":a.viewport[0],"height":a.viewport[1]},device_scale_factor=a.dpr)
        await page.add_init_script(INIT);errors=[];page.on("pageerror",lambda e:errors.append(str(e)))
        mode=a.baseline_mode if name=="baseline" else a.candidate_mode;query=a.baseline_query if name=="baseline" else a.candidate_query
        await page.goto(f"http://127.0.0.1:{servers[name].server_port}/?view=full&render=light&input=frame&kitchenMasonry=baked&batch={mode}"+("&"+query.lstrip("&?") if query else ""),wait_until="domcontentloaded",timeout=120000)
        await page.wait_for_function("document.querySelector('#layered-stage')?.sceneV2Stats?.().active===true",timeout=120000)
        rect=await page.locator("#layered-stage").bounding_box();await page.mouse.move(rect["x"]+rect["width"]*.48,rect["y"]+rect["height"]*.63);await page.wait_for_timeout(500)
        cdp=await page.context.new_cdp_session(page);before=await state(page);await page.evaluate("beginFixedReplay()")
        count=round(a.seconds*a.hz);start=time.monotonic();epoch=time.time();tasks=[];send_drift=[]
        async def dispatch(index,scheduled):
            actual=time.monotonic();send_drift.append((actual-scheduled)*1000)
            t=index/a.hz
            await cdp.send("Input.dispatchMouseEvent",{"type":"mouseMoved","x":rect["x"]+rect["width"]*(.48+.13*math.sin(t*2.6)),"y":rect["y"]+rect["height"]*(.63+.05*math.sin(t*3.7)),"button":"none","pointerType":"mouse","timestamp":epoch+t})
        for i in range(count):
            deadline=start+i/a.hz;await asyncio.sleep(max(0,deadline-time.monotonic()));tasks.append(asyncio.create_task(dispatch(i,deadline)))
        await asyncio.wait_for(asyncio.gather(*tasks),timeout=12)
        sent_elapsed=(time.monotonic()-start)*1000
        # Keep a bounded drain interval; Chrome may coalesce moves. Report
        # that loss, do not wait forever or silently equate sends to events.
        await asyncio.sleep(.4)
        trace=await page.evaluate("()=>{fixedInputTrace.enabled=false;return {...fixedInputTrace,stop:performance.now()}}");after=await state(page)
        end=trace["start"]+a.seconds*1000
        frames=[r["gap"] for r in trace["frames"] if r["at"]<=end]
        delays=[max(0,r["at"]-r["timestamp"]) for r in trace["events"]]
        source_delays=[max(0,r["at"]-t) for r in trace["events"] for t in (r["coalescedTimestamps"] or [r["timestamp"]])]
        source_start=epoch*1000-trace["timeOrigin"]
        matched=match_scheduled_inputs([{"at":r["at"],"timestamp":r["timestamp"],"coalesced":r["coalescedTimestamps"]} for r in trace["events"]],source_start,count,a.hz)
        row={"round":trial,"scheduledSourceStartMs":source_start,"timeOrigin":trace["timeOrigin"],**matched,"artifact":name,"startedAt":trace["start"],"scheduled":count,"delivered":len(delays),"sendDriftP95Ms":percentile(send_drift),"sendAckElapsedMs":sent_elapsed,
             "lastDeliveryMs":max([r["at"]-trace["start"] for r in trace["events"]] or [0]),"inputDelayP50Ms":statistics.median(delays) if delays else None,"inputDelayP95Ms":percentile(delays),"coalescedSourceCount":len(source_delays),"coalescedSourceDelayP95Ms":percentile(source_delays),
             "scheduledCallbackCount":len(frames),"scheduledCallbackP95Ms":percentile(frames),"scheduledCallbackMaxMs":max(frames or [0]),
             "drainElapsedMs":trace["stop"]-trace["start"],"drainWorldDraws":after["drawCalls"]-before["drawCalls"],"uploadPixels":after["uploadPixels"]-before["uploadPixels"],
             "active":after["active"],"errors":errors,"browser":gpu,"events":trace["events"]}
        assert row["active"] and not errors and row["delivered"]>0,row
        return row
    finally:await browser.close()
async def main():
    async with async_playwright() as pw:
        for i in range(a.rounds):
            for name in (("baseline","candidate") if i%2==0 else ("candidate","baseline")):
                row=await run_arm(pw,name,i+1);result["samples"].append(row)
                a.out.parent.mkdir(parents=True,exist_ok=True);a.out.write_text(json.dumps(result,indent=2));print({k:v for k,v in row.items() if k!="events"},flush=True)
try:asyncio.run(main())
finally:
    for server in servers.values():server.shutdown();server.server_close()
