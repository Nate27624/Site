"""Boot the allowlisted artifact, not a server of the source checkout."""
from functools import partial
from http.server import SimpleHTTPRequestHandler, ThreadingHTTPServer
from pathlib import Path
from tempfile import TemporaryDirectory
from threading import Thread
import json
import os
import hashlib
from urllib.parse import urlparse,parse_qs
import subprocess
import sys
from playwright.sync_api import sync_playwright
from PIL import Image

root = Path(__file__).resolve().parents[1]
class Quiet(SimpleHTTPRequestHandler):
    def log_message(self,*_):
        pass

with TemporaryDirectory() as temp:
    supplied=os.environ.get("REALM_BUILD_DIR")
    output = Path(supplied).resolve() if supplied else Path(temp)/"site"
    if not supplied:
        subprocess.run([sys.executable,str(root/"tools/build_site.py"),"--output",str(output)],check=True)
    assert (output/".realm-build").is_file(),"Expected a staged Realm build"
    assert not (output/"assets/reference").exists()
    assert not (output/"tests").exists()
    info=json.loads((output/"build-info.json").read_text())
    html=(output/"index.html").read_text()
    assert html.rstrip().endswith("</body></html>"),"Runtime scripts/styles must be inside the document"
    allowed=set(json.loads((root/"tools/runtime-files.json").read_text()))
    allowed.update((".nojekyll",".realm-build","build-info.json","asset-versions.json","asset-alpha-bounds.json",info["main"],info["style"]))
    actual={p.relative_to(output).as_posix() for p in output.rglob("*") if p.is_file()}
    assert actual==allowed,({"unexpected":sorted(actual-allowed),"missing":sorted(allowed-actual)})
    hashes=json.loads((output/"asset-versions.json").read_text())
    assert all(hashlib.sha256((root/"assets"/name).read_bytes()).hexdigest()[:12]==value for name,value in hashes.items())
    alpha_bounds=json.loads((output/"asset-alpha-bounds.json").read_text())
    assert "layered/observatory-dome.webp" in alpha_bounds and "realmAssetAlphaBounds" in html
    for name,(w,h,l,t,r,b) in alpha_bounds.items():
        assert name in hashes
        with Image.open(output/"assets"/name) as im:
            assert im.size==(w,h) and not im.is_animated
            al,at,ar,ab=im.convert("RGBA").getchannel("A").getbbox()
            assert [l,t,r,b]==[max(0,al-2),max(0,at-2),min(w,ar+2),min(h,ab+2)]
    assert (output/info["main"]).is_file() and (output/info["style"]).is_file()
    assert info["main"] in html and info["style"] in html
    assert 'src/app/main.js?v=' not in html
    assert html.count('rel="stylesheet"')==1
    server=ThreadingHTTPServer(("127.0.0.1",0),partial(Quiet,directory=str(output)))
    Thread(target=server.serve_forever,daemon=True).start()
    try:
        with sync_playwright() as p:
            browser=p.chromium.launch()
            for url in ["?view=full","?view=full&render=light","?view=full&render=light&perf=native","?view=full&render=light&canvas2d=cpu","?view=full&render=light&batch=gpu-screen","?view=full&surface=image","?view=full&preload=accent","?view=full&kitchen=owner&preload=art","?view=full&kitchen=prepared&furniture=baked&prime=adaptive","?scene=legacy","art-lab/kitchen.html"]:
                page=browser.new_page(reduced_motion="reduce",viewport={"width":1344,"height":756})
                errors=[]
                missing=[]
                requested=[]
                page.on("request",lambda req:requested.append(req.url))
                page.on("pageerror",lambda e:errors.append(str(e)))
                page.on("response",lambda r: missing.append(r.url) if r.status>=400 else None)
                page.goto(f"http://127.0.0.1:{server.server_port}/{url}")
                if url.startswith("?view=full"):
                    page.wait_for_function("document.querySelector('#layered-stage')?.dataset.scenePainted==='true'",timeout=120000)
                    page.wait_for_function("!!window.kitchenRig",timeout=60000)
                    page.wait_for_selector("#daily-deep-dive")
                    page.wait_for_function("!!document.querySelector('#arched-kitchen [data-kitchen-part=gateway-stonework]')",timeout=90000)
                    preparation=page.locator("#layered-stage").get_attribute("data-kitchen-preparation")
                    compact_default="render=light" in url and "perf=native" not in url
                    expected="baked-owner" if "kitchen=owner" in url else "prepared-atlas" if "kitchen=prepared" in url or compact_default else "native"
                    assert preparation==expected,(url,preparation,expected)
                    assert page.evaluate("globalThis.realmMeasurement===undefined")
                    stage=page.locator('#layered-stage')
                    assert stage.get_attribute('data-surface-presentation')=='native'
                    retired=stage.get_attribute('data-retired-presentation')
                    expected_retired='batch=gpu-screen' if 'batch=gpu-screen' in url else 'surface=image' if 'surface=image' in url else None
                    assert retired==expected_retired,(url,retired)
                    if retired:
                        assert stage.get_attribute('data-live-batch-members') is None
                        assert stage.get_attribute('data-static-snapshots') is None

                    if "canvas2d=cpu" in url:
                        stats=page.evaluate("document.querySelector('#layered-stage').canvasContextStats()")
                        assert stats['mode']=='cpu' and stats['total']==stats['actual']==stats['requested'] and stats['total']>100,stats
                    assert any(info["main"] in request for request in requested)
                    assert any(info["style"] in request for request in requested)
                    assert not any("/src/engine/render/layered-editor.js" in request for request in requested),requested
                    for name in ("layered/raw.webp","layered/realm-concept.webp","layered/accent-atlas.webp","layered/portal-kitchen.svg"):
                        urls={req for req in requested if urlparse(req).path.endswith("/assets/"+name)}
                        assert len(urls)==1,(name,urls)
                        assert parse_qs(urlparse(next(iter(urls))).query).get("v")==[hashes[name]],(name,urls)
                    # Deterministic waterfall ribbon PNGs are fetched once
                    # in the normal startup path; perf=native is the explicit
                    # diagnostic baseline retaining original procedural work.
                    page.wait_for_function("document.querySelector('#layered-water-flow')?.dataset.ready==='true'",timeout=30000)
                    for name in ("layered/prepared-waterfall/waterfall-veil.png","layered/prepared-waterfall/waterfall-streaks.png"):
                        urls={req for req in requested if urlparse(req).path.endswith("/assets/"+name)}
                        if "perf=native" in url:
                            assert not urls,(url,name,urls)
                        else:
                            assert len(urls)==1 and parse_qs(urlparse(next(iter(urls))).query).get("v")==[hashes[name]],(url,name,urls)
                    assert page.locator("#layered-water-flow").get_attribute("data-ribbon-preparation")==("native" if "perf=native" in url else "prepared-png")
                    if expected=="prepared-atlas":
                        page.wait_for_function("document.querySelector('#layered-stage').dataset.furnitureReady==='true'",timeout=90000)
                        assert any(req.endswith("kitchen-rig-atlas.png?v="+hashes["layered/kitchen-rig-atlas.png"]) for req in requested)
                        assert page.locator("#layered-stage").get_attribute("data-furniture-encoding")=="baked"
                    if "perf=native" in url:
                        assert page.locator("#layered-stage").get_attribute("data-furniture-encoding")=="native"
                        assert not any("kitchen-rig-atlas.png" in req or "prepared-furniture/" in req for req in requested),requested
                    if "preload=accent" in url:
                        links=page.locator("link[rel=preload][as=image]")
                        assert links.count()==1
                        assert links.first.get_attribute("href")=="assets/layered/accent-atlas.webp?v="+hashes["layered/accent-atlas.webp"]
                    if "kitchen=owner" in url:
                        assert page.locator("link[rel=preload][as=image]").count()==4
                        assert any(req.endswith("kitchen-rig-owner.png?v="+hashes["layered/kitchen-rig-owner.png"]) for req in requested)
                elif url=="?scene=legacy":
                    page.wait_for_function("document.querySelector('#scene')?.dataset.engineLayers==='modular'")
                else:
                    page.wait_for_function("!document.getElementById('pack').disabled")
                assert not errors,(url,errors)
                assert not missing,(url,missing)
                page.close()
            # /try/ was explicitly restored to native quality after the
            # low-resolution 2D experiment. Protect the actual short route
            # rather than enforcing a retired batch query. The explicit
            # retained GPU viewport tests separately verify context loss.
            page=browser.new_page(viewport={"width":1536,"height":791},device_scale_factor=2.5)
            errors=[];missing=[]
            page.on("pageerror",lambda e:errors.append(str(e)))
            page.on("response",lambda r:missing.append(r.url) if r.status>=400 else None)
            page.goto(f"http://127.0.0.1:{server.server_port}/try/")
            page.wait_for_function("document.querySelector('#layered-stage')?.dataset.scenePainted==='true'",timeout=120000)
            params=parse_qs(urlparse(page.url).query)
            assert params.get("view")==["full"] and "batch" not in params,page.url
            assert page.locator("#layered-stage").get_attribute("data-surface-presentation")=="native"
            assert page.locator("#realm-v2-scene").count()==0
            for width,height in [(1536,791),(1920,540),(390,844),(1344,756)]:
                page.set_viewport_size({"width":width,"height":height})
                page.wait_for_function("""() => {
                    const sky=document.querySelector('#layered-sky')?.getBoundingClientRect(),
                        s=document.querySelector('#layered-stage')?.getBoundingClientRect();
                    if(!sky||!s)return false;
                    const near=(a,b)=>Math.abs(a-b)<1;
                    return near(sky.left,0)&&near(sky.top,0)&&near(sky.right,innerWidth)&&near(sky.bottom,innerHeight)
                      &&s.left>=-1&&s.top>=-1&&s.right<=innerWidth+1&&s.bottom<=innerHeight+1
                      &&document.documentElement.scrollWidth===innerWidth&&document.documentElement.scrollHeight===innerHeight;
                }""",timeout=60000)
            stage=page.locator("#layered-stage").bounding_box()
            page.mouse.move(stage["x"]+.5*stage["width"],stage["y"]+.55*stage["height"])
            page.wait_for_function("!document.querySelector('#layered-player').hidden")
            trigger=page.locator("#daily-deep-dive").locator(".trigger")
            trigger.hover()
            page.wait_for_function("document.querySelector('#daily-deep-dive').shadowRoot.querySelector('dialog').open",timeout=10000)
            page.mouse.move(stage["x"]+.8*stage["width"],stage["y"]+.72*stage["height"])
            page.wait_for_function("!document.querySelector('#daily-deep-dive').shadowRoot.querySelector('dialog').open",timeout=10000)
            # This alias must never switch to the retired low-res batch.
            assert page.locator("[data-scene-v2-source]").count()==0
            assert page.locator("#realm-v2-scene").count()==0
            assert not errors,errors
            assert not missing,missing
            page.close()
            browser.close()
    finally:
        server.shutdown()
        server.server_close()
print("Production artifact: layered scene, preserved legacy route, and kitchen lab booted.")
