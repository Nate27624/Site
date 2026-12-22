"""Boot the allowlisted artifact, not a server of the source checkout."""
from functools import partial
from http.server import SimpleHTTPRequestHandler, ThreadingHTTPServer
from pathlib import Path
from tempfile import TemporaryDirectory
from threading import Thread
import subprocess
import sys
from playwright.sync_api import sync_playwright

root = Path(__file__).resolve().parents[1]
class Quiet(SimpleHTTPRequestHandler):
    def log_message(self,*_):
        pass

with TemporaryDirectory() as temp:
    output = Path(temp)/"site"
    subprocess.run([sys.executable,str(root/"tools/build_site.py"),"--output",str(output)],check=True)
    assert not (output/"assets/reference").exists()
    assert not (output/"tests").exists()
    server=ThreadingHTTPServer(("127.0.0.1",0),partial(Quiet,directory=str(output)))
    Thread(target=server.serve_forever,daemon=True).start()
    try:
        with sync_playwright() as p:
            browser=p.chromium.launch()
            for url in ["?view=full","?scene=legacy","art-lab/kitchen.html"]:
                page=browser.new_page(reduced_motion="reduce",viewport={"width":1344,"height":756})
                errors=[]
                missing=[]
                page.on("pageerror",lambda e:errors.append(str(e)))
                page.on("response",lambda r: missing.append(r.url) if r.status>=400 else None)
                page.goto(f"http://127.0.0.1:{server.server_port}/{url}")
                if url=="?view=full":
                    page.wait_for_function("document.querySelector('#layered-stage')?.dataset.roomPainted==='true'",timeout=90000)
                    page.wait_for_function("!!window.kitchenRig",timeout=60000)
                    page.wait_for_selector("#daily-deep-dive")
                elif url=="?scene=legacy":
                    page.wait_for_function("document.querySelector('#scene')?.dataset.engineLayers==='modular'")
                else:
                    page.wait_for_function("!document.getElementById('pack').disabled")
                assert not errors,(url,errors)
                assert not missing,(url,missing)
                page.close()
            browser.close()
    finally:
        server.shutdown()
        server.server_close()
print("Production artifact: layered scene, preserved legacy route, and kitchen lab booted.")
