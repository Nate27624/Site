"""Isolate the one-shot dome crown readback on a CPU-friendly context."""
import argparse
import json
from pathlib import Path
from playwright.sync_api import sync_playwright
from renderer_acceptance import server_for,artifact

p=argparse.ArgumentParser(description=__doc__);p.add_argument("--baseline",type=Path,required=True);p.add_argument("--candidate",type=Path,required=True);p.add_argument("--out",type=Path,required=True);p.add_argument("--rounds",type=int,default=2);a=p.parse_args()
servers={k:server_for(root.resolve()) for k,root in [("baseline",a.baseline),("candidate",a.candidate)]}
result={"artifacts":{"baseline":artifact(a.baseline),"candidate":artifact(a.candidate)},"softwareGL":True,"viewport":[1536,791],"dpr":2.5,"samples":[]}
INIT="""(()=>{
 const trace=window.crownTrace={reads:[],gaps:[]};
 const get=CanvasRenderingContext2D.prototype.getImageData;
 CanvasRenderingContext2D.prototype.getImageData=function(...args){
  if(this.canvas.width!==620||this.canvas.height!==24||args[2]!==620||args[3]!==24)return get.apply(this,args);
  const at=performance.now(),value=get.apply(this,args);trace.reads.push({at,ms:performance.now()-at,cpu:this.getContextAttributes?.().willReadFrequently===true});return value;
 };
 let last;requestAnimationFrame(function tick(t){if(last!==undefined)trace.gaps.push([t,t-last]);last=t;requestAnimationFrame(tick);});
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
                    page.goto(f"http://127.0.0.1:{servers[name].server_port}/?view=full&render=light&input=frame&kitchenMasonry=baked&batch=scene-v2-sharp-gpu-composite-lab&canvas2d=scene&debug=1",wait_until="domcontentloaded",timeout=120000)
                    page.wait_for_function("document.querySelector('#layered-stage')?.sceneV2Stats?.().active===true",timeout=120000)
                    data=page.evaluate("""()=>{const s=document.querySelector('#layered-stage'),v=s.sceneV2Stats(),trace=crownTrace,mark=n=>performance.getEntriesByName(n).at(-1)?.startTime??null;
                    return {gpuReady:v.readyAt,scenePainted:mark('realm-scene-painted'),kitchen:mark('realm-kitchen-presented'),active:v.active,fallback:v.failure,
                      crownMax:s.roomProfile?.['dome-crown']?.max??null,reads:trace.reads,worstGap:Math.max(0,...trace.gaps.filter(x=>x[0]<=v.readyAt).map(x=>x[1]))};}""")
                    data.update(trial=trial+1,artifact=name,cache=cache,errors=errors.copy());result["samples"].append(data);a.out.parent.mkdir(parents=True,exist_ok=True);a.out.write_text(json.dumps(result,indent=2))
                    print(data,flush=True);assert data["active"] and not data["fallback"] and not data["errors"] and data["reads"],data
                    assert all(r["cpu"]==(name=="candidate") for r in data["reads"]),data
                    page.remove_listener("pageerror",fn);page.goto("about:blank")
                b.close()
finally:
    for server in servers.values():server.shutdown();server.server_close()
