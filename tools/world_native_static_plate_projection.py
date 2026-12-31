"""One matched browser comparison of initial-view static source projection."""
import argparse, functools, hashlib, http.server, io, json, pathlib, threading
from PIL import Image
from playwright.sync_api import sync_playwright
from world_native_combined_cat_ui import EVENTS, HOLD, VIEWS, click, dump, image, metrics, need, position, state, wait


class Handler(http.server.SimpleHTTPRequestHandler):
    protocol_version = "HTTP/1.1"
    extensions_map = {**http.server.SimpleHTTPRequestHandler.extensions_map,
                      ".js":"text/javascript",".json":"application/json",".bin":"application/octet-stream"}
    def log_message(self,*args): pass


def pixel_hash(im): return hashlib.sha256(im.tobytes()).hexdigest()


def capture(p,folder,label):
    c=p.evaluate("window.__MULTI.capture()"); e=c["evidence"]
    native, original=image(c["raw"]), image(c["reference"])
    p.evaluate("document.querySelector('aside').style.visibility='hidden'")
    try: screen=Image.open(io.BytesIO(p.locator("canvas").screenshot(scale="device"))).convert("RGBA")
    finally: p.evaluate("document.querySelector('aside').style.visibility=''")
    after=state(p); same=e["runtime"]["revision"]==after["runtime"]["revision"]
    for name,im in (("native",native),("original",original),("compositor",screen)):
        im.save(folder/(label+"-"+name+".png"))
    player=e["rooms"]["player-room"]["state"]
    return {"label":label,"view":e["view"],"raw":metrics(native,original),
            "compositorVsOriginal":metrics(screen,original),"compositorVsRaw":metrics(screen,native),
            "sameRevision":same,"pixelSHA256":{k:pixel_hash(v) for k,v in (("native",native),("original",original),("compositor",screen))},
            "source":{"pose":player.get("petPose"),"hand":player.get("hand"),
                      "ordinary":player["ordinary"],"riders":player["riders"],
                      "hitActions":e["runtime"]["hitActions"]},
            "static":e["backend"].get("staticPlateProjection"),"backendFrames":e["backend"]["frames"]}


def prepared(browser,url,view,software,probe):
    w,h,dpr=VIEWS[view]
    ctx=browser.new_context(viewport={"width":w,"height":h},device_scale_factor=dpr,reduced_motion="reduce")
    p=ctx.new_page();errs=[];p.on("pageerror",lambda e:errs.append(str(e)))
    p.goto(url+"?combinedFixture=1"+("&softwareCorrectness=1" if software else "")+("&staticPlateProbe=1" if probe else ""),wait_until="domcontentloaded")
    p.wait_for_function("window.__MULTI_READY===true||typeof window.__MULTI_ERROR==='string'",timeout=90000)
    return ctx,p,errs


def run_case(browser,url,out,view,software,probe):
    folder=out/(view+("-probe" if probe else "-baseline"));folder.mkdir()
    row={"view":view,"probe":probe,"frames":[],"inputs":[]}
    ctx,p,errs=prepared(browser,url,view,software,probe)
    try:
        need(p.evaluate("window.__MULTI_READY===true"),p.evaluate("window.__MULTI_ERROR??'not ready'"))
        e=state(p);need(e["ready"] and len(e["runtime"]["trace"])==37 and p.locator("canvas").count()==1,"Exact source scope / one visible GPU canvas")
        p.evaluate(EVENTS)
        row["frames"].append(capture(p,folder,"initial"))
        for side,count in [("left",1),("right",2)]:
            p.mouse.move(*position(state(p),"cat-"+side));wait(p,"s.ordinary&&s.riders===1&&s.locatorPasses===1&&!s.depthActive")
            row["inputs"].append({"target":"cat-"+side,"events":click(p,"cat-"+side,count)})
            wait(p,"s.petPose?.kind==='petting'&&s.petPose.side==='"+side+"'&&s.hand?.reach>.99&&g.targetCount===2")
            row["frames"].append(capture(p,folder,"cat-"+side))
            p.mouse.move(*position(state(p),"cat-leave"));wait(p,"s.ordinary&&s.riders===1&&g.targetCount===0")
        need(not errs,"Browser errors "+repr(errs))
        snaps=[f["static"] for f in row["frames"]]
        if not probe:need(all(q is None for q in snaps),"Unexpected baseline projection")
        elif view=="desktop":
            need(all(q and q["mode"]=="linear-footprint" and q["uploads"]==0 and q["draws"]==0 and q["residentPixels"]==0 for q in snaps),"Desktop probe must do zero projection work")
        else:
            need(all(q and q["mode"]=="initial-projected" and q["uploads"]==3 and q["residentPixels"]==723973 and q["uploadedPixels"]==723973
                     and q["retainedCpuCanvases"]==q["retainedCpuSources"]==q["cpuReadbacks"]==0
                     and q["resizeFallbacks"]==0 and q["prepareMs"]<=150 and q["paintMs"]<=80 and q["uploadCallMs"]<=40
                     for q in snaps),"Initial static source projection budgets/retention")
            need(snaps[-1]["draws"]>snaps[0]["draws"],"No ordinary GPU draws")
            # Real visible resize: this initial-only candidate explicitly falls
            # back, releases projected textures, and cannot silently regenerate.
            w,h,dpr=VIEWS[view];p.set_viewport_size({"width":w+1,"height":h})
            p.wait_for_function("()=>window.__MULTI.evidence().backend.staticPlateProjection.resizeFallbacks===1||window.__MULTI_ERROR",timeout=15000)
            q=state(p)["backend"]["staticPlateProjection"];need(q["mode"]=="linear-resize-fallback" and q["residentPixels"]==0 and q["uploads"]==3,"No resize rebuild")
            p.set_viewport_size({"width":w,"height":h})
            p.wait_for_function("()=>window.__MULTI.evidence().view.w===390",timeout=15000)
            row["resize"]=state(p)["backend"]["staticPlateProjection"]
            need(row["resize"]["uploads"]==3 and row["resize"]["residentPixels"]==0,"No reproject when resize returns")
        row["behaviorPass"]=True
    except Exception as ex:row["error"]=str(ex);row["behaviorPass"]=False
    finally:row["browserErrors"]=errs;dump(folder/"report.json",row);ctx.close()
    return row


