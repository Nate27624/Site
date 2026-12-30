"""Compare visual first response and post-open frame pacing (no live writes).
Run: python tools/world_ui_response_trace.py baseline_stage patched_stage out.json
Test-only witness inside modal content distinguishes its actual animation
from the backdrop. RAF is a separate diagnostic. Matched viewport,
browser and pointer input. Missing screenshot evidence fails this test.
"""
import base64, gzip, io, json, sys, time, math, os
from pathlib import Path
from PIL import Image,ImageChops,ImageStat

def witness_pixels(im):
    # Saturated magenta is test art, never authored UI. JPEG compression and
    # alpha/scale during initial splash soften edges; require a solid core.
    r,g,b=im.convert("RGB").split()
    mask=ImageChops.multiply(ImageChops.multiply(r.point(lambda n:255 if n>=210 else 0),g.point(lambda n:255 if n<=45 else 0)),b.point(lambda n:255 if n>=190 else 0))
    return mask.histogram()[255]

from playwright.sync_api import sync_playwright
from renderer_acceptance import server_for

if sys.argv[1:]==["--self-test"]:
    original=Image.new("RGB",(120,80),(180,180,180));tinted=Image.blend(original,Image.new("RGB",original.size,(17,14,41)),168/255)
    assert sum(ImageStat.Stat(ImageChops.difference(original,tinted)).mean)/3>18
    assert witness_pixels(original)==witness_pixels(tinted)==0
    tinted.paste((255,0,238),(25,30,45,50));assert witness_pixels(tinted)==400
    print("Backdrop-only false positive rejected, actual test content detected.");sys.exit(0)
ref, candidate, output=map(Path,sys.argv[1:4])
rows=[]
def image(data):
    return Image.open(io.BytesIO(base64.b64decode(data))).convert("RGB")
