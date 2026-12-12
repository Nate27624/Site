"""Actual-art regression for the opt-in authored lounge preview."""
from pathlib import Path
from functools import partial
from http.server import ThreadingHTTPServer, SimpleHTTPRequestHandler
from threading import Thread
from playwright.sync_api import sync_playwright

ROOT = Path(__file__).resolve().parents[1]
server = ThreadingHTTPServer(("127.0.0.1", 0), partial(SimpleHTTPRequestHandler, directory=str(ROOT)))
Thread(target=server.serve_forever, daemon=True).start()
url = f"http://127.0.0.1:{server.server_port}/art-lab/parallel.html?lounge=1&mode=original&actors=0"
try:
    with sync_playwright() as p:
        browser = p.chromium.launch()
        page = browser.new_page(viewport={"width": 1440, "height": 1000}, reduced_motion="reduce")
        errors = []
        page.on("pageerror", lambda e: errors.append(str(e)))
        page.goto(url)
        page.wait_for_function("!document.querySelector('#authoredLounge').disabled", timeout=30000)
        for id in ["treeToggle", "millToggle", "plantToggle", "orreryToggle"]:
            page.locator("#"+id).uncheck()
        page.evaluate("""() => {
            const c=document.querySelector('#scene');
            window.loungeOriginal=c.getContext('2d').getImageData(0,0,c.width,c.height).data;
            window.loungeDelta=()=>{
                const d=c.getContext('2d').getImageData(0,0,c.width,c.height).data;
                let changed=0,outside=0;
                for(let k=0;k<d.length;k+=4){
                    if(d[k]===loungeOriginal[k]&&d[k+1]===loungeOriginal[k+1]&&d[k+2]===loungeOriginal[k+2]&&d[k+3]===loungeOriginal[k+3])continue;
                    changed++;
                    const x=(k/4)%c.width,y=Math.floor(k/4/c.width);
                    if(x<320||x>=900||y<360||y>=670)outside++;
                }
                return {changed,outside};
            };
        }""")
        assert page.evaluate("loungeDelta().changed") == 0
        page.locator("#mode").select_option("clean")
        page.wait_for_function("loungeDelta().changed > 10000")
        clean = page.evaluate("loungeDelta()")
        assert clean["outside"] == 0, clean
        page.evaluate("""() => {
            const c=document.querySelector('#scene');
            window.loungeClean=c.getContext('2d').getImageData(0,0,c.width,c.height).data;
        }""")
        page.locator("#scene").screenshot(path=str(ROOT/"art-authored-lounge-clean.png"))
        page.locator("#mode").select_option("replacement")
        page.wait_for_function("""() => {
            const c=document.querySelector('#scene'),d=c.getContext('2d').getImageData(0,0,c.width,c.height).data;
            return d.some((v,i)=>v!==loungeClean[i]);
        }""")
        replacement = page.evaluate("loungeDelta()")
        assert replacement["changed"] > 10000 and replacement["outside"] == 0, replacement
        page.locator("#scene").screenshot(path=str(ROOT/"art-authored-lounge-replacement.png"))
        page.locator("#authoredLounge").uncheck()
        page.wait_for_function("loungeDelta().changed===0")
        assert not errors, errors
        failed=browser.new_page(reduced_motion="reduce")
        failed.route("**/authored-v1/sofa.svg", lambda route: route.abort())
        failed.goto(url)
        failed.wait_for_function("document.querySelector('#loungeStatus').textContent.includes('Replacement unavailable')")
        assert failed.locator("#authoredLounge").is_disabled()
        browser.close()
        print("Lounge original / clean / replacement and missing asset fallback:", clean, replacement)
finally:
    server.shutdown()
    server.server_close()
