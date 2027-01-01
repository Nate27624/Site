"""One bounded real WebGL2 cat row crop; original accepted canonical source only."""
import argparse,hashlib,functools,http.server,json,pathlib,threading,traceback
from playwright.sync_api import sync_playwright
def need(v,m):
    if not v:raise AssertionError(m)
def sha(b):return hashlib.sha256(b).hexdigest()
class Handler(http.server.SimpleHTTPRequestHandler):
    protocol_version="HTTP/1.1"
    def log_message(self,*args):pass
def run(stage,out):
    out.mkdir()
    p=json.loads((stage/"provenance.json").read_text());raw=(stage/"stage.sha256").read_bytes();need(p["parent"]=="161197c4091e46318212a727f627bd27bac1951e" and p["parentTree"]=="22626f777a7c05b45247a3208601bd965e71401b" and p["stagePaths"]==99 and p["stageSHA256"]==sha(raw),"Exact fixture provenance")
    files={}
    for line in raw.decode().splitlines():
        h,n=line.split("  ",1);f=stage/n;need(n.startswith("stage/") and f.is_file() and sha(f.read_bytes())==h,"Stage bytes drift "+n);files[n]=h
    need(len(files)==99 and set(files)=={f.relative_to(stage).as_posix() for f in (stage/"stage").rglob("*") if f.is_file()},"Exact fixture inventory")
    report={"passed":False,"stage":p,"cases":[],"retirement":[],"physicalVerified":False,"legacyCssQualified":False,"fullWorld":False}
    def save():(out/"report.json").write_text(json.dumps(report,indent=2))
    server=http.server.ThreadingHTTPServer(("127.0.0.1",0),functools.partial(Handler,directory=str(stage/"stage")));threading.Thread(target=server.serve_forever,daemon=True).start();origin="http://127.0.0.1:"+str(server.server_port);save()
    try:
        with sync_playwright() as pw:
            browser=pw.chromium.launch(headless=False,args=["--use-angle=swiftshader","--enable-unsafe-swiftshader","--window-size=1380,1024"],ignore_default_args=["--disable-background-timer-throttling","--disable-backgrounding-occluded-windows","--disable-renderer-backgrounding"])
            for reduced in (False,True):
                ctx=browser.new_context(viewport={"width":390,"height":844},device_scale_factor=2,reduced_motion="reduce" if reduced else "no-preference");page=ctx.new_page();errors=[];foreign=[]
                ctx.add_init_script("if(location.protocol==='http:')localStorage.setItem('personalRealm.loungeTvPower','off')")
                page.on("pageerror",lambda e:errors.append(str(e)));page.on("request",lambda r:foreign.append(r.url) if not r.url.startswith(origin) and not r.url.startswith("data:") and not r.url.startswith("blob:") else None)
                page.goto(origin+"/test/cat.html?diagnostic=1&softwareCorrectness=1&arm=cat",wait_until="domcontentloaded")
                page.wait_for_function("window.__NATIVE_READY===true || typeof window.__NATIVE_ERROR==='string'",timeout=45000,polling=100)
                need(page.evaluate("window.__NATIVE_READY===true"),"Actual normal53 cat diagnostic startup "+str(page.evaluate("window.__NATIVE_ERROR")))
                def snap():return page.evaluate("window.__PRIVATE_DIAG.snapshot()")
                def step(n):return page.evaluate("(n)=>window.__PRIVATE_DIAG.step(n)",n)
                def move(key):
                    q=snap();x,y=page.evaluate("(k)=>window.__PRIVATE_DIAG.targets()[k]",key);v=q["view"];page.mouse.move(v["left"]+x*v["unit"],v["top"]+y*v["unit"])
                def probe(label):
                    q=snap();b=q["backend"];need(q["runtime"]["status"]=="ready" and b["uploads"]==55 and b["pages"]==2 and b["allocatedPixels"]==17777160 and b["persistentScreens"]["textureCount"]==1 and b["typedGestures"]["targetCount"]<=2 and q["witness"]["correctnessOnly"],"Exact accepted original scope")
                    row=page.evaluate("window.__PRIVATE_DIAG.probe()");row["label"]=label;row["actualPose"]=q["pose"];report["cases"].append(row);save();print(json.dumps(row),flush=True)
                    need(row["passed"],"Semantic real GL/paint/sample RED "+label)
                    need(not errors and not foreign,"Unexpected page error/foreign request")
                if reduced:
                    probe("reduced-still")
                else:
                    move("cat-leave");step(5);probe("active-idle")
                    step(10);probe("active-changed")
                    move("cat");page.mouse.down();page.mouse.up();step(5)
                    for _ in range(30):
                        q=snap();last=q["backend"]["persistentScreens"]["catSourceDiagnostic"]["last"]
                        if last["state"]["petting"]:break
                        step(4)
                    need(last["state"]["petting"],"No genuine source cat pet pose");probe("active-pet")
                    need(any(x["oldOnly"]>0 for x in report["cases"]),"No stale prior-row witness")
                retired=page.evaluate("window.__PRIVATE_DIAG.retire()");report["retirement"].append(retired);save();need(not retired["live"],"Original scratch retirement leak")
                ctx.close()
            browser.close();report["passed"]=True;save()
    except BaseException:
        report["error"]=traceback.format_exc();save();raise
    finally:server.shutdown()
if __name__=="__main__":
    p=argparse.ArgumentParser();p.add_argument("--stage",type=pathlib.Path,required=True);p.add_argument("--out",type=pathlib.Path,required=True);a=p.parse_args();run(a.stage,a.out)
