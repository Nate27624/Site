"""Actual scoped projected authored cat source correctness. No software speed claim."""
import argparse,base64,functools,hashlib,http.server,io,json,pathlib,re,threading
from PIL import Image, ImageChops
from playwright.sync_api import sync_playwright
HOLD=re.compile(r"HOLD: (?:no live WebGL2 context|GPU identity unavailable|software or virtual renderer:|unrecognized GPU:)")
class Handler(http.server.SimpleHTTPRequestHandler):
    extensions_map={**http.server.SimpleHTTPRequestHandler.extensions_map,".js":"text/javascript",".json":"application/json",".bin":"application/octet-stream"}
    def log_message(self,*args):pass
def need(ok,msg):
    if not ok:raise AssertionError(msg)
def dump(p,x):p.write_text(json.dumps(x,indent=2))
def image(data):return Image.open(io.BytesIO(base64.b64decode(data.split(",",1)[1]))).convert("RGBA")
def metrics(a,b):
    need(a.size==b.size,"Actual compositor size mismatch; no resizing")
    d=ImageChops.difference(a,b);r,g,bl,alpha=d.split();rgb=ImageChops.lighter(ImageChops.lighter(r,g),bl);h=rgb.histogram();ah=alpha.histogram()
    return {"peak":max(i for i,n in enumerate(h) if n),"over5":sum(h[6:]),"changed":sum(h[1:]),"alphaPeak":max(i for i,n in enumerate(ah) if n),"alphaChanged":sum(ah[1:]),"strict":sum(h[6:])==0 and sum(ah[1:])==0}
def prepare(browser,url,software):
    p=browser.new_page(viewport={"width":800,"height":600},device_scale_factor=1);errs=[];p.on("pageerror",lambda e:errs.append(str(e)))
    p.goto(url+("?softwareCorrectness=1" if software else ""),wait_until="domcontentloaded")
    p.wait_for_function("window.__PROJECTED_READY===true||typeof window.__PROJECTED_ERROR==='string'",timeout=90000)
    return p,errs
def run(stage,out,allow):
    out.mkdir(parents=True,exist_ok=False);server=http.server.ThreadingHTTPServer(("127.0.0.1",0),functools.partial(Handler,directory=str(stage.resolve())));threading.Thread(target=server.serve_forever,daemon=True).start()
    url=f"http://127.0.0.1:{server.server_port}/test/native-projected-cat.html";proof={"fullWorld":False,"performanceMeasured":False,"physicalDeviceVerified":False,"releaseGatePass":False,"cases":[],"failures":[]}
    try:
        with sync_playwright() as pw:
            browser=pw.chromium.launch(channel="chrome",headless=False)
            try:
                p,errs=prepare(browser,url,False)
                if p.evaluate("typeof window.__PROJECTED_ERROR==='string'"):
                    reason=p.evaluate("window.__PROJECTED_ERROR");proof["hardwareHold"]=reason;p.screenshot(path=str(out/"hardware-hold.png"));p.close()
                    need(allow and HOLD.search(reason),reason);p,errs=prepare(browser,url,True)
                need(not p.evaluate("typeof window.__PROJECTED_ERROR==='string'"),p.evaluate("window.__PROJECTED_ERROR??''"))
                first=p.evaluate("window.__PROJECTED.summary()");proof["witness"]=first["witness"];proof["sourcePoses"]=p.evaluate("window.__PROJECTED.poses()");need(len(proof["sourcePoses"])==10 and first["sourcePoses"]==881,"Exact original source state inventory")
                proof["softwareTimingQualified"]=False;dump(out/"summary.json",proof)
                for view in ["desktop","mobile","fractional"]:
                    folder=out/view;folder.mkdir();setup=p.evaluate("v=>window.__PROJECTED.setup(v)",view);need(setup["sourceSupportAll"]==881,"All exact source poses support plan");row={"view":view,"setup":setup,"cases":[],"failures":[]};proof["cases"].append(row)
                    for i,q in enumerate(proof["sourcePoses"]):
                        name=q["label"]
                        try:
                            capture=i in (0,3,7,9);res=p.evaluate("args=>window.__PROJECTED.caseAt(args.i,{capture:args.capture,proveRoi:args.proveRoi})",{"i":i,"capture":capture,"proveRoi":i==0})
                            if capture:
                                ref,native,baseNative,baseRef=(image(res.pop(k)) for k in ["reference","native","baselineNative","baselineReference"])
                                for z,n in [(ref,"original"),(native,"native"),(baseNative,"static-native"),(baseRef,"static-original")]:z.save(folder/(name+"-"+n+".png"))
                                ImageChops.difference(ref,native).convert("RGB").save(folder/(name+"-diff.png"))
                                comp=Image.open(io.BytesIO(p.locator("canvas").screenshot(scale="device"))).convert("RGBA");comp.save(folder/(name+"-compositor.png"));res["compositor"]=metrics(comp,ref)
                                need(comp.size==native.size,"Actual compositor dimensions")
                            row["cases"].append(res);dump(folder/"report.json",row)
                        except Exception as e:
                            row["failures"].append(name+": "+repr(e));dump(folder/"report.json",row);break
                    # Explicit owner lifecycle witness, not a claim about actual
                    # Chrome visibility or physical retained memory.
                    if len(row["cases"])==10:
                        prior=p.evaluate("window.__PROJECTED.park()");need(prior["parked"]["residentPixels"]==0 and prior["parked"]["targetCount"]==0,"Projected actor target release")
                        restored=p.evaluate("window.__PROJECTED.caseAt(0)");need(restored["counters"]["uploads"]==2 and restored["counters"]["cold"] and restored["opaque"]==row["cases"][0]["opaque"] and restored["transparent"]==row["cases"][0]["transparent"],"Restore exact authored source, two new local uploads")
                        row["lifecycle"]={"explicitOwnerPark":prior,"restored":restored};p.evaluate("window.__PROJECTED.park()")
                    row["pixelStrict"]=len(row["cases"])==10 and all(c["strict"] and ("compositor" not in c or c["compositor"]["strict"]) for c in row["cases"])
                    if not row["pixelStrict"]:row["failures"].append("Strict raw alpha / outside support / RGB<=5 projected opaque/compositor hold")
                    row["proposedCpuGuardExceededCases"]=sum(bool(c["counters"]["guardExceeded"]) for c in row["cases"])
                    row["physicalTimingQualified"]=False;dump(folder/"report.json",row);dump(out/"summary.json",proof)
                proof["runtime"]=p.evaluate("window.__PROJECTED.summary()");proof["pageErrors"]=errs;p.close()
            finally:browser.close()
    except Exception as e:proof["failures"].append(repr(e))
    finally:server.shutdown();server.server_close()
    proof["correctnessPass"]=not proof["failures"] and not proof.get("pageErrors") and len(proof["cases"])==3 and all(not x["failures"] and x["pixelStrict"] for x in proof["cases"])
    proof["proposedCpuGuardPass"]=len(proof["cases"])==3 and all(x.get("proposedCpuGuardExceededCases",1)==0 for x in proof["cases"]);dump(out/"summary.json",proof)
    return 0 if proof["correctnessPass"] and proof["proposedCpuGuardPass"] else 1
if __name__=="__main__":
    p=argparse.ArgumentParser(description=__doc__);p.add_argument("stage",type=pathlib.Path);p.add_argument("out",type=pathlib.Path);p.add_argument("--allow-software-correctness",action="store_true");a=p.parse_args();raise SystemExit(run(a.stage,a.out,a.allow_software_correctness))
