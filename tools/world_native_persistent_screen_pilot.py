"""One actual integrated 53-slot persistent screen pilot. Software correctness only;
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
    report={"scope":"actual selected 53 typed Wii reduced-motion ONLY, original CRT-only and same-band props; no full scene parity","physicalDeviceVerified":False,"performanceMeasured":False,"releaseQualified":False,"fullWorld":False,"pageErrors":[],"foreignRequests":[],"network":[],"errors":[],"captures":[],"trustedActions":[]}
    def save():(out/"report.json").write_text(json.dumps(report,indent=2),encoding="utf8")
    save()
    server=b.Server(("127.0.0.1",0),lambda *a,**k:b.Quiet(*a,directory=str(stage),**k));threading.Thread(target=server.serve_forever,daemon=True).start()
    origin=f"http://127.0.0.1:{server.server_port}";route=origin+"/Site/test/native-persistent-screen-pilot.html?persistentScreenPilot=1"
    try:
      with tempfile.TemporaryDirectory() as td,b.NativeChrome(td,origin,report) as browser:
        page=browser.context.new_page()
        page.send("Page.addScriptToEvaluateOnNewDocument",{"source":"""(()=>{if(location.origin!==ORIGIN)return;const key='personalRealm.loungeTvPower';if(!sessionStorage.getItem('__screenSeed')){localStorage.setItem(key,'off');sessionStorage.setItem('__screenSeed','1');}Math.random=()=>0.375;window.__TV_WRITES=[];const set=Storage.prototype.setItem;Storage.prototype.setItem=function(k,v){if(this===localStorage&&k===key)window.__TV_WRITES.push(String(v));return set.call(this,k,v);};})();""".replace("ORIGIN",json.dumps(origin))})
        page.send("Emulation.setEmulatedMedia",{"features":[{"name":"prefers-reduced-motion","value":"reduce"}]})
        page.goto(route)
        st=b.until(page,lambda x:x["ready"] or x["error"],"Strict GPU preflight",report,60);report["strict"]=st;save()
        if not st["ready"]:
            need("HOLD:" in str(st["error"]) and st["probe"]["fetch"]==st["probe"]["decode"]==0,"Strict failed after boot work")
            page.goto(route+"&softwareCorrectness=1")
        st=b.until(page,lambda x:x["ready"] or x["error"],"Persistent screens actual first frame",report,80)
        need(st["ready"] and not st["error"],st.get("error"));report["boot"]=st;save()
        def state():return page.evaluate("__MULTI.evidence()")
        def step(n=1):
            try:page.evaluate(f"__MULTI.tick({n})")
            finally:
                er=page.evaluate("window.__MULTI_ERROR??null")
                if er:
                    report["runtimeFailure"]={"error":er,"state":state()};save()
            need(not er,"Runtime error "+str(er))
        def target(e):return e["backend"]["persistentScreens"]
        def media(e):return e["rooms"]["lounge-media"]["state"]
        def player(e):return e["rooms"]["player-room"]["state"]
        def writes():return page.evaluate("window.__TV_WRITES")
        def check(e):
            q=target(e);a=e["runtime"]["assetRegistry"];need(e["backend"]["uploads"]==55 and e["backend"]["allocatedPixels"]==17777160 and e["backend"]["uploadedPixels"]==16697299 and e["backend"]["pages"]==2,"Atlas mismatch")
            need(len(e["runtime"]["trace"])==53 and a["retainedBitmaps"]==1 and a["retainedBitmapPixels"]==221277,"Exact scope / retained bitmap")
            need(q["textureCount"]==1 and q["allocatedPixels"]==98174 and q["monitorSourcePixels"]==0 and 0<q["crtSourcePixels"]<=5840 and e["sharedTexture"] and "nativeTargets" not in e["backend"],"Shared single texture/source cap")
            need(q["monitorUploads"]==q["monitorPaints"]==e["monitorUploads"]==0 and q["crtUploads"]==e["crtUploads"] and q["crtPaints"]<=q["crtUploads"] and q["monitorBytes"]==q["monitorUploads"]*392696,"Source upload accounting")
            need(q["attempts"]==q["monitorUploads"]+q["crtUploads"] and q["guards"]==2*e["backend"]["sharedActorTransaction"]["dirtyBatches"] and q["lostChecks"]==5*e["backend"]["sharedActorTransaction"]["dirtyBatches"] and not q["failures"] and q["lastFailure"] is None,"Shared guard transaction proof")
            need(e["rooms"]["player-room"]["clock"]["reduced"] and e["backend"]["typedGestures"]["targetCount"]<=2 and not media(e)["wiiHeld"] and "projectedTargets" not in e["backend"] and not e["fullDrawErrors"] and e["fullDrawChecks"]>0,"Exact typed lanes and full draw guard"); need(e["backend"]["sharedActorTransaction"]["maxProjectedPixels"]<=20000 and e["backend"]["sharedActorTransaction"]["maxProjectedBytes"]<=80000,"Combined cap")
            need(e["runtime"]["queuedInput"]==0 and e["runtime"]["bootCount"]==1,"Runtime input/startup")
        def capture(name):
            c=page.evaluate("__MULTI.capture()");e=c["evidence"]
            png(out/(name+"-world.png"),c["raw"]);(out/(name+"-state.json")).write_text(json.dumps(e,indent=2),encoding="utf8");check(e)
            row={"phase":name,"state":{"runtimeRevision":e["runtime"]["revision"],"media":media(e),"actions":e["runtime"]["independentMonitorActions"],"target":target(e),"gestureCount":e["backend"]["typedGestures"]["targetCount"],"frameCpuMs":e["frameCpuMs"],"monitorSourceSpanMs":e["monitorSourceSpanMs"],"crtSourceMs":e["crtSourceMs"],"uploadCallMs":e["uploadCallMs"]}}
            report["captures"].append(row);save()
            crt=page.evaluate("__MULTI.crtOnlyReference()")
            for k in ("reference","gpuTarget"):png(out/(name+"-crt-"+k+".png"),crt.pop(k))
            need(crt["serial"]==media(e)["serial"],"Source phase mismatch")
            row["crtReference"]=crt
            world=Image.open(out/(name+"-world.png"));world.crop(tuple(crt["crop"])).save(out/(name+"-crt-world-crop.png"))
            row["opaqueCrtPixelsInActualWorld"]=diff(out/(name+"-crt-world-crop.png"),out/(name+"-crt-reference.png"),out/(name+"-crt-reference.png"))
            w=page.evaluate("__MULTI.wiiReference()")
            if w:
                for k in ("reference","gpuTarget"):png(out/(name+"-wii-"+k+".png"),w.pop(k))
                world.crop(tuple(w["crop"])).save(out/(name+"-wii-world-crop.png"))
                row["wiiReference"]=w
                row["opaqueWiiPixelsInActualWorld"]=diff(out/(name+"-wii-world-crop.png"),out/(name+"-wii-reference.png"),out/(name+"-wii-reference.png"))
                need(w["revision"]==player(e)["revision"] and w["previous"]=="playerCompact","Actual same-band source order")
            row["transaction"]=e["backend"]["sharedActorTransaction"];row["typed"]=e["backend"]["typedGestures"];row["fullDrawChecks"]=e["fullDrawChecks"]
            save();return e
        def clickworld(p,label):
            v=state()["view"];b.click(page,v["left"]+p[0]*v["unit"],v["top"]+p[1]*v["unit"]);step(3);e=state();report["trustedActions"].append({"label":label,"media":media(e),"witness":e["runtime"]["inputQueueWitness"],"writes":writes()});save();return e
        initial=capture("reduced-off");need(media(initial)["power"]=="off" and writes()==[],"Reduced saved off boot must not write")
        red=clickworld([272.5,457.5],"reduced-console");step(3);red=capture("reduced-wii")
        need(player(red)["wiiWake"]==1 and player(red)["petPose"]["wii"]["phase"]=="bowling" and media(red)["power"]=="on" and media(red)["revision"].startswith("bowling:") and writes()==[],"Reduced immediate bowling original no persistence write")
        other=browser.context.new_page();other.bring_to_front()
        b.until(page,lambda x:x["hidden"] and x["life"] and not x["life"]["runtime"]["scheduler"]["pending"],"Actual reduced parked",report)
        parked=state();q=target(parked);need(parked["hidden"] and q["textureCount"]==q["allocatedPixels"]==q["monitorSourcePixels"]==q["crtSourcePixels"]==0 and parked["backend"]["typedGestures"]["targetCount"]==0,"Park release CRT source and lane")
        need(q["guards"]==target(red)["guards"],"Park no upload/query")
        time.sleep(.35);p2=state();need(p2["runtime"]["revision"]==parked["runtime"]["revision"] and p2["backend"]==parked["backend"] and page.evaluate("Object.values(__LIFECYCLE_PROBE().hidden).every(n=>n===0)"),"Hidden actual activity")
        report["parked"]={"state":parked,"probe":page.evaluate("__LIFECYCLE_PROBE()")};save()
        page.bring_to_front();b.until(page,lambda x:not x["hidden"],"Actual return",report);step(3)
        returned=capture("reduced-returned");need(media(returned)["power"]=="on" and media(returned)["actions"]==0 and writes()==[] and player(returned)["wiiWake"]==1,"Reduced warm source ownership retained")
        need(returned["runtime"]["assetRegistry"]==red["runtime"]["assetRegistry"] and target(returned)["allocations"]>target(red)["allocations"],"Warm exact bitmap and one texture")
        browser.send("bridge.drain");need(not report["pageErrors"] and not report["foreignRequests"] and not report["errors"],"Browser transport errors")
        report["behaviorPass"]=True
        report["monitorRawPass"]=False # original monitor not selected reduced; previous strict normal remains held
        report["crtRawPass"]=all(c["crtReference"]["raw"]["peak"]<=5 for c in report["captures"])
        report["monitorOpaquePass"]=False # not evaluated
        report["crtOpaquePass"]=all(c["opaqueCrtPixelsInActualWorld"]["peak"]<=5 for c in report["captures"])
        report["strictFullOriginalVisualQualified"]=False
        report["wiiRawPass"]=all(c["wiiReference"]["raw"]["peak"]<=5 and c["wiiReference"]["raw"]["alphaPeak"]==0 for c in report["captures"] if "wiiReference" in c) and any("wiiReference" in c for c in report["captures"])
        report["wiiOpaquePass"]=all(c["opaqueWiiPixelsInActualWorld"]["peak"]<=5 for c in report["captures"] if "wiiReference" in c)
        report["passed"]=all(report[k] for k in ["behaviorPass","crtRawPass","crtOpaquePass","wiiRawPass","wiiOpaquePass"])
        save()
        # Raw/action/oracle evidence is already durable; a single optional
        # compositor shot cannot erase it or establish hardware timings.
        try:
            page.evaluate("document.querySelector('aside').style.visibility='hidden'");page.screenshot(out/"returned-compositor.png")
        except Exception as exc:report["optionalScreenshotError"]=repr(exc)
        finally:save()
    except Exception as exc:report["errors"].append(repr(exc));(out/"exception.txt").write_text(traceback.format_exc(),encoding="utf8")
    finally:server.shutdown();server.server_close();save()
    return 0 if report.get("passed") else 1
if __name__=="__main__":
    a=argparse.ArgumentParser();a.add_argument("stage",type=Path);a.add_argument("out",type=Path);p=a.parse_args();raise SystemExit(main(p.stage.resolve(),p.out.resolve()))
