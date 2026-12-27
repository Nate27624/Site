"""Measure whether first-presentation staging re-uploads textures unnecessarily."""
import argparse
import json
from pathlib import Path
from playwright.sync_api import sync_playwright
from renderer_acceptance import server_for,artifact

p=argparse.ArgumentParser(description=__doc__);p.add_argument("--baseline",type=Path,required=True);p.add_argument("--candidate",type=Path,required=True);p.add_argument("--out",type=Path,required=True);p.add_argument("--rounds",type=int,default=3);a=p.parse_args()
servers={k:server_for(root.resolve()) for k,root in [("baseline",a.baseline),("candidate",a.candidate)]}
result={"artifacts":{"baseline":artifact(a.baseline),"candidate":artifact(a.candidate)},"softwareGL":True,"sourceBacking":"scene","viewport":[1536,791],"dpr":2.5,"samples":[]}
INIT="""(()=>{
 const trace=window.primeTrace={gaps:[],tasks:[],firstInput:null,firstPlayer:null};
 addEventListener('pointermove',e=>{if(e.isTrusted&&trace.firstInput===null)trace.firstInput=performance.now()},true);
 let last;requestAnimationFrame(function tick(t){if(last!==undefined)trace.gaps.push([t,t-last]);last=t;
  const player=document.querySelector('#layered-player');if(trace.firstInput!==null&&player&&!player.hidden&&trace.firstPlayer===null)trace.firstPlayer=performance.now();
  requestAnimationFrame(tick);
 });
 try{new PerformanceObserver(list=>trace.tasks.push(...list.getEntries().map(e=>[e.startTime,e.duration]))).observe({type:'longtask',buffered:true});}catch{}
})()"""
try:
    with sync_playwright() as pw:
        for trial in range(a.rounds):
            for name in (("baseline","candidate") if trial%2==0 else ("candidate","baseline")):
                b=pw.chromium.launch(args=['--use-gl=angle','--use-angle=swiftshader','--enable-unsafe-swiftshader'])
                page=b.new_page(viewport={"width":1536,"height":791},device_scale_factor=2.5)
                page.add_init_script(INIT)
                for cache in ("cold","warm"):
                    errors=[];fn=lambda e:errors.append(str(e));page.on("pageerror",fn)
                    page.goto(f"http://127.0.0.1:{servers[name].server_port}/?view=full&render=light&input=frame&kitchenMasonry=baked&batch=scene-v2-sharp-gpu-composite-lab&canvas2d=scene",wait_until="domcontentloaded",timeout=120000)
                    r=page.locator("#layered-stage").bounding_box();requested=page.evaluate("performance.now()")
                    page.mouse.move(r["x"]+r["width"]*.51,r["y"]+r["height"]*.62)
                    page.wait_for_function("document.querySelector('#layered-stage')?.sceneV2Stats?.().active===true",timeout=120000)
                    page.evaluate("new Promise(r=>requestAnimationFrame(()=>r()))")
                    data=page.evaluate("""requested=>{const s=document.querySelector('#layered-stage'),v=s.sceneV2Stats(),trace=primeTrace,mark=n=>performance.getEntriesByName(n).at(-1)?.startTime??null,end=mark('realm-v2-presented'),gaps=trace.gaps.filter(r=>r[0]<=end).sort((a,b)=>b[1]-a[1]);
                      return {gpuReadySubmit:end,gpuRafStart:v.readyAt,firstFollowingCallback:trace.gaps.find(r=>r[0]>=end)?.[0]??null,scenePainted:mark('realm-scene-painted'),kitchen:mark('realm-kitchen-presented'),
                        active:v.active,fallback:v.failure,setup:v.setupPhases,firstInput:trace.firstInput,firstPlayer:trace.firstPlayer,requestedInput:requested,
                        response:trace.firstPlayer===null?null:trace.firstPlayer-requested,worstGaps:gaps.slice(0,5),longestTask:Math.max(0,...trace.tasks.filter(r=>r[0]<=end).map(r=>r[1]))};}""",requested)
                    data.update(trial=trial+1,artifact=name,cache=cache,errors=errors.copy())
                    result["samples"].append(data);a.out.parent.mkdir(parents=True,exist_ok=True);a.out.write_text(json.dumps(result,indent=2))
                    assert data["active"] and not data["fallback"] and not errors,data
                    diag=data["setup"]["backend"]["primeDiagnostic"];assert diag["primeCount"]>0
                    print(trial,name,cache,{k:data[k] for k in ('scenePainted','gpuReadySubmit','response','worstGaps')},{k:diag[k] for k in ('primeCount','primePixels','firstCount','firstPixels','duplicateCount','duplicatePixels','firstSubmitMs')},flush=True)
                    page.remove_listener("pageerror",fn);page.goto("about:blank")
                b.close()
finally:
    for server in servers.values():server.shutdown();server.server_close()
