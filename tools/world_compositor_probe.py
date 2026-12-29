"""Diagnostic same-artifact Mac compositor A/B. No shipping browser flags."""
import argparse,json,statistics,time
from pathlib import Path
from collections import defaultdict
from playwright.sync_api import sync_playwright
from renderer_acceptance import server_for,travel,trace_end

p=argparse.ArgumentParser()
p.add_argument("stage",type=Path)
p.add_argument("out",type=Path)
a=p.parse_args();a.out.mkdir(parents=True,exist_ok=True)
s=server_for(a.stage.resolve());url=f"http://127.0.0.1:{s.server_port}/test/"
rows=[]
points=[(.15,.5),(.65,.63),(.39,.5),(.57,.76),(.16,.55)]
try:
 with sync_playwright() as pw:
  for variant in ["accelerated","cpu2d","software","software","cpu2d","accelerated"]:
   flags={"accelerated":[],"cpu2d":["--disable-accelerated-2d-canvas"],"software":["--disable-gpu"]}[variant]
   b=pw.chromium.launch(channel="chrome",args=flags)
   system=b.new_browser_cdp_session().send("SystemInfo.getInfo")
   for mode in ["bounded","full"]:
    page=b.new_page(viewport={"width":1536,"height":791},device_scale_factor=2.5)
    errors=[];page.on("pageerror",lambda e:errors.append(str(e)))
    page.add_init_script("""window.probe=[];requestAnimationFrame(function tick(t){probe.push(t);requestAnimationFrame(tick)})""")
    page.goto(url+("?full" if mode=="full" else ""))
    page.wait_for_function("window.world?.frames>2",timeout=90000)
    page.wait_for_timeout(500)
    def measure():
     pre=page.evaluate("()=>{probe=[];return {now:performance.now(),frames:world.frames,moves:world.moves}}")
     travel(page,dict(x=0,y=0,width=1536,height=791),points,4)
     post=page.evaluate("()=>({now:performance.now(),frames:world.frames,moves:world.moves,times:probe})")
     gaps=sorted(v-u for u,v in zip(post["times"],post["times"][1:]))
     return {"worldHz":1000*(post["frames"]-pre["frames"])/(post["now"]-pre["now"]),
       "trustedMoves":post["moves"]-pre["moves"],"p95":gaps[max(0,int(len(gaps)*.95)-1)] if gaps else None,"worst":max(gaps) if gaps else None}
    raw=measure()
    cdp=page.context.new_cdp_session(page);done=[]
    cdp.on("Tracing.tracingComplete",lambda data:done.append(data["stream"]))
    cdp.send("Tracing.start",{"categories":"devtools.timeline,blink.user_timing,cc,gpu,disabled-by-default-devtools.timeline,disabled-by-default-devtools.timeline.frame","transferMode":"ReturnAsStream"})
    trace_measure=measure()
    trace=json.loads(trace_end(cdp,done,page))
    totals=defaultdict(lambda:[0,0,0])
    for e in trace.get("traceEvents",[]):
     if e.get("ph")!="X" or not isinstance(e.get("dur"),(int,float)):continue
     key=(e.get("pid"),e.get("tid"),e.get("name"))
     n=totals[key];n[0]+=1;n[1]+=e["dur"]/1000;n[2]=max(n[2],e["dur"]/1000)
    top=[{"pid":k[0],"tid":k[1],"name":k[2],"count":v[0],"totalEventMs":v[1],"maxEventMs":v[2]} for k,v in sorted(totals.items(),key=lambda x:-x[1][1])[:50]]
    row={"hostedOnly":True,"variant":variant,"mode":mode,"flags":flags,"browser":b.version,
      "gpu":system.get("gpu"),"raw":raw,"traced":trace_measure,"eventDurationsNotWallTime":top,
      "state":page.evaluate("()=>({canvasCount:document.querySelectorAll('canvas').length,backing:document.querySelector('canvas').width*document.querySelector('canvas').height,hidden:document.hidden,stats:world})"),"errors":errors}
    rows.append(row);(a.out/"report.json").write_text(json.dumps(rows,indent=2)+"\n")
    print(variant,mode,raw,errors,flush=True)
    assert raw["trustedMoves"]>10 and not errors and not row["state"]["hidden"]
    page.close()
   b.close()
finally:
 s.shutdown();s.server_close()
