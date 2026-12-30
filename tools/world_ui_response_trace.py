"""Compare visual first response and post-open frame pacing (no live writes).
Run: python tools/world_ui_response_trace.py baseline_stage patched_stage out.json
Chrome tracing screenshots are the evidence of visible response; RAF is
an explicitly separate diagnostic. Baseline and patch run with matched
viewport, same browser and same pointer input. Reports rather than hard
gates if screenshot sampling is missing or too sparse.
"""
import base64, io, json, statistics, sys, time
from pathlib import Path
from PIL import Image,ImageChops,ImageStat
from playwright.sync_api import sync_playwright
from renderer_acceptance import server_for

ref, candidate, output=map(Path,sys.argv[1:4])
rows=[]
def image(data):
    return Image.open(io.BytesIO(base64.b64decode(data))).convert("RGB")
def trace_sample(browser,base,mode):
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
      new PerformanceObserver(list=>__uiTrace.entries.push(...list.getEntries().map(e=>({name:e.name,start:e.startTime,duration:e.duration,processing:e.processingStart-e.startTime})))).observe({type:'event',durationThreshold:16});
      const eventName=MODE==='dailyDive'?'pointerover':'pointerdown';
      document.addEventListener(eventName,function mark(e){if(!e.isTrusted)return;performance.mark('ui-input');document.removeEventListener(eventName,mark,true)},true);
      const observer=new MutationObserver(()=>{const dialogs=[...document.querySelectorAll('body>div'),...document.querySelectorAll('#daily-deep-dive')].map(h=>h.shadowRoot?.querySelector('dialog')).filter(Boolean);if(dialogs.some(d=>d.open)){performance.mark('ui-dom-open');observer.disconnect()}});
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
    rect=dialog.bounding_box()
    samples=page.evaluate("()=>{__stopUI();return __uiTrace}")
    session.send("Tracing.end")
    deadline=time.monotonic()+6
    while not stream and time.monotonic()<deadline:page.wait_for_timeout(50)
    mark=lambda name:next((e["ts"] for e in events if e.get("name")==name and "ts"in e),None)
    entered=mark("ui-input");dom=mark("ui-dom-open")
    shots=[(e["ts"],e.get("args",{}).get("snapshot")) for e in events if e.get("name")=="Screenshot" and e.get("args",{}).get("snapshot")]
    shots.sort()
    first=None;crop_delta=None
    # Compare central dialog artwork (not the whole scene, whose background
    # may animate). The threshold is a reproducible visible-difference proxy,
    # not physical monitor scanout or the first arbitrary changed pixel.
    if entered and rect:
        prior=[(t,s) for t,s in shots if t<entered]
        if prior:
            baseline=image(prior[-1][1]);sx,sy=baseline.width/1536,baseline.height/791
            box=tuple(int(v) for v in ((rect["x"]+rect["width"]*.2)*sx,(rect["y"]+rect["height"]*.2)*sy,(rect["x"]+rect["width"]*.8)*sx,(rect["y"]+rect["height"]*.8)*sy))
            previous=baseline.crop(box)
            for t,s in shots:
                if t<entered:continue
                shot=image(s)
                if shot.size!=baseline.size:continue
                delta=sum(ImageStat.Stat(ImageChops.difference(previous,shot.crop(box))).mean)/3
                if delta>18:
                    first=(t-entered)/1000;crop_delta=delta;break
    intervals=[b-a for a,b in zip(samples["times"],samples["times"][1:]) if b>a]
    p95=sorted(intervals)[int(len(intervals)*.95)] if intervals else None
    result={"mode":mode,"inputToDOMOpenMs":(dom-entered)/1000 if entered and dom else None,"inputToVisibleCropChangeMs":first,"cropMeanRGBChange":crop_delta,"screenshots":len(shots),"rafP95Ms":p95,"rafMaxMs":max(intervals,default=None),"eventTiming":samples["entries"],"hoverIntentMs":125 if mode=="dailyDive" else 0}
    ctx.close();return result
servers={label:server_for(root) for label,root in (("baseline",ref),("candidate",candidate))}
try:
    with sync_playwright() as p:
        browser=p.chromium.launch(channel="chrome")
        for mode in ("mailbox","dailyDive"):
            for pair in range(3):
                labels=("baseline","candidate") if pair%2==0 else ("candidate","baseline")
                for label in labels:
                    server=servers[label]
                    rows.append(dict(build=label,pair=pair,**trace_sample(browser,f"http://127.0.0.1:{server.server_port}",mode)))
                    output.write_text(json.dumps(rows,indent=2)+"\n")
        browser.close()
finally:
    for server in servers.values():server.shutdown();server.server_close()
output.write_text(json.dumps(rows,indent=2)+"\n")
print(json.dumps(rows,indent=2))