def main():
    q=argparse.ArgumentParser();q.add_argument("root",type=pathlib.Path);q.add_argument("out",type=pathlib.Path);a=q.parse_args();a.out.mkdir()
    server=http.server.ThreadingHTTPServer(("127.0.0.1",0),functools.partial(Handler,directory=str(a.root)))
    threading.Thread(target=server.serve_forever,daemon=True).start()
    url=f"http://127.0.0.1:{server.server_port}/test/native-combined-cat-ui.html";report={"physicalDeviceVerified":False,"performanceMeasured":False,"releaseGatePass":False,"cases":[]}
    try:
      with sync_playwright() as pw:
        browser=pw.chromium.launch(headless=True);ctx,p,errs=prepared(browser,url,"desktop",False,False)
        report["strictPreflightError"]=p.evaluate("window.__MULTI_ERROR??null")
        software=not p.evaluate("window.__MULTI_READY===true");ctx.close()
        need(software and HOLD.search(report["strictPreflightError"] or ""),"Expected actual software HOLD before explicit correctness")
        report["softwareCorrectnessOnly"]=True
        for view in ["desktop","mobile"]:
          for probe in [False,True]:
            report["cases"].append(run_case(browser,url,a.out,view,software,probe));dump(a.out/"summary.json",report)
        browser.close()
      rows=report["cases"];need(len(rows)==4 and all(r.get("behaviorPass") for r in rows),"Actual matched behavior/boot/resize failed")
      pairs=[]
      for i in (0,2):
        base,probe=rows[i:i+2]
        for x,y in zip(base["frames"],probe["frames"]):
          # Reduced motion has a source clock and petAge/heart metadata; exact
          # original decoded pixel equality below independently proves the
          # same visual source pose. Retain complete metadata as evidence.
          def semantic(f):
            q=dict(f["source"])
            if q["pose"] is not None:q["pose"]={k:v for k,v in q["pose"].items() if k!="petAge"}
            if q["hand"] is not None and q["hand"].get("still"):q["hand"]={k:v for k,v in q["hand"].items() if k!="heart"}
            return q
          need(x["label"]==y["label"] and semantic(x)==semantic(y) and x["view"]==y["view"],"Not matched source pose/projection")
          need(x["pixelSHA256"]["original"]==y["pixelSHA256"]["original"],"Original source image differed")
          if i==0:need(x["pixelSHA256"]["native"]==y["pixelSHA256"]["native"],"Desktop default bytes changed")
          pairs.append({"view":base["view"],"label":x["label"],"baseline":x["raw"],"probe":y["raw"],"originalPixelSHA256":x["pixelSHA256"]["original"],
                        "desktopUnchanged":x["pixelSHA256"]["native"]==y["pixelSHA256"]["native"] if i==0 else None,
                        "compositorSameRevision":[x["sameRevision"],y["sameRevision"]]})
      report["pairs"]=pairs
      report["strictPass"]=all(x["probe"]["strict"] for x in pairs) and all(
          f["sameRevision"] and f["compositorVsOriginal"]["strict"] for r in rows if r["probe"] for f in r["frames"])
    except Exception as ex:report["error"]=str(ex);report["strictPass"]=False
    finally:server.shutdown();server.server_close();dump(a.out/"summary.json",report)
    return 0 if report.get("strictPass") else 1
if __name__=="__main__":raise SystemExit(main())
