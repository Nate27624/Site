"""One actual integrated 52-slot monitor raster pilot. Software correctness only;
actual native Chrome tab switch and source phase/crop comparisons. No deployment."""
import argparse,base64,json,threading,tempfile,time,traceback
from pathlib import Path
from PIL import Image
import world_native_pointer_ten_helper as b
def need(v,msg):
    if not v:raise AssertionError(msg)
def png(path,s):path.write_bytes(base64.b64decode(s.split(",",1)[1],validate=True))
def diff(a,b,mask=None):
    a,b=Image.open(a).convert("RGBA"),Image.open(b).convert("RGBA")
    need(a.size==b.size,"Local composition dimensions")
    m=Image.open(mask).convert("RGBA") if mask else None
    count=peak=over5=changed=0
    for i,(x,y) in enumerate(zip(a.getdata(),b.getdata())):
        if m and m.getpixel((i%a.width,i//a.width))[3]<254:continue
        d=max(abs(x[k]-y[k]) for k in range(3));count+=1;peak=max(peak,d);over5+=d>5;changed+=d>0
    return {"count":count,"peak":peak,"over5":over5,"changed":changed}
def main(stage,out):
    out.mkdir(parents=True,exist_ok=True)
    report={"scope":"actual integrated monitor raster pilot; faithful OffscreenCanvas same-phase source and opaque prefix; other later painters not full original parity","physicalDeviceVerified":False,"performanceMeasured":False,"releaseQualified":False,"fullWorld":False,"pageErrors":[],"foreignRequests":[],"network":[],"errors":[],"captures":[]}
    def save():(out/"report.json").write_text(json.dumps(report,indent=2),encoding="utf8")
    save()
    server=b.Server(("127.0.0.1",0),lambda *a,**k:b.Quiet(*a,directory=str(stage),**k));threading.Thread(target=server.serve_forever,daemon=True).start()
    origin=f"http://127.0.0.1:{server.server_port}";route=origin+"/Site/test/native-monitor-raster-pilot.html?monitorRasterPilot=1"
    try:
      with tempfile.TemporaryDirectory() as td,b.NativeChrome(td,origin,report) as browser:
        page=browser.context.new_page();page.goto(route)
        st=b.until(page,lambda x:x["ready"] or x["error"],"Strict GPU preflight",report,60);report["strict"]=st;save()
        if not st["ready"]:
            need("HOLD:" in str(st["error"]) and st["probe"]["fetch"]==st["probe"]["decode"]==0,"Strict failed after boot work")
            page.goto(route+"&softwareCorrectness=1")
        st=b.until(page,lambda x:x["ready"] or x["error"],"Pilot actual native first frame",report,80)
        need(st["ready"] and not st["error"],st.get("error"));report["boot"]=st;save()
        def state():return page.evaluate("__MULTI.evidence()")
        def step(n=1):page.evaluate(f"__MULTI.tick({n})");need(not page.evaluate("window.__MULTI_ERROR??null"),"Runtime error")
        def target(e):return e["backend"]["nativeTargets"]
        def check(e):
            t=target(e);q=t["monitorRaster"];a=e["runtime"]["assetRegistry"];need(e["backend"]["uploads"]==55 and e["backend"]["allocatedPixels"]==17777160 and e["backend"]["uploadedPixels"]==16697299 and e["backend"]["pages"]==2,"Atlas mismatch")
            need(len(e["runtime"]["trace"])==52 and a["retainedBitmaps"]==1 and a["retainedBitmapPixels"]==221277,"Exact scope / retained bitmap")
            need(t["targetCount"]==1 and t["residentPixels"]==98174 and q["sourcePixels"]==98174 and q["uploads"]==q["paints"]==t["cpuPixelUploads"]==e["monitorUploads"] and q["bytes"]==q["uploads"]*392696 and t["cpuReadbacks"]==0,"Monitor resource or synchronized update")
            need(q["uploadAttempts"]==q["uploads"] and q["guardChecks"]==2*q["uploads"] and q["guardLostChecks"]==5*q["uploads"] and not q["sourceFailures"] and not q["glFailures"] and q["lastFailure"] is None,"Guard upload transaction proof")
            need(e["runtime"]["queuedInput"]==0 and e["runtime"]["rejectedInput"]==0 and e["runtime"]["bootCount"]==1,"Runtime input/startup")
        def capture(name):
            c=page.evaluate("__MULTI.capture()");e=c["evidence"];check(e)
            png(out/(name+"-world.png"),c["raw"]);(out/(name+"-state.json")).write_text(json.dumps(e,indent=2),encoding="utf8")
            row={"phase":name,"state":{"runtimeRevision":e["runtime"]["revision"],"actions":e["runtime"]["independentMonitorActions"],"target":target(e),"frameCpuMs":e["frameCpuMs"]}}
            report["captures"].append(row);save()
            r=page.evaluate("__MULTI.monitorReference()")
            for k in ("reference","gpuTarget","originalOpaquePrefix","originalProjectedOverlay"):png(out/(name+"-"+k+".png"),r.pop(k))
            need(r["revision"]==e["rooms"]["desk-monitor"]["revision"],"Source phase mismatch")
            row["reference"]=r;crop=Image.open(out/(name+"-world.png")).crop(tuple(r["crop"]));crop.save(out/(name+"-world-crop.png"))
            row["opaqueContextVsOriginalPrefix"]=diff(out/(name+"-world-crop.png"),out/(name+"-originalOpaquePrefix.png"))
            row["opaqueMonitorPixelsInActualWorld"]=diff(out/(name+"-world-crop.png"),out/(name+"-originalProjectedOverlay.png"),out/(name+"-originalProjectedOverlay.png"))
            save()
            page.evaluate("document.querySelector('aside').style.visibility='hidden'")
            try:page.screenshot(out/(name+"-compositor.png"))
            finally:page.evaluate("document.querySelector('aside').style.visibility=''")
            save()
            return e
        initial=capture("initial")
        v=initial["view"];x,y=v["left"]+995*v["unit"],v["top"]+332*v["unit"]
        b.click(page,x,y);step(3);e=state();need(e["runtime"]["independentMonitorActions"]==initial["runtime"]["independentMonitorActions"]+1,"Trusted monitor click")
        report["trustedAction"]=e["runtime"]["inputQueueWitness"];save()
        page.move(v["left"]+21*v["unit"],v["top"]+321*v["unit"]);step(3)
        active=capture("response")
        other=browser.context.new_page();other.bring_to_front()
        parked=b.until(page,lambda x:x["hidden"] and x["life"] and not x["life"]["runtime"]["scheduler"]["pending"],"Actual monitor parked",report)
        p=state();q=target(p)["monitorRaster"];need(p["hidden"] and target(p)["targetCount"]==target(p)["residentPixels"]==q["sourcePixels"]==0,"Park must release original source and target")
        need(q["guardChecks"]==target(active)["monitorRaster"]["guardChecks"],"Park must not check/upload")
        time.sleep(.35);p2=state();need(p2["runtime"]["revision"]==p["runtime"]["revision"] and p2["backend"]==p["backend"],"Hidden work")
        need(page.evaluate("Object.values(__LIFECYCLE_PROBE().hidden).every(n=>n===0)"),"Hidden native activity")
        report["parked"]={"state":p,"probe":page.evaluate("__LIFECYCLE_PROBE()")};save()
        page.bring_to_front();b.until(page,lambda x:not x["hidden"],"Actual monitor return",report);step(3)
        returned=capture("returned");need(returned["rooms"]["desk-monitor"]["activation"]==active["rooms"]["desk-monitor"]["activation"] and returned["runtime"]["independentMonitorActions"]==active["runtime"]["independentMonitorActions"],"Return duplicated source action")
        need(returned["runtime"]["assetRegistry"]==active["runtime"]["assetRegistry"] and target(returned)["allocations"]>target(active)["allocations"],"Warm return must retain original bitmap and rebuild target")
        browser.send("bridge.drain");need(not report["pageErrors"] and not report["foreignRequests"] and not report["errors"],"Browser transport errors")
        report["behaviorPass"]=True
        report["rawPass"]=all(c["reference"]["raw"]["peak"]<=5 for c in report["captures"])
        report["opaqueContextPass"]=all(c["opaqueMonitorPixelsInActualWorld"]["peak"]<=5 for c in report["captures"])
        report["strictFullOriginalVisualQualified"]=False
        report["passed"]=report["behaviorPass"] and report["rawPass"] and report["opaqueContextPass"]
    except Exception as exc:report["errors"].append(repr(exc));(out/"exception.txt").write_text(traceback.format_exc(),encoding="utf8")
    finally:server.shutdown();server.server_close();save()
    return 0 if report.get("passed") else 1
if __name__=="__main__":
    a=argparse.ArgumentParser();a.add_argument("stage",type=Path);a.add_argument("out",type=Path);p=a.parse_args();raise SystemExit(main(p.stage.resolve(),p.out.resolve()))
