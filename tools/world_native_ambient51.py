"""One bounded actual 51-slot desktop-normal browser fixture; software correctness only."""
import argparse,base64,functools,http.server,json,pathlib,threading,traceback
from PIL import Image,ImageChops
from playwright.sync_api import sync_playwright
class Handler(http.server.SimpleHTTPRequestHandler):
    protocol_version="HTTP/1.1"
    extensions_map={**http.server.SimpleHTTPRequestHandler.extensions_map,".js":"text/javascript"}
    def log_message(self,*args):pass
class Server(http.server.ThreadingHTTPServer):daemon_threads=True;request_queue_size=64
def need(ok,msg):
    if not ok:raise AssertionError(msg)
def dump(path,x):path.write_text(json.dumps(x,indent=2))
def witness(e):
    r=e["runtime"];b=e["backend"]
    return {"revision":r["revision"],"hitActions":r["hitActions"],"queuedInput":r["queuedInput"],"rejectedInput":r["rejectedInput"],"frames":b["frames"],"calls":b["calls"],"lastRuns":b["lastRuns"],"uploads":b["uploads"],"uploadedPixels":b["uploadedPixels"],"allocatedPixels":b["allocatedPixels"],"pages":b["pages"]}
def save_png(path,data):path.write_bytes(base64.b64decode(data.split(",",1)[1]))
def metrics(a,b):
    a,b=(Image.open(p).convert("RGBA") for p in [a,b]);need(a.size==b.size,"Size mismatch")
    r,g,bl,al=ImageChops.difference(a,b).split();rgb=ImageChops.lighter(ImageChops.lighter(r,g),bl);h=rgb.histogram();ah=al.histogram()
    return {"peak":max(i for i,n in enumerate(h) if n),"over5":sum(h[6:]),"changed":sum(h[1:]),"alphaChanged":sum(ah[1:]),"pixelCount":a.width*a.height}
