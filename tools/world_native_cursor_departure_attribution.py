"""One narrow attribution run on the previously published private cursor CI artifact.
No source modifications, no production route, no performance qualification.
"""
import pathlib,hashlib,json,http.server,functools,threading
from playwright.sync_api import sync_playwright
P=pathlib.Path
def need(x,m):
    if not x:raise AssertionError(m)
def run(stage,out):
    out.mkdir();p=json.loads((stage/"provenance.json").read_text())["fixed"];need(p["source"]=="8d4aaace9ad5e942e6184c82d8cc1d17e7b1dbe2","Exact original failed fixture")
    need({q.relative_to(stage/"fixed").as_posix():hashlib.sha256(q.read_bytes()).hexdigest() for q in (stage/"fixed").rglob("*") if q.is_file()}==p["files"],"Exact previous arm")
    server=http.server.ThreadingHTTPServer(("127.0.0.1",0),functools.partial(http.server.SimpleHTTPRequestHandler,directory=str(stage)));threading.Thread(target=server.serve_forever,daemon=True).start()
    rows=[];result={"source":p["source"],"rows":rows,"softwareOnly":True}
    def save():(out/"report.json").write_text(json.dumps(result,indent=2))
    try:
        with sync_playwright() as pw:
            browser=pw.chromium.launch(headless=True,args=["--use-angle=swiftshader","--enable-unsafe-swiftshader"])
            page=browser.new_page(viewport={"width":960,"height":640},device_scale_factor=1)
            page.add_init_script("if(location.protocol==='http:')localStorage.setItem('personalRealm.loungeTvPower','off')")
            page.goto(f"http://127.0.0.1:{server.server_port}/fixed/test/cursor.html",wait_until="domcontentloaded")
            page.wait_for_function("window.__NATIVE_READY||window.__NATIVE_ERROR",timeout=45000)
            need(page.evaluate("window.__NATIVE_READY===true"),"Exact failed fixture boot")
            def snap():return page.evaluate("window.__CURSOR_WITNESS()")
            def observe(label):
                q=snap();r=q["runtime"];row={"label":label,"status":r["status"],"failure":r["failure"],"frame":q["frame"],"pageError":page.evaluate("window.__NATIVE_ERROR??null")};rows.append(row);save();print(json.dumps(row),flush=True);return r["status"]=="ready"
            for point in [[355,304],[335,394],[335,419],[375,419],[615,419],[505,435],[645,444],[1001,394],[365,245],[655,241],[200,575],[140,480],[908,650],[1015,623],[-8,110]]:
                q=snap();v=q["view"];page.mouse.move(v["left"]+point[0]*v["unit"],v["top"]+point[1]*v["unit"])
                page.wait_for_function("([n,p])=>{const q=window.__CURSOR_WITNESS();return q.runtime.status!=='ready'||q.runtime.submitted>n&&q.frame.player&&Math.hypot(q.frame.player[0]-p[0],q.frame.player[1]-p[1])<3}",arg=[q["runtime"]["submitted"],point],timeout=6000)
                page.wait_for_timeout(70)
                if not observe("same pre-seat path"):break
            if snap()["runtime"]["status"]=="ready":
                q=snap();p=q["targets"]["sofa"];v=q["view"];page.mouse.move(v["left"]+p[0]*v["unit"],v["top"]+p[1]*v["unit"])
                page.wait_for_timeout(80);page.mouse.click(v["left"]+p[0]*v["unit"],v["top"]+p[1]*v["unit"])
                page.wait_for_function("window.__CURSOR_WITNESS().frame.pet!==null||window.__CURSOR_WITNESS().runtime.status!=='ready'",timeout=7000)
                page.wait_for_timeout(150)
                if observe("original sofa landing"):
                    page.mouse.move(v["left"]+335*v["unit"],v["top"]+280*v["unit"])
                    page.wait_for_timeout(1000);observe("original departure")
            error=snap()["runtime"]["failure"];result["failure"]=error;result["timeOnly"]=bool(error and any(s in error for s in ("total gesture write CPU budget exceeded","CPU local paint budget exceeded","upload/total CPU budget exceeded")));result["reproduced"]=bool(error);save()
            print(json.dumps({"failure":error,"timeOnly":result["timeOnly"],"reproduced":result["reproduced"]}),flush=True)
            browser.close()
    finally:server.shutdown();save()
if __name__=="__main__":
    import sys
    run(P(sys.argv[1]),P(sys.argv[2]))
