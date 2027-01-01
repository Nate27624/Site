"""Private isolated SwiftShader correctness only; no performance claim."""
import json, pathlib, subprocess, time
from playwright.sync_api import sync_playwright
out=pathlib.Path("_frog_literal");out.mkdir(exist_ok=True)
server=subprocess.Popen(["python","-m","http.server","8765","--bind","127.0.0.1"],stdout=subprocess.DEVNULL,stderr=subprocess.DEVNULL)
try:
    time.sleep(.5)
    with sync_playwright() as p:
        browser=p.chromium.launch(headless=True,args=["--use-angle=swiftshader","--enable-unsafe-swiftshader","--disable-gpu-sandbox"])
        page=browser.new_page()
        errors=[]
        page.on("pageerror",lambda error:errors.append(str(error)))
        page.goto("http://127.0.0.1:8765/labs/world/native-frog-literal-diagnostic.html")
        page.wait_for_function("window.frogDiagnostic?.done === true",timeout=90000)
        result=page.evaluate("window.frogDiagnostic")
        result["pageErrors"]=errors
        (out/"result.json").write_text(json.dumps(result,indent=2))
        browser.close()
    if "error" in result:
        print(json.dumps(result))
        raise SystemExit(2)
    r=result["result"]
    print(json.dumps({"strict":r["strict"],"renderers":r["renderers"],"softwareOnly":r["softwareOnly"],"reports":[{"measurement":x["measurement"],"withOriginalRock":x["withOriginalRock"],"baselineChanged":x["baseline"]["changed"],"maxDifference":max(f["max"] for f in x["frames"]),"maxChanged":max(f["changed"] for f in x["frames"]),"opaque":sum(f["opaque"] for f in x["frames"]),"nonopaque":sum(f["nonopaque"] for f in x["frames"]),"outsideA":sum(f["outsideA"] for f in x["frames"]),"outsideC":sum(f["outsideC"] for f in x["frames"])} for x in r["reports"]]}))
    raise SystemExit(0 if r["strict"] and not errors else 1)
finally:
    server.terminate()
    server.wait()
