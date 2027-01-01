"""Bounded actual shader correction verification. Prior full trusted input
evidence run 53152716347 remains unchanged; compact input/hidden are held."""
import json,pathlib,sys,functools,threading
from playwright.sync_api import sync_playwright
from urllib.parse import urlsplit
from world_native_exhaust_private import Server,Handler,need,decode,save,state
def main(stage,out):
    out.mkdir(parents=True,exist_ok=True)
    server=Server(("127.0.0.1",0),functools.partial(Handler,directory=str(stage)))
    threading.Thread(target=server.serve_forever,daemon=True).start()
    url=f"http://127.0.0.1:{server.server_port}"
    r={"priorTrustedDesktopRun":53152716347,"priorCompactActualInputHeldRun":53152263936,"physicalDeviceVerified":False,"performanceMeasured":False,"fullStageStartup":False,"strictPixels":False,"pixels":[]}
    try:
      with sync_playwright() as pw:
        browser=pw.chromium.launch(headless=True,args=["--use-angle=swiftshader","--enable-unsafe-swiftshader"])
        ctx=browser.new_context(viewport={"width":1280,"height":800},device_scale_factor=1)
        ctx.route("**/*",lambda route:route.continue_() if urlsplit(route.request.url).hostname in ("127.0.0.1","localhost") else route.abort())
        page=ctx.new_page();errors=[];page.on("pageerror",lambda e:errors.append(str(e)))
        try:
          page.goto(url+"/test/native-exhaust-private.html?softwareCorrectness=1&trail=1",wait_until="domcontentloaded")
          page.wait_for_function("window.__NATIVE_ERROR||window.__NATIVE_READY",timeout=90000)
          need(not page.evaluate("window.__NATIVE_ERROR??null"),page.evaluate("window.__NATIVE_ERROR??null"))
          r["fullStageStartup"]=state(page)["snapshot"]["status"]=="ready"
          need(r["fullStageStartup"],"Full stage not ready")
          reports=page.evaluate("window.__EXHAUST_PIXEL_TEST()")
          for p in reports:
            for key in ("sourcePNG","gpuPNG"):decode(out,"pixel-"+str(p["scale"])+"-"+key+".png",p.pop(key))
            r["pixels"].append(p)
          r["strictPixels"]=len(reports)==3 and all(p["strict"] and p["changed"]>0 for p in reports)
        except Exception as e:r["error"]=str(e)
        finally:
          r["errors"]=errors
          ctx.close();browser.close()
    finally:
      server.shutdown();server.server_close()
      r["strict"]=r["fullStageStartup"] and r["strictPixels"] and not r.get("errors")
      save(out,"report.json",r);print(json.dumps(r,indent=2))
    if not r["strict"]:raise SystemExit(1)
if __name__=="__main__":main(pathlib.Path(sys.argv[1]).resolve(),pathlib.Path(sys.argv[2]).resolve())
