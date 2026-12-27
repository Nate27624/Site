"""Check a proposed short same-site route locally, without deploying Pages."""
import argparse
import json
import shutil
from pathlib import Path
from tempfile import TemporaryDirectory
from playwright.sync_api import sync_playwright
from renderer_acceptance import server_for,artifact

p=argparse.ArgumentParser(description=__doc__);p.add_argument("--root",type=Path,required=True);p.add_argument("--out",type=Path,required=True);p.add_argument("--chrome-channel");a=p.parse_args()
query="view=full&render=light&input=frame&kitchenMasonry=baked&batch=scene-v2-sharp-gpu-composite&canvas2d=scene"
info=artifact(a.root);result={"artifact":info,"samples":[]}
with TemporaryDirectory(prefix="realm-nested-trial-") as d:
    root=Path(d);site=root/"Site";site.mkdir();shutil.copytree(a.root.resolve(),site/"next");test=site/"test";test.mkdir()
    url="../next/?"+query.replace("&","&amp;")
    (test/"index.html").write_text(f'<!doctype html><meta charset="utf-8"><meta name="robots" content="noindex"><meta http-equiv="refresh" content="0;url={url}"><title>Performance test</title><a href="{url}">Open performance test</a>')
    server=server_for(root)
    try:
        with sync_playwright() as pw:
            for lab in (False,True):
                options=dict(args=["--use-gl=angle","--use-angle=swiftshader","--enable-unsafe-swiftshader"]) if lab else {}
                if a.chrome_channel:options["channel"]=a.chrome_channel
                b=pw.chromium.launch(**options)
                page=b.new_page(viewport={"width":1536,"height":791},device_scale_factor=2.5)
                errors=[];page.on("pageerror",lambda e:errors.append(str(e)))
                page.on("response",lambda r:errors.append(str(r.status)+" "+r.url) if r.status>=400 and not r.url.endswith("favicon.ico") else None)
                path="/Site/next/?"+query.replace("scene-v2-sharp-gpu-composite","scene-v2-sharp-gpu-composite-lab") if lab else "/Site/test/"
                page.goto(f"http://127.0.0.1:{server.server_port}{path}",wait_until="domcontentloaded",timeout=120000)
                page.wait_for_function("['active','native-fallback'].includes(document.querySelector('#layered-stage')?.dataset.sceneV2)",timeout=120000)
                assert "canvas2d=scene" in page.url and "/Site/next/" in page.url,page.url
                rect=page.locator("#layered-stage").bounding_box();page.mouse.move(rect["x"]+rect["width"]*.5,rect["y"]+rect["height"]*.63)
                page.wait_for_function("!document.querySelector('#layered-player').hidden",timeout=30000)
                state=page.evaluate("""()=>{const s=document.querySelector('#layered-stage');return {revision:document.documentElement.dataset.realmBuild,scene:s.dataset.sceneV2,stats:s.sceneV2Stats().backend,preparedCutouts:globalThis.realmAssetVersions?.['layered/prepared-cutouts/atlas.png']??null}}""")
                assert state["revision"]==info["revision"] and not errors and state["preparedCutouts"],(state,errors)
                if not lab:
                    # Ordinary production route: exercise trusted pond and
                    # pointer behavior without forcing software WebGL.
                    stage=page.locator('#layered-stage').bounding_box()
                    page.mouse.click(stage["x"]+stage["width"]*298/1344,stage["y"]+stage["height"]*574/756)
                    page.wait_for_function("document.querySelector('#layered-stage').dataset.pondFeeding==='true'",timeout=30000)
                    state["pondFeed"]=True
                    assert not errors,errors
                if lab:assert state["scene"]=="active" and state["stats"]=="webgl2",state
                result["samples"].append({"lab":lab,"url":page.url,"state":state,"errors":errors})
                print(result["samples"][-1],flush=True);b.close()
        a.out.parent.mkdir(parents=True,exist_ok=True);a.out.write_text(json.dumps(result,indent=2))
    finally:server.shutdown();server.server_close()
