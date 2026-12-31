"""Actual browser correctness-only c75 scoped multiregion native witness."""
import argparse, base64, io, json, threading, re
from functools import partial
from http.server import SimpleHTTPRequestHandler, ThreadingHTTPServer
from pathlib import Path
from PIL import Image, ImageChops
from playwright.sync_api import sync_playwright
VIEWS={"desktop":(1920,1080,1),"mobile":(390,844,2)}
HOLD=re.compile(r"HOLD: (?:no live WebGL2 context|GPU identity unavailable|software or virtual renderer:|unrecognized GPU:)")
class Handler(SimpleHTTPRequestHandler):
    extensions_map={**SimpleHTTPRequestHandler.extensions_map,".js":"text/javascript",".json":"application/json",".bin":"application/octet-stream"}
    def log_message(self,*args):pass
def dump(path,x):path.write_text(json.dumps(x,indent=2))
def image(data):return Image.open(io.BytesIO(base64.b64decode(data.split(",",1)[1]))).convert("RGBA")
def metrics(a,b):
    assert a.size==b.size
    d=ImageChops.difference(a,b);r,g,bl,alpha=d.split();rgb=ImageChops.lighter(ImageChops.lighter(r,g),bl);h=rgb.histogram();ah=alpha.histogram()
    return {"rgbPeak":max(i for i,n in enumerate(h) if n),"rgbChanged":sum(h[1:]),"rgbOver2":sum(h[3:]),"rgbOver5":sum(h[6:]),"rgbOver10":sum(h[11:]),
            "over5Bounds":rgb.point(lambda v:255 if v>5 else 0).getbbox(),"alphaPeak":max(i for i,n in enumerate(ah) if n),"alphaChanged":sum(ah[1:]),"strictPass":sum(h[6:])==0 and sum(ah[1:])==0}
def state(p):return p.evaluate("window.__MULTI.evidence()")
def tick(p,n=1):return p.evaluate("(n)=>window.__MULTI.tick(n)",n)
def click(p,key):
    e=state(p);x,y=e["targets"][key];v=e["view"];p.mouse.click(v["left"]+x*v["unit"],v["top"]+y*v["unit"]);tick(p)
def capture(p,folder,name):
    c=p.evaluate("window.__MULTI.capture()");a,b=image(c["raw"]),image(c["reference"])
    a.save(folder/(name+"-native.png"));b.save(folder/(name+"-original-scoped.png"))
    d=metrics(a,b);ImageChops.difference(a,b).convert("RGB").save(folder/(name+"-diff.png"))
    # Hide only the transparent diagnostic text overlay, never any actor.
    p.evaluate("document.querySelector('aside').style.visibility='hidden'")
    try:
        z=Image.open(io.BytesIO(p.locator("canvas").screenshot(scale="device"))).convert("RGBA")
        z.save(folder/(name+"-compositor.png"))
    finally:p.evaluate("document.querySelector('aside').style.visibility=''")
    # The logical backing may be density capped; actual compositor has its
    # CSS/device pixel dimensions. Never resize silently; report comparison
    # when dimensions identical, otherwise retain the full actual screenshot.
    screen=metrics(z,b) if z.size==b.size else {"dimensionsDiffer":True,"screen":z.size,"originalBacking":b.size}
    dump(folder/(name+"-evidence.json"),c["evidence"])
    return {"raw":d,"compositor":screen}
def prepared(browser,url,view,reduced,software):
    w,h,dpr=VIEWS[view];ctx=browser.new_context(viewport={"width":w,"height":h},device_scale_factor=dpr,reduced_motion="reduce" if reduced else "no-preference")
    p=ctx.new_page();errors=[];p.on("pageerror",lambda e:errors.append(str(e)))
    p.goto(url+"?fixture=1"+("&softwareCorrectness=1" if software else ""),wait_until="domcontentloaded")
    p.wait_for_function("window.__MULTI_READY===true||typeof window.__MULTI_ERROR==='string'",timeout=90000)
    return ctx,p,errors
