"""One bounded actual 51-slot desktop-normal static tree locator fixture; software correctness only."""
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
    report={"behaviorPass":False,"originalLocalRasterReferenceAvailable":False,"strictOriginalVisualQualified":False,"physicalDeviceVerified":False,"performanceMeasured":False,"fullWorld":False,"actions":[],"captures":[]}
    with sync_playwright() as pw:
      browser=pw.chromium.launch(headless=True,args=["--use-angle=swiftshader","--enable-unsafe-swiftshader"])
      try:
        url=f"http://127.0.0.1:{server.server_port}/test/native-tree-locator51.html?treeLocator51=1"
        page=browser.new_page(viewport={"width":960,"height":640},device_scale_factor=1,reduced_motion="no-preference")
        page.goto(url,wait_until="domcontentloaded");page.wait_for_function("window.__MULTI_ERROR || window.__MULTI_READY",timeout=25000)
        report["strictPreflight"]=page.evaluate("window.__MULTI_ERROR??''");dump(out/"report.json",report)
        need(report["strictPreflight"].startswith("Error: HOLD:"),"Expected unaccelerated normal-route HOLD");page.close()
        errors=[];page=browser.new_page(viewport={"width":960,"height":640},device_scale_factor=1,reduced_motion="no-preference")
        page.add_init_script("""(()=>{const events=[];document.addEventListener("pointermove",e=>events.push({isTrusted:e.isTrusted,x:e.clientX,y:e.clientY,pointerType:e.pointerType}),true);window.__TREE_MOVE_WITNESS=()=>events.slice(-12)})()""")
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
            row={"step":name,**w,"player":e["rooms"]["player-room"]["state"]["player"],"riders":e["rooms"]["player-room"]["state"]["riders"],"cursor":e["cursor"]}
            report["captures"].append(row);dump(out/"report.json",report)
            page.evaluate("document.querySelector('aside').style.visibility='hidden'")
            try:
                page.screenshot(path=str(out/(name+"-compositor.png")),timeout=5000,scale="device")
                row["rawVsCompositor"]=metrics(out/(name+"-raw.png"),out/(name+"-compositor.png"))
            except Exception as exc:row["compositorHold"]=str(exc)[:500]
            finally:page.evaluate("document.querySelector('aside').style.visibility=''")
            dump(out/"report.json",report)
        def world_mouse(p):
            v=state()["view"];page.mouse.move(v["left"]+p[0]*v["unit"],v["top"]+p[1]*v["unit"]);step(3)
        def player(e):return e["rooms"]["player-room"]["state"]
        def check_safe(name,p,e):
            f=player(e);q=f["player"]
            need(q is not None and max(abs(q[i]-p[i]) for i in range(2))<=2.5,f"{name} pointer failed: {q} versus {p}")
            need(f["ordinary"] and f["riders"]==1 and e["cursor"]=="none" and e["realmMouse"],f"{name} cursor not owned by exactly one player: {e['cursor']}")
            need(e["runtime"]["queuedInput"]==0 and e["runtime"]["rejectedInput"]==0,f"{name} input rejected")
        def checkpoint(name,p,held=False):
            world_mouse(p);e=state();f=player(e)
            report["actions"].append({"step":name,"point":p,"player":f["player"],"band":f["band"],"depthIds":f["depthIds"],"riders":f["riders"],"cursor":e["cursor"],"realmMouse":e["realmMouse"],**save(name,e)});dump(out/"report.json",report)
            if held:need(f["player"] is None and f["riders"]==0 and e["cursor"]!="none" and not e["realmMouse"],f"{name} fallback failed: {f['player']} {e['cursor']}")
            else:check_safe(name,p,e)
            return e
        e=state();report["initial"]=save("initial",e);dump(out/"report.json",report)
        need(e["denseAtlas"] and e["witness"]["correctnessOnly"],"Correctness-only dense mode")
        need(len(e["runtime"]["trace"])==51 and e["backend"]["pages"]==2 and e["backend"]["allocatedPixels"]==17777160,"Exact source atlas inventory")
        need(e["backend"]["uploads"]==54 and e["backend"]["uploadedPixels"]==16476022,"54 immutable source textures")
        need(e["rooms"]["original-ambient"]["state"]["tree"]["policy"]=="c75" and not e["rooms"]["original-ambient"]["state"]["reduced"],"Original normal source state")
        def tree_check(name,p,expect):
            e=checkpoint(name,p);f=player(e);s=e["rooms"]["player-room"]["slots"]
            need(f["band"]=="tree" and f["staticTreeMask"]==expect and f["depthActive"]==expect,name+" exact mask decision")
            primary=s["hook:avatar/tree"]["commands"];loc=s["hook:avatar-locator/tree"]["commands"]
            if expect:
                groups=[q for q in primary if q.get("kind")=="avatar-depth"]
                need(len(groups)==1 and len([q for q in groups[0]["commands"] if q.get("key")=="playerCompact"])==1 and not loc and f.get("locatorPasses",0)==0,"Masked native group, no locator")
            else:
                a=[q for q in primary if q.get("key")=="playerCompact"];b=[q for q in loc if q.get("key")=="playerCompact"]
                need(len(a)==len(b)==1 and not any(q.get("kind")=="avatar-depth" for q in primary) and f.get("locatorPasses")==1,"One original intentional locator pass")
                need(a[0]["source"]==b[0]["source"] and a[0]["quad"]==b[0]["quad"] and abs(b[0]["alpha"]-.38)<1e-10,"Same-state source body/heading/transform, exact original opacity")
            ev=page.evaluate("__TREE_MOVE_WITNESS()");need(ev and ev[-1]["isTrusted"],"Actual trusted pointer move")
            report["actions"][-1]["trustedMove"]=ev[-1];report["actions"][-1]["staticTreeMask"]=f["staticTreeMask"];report["actions"][-1]["locatorPasses"]=f.get("locatorPasses",0);report["actions"][-1]["sameStateSourceBodyWitness"]=not expect
            dump(out/"report.json",report);capture(name)
            row=report["captures"][-1];raw=out/(name+"-raw.png");comp=out/(name+"-compositor.png")
            x,y=player(state())["player"];v=state()["view"];sx,sy,ox,oy=v["projection"]
            crop=(max(0,int((x-35)*sx+ox)),max(0,int((y-48)*sy+oy)),min(v["width"],int((x+35)*sx+ox)+2),min(v["height"],int((y+28)*sy+oy)+2))
            Image.open(raw).crop(crop).save(out/(name+"-local-raw.png"))
            if comp.exists():
                Image.open(comp).crop(crop).save(out/(name+"-local-compositor.png"))
                row["localRawVsCompositor"]=metrics(out/(name+"-local-raw.png"),out/(name+"-local-compositor.png"))
            row["localCrop"]=crop;dump(out/"report.json",report)
        checkpoint("safe-initial",[21,321])
        tree_check("tree-original-locator",[128,476],False)
        tree_check("tree-native-mask",[136,480],True)
        checkpoint("safe-return",[21,321]);capture("safe-return")
        e=state();report["final"]=save("final",e);report["pageErrors"]=errors
        need(e["backend"]["uploads"]==54 and e["backend"]["allocatedPixels"]==17777160 and e["backend"]["pages"]==2,"Immutable atlas changed")
        need(e["runtime"]["hitActions"]==0 and e["runtime"]["queuedInput"]==0 and e["runtime"]["rejectedInput"]==0 and not errors,"No action or error on pointer motion")
        report["behaviorPass"]=True
      except Exception as exc: report["failure"]=str(exc);report["traceback"]=traceback.format_exc()
      finally:dump(out/"report.json",report);browser.close()
    server.shutdown()
    if not report["behaviorPass"]:raise SystemExit(1)
if __name__=="__main__":
    p=argparse.ArgumentParser();p.add_argument("stage",type=pathlib.Path);p.add_argument("out",type=pathlib.Path);a=p.parse_args();main(a.stage.resolve(),a.out.resolve())