def main(stage,out):
    out.mkdir(parents=True,exist_ok=True)
    server=Server(("127.0.0.1",0),functools.partial(Handler,directory=str(stage)));threading.Thread(target=server.serve_forever,daemon=True).start()
    report={"behaviorPass":False,"strictOriginalVisualQualified":False,"physicalDeviceVerified":False,"performanceMeasured":False,"fullWorld":False,"actions":[],"captures":[]}
    with sync_playwright() as pw:
      browser=pw.chromium.launch(headless=True,args=["--use-angle=swiftshader","--enable-unsafe-swiftshader"])
      try:
        url=f"http://127.0.0.1:{server.server_port}/test/native-ambient51.html?ambient51=1"
        page=browser.new_page(viewport={"width":960,"height":640},device_scale_factor=1,reduced_motion="no-preference")
        page.goto(url,wait_until="domcontentloaded");page.wait_for_function("window.__MULTI_ERROR || window.__MULTI_READY",timeout=25000)
        report["strictPreflight"]=page.evaluate("window.__MULTI_ERROR??''");dump(out/"report.json",report)
        need(report["strictPreflight"].startswith("Error: HOLD:"),"Expected unaccelerated normal-route HOLD");page.close()
        errors=[];page=browser.new_page(viewport={"width":960,"height":640},device_scale_factor=1,reduced_motion="no-preference")
        page.on("pageerror",lambda e:errors.append(str(e)))
        page.goto(url+"&softwareCorrectness=1",wait_until="domcontentloaded")
        page.wait_for_function("window.__MULTI_ERROR || window.__MULTI_READY",timeout=30000)
        need(page.evaluate("!!window.__MULTI_READY"),page.evaluate("window.__MULTI_ERROR"))
        def state():return page.evaluate("__MULTI.evidence()")
        def step(n=1):
            page.evaluate(f"__MULTI.tick({n})");need(not page.evaluate("window.__MULTI_ERROR??null"),"runtime error")
        def save(name,e):
            dump(out/(name+"-state.json"),e);return witness(e)
        def click(key):
            e=state();x,y=e["targets"][key];v=e["view"];prior=e["runtime"]["hitActions"]
            page.mouse.click(v["left"]+x*v["unit"],v["top"]+y*v["unit"]);step(3)
            e=state();report["actions"].append({"step":key,**save(key,e)});dump(out/"report.json",report)
            need(e["runtime"]["hitActions"]==prior+1 and e["runtime"]["queuedInput"]==0 and e["runtime"]["rejectedInput"]==0,f"{key} not accepted once")
            return e
        def capture(name):
            c=page.evaluate("__MULTI.capture()");e=c["evidence"];w=save(name+"-capture",e)
            save_png(out/(name+"-raw.png"),c["raw"])
            save_png(out/(name+"-original-isolated.png"),c["reference"]["png"])
            row={"step":name,**w,"referenceRevision":c["reference"]["revision"],"referenceTime":c["reference"]["time"],"referenceScope":c["reference"]["scope"]}
            report["captures"].append(row);dump(out/"report.json",report)
            need(c["reference"]["revision"]==e["rooms"]["original-ambient"]["clock"]["revision"]==w["revision"],"Reference not same source revision")
            page.evaluate("document.querySelector('aside').style.visibility='hidden'")
            try:
                page.screenshot(path=str(out/(name+"-compositor.png")),timeout=5000,scale="device")
                row["rawVsCompositor"]=metrics(out/(name+"-raw.png"),out/(name+"-compositor.png"))
            except Exception as exc:row["compositorHold"]=str(exc)[:500]
            finally:page.evaluate("document.querySelector('aside').style.visibility=''")
            dump(out/"report.json",report)
        e=state();report["initial"]=save("initial",e);dump(out/"report.json",report)
        need(e["denseAtlas"] and e["witness"]["correctnessOnly"],"Correctness-only dense mode")
        need(len(e["runtime"]["trace"])==51 and e["backend"]["pages"]==2 and e["backend"]["allocatedPixels"]==17777160,"Exact source atlas inventory")
        need(e["backend"]["uploads"]==54 and e["backend"]["uploadedPixels"]==16476022,"54 immutable source textures")
        need(e["rooms"]["original-ambient"]["state"]["tree"]["policy"]=="c75" and not e["rooms"]["original-ambient"]["state"]["reduced"],"Original normal source state")
        capture("initial")
        e=click("lamp");need(e["rooms"]["original-ambient"]["state"]["lights"]==1,"Original lantern activation")
        capture("lit")
        e=click("blossom");need(e["rooms"]["original-ambient"]["state"]["scatters"]==1 and e["rooms"]["original-ambient"]["state"]["tree"]["serial"]==1,"Original blossom scatter")
        step(8);capture("scatter")
        click("mug-left");step(15);need(state()["rooms"]["player-room"]["state"]["sipPose"]["name"]=="left","Original shared mug")
        capture("mug")
        e=state();report["final"]=save("final",e);report["pageErrors"]=errors
        need(e["backend"]["uploads"]==54 and e["backend"]["allocatedPixels"]==17777160 and e["backend"]["pages"]==2,"Immutable atlas changed")
        need(e["runtime"]["hitActions"]==3 and e["runtime"]["queuedInput"]==0 and e["runtime"]["rejectedInput"]==0 and not errors,"Shared action/error count")
        report["behaviorPass"]=True
      except Exception as exc: report["failure"]=str(exc);report["traceback"]=traceback.format_exc()
      finally:dump(out/"report.json",report);browser.close()
    server.shutdown()
    if not report["behaviorPass"]:raise SystemExit(1)
if __name__=="__main__":
    p=argparse.ArgumentParser();p.add_argument("stage",type=pathlib.Path);p.add_argument("out",type=pathlib.Path);a=p.parse_args();main(a.stage.resolve(),a.out.resolve())