def trace_sample(browser,base,mode,trace_prefix):
    ctx=browser.new_context(viewport={"width":1536,"height":791},device_scale_factor=2.5)
    page=ctx.new_page();page.goto(base+"/test/?measure=1");page.wait_for_selector("canvas[data-ready]")
    page.wait_for_timeout(350)
    if mode=="dailyDive":
        trigger=page.locator("#daily-deep-dive").locator(".trigger")
    else:
        trigger=page.get_by_role("button",name="Open mailbox")
    hit=trigger.bounding_box()
    assert hit
    x,y=hit["x"]+hit["width"]/2,hit["y"]+hit["height"]/2
    page.mouse.move(1500,10)
    page.evaluate("""()=>{window.__uiTrace={times:[],entries:[]};
      let running=true;const loop=t=>{if(running){__uiTrace.times.push(t);requestAnimationFrame(loop)}};requestAnimationFrame(loop);
      window.__stopUI=()=>running=false;
      const host=MODE==='dailyDive'?document.querySelector('#daily-deep-dive'):[...document.querySelectorAll('body>div')].find(h=>h.shadowRoot?.querySelector('#compose'));
      const target=host?.shadowRoot?.querySelector(MODE==='dailyDive'?'.dive-panel':'article');
      if(!target)throw Error('Missing UI witness parent');
      const witness=document.createElement('span');witness.setAttribute('aria-hidden','true');
      witness.style.cssText='position:absolute;left:50%;top:50%;width:48px;height:48px;transform:translate(-50%,-50%);background:#ff00ee;pointer-events:none;z-index:2147483646';target.append(witness);
      new PerformanceObserver(list=>__uiTrace.entries.push(...list.getEntries().map(e=>({name:e.name,start:e.startTime,duration:e.duration,inputDelay:e.processingStart-e.startTime,handler:e.processingEnd-e.processingStart,remainingToPaintProxy:Math.max(0,e.startTime+e.duration-e.processingEnd)})))).observe({type:'event',durationThreshold:16});
      const eventName=MODE==='dailyDive'?'pointerover':'pointerdown';
      document.addEventListener(eventName,function mark(e){if(!e.isTrusted)return;window.__uiTrace.input=performance.now();performance.mark('ui-input');document.removeEventListener(eventName,mark,true)},true);
      const observer=new MutationObserver(()=>{const dialogs=[...document.querySelectorAll('body>div'),...document.querySelectorAll('#daily-deep-dive')].map(h=>h.shadowRoot?.querySelector('dialog')).filter(Boolean);if(dialogs.some(d=>d.open)){window.__uiTrace.dom=performance.now();performance.mark('ui-dom-open');observer.disconnect()}});
      for(const h of [...document.querySelectorAll('body>div'),document.querySelector('#daily-deep-dive')].filter(Boolean)){const d=h.shadowRoot?.querySelector('dialog');if(d)observer.observe(d,{attributes:true,attributeFilter:['open']})}
    }""".replace("MODE",json.dumps(mode)))
    session=ctx.new_cdp_session(page);events=[];stream=[]
    session.on("Tracing.tracingComplete",lambda value:stream.append(value.get("stream")))
    session.on("Tracing.dataCollected",lambda value:events.extend(value.get("value",[])))
    session.send("Tracing.start",{"categories":"blink.user_timing,devtools.timeline,disabled-by-default-devtools.screenshot,cc,benchmark","transferMode":"ReportEvents"})
    page.wait_for_timeout(180)
    if mode=="dailyDive":page.mouse.move(x,y)
    else:page.mouse.click(x,y)
    dialog=page.get_by_role("dialog")
    dialog.wait_for(state="visible")
    page.wait_for_timeout(850)
    samples=page.evaluate("()=>{__stopUI();return __uiTrace}")
    session.send("Tracing.end")
    deadline=time.monotonic()+6
    while not stream and time.monotonic()<deadline:page.wait_for_timeout(50)
    mark=lambda name:next((e["ts"] for e in events if e.get("name")==name and "ts"in e),None)
    entered=mark("ui-input");dom=mark("ui-dom-open")
    shots=[(e["ts"],e.get("args",{}).get("snapshot")) for e in events if e.get("name")=="Screenshot" and e.get("args",{}).get("snapshot")]
    shots.sort()
    first=None;witness_count=None
    assert entered is not None and dom is not None and dom>=entered,("missing/invalid marks",mode,entered,dom)
    before=[(t,data) for t,data in shots if t<entered]
    after=[(t,data) for t,data in shots if t>=dom]
    assert before and after,("trace screenshot coverage missing",mode,len(before),len(after))
    before_count=max(witness_pixels(image(data)) for _,data in before)
    assert before_count<4,("witness color not unique on background",mode,before_count)
    assert max(witness_pixels(image(data)) for _,data in after)>=12,("missing positive content witness; measurement unqualified",mode,len(after))
    for t,data in after:
        count=witness_pixels(image(data))
        if count>=12:
            first=(t-entered)/1000;witness_count=count
            trace_prefix.with_suffix('.witness.jpg').write_bytes(base64.b64decode(data));break
    trace_prefix.with_suffix('.before.jpg').write_bytes(base64.b64decode(before[-1][1]))
    assert first is not None,("no detectable modal-content witness in screenshots",mode,len(after))
    intervals=[b-a for a,b in zip(samples["times"],samples["times"][1:]) if b>a and b>=samples["input"] and a<=samples["dom"]+650]
    p95=sorted(intervals)[max(0,math.ceil(len(intervals)*.95)-1)] if intervals else None
    assert intervals,("missing opening RAF intervals",mode)
    result={"mode":mode,"inputToDOMOpenMs":(dom-entered)/1000,"inputToVisibleContentWitnessMs":first,"contentWitnessPixels":witness_count,"screenshots":len(shots),"openingRafP95Ms":p95,"openingRafMaxMs":max(intervals,default=None),"eventTiming":samples["entries"],"hoverIntentMs":125 if mode=="dailyDive" else 0,"caveat":"Test-only colored witness inside actual animation; detects a sufficiently opaque core in sampled Chrome trace screenshots, not first arbitrary pixel or physical scanout. Screenshot test adds comparable overhead to both builds."}
    # Trace event types overlap and may be emitted on multiple threads.
    # Each type is reported independently, not summed into wall-clock causes.
    observed=("RunTask","FunctionCall","Layout","UpdateLayoutTree","UpdateLayerTree","Paint","RasterTask","CompositeLayers","DrawFrame","Commit")
    phases={"inputToOpen":(entered,dom),"animation":(dom,dom+650000),"settled":(dom+650000,dom+850000)}
    result["tracePhases"]={}
    for phase,trace_window in phases.items():
        counters={}
        for name in observed:
            matches=[e for e in events if e.get("name")==name and e.get("ph")=="X" and trace_window[0]<=e.get("ts",0)<=trace_window[1] and isinstance(e.get("dur"),(int,float))]
            durations=[e["dur"]/1000 for e in matches]
            counters[name]={"count":len(matches),"sumMs":round(sum(durations),3),"maxMs":max(durations,default=None),"top":[{"atMs":round((e["ts"]-entered)/1000,3),"durationMs":e["dur"]/1000,"pid":e.get("pid"),"tid":e.get("tid")} for e in sorted(matches,key=lambda e:-e["dur"])[:3]]}
        result["tracePhases"][phase]=counters
    # Save timing/attribution events unchanged; omit repetitive JPEG bodies
    # to keep artifacts bounded. The before and first-witness JPEG are saved
    # separately, and all screenshot event timestamps remain in the trace.
    for e in events:
        if e.get("name")=="Screenshot" and e.get("args",{}).get("snapshot"):
            e["args"]={**e["args"],"snapshot":"omitted; selected witness frames saved separately"}
    with gzip.open(trace_prefix.with_suffix(".json.gz"),"wt",encoding="utf-8") as f:
        json.dump({"traceEvents":events},f,separators=(",",":"))
    # Retrieve the existing opt-in report through its ordinary local-only
    # Download JSON control only after the trace has stopped. Closing the
    # dialog before interacting with the panel is required by top-layer inertness.
    page.keyboard.press("Escape");dialog.wait_for(state="hidden")
    panel=page.locator("#realm-performance");panel.locator("summary").click()
    panel.get_by_role("button",name="Pause").click()
    with page.expect_download() as dl:panel.get_by_role("button",name="Download JSON").click()
    profile=json.loads(Path(dl.value.path()).read_text())
    result["worldProfileAttribution"]=profile.get("attribution")
    ctx.close();return result
servers={label:server_for(root) for label,root in (("baseline",ref),("candidate",candidate))}
try:
    with sync_playwright() as p:
        browser=p.chromium.launch(channel="chrome",headless=os.environ.get("REALM_HEADED_CHROME")!="1")
        for mode in ("mailbox","dailyDive"):
            for pair in range(3):
                labels=("baseline","candidate") if pair%2==0 else ("candidate","baseline")
                for label in labels:
                    server=servers[label]
                    sample=trace_sample(browser,f"http://127.0.0.1:{server.server_port}",mode,output.parent/f"ui-trace-{mode}-{pair}-{label}")
                    if label=="candidate":
                        captures=(sample.get("worldProfileAttribution") or {}).get("interactions",[])
                        assert any(i["name"]==mode and i["inputToNextRenderMs"] is not None for i in captures),("missing actual profiler interaction",mode,captures)
                    rows.append(dict(build=label,pair=pair,**sample))
                    output.write_text(json.dumps(rows,indent=2)+"\n")
        browser.close()
finally:
    for server in servers.values():server.shutdown();server.server_close()
output.write_text(json.dumps(rows,indent=2)+"\n")
print(json.dumps(rows,indent=2))
