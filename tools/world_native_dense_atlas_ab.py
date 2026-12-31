"""Matched actual native baseline/dense atlas A/B, software correctness only; never original visual parity or FPS."""
import argparse,base64,functools,http.server,io,json,pathlib,threading,traceback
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
def metrics(a,b):
    a,b=(Image.open(p).convert("RGBA") for p in [a,b]);need(a.size==b.size,"Size mismatch")
    r,g,bl,al=ImageChops.difference(a,b).split();rgb=ImageChops.lighter(ImageChops.lighter(r,g),bl);h=rgb.histogram();ah=al.histogram()
    return {"peak":max(i for i,n in enumerate(h) if n),"over5":sum(h[6:]),"changed":sum(h[1:]),"alphaChanged":sum(ah[1:]),"pixelCount":a.width*a.height}
def witness(e):
    r=e["runtime"];b=e["backend"]
    return {"revision":r["revision"],"hitActions":r["hitActions"],"queuedInput":r["queuedInput"],"rejectedInput":r["rejectedInput"],"frames":b["frames"],"calls":b["calls"],"lastRuns":b["lastRuns"],"uploads":b["uploads"],"uploadedPixels":b["uploadedPixels"],"allocatedPixels":b["allocatedPixels"],"pages":b["pages"]}
def main(stage,out):
    out.mkdir(parents=True,exist_ok=True)
    server=Server(("127.0.0.1",0),functools.partial(Handler,directory=str(stage)));threading.Thread(target=server.serve_forever,daemon=True).start()
    report={"behaviorPass":False,"matchedSource":False,"atlasVisualPass":False,"strictOriginalVisualQualified":False,"physicalDeviceVerified":False,"performanceMeasured":False,"cohorts":{}}
    with sync_playwright() as pw:
      browser=pw.chromium.launch(headless=True,args=["--use-angle=swiftshader","--enable-unsafe-swiftshader"])
      try:
        url=f"http://127.0.0.1:{server.server_port}/test/native-dense-atlas-ab.html?atlasAB=1"
        p=browser.new_page(viewport={"width":960,"height":640},device_scale_factor=1)
        p.goto(url,wait_until="domcontentloaded");p.wait_for_function("window.__MULTI_ERROR || window.__MULTI_READY",timeout=25000)
        need(str(p.evaluate("window.__MULTI_ERROR??''")).startswith("Error: HOLD:"),"Expected unaccelerated normal-route HOLD");p.close()
        for dense in [False,True]:
          mode="dense" if dense else "baseline";folder=out/mode;folder.mkdir()
          q=report["cohorts"][mode]={"actions":[],"captures":[]};errors=[]
          page=browser.new_page(viewport={"width":960,"height":640},device_scale_factor=1)
          page.on("pageerror",lambda e:errors.append(str(e)))
          page.goto(url+"&softwareCorrectness=1"+("&denseAtlas=1" if dense else ""),wait_until="domcontentloaded")
          page.wait_for_function("window.__MULTI_ERROR || window.__MULTI_READY",timeout=30000)
          need(page.evaluate("!!window.__MULTI_READY"),page.evaluate("window.__MULTI_ERROR"))
          def state():return page.evaluate("__MULTI.evidence()")
          def step(n=1):
              page.evaluate(f"__MULTI.tick({n})");need(not page.evaluate("window.__MULTI_ERROR??null"),"runtime error")
          def save(name,e):
              dump(folder/(name+"-state.json"),e);return witness(e)
          def click(key):
              e=state();x,y=e["targets"][key];v=e["view"];prior=e["runtime"]["hitActions"]
              page.mouse.click(v["left"]+x*v["unit"],v["top"]+y*v["unit"]);step(3)
              e=state();q["actions"].append({"step":key,**save(key,e)});dump(out/"report.json",report)
              need(e["runtime"]["hitActions"]==prior+1 and e["runtime"]["queuedInput"]==0,f"{mode}: {key} not accepted once")
              return e
          def capture(name):
              c=page.evaluate("__MULTI.capture()");e=c["evidence"];w=save(name+"-capture",e)
              (folder/(name+"-raw.png")).write_bytes(base64.b64decode(c["raw"].split(",",1)[1]))
              q["captures"].append({"step":name,**w});dump(out/"report.json",report)
              page.evaluate("document.querySelector('aside').style.visibility='hidden'")
              try:page.screenshot(path=str(folder/(name+"-compositor.png")),timeout=5000,scale="device")
              except Exception as exc:q.setdefault("compositorHolds",[]).append(str(exc)[:500])
              finally:page.evaluate("document.querySelector('aside').style.visibility=''")
              dump(out/"report.json",report)
          e=state();q["initial"]=save("initial",e)
          need(e["denseAtlas"]==dense and e["witness"]["correctnessOnly"],"Correctness-only atlas mode")
          need(len(e["runtime"]["trace"])==48 and e["backend"]["pages"]==2 and e["backend"]["allocatedPixels"]==(17122030 if dense else 19935955),"Exact source atlas inventory")
          need(e["backend"]["uploads"]==53,"53 source textures")
          click("scope");step(12);need(state()["rooms"]["exterior-orrery"]["state"]["lastTarget"]=="brass-scope","Original telescope action");capture("scope")
          click("city");step(12);need(state()["rooms"]["exterior-orrery"]["state"]["lastTarget"]=="sky-city","Original city action");capture("city")
          click("pond");step(15);need(state()["rooms"]["pond"]["state"]["pond"]["feeds"]==1,"Original feed")
          click("mug-left");step(15);need(state()["rooms"]["player-room"]["state"]["sipPose"]["name"]=="left","Original mug");capture("mug")
          e=state();q["final"]=save("final",e);q["pageErrors"]=errors;need(not errors,str(errors));page.close()
          dump(out/"report.json",report)
        report["behaviorPass"]=True
        old=report["cohorts"]["baseline"];new=report["cohorts"]["dense"]
        def read(mode,name):return json.loads((out/mode/(name+"-state.json")).read_text())
        # Compare all shared room and exact per-source-revision state/command streams,
        # not frame backend metrics, which are expected to differ by texture layout.
        for name in ["initial","scope","scope-capture","city","city-capture","pond","mug-left","mug-capture","final"]:
            a,b=read("baseline",name),read("dense",name)
            need(a["rooms"]==b["rooms"] and a["runtime"]["revision"]==b["runtime"]["revision"] and a["runtime"]["hitActions"]==b["runtime"]["hitActions"],"Source revision/pose difference "+name)
        report["matchedSource"]=True
        need(old["final"]["frames"]==new["final"]["frames"],"Different submitted frame count")
        report["actualOrderedCalls"]={"baseline":old["final"]["calls"],"dense":new["final"]["calls"],"frames":old["final"]["frames"]}
        report["comparisons"]=[]
        for name in ["scope","city","mug"]:
          for suffix in ["raw","compositor"]:
            a=out/"baseline"/(name+"-"+suffix+".png");b=out/"dense"/(name+"-"+suffix+".png")
            row={"step":name,"surface":suffix,"available":a.exists() and b.exists()}
            if row["available"]:row.update(metrics(a,b))
            report["comparisons"].append(row)
        report["atlasVisualPass"]=all(r["available"] and not r["over5"] and not r["alphaChanged"] for r in report["comparisons"])
        report["denseCallsImproved"]=new["final"]["calls"]<old["final"]["calls"]
      except Exception as exc: report["failure"]=str(exc);report["traceback"]=traceback.format_exc()
      finally:dump(out/"report.json",report);browser.close()
    server.shutdown()
    if not (report["behaviorPass"] and report["matchedSource"] and report["atlasVisualPass"] and report.get("denseCallsImproved")):raise SystemExit(1)
if __name__=="__main__":
    p=argparse.ArgumentParser();p.add_argument("stage",type=pathlib.Path);p.add_argument("out",type=pathlib.Path);a=p.parse_args();main(a.stage.resolve(),a.out.resolve())
