"""Matched cold/warm startup of original vs exact source-prepared cutouts."""
import argparse
import json
from pathlib import Path
from playwright.sync_api import sync_playwright
from renderer_acceptance import server_for,artifact

p=argparse.ArgumentParser(description=__doc__)
p.add_argument("--baseline",type=Path,required=True)
p.add_argument("--candidate",type=Path,required=True)
p.add_argument("--out",type=Path,required=True)
p.add_argument("--rounds",type=int,default=3)
p.add_argument("--policy",choices=("native","scene"),default="native")
a=p.parse_args();servers={k:server_for(v.resolve()) for k,v in [("baseline",a.baseline),("candidate",a.candidate)]}
result={"artifacts":{"baseline":artifact(a.baseline),"candidate":artifact(a.candidate)},"softwareGL":True,"viewport":[1536,791],"dpr":2.5,"sourceBacking":a.policy,"samples":[]}
INIT="""(()=>{
 const trace=window.cutoutStartup={reads:[],gaps:[],tasks:[]};
 const keys=new Set(['114,54:0,0,114,54','350,240:0,0,350,240','124,91:0,0,124,91','101,71:0,0,101,71','68,90:0,40,68,50','181,171:0,128,70,43','46,8:0,0,46,8']);
 const get=CanvasRenderingContext2D.prototype.getImageData;
 CanvasRenderingContext2D.prototype.getImageData=function(...args){const key=[this.canvas.width,this.canvas.height].join(',')+':'+args.slice(0,4).join(',');if(!keys.has(key))return get.apply(this,args);const start=performance.now(),value=get.apply(this,args);trace.reads.push({key,ms:performance.now()-start,at:start});return value;};
 let last;requestAnimationFrame(function tick(t){if(last!==undefined)trace.gaps.push([t,t-last]);last=t;requestAnimationFrame(tick);});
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
                    page.goto(f"http://127.0.0.1:{servers[name].server_port}/?view=full&render=light&input=frame&kitchenMasonry=baked&batch=scene-v2-sharp-gpu-composite-lab&debug=1&canvas2d={a.policy}",wait_until="domcontentloaded",timeout=120000)
                    page.wait_for_function("document.querySelector('#layered-stage')?.sceneV2Stats?.().active===true",timeout=120000)
                    row=page.evaluate("""()=>{const s=document.querySelector('#layered-stage'),v=s.sceneV2Stats(),p=cutoutStartup,end=v.readyAt,
                      mark=n=>performance.getEntriesByName(n).at(-1)?.startTime??null,hot=['garden-trail','garden-vines','media-console','observatory-rail','dome-crown'];
                      const gaps=p.gaps.filter(r=>r[0]<=end).map(r=>r[1]).sort((a,b)=>a-b),tasks=p.tasks.filter(r=>r[0]<=end);
                      return {gpuReady:end,scenePainted:mark('realm-scene-painted'),kitchen:mark('realm-kitchen-presented'),active:v.active,failure:v.failure,
                        modes:s.preparedCutoutStats?.()??{},reads:p.reads,hot:Object.fromEntries(hot.map(k=>[k,s.roomProfile?.[k]?.max??null])),
                        worstGap:Math.max(0,...gaps),p95Gap:gaps[Math.max(0,Math.ceil(gaps.length*.95)-1)]??null,longestTask:Math.max(0,...tasks.map(t=>t[1]))};
                    }""")
                    row.update(trial=trial+1,artifact=name,cache=cache,errors=errors.copy());result["samples"].append(row)
                    a.out.parent.mkdir(parents=True,exist_ok=True);a.out.write_text(json.dumps(result,indent=2))
                    print(row,flush=True);assert row["active"] and not row["failure"] and not row["errors"],row
                    if name=="candidate":assert len(row["modes"])==8 and set(row["modes"].values())=={"prepared-png"} and not row["reads"],row
                    else:assert len(set(r["key"] for r in row["reads"]))==7,row
                    page.remove_listener("pageerror",fn);page.goto("about:blank")
                b.close()
finally:
    for server in servers.values():server.shutdown();server.server_close()
