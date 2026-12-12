"""Verify independent visible-pixel layers against actual source artwork."""
from pathlib import Path
from functools import partial
from http.server import ThreadingHTTPServer, SimpleHTTPRequestHandler
from threading import Thread
from playwright.sync_api import sync_playwright

ROOT = Path(__file__).resolve().parents[1]
server = ThreadingHTTPServer(("127.0.0.1", 0), partial(SimpleHTTPRequestHandler, directory=str(ROOT)))
Thread(target=server.serve_forever, daemon=True).start()
try:
    with sync_playwright() as p:
        browser = p.chromium.launch()
        page = browser.new_page(viewport={"width": 1200, "height": 800})
        errors = []
        page.on("pageerror", lambda err: errors.append(str(err)))
        page.goto(f"http://127.0.0.1:{server.server_port}/art-lab/")
        page.wait_for_function("window.artLab", timeout=30000)
        result = page.evaluate("""() => {
          const lab=artLab, source=lab.source, owner=lab.owners;
          const combined=new Uint8ClampedArray(source.length);
          const populated=new Set(owner);
          for(const id of populated){
            const rgba=lab.rgbaFor(id);
            for(let p=0;p<owner.length;p++){
              let i=p*4;
              if(owner[p]===id) combined.set(rgba.subarray(i,i+4),i);
              else if(rgba[i]||rgba[i+1]||rgba[i+2]||rgba[i+3]) throw Error("leaking layer "+id);
            }
          }
          return {dimensions:lab.dimensions, layers:lab.names.length,
            populated:populated.size, mismatch:lab.mismatch(source,combined),
            directMismatch:lab.mismatch(source,lab.reconstruct())};
        }""")
        print(result)
        assert result["dimensions"] == [1670, 941], result
        assert result["layers"] == 89 and result["populated"] > 70, result
        assert result["mismatch"] == result["directMismatch"] == 0, result
        page.screenshot(path=str(ROOT / "art-composite.png"))
        page.get_by_role("button", name="Isolate object").click()
        page.screenshot(path=str(ROOT / "art-sofa.png"))
        page.get_by_role("button", name="Pixel difference").click()
        assert page.evaluate("""() => {
          const c=document.querySelector("canvas"), d=c.getContext("2d").getImageData(0,0,c.width,c.height).data;
          for(let i=0;i<d.length;i+=4)if(d[i]||d[i+1]||d[i+2]||d[i+3]!==255)return false;
          return true;
        }""")
        page.get_by_role("checkbox", name="Edit ownership").check()
        before = page.evaluate("artLab.owners[10*1670+10]")
        page.locator("canvas").click(position={"x":7,"y":7})
        assert page.evaluate("artLab.mismatch(artLab.source,artLab.reconstruct())") == 0
        page.get_by_role("button",name="Undo stroke").click()
        assert page.evaluate("artLab.owners[10*1670+10]") == before
        assert not errors, errors
        browser.close()
finally:
    server.shutdown()
    server.server_close()
print("Exact artwork layer acceptance passed.")