def run_case(browser,url,out,view,reduced,software):
    folder=out/(view+("-reduced" if reduced else "-normal"));folder.mkdir()
    ctx,p,errors=prepared(browser,url,view,reduced,software)
    result={"view":view,"reduced":reduced,"frames":{},"failures":[],"performanceMeasured":False}
    try:
        if p.evaluate("typeof window.__MULTI_ERROR==='string'"):raise RuntimeError(p.evaluate("window.__MULTI_ERROR"))
        e=state(p);assert e["ready"] and not e["fullWorld"] and not e["runtime"]["fullWorld"]
        assert len(e["runtime"]["trace"])==28 and len([r for r in e["runtime"]["trace"] if r["key"].startswith("plate:")])==9
        p.screenshot(path=str(folder/"scope-visible.png"))
        result["frames"]["initial"]=capture(p,folder,"initial")
        click(p,"kitchen-pan-0");tick(p,12);e=state(p);k=e["rooms"]["player-kitchen"]["state"];assert k["kitchen"]["serial"]==1 and k["lastTarget"]=="kitchen-pan-0"
        if reduced:assert k["kitchen"]["angles"][0]==0
        else:assert abs(k["kitchen"]["angles"][0])>.001
        result["frames"]["pan"]=capture(p,folder,"pan")
        click(p,"kitchen-fridge");tick(p,40);e=state(p);k=e["rooms"]["player-kitchen"]["state"];assert k["kitchen"]["serial"]==2 and k["kitchen"]["cell"]>0
        result["frames"]["fridge"]=capture(p,folder,"fridge")
        click(p,"stool-0");tick(p,32);e=state(p);k=e["rooms"]["player-kitchen"]["state"];assert k["pose"]["seatKind"]=="stool" and k["pose"]["seated"]
        result["frames"]["stool"]=capture(p,folder,"stool")
        click(p,"orrery");tick(p,45);e=state(p);o=e["rooms"]["exterior-orrery"]["state"];k=e["rooms"]["player-kitchen"]["state"];assert o["orrerySerial"]==(0 if reduced else 1) and k["pose"] is None
        assert e["runtime"]["hitActions"]==(3 if reduced else 4)
        result["frames"]["orrery"]=capture(p,folder,"orrery")
        # Actual document visibility transition with one other foreground
        # page. No artificial RAF invocation when hidden.
        original=state(p);other=ctx.new_page();other.goto("about:blank");other.bring_to_front();p.wait_for_function("document.hidden===true",timeout=15000)
        hidden=state(p);assert hidden["runtime"]["revision"]==original["runtime"]["revision"] and hidden["runtime"]["scheduler"]["pending"]==False
        p.bring_to_front();p.wait_for_function("document.hidden===false",timeout=15000);tick(p);after=state(p)
        assert after["runtime"]["revision"]==original["runtime"]["revision"]
        assert after["backend"]["uploads"]==original["backend"]["uploads"]
        other.close();result["visibility"]={"before":original["runtime"]["revision"],"hidden":hidden["runtime"]["revision"],"after":after["runtime"]["revision"],"uploads":after["backend"]["uploads"]}
        # Move outside audited region, keep last source avatar; explicit scope
        # guard rather than disappearing sprite or fake movement.
        orig=state(p);v=orig["view"];p.mouse.move(v["left"]+1200*v["unit"],v["top"]+720*v["unit"]);tick(p)
        after=state(p);assert after["rooms"]["player-kitchen"]["state"]["player"]==orig["rooms"]["player-kitchen"]["state"]["player"]
        assert after["rooms"]["player-kitchen"]["state"]["unsupportedPointer"]>orig["rooms"]["player-kitchen"]["state"]["unsupportedPointer"]
        result["final"]=after
        if errors:result["failures"].extend(errors)
        if any(not f["raw"]["strictPass"] or ("strictPass" in f["compositor"] and not f["compositor"]["strictPass"]) for f in result["frames"].values()):result["failures"].append("Strict incremental projected RGB<=5 / alpha=0")
    except Exception as e:result["failures"].append(str(e));p.screenshot(path=str(folder/"failure.png"))
    finally:ctx.close()
    result["strictPass"]=not result["failures"] and len(result["frames"])==5
    dump(folder/"report.json",result);return result
def main(stage,out,allow):
    out.mkdir(parents=True,exist_ok=False);server=ThreadingHTTPServer(("127.0.0.1",0),partial(Handler,directory=str(stage.resolve())));threading.Thread(target=server.serve_forever,daemon=True).start()
    url=f"http://127.0.0.1:{server.server_port}/test/native-multi-region.html";report={"scope":"two interactive original regions; 10 effects and 9 plates; 32 excluded slots","fullWorld":False,"physicalDeviceVerified":False,"performanceMeasured":False,"releaseGatePass":False,"cases":[],"failures":[]}
    try:
        with sync_playwright() as pw:
            browser=pw.chromium.launch(channel="chrome",headless=False)
            try:
                ctx,p,errors=prepared(browser,url,"desktop",False,False)
                if p.evaluate("typeof window.__MULTI_ERROR==='string'"):
                    reason=p.evaluate("window.__MULTI_ERROR");report["hardwareHold"]=reason;p.screenshot(path=str(out/"hardware-hold.png"));software=True
                    if not HOLD.search(reason) or not allow:raise RuntimeError(reason)
                else:software=False;report["hardwareWitness"]=state(p)["witness"]
                ctx.close();report["correctnessOnly"]=software
                for view in VIEWS:
                    for reduced in (False,True):
                        c=run_case(browser,url,out,view,reduced,software);report["cases"].append({"view":view,"reduced":reduced,"strictPass":c["strictPass"],"failures":c["failures"]});dump(out/"summary.json",report)
            finally:browser.close()
    except Exception as e:report["failures"].append(str(e))
    finally:server.shutdown();server.server_close()
    report["correctnessPass"]=not report["failures"] and len(report["cases"])==4 and all(c["strictPass"] for c in report["cases"]);dump(out/"summary.json",report);return 0 if report["correctnessPass"] else 1
if __name__=="__main__":
    p=argparse.ArgumentParser(description=__doc__);p.add_argument("stage",type=Path);p.add_argument("out",type=Path);p.add_argument("--allow-software-correctness",action="store_true");a=p.parse_args();raise SystemExit(main(a.stage,a.out,a.allow_software_correctness))
