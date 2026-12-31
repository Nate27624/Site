"""Actual browser behavior-only expanded source fixture. Strict visual and hardware qualification held."""
import argparse,base64,functools,http.server,json,pathlib,threading,traceback
from playwright.sync_api import sync_playwright
class Handler(http.server.SimpleHTTPRequestHandler):
    protocol_version="HTTP/1.1"
    extensions_map={**http.server.SimpleHTTPRequestHandler.extensions_map,".js":"text/javascript"}
    def log_message(self,*args):pass
class Server(http.server.ThreadingHTTPServer):daemon_threads=True;request_queue_size=64
def need(ok,msg):
    if not ok:raise AssertionError(msg)
def dump(path,x):path.write_text(json.dumps(x,indent=2))
def main(stage,out):
    out.mkdir(parents=True,exist_ok=True)
    server=Server(("127.0.0.1",0),functools.partial(Handler,directory=str(stage)))
    threading.Thread(target=server.serve_forever,daemon=True).start()
    report={"behaviorPass":False,"strictVisualQualified":False,"physicalDeviceVerified":False,"performanceMeasured":False,"actions":[]}
    with sync_playwright() as pw:
      browser=pw.chromium.launch(headless=True,args=["--use-angle=swiftshader","--enable-unsafe-swiftshader"])
      page=browser.new_page(viewport={"width":960,"height":640},device_scale_factor=1)
      errors=[];page.on("pageerror",lambda e:errors.append(str(e)))
      try:
        url=f"http://127.0.0.1:{server.server_port}/test/native-coherent-browser.html"
        page.goto(url+"?coherentFixture=1",wait_until="domcontentloaded")
        page.wait_for_function("window.__MULTI_ERROR || window.__MULTI_READY",timeout=25000)
        need(str(page.evaluate("window.__MULTI_ERROR??''")).startswith("Error: HOLD:"),"Expected unaccelerated normal-route HOLD")
        page.goto(url+"?coherentFixture=1&softwareCorrectness=1",wait_until="domcontentloaded")
        page.wait_for_function("window.__MULTI_ERROR || window.__MULTI_READY",timeout=30000)
        need(page.evaluate("!!window.__MULTI_READY"),page.evaluate("window.__MULTI_ERROR"))
        def state():return page.evaluate("__MULTI.evidence()")
        def advance(n=1):
            page.evaluate(f"__MULTI.tick({n})");need(not page.evaluate("window.__MULTI_ERROR??null"),"runtime error")
        def record(name):
            e=state();dump(out/(name+"-state.json"),e)
            report["actions"].append({"step":name,"hitActions":e["runtime"]["hitActions"],"revision":e["runtime"]["revision"]})
            dump(out/"report.json",report)
            return e
        def click(key):
            e=state();x,y=e["targets"][key];v=e["view"];prior=e["runtime"]["hitActions"]
            page.mouse.click(v["left"]+x*v["unit"],v["top"]+y*v["unit"])
            advance(3)
            e=record(key)
            need(e["runtime"]["hitActions"]==prior+1 and e["runtime"]["queuedInput"]==0,f"{key} source action not accepted once")
            return e
        def capture(name):
            c=page.evaluate("__MULTI.capture()");dump(out/(name+"-capture-state.json"),c["evidence"])
            (out/(name+"-raw.png")).write_bytes(base64.b64decode(c["raw"].split(",",1)[1]))
            try:page.screenshot(path=str(out/(name+"-compositor.png")),timeout=5000,scale="device")
            except Exception as exc:report.setdefault("compositorHolds",[]).append(str(exc)[:500])
            dump(out/"report.json",report)
        e=record("initial");need(e["backend"]["pages"]==2 and e["backend"]["allocatedPixels"]==19831459,"Exact GPU atlas inventory")
        need(len(e["runtime"]["trace"])==45 and e["witness"]["correctnessOnly"],"Exact behavior-only source scope")
        click("pond");advance(15);need(state()["rooms"]["pond"]["state"]["pond"]["feeds"]==1,"Original feed action")
        click("cat-left");advance(15)
        need(state()["rooms"]["player-room"]["state"]["petPose"]["kind"]=="petting","Original cat pose")
        click("mug-left");advance(15)
        need(state()["rooms"]["player-room"]["state"]["sipPose"]["name"]=="left","Original mug pose")
        capture("mug")
        click("journal");advance(5)
        need(state()["rooms"]["library"]["state"]["target"]=="open-journal","Original journal action")
        click("mailbox");advance(4)
        need(state()["rooms"]["player-room"]["state"]["overlay"]=="mailbox","Original mailbox overlay")
        page.keyboard.press("Escape");advance(3)
        e=record("after-close");need(e["rooms"]["player-room"]["state"]["overlay"] is None,"Original modal closure")
        capture("final")
        need(not errors,str(errors));report["behaviorPass"]=True
      except Exception as exc:
        report["failure"]=str(exc);report["traceback"]=traceback.format_exc()
      finally:
        report["pageErrors"]=errors;dump(out/"report.json",report);browser.close()
    server.shutdown()
    if not report["behaviorPass"]:raise SystemExit(1)
if __name__=="__main__":
    p=argparse.ArgumentParser();p.add_argument("stage",type=pathlib.Path);p.add_argument("out",type=pathlib.Path);a=p.parse_args();main(a.stage.resolve(),a.out.resolve())
