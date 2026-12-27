"""Actual opaque-world GL and native-sky restoration on removal."""
import argparse
import json
from pathlib import Path
from playwright.sync_api import sync_playwright
from renderer_acceptance import server_for,artifact

p=argparse.ArgumentParser(description=__doc__);p.add_argument("--root",type=Path,required=True);p.add_argument("--out",type=Path,required=True);a=p.parse_args()
server=server_for(a.root.resolve());result={"artifact":artifact(a.root),"softwareGL":True,"samples":[]}
try:
    with sync_playwright() as pw:
        b=pw.chromium.launch(args=['--use-gl=angle','--use-angle=swiftshader','--enable-unsafe-swiftshader'])
        for w,h,dpr in [(1536,791,2.5),(709,775,2),(1920,720,1),(390,844,3)]:
            page=b.new_page(viewport={"width":w,"height":h},device_scale_factor=dpr,reduced_motion="reduce")
            errors=[];page.on("pageerror",lambda e:errors.append(str(e)))
            page.goto(f"http://127.0.0.1:{server.server_port}/?view=full&render=light&input=frame&kitchenMasonry=baked&batch=scene-v2-sharp-gpu-composite-lab&canvas2d=scene",wait_until="domcontentloaded",timeout=120000)
            page.wait_for_function("['active','native-fallback'].includes(document.querySelector('#layered-stage')?.dataset.sceneV2)",timeout=90000)
            assert page.evaluate("document.querySelector('#layered-stage').sceneV2Stats().active"),page.evaluate("document.querySelector('#layered-stage').sceneV2Stats().failure")
            state=page.evaluate("""()=>{const s=document.querySelector('#layered-stage'),c=document.querySelector('#realm-v2-scene'),sky=document.querySelector('#layered-sky');
              return {alpha:c.getContext('webgl2').getContextAttributes().alpha,skyHidden:sky.hasAttribute('data-scene-v2-source'),skyRect:sky.getBoundingClientRect().toJSON(),world:[c.width,c.height],atlas:s.sceneV2Stats().atlasPixels,active:s.sceneV2Stats().active};}""")
            assert state["alpha"] is False and state["skyHidden"] and state["active"],state
            assert not errors,errors
            # This is a structural state diagnostic, not a claimed trusted input.
            page.evaluate("""()=>{const control=document.querySelector('#layered-sky-toggle');control.checked=false;control.dispatchEvent(new Event('input',{bubbles:true}));}""")
            page.wait_for_function("document.querySelector('#layered-stage')?.dataset.sceneV2==='native-fallback'",timeout=30000)
            after=page.evaluate("""()=>({reason:document.querySelector('#layered-stage').sceneV2Stats().failure,sources:document.querySelectorAll('[data-scene-v2-source]').length,skyHidden:document.querySelector('#layered-sky').hidden})""")
            assert after["sources"]==0 and after["skyHidden"] and after["reason"]=="Opaque sky unavailable" and not errors,(after,errors)
            result["samples"].append({"viewport":[w,h,dpr],"before":state,"after":after,"errors":errors})
            a.out.parent.mkdir(parents=True,exist_ok=True);a.out.write_text(json.dumps(result,indent=2));print(result["samples"][-1],flush=True)
            page.close()
        b.close()
finally:server.shutdown();server.server_close()
