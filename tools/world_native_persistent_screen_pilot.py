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
    report={"scope":"actual selected 53 source persistent screens; independent faithful original local source, monitor consumed crops and CRT opaque mask only; no full scene parity","physicalDeviceVerified":False,"performanceMeasured":False,"releaseQualified":False,"fullWorld":False,"pageErrors":[],"foreignRequests":[],"network":[],"errors":[],"captures":[],"trustedActions":[]}
    def save():(out/"report.json").write_text(json.dumps(report,indent=2),encoding="utf8")
    save()
    server=b.Server(("127.0.0.1",0),lambda *a,**k:b.Quiet(*a,directory=str(stage),**k));threading.Thread(target=server.serve_forever,daemon=True).start()
    origin=f"http://127.0.0.1:{server.server_port}";route=origin+"/Site/test/native-persistent-screen-pilot.html?persistentScreenPilot=1"
    try:
      with tempfile.TemporaryDirectory() as td,b.NativeChrome(td,origin,report) as browser:
        page=browser.context.new_page()
        page.send("Page.addScriptToEvaluateOnNewDocument",{"source":"""(()=>{if(location.origin!==ORIGIN)return;const key='personalRealm.loungeTvPower';if(!sessionStorage.getItem('__screenSeed')){localStorage.setItem(key,'off');sessionStorage.setItem('__screenSeed','1');}window.__TV_WRITES=[];const set=Storage.prototype.setItem;Storage.prototype.setItem=function(k,v){if(this===localStorage&&k===key)window.__TV_WRITES.push(String(v));return set.call(this,k,v);};})();""".replace("ORIGIN",json.dumps(origin))})
        page.goto(route)
        st=b.until(page,lambda x:x["ready"] or x["error"],"Strict GPU preflight",report,60);report["strict"]=st;save()
        if not st["ready"]:
            need("HOLD:" in str(st["error"]) and st["probe"]["fetch"]==st["probe"]["decode"]==0,"Strict failed after boot work")
            page.goto(route+"&softwareCorrectness=1")
        st=b.until(page,lambda x:x["ready"] or x["error"],"Persistent screens actual first frame",report,80)
        need(st["ready"] and not st["error"],st.get("error"));report["boot"]=st;save()
        def state():return page.evaluate("__MULTI.evidence()")
        def step(n=1):page.evaluate(f"__MULTI.tick({n})");need(not page.evaluate("window.__MULTI_ERROR??null"),"Runtime error")
        def target(e):return e["backend"]["persistentScreens"]
        def media(e):return e["rooms"]["lounge-media"]["state"]
        def player(e):return e["rooms"]["player-room"]["state"]
        def writes():return page.evaluate("window.__TV_WRITES")
        def check(e):
            q=target(e);a=e["runtime"]["assetRegistry"];need(e["backend"]["uploads"]==55 and e["backend"]["allocatedPixels"]==17777160 and e["backend"]["uploadedPixels"]==16697299 and e["backend"]["pages"]==2,"Atlas mismatch")
            need(len(e["runtime"]["trace"])==53 and a["retainedBitmaps"]==1 and a["retainedBitmapPixels"]==221277,"Exact scope / retained bitmap")
            need(q["textureCount"]==1 and q["allocatedPixels"]==98174 and q["monitorSourcePixels"]==98174 and 0<q["crtSourcePixels"]<=5840 and e["sharedTexture"] and "nativeTargets" not in e["backend"],"Shared single texture/source cap")
            need(q["monitorUploads"]==q["monitorPaints"]==e["monitorUploads"] and q["crtUploads"]==e["crtUploads"] and q["crtPaints"]<=q["crtUploads"] and q["monitorBytes"]==q["monitorUploads"]*392696,"Source upload accounting")
            need(q["attempts"]==q["monitorUploads"]+q["crtUploads"] and q["guards"]==2*q["commits"] and q["lostChecks"]==5*q["commits"] and not q["failures"] and q["lastFailure"] is None,"Shared guard transaction proof")
            need(e["backend"]["projectedTargets"]["targetCount"]<=2 and media(e)["wiiHeld"] and player(e)["wii"] is None,"Original Wii route held; separate gesture bounds")
            need(e["runtime"]["queuedInput"]==0 and e["runtime"]["bootCount"]==1,"Runtime input/startup")
        def capture(name):
            c=page.evaluate("__MULTI.capture()");e=c["evidence"];check(e)
            png(out/(name+"-world.png"),c["raw"]);(out/(name+"-state.json")).write_text(json.dumps(e,indent=2),encoding="utf8")
            row={"phase":name,"state":{"runtimeRevision":e["runtime"]["revision"],"media":media(e),"actions":e["runtime"]["independentMonitorActions"],"target":target(e),"gestureCount":e["backend"]["projectedTargets"]["targetCount"],"frameCpuMs":e["frameCpuMs"],"monitorSourceSpanMs":e["monitorSourceSpanMs"],"crtSourceMs":e["crtSourceMs"],"uploadCallMs":e["uploadCallMs"]}}
            report["captures"].append(row);save()
            r=page.evaluate("__MULTI.monitorReference()");crt=r.pop("crt")
            for k in ("reference","gpuTarget","originalOpaquePrefix","originalProjectedOverlay"):png(out/(name+"-monitor-"+k+".png"),r.pop(k))
            for k in ("reference","gpuTarget"):png(out/(name+"-crt-"+k+".png"),crt.pop(k))
            need(r["revision"]==e["rooms"]["desk-monitor"]["revision"] and crt["serial"]==media(e)["serial"],"Source phase mismatch")
            row["monitorReference"]=r;row["crtReference"]=crt
            world=Image.open(out/(name+"-world.png"));world.crop(tuple(r["crop"])).save(out/(name+"-monitor-world-crop.png"));world.crop(tuple(crt["crop"])).save(out/(name+"-crt-world-crop.png"))
            row["opaqueMonitorPixelsInActualWorld"]=diff(out/(name+"-monitor-world-crop.png"),out/(name+"-monitor-originalProjectedOverlay.png"),out/(name+"-monitor-originalProjectedOverlay.png"))
            row["opaqueMonitorContextVsPrefix"]=diff(out/(name+"-monitor-world-crop.png"),out/(name+"-monitor-originalOpaquePrefix.png"))
            row["opaqueCrtPixelsInActualWorld"]=diff(out/(name+"-crt-world-crop.png"),out/(name+"-crt-reference.png"),out/(name+"-crt-reference.png"))
            save();return e
        def clickworld(p,label):
            v=state()["view"];b.click(page,v["left"]+p[0]*v["unit"],v["top"]+p[1]*v["unit"]);step(3);e=state();report["trustedActions"].append({"label":label,"media":media(e),"witness":e["runtime"]["inputQueueWitness"],"writes":writes()});save();return e
        initial=capture("saved-off");need(media(initial)["power"]=="off" and writes()==[],"Saved off boot must not write")
        tv=[266.5,410.5]
        for i,power in enumerate(["on","off","on"]):
            e=clickworld(tv,"tv-"+power);need(media(e)["power"]==power and media(e)["actions"]==i+1 and writes()==["on","off","on"][:i+1],"Original trusted TV power persist")
        serial=media(e)["serial"];wii=clickworld([272.5,457.5],"held-wii");need(media(wii)["actions"]==3 and player(wii)["wii"] is None and player(wii)["wiiWake"]==0 and writes()==["on","off","on"],"Held Wii action/wake")
        v=e["view"];page.move(v["left"]+21*v["unit"],v["top"]+321*v["unit"]);step(3)
        idle=capture("idle-fire");need(media(idle)["serial"]>serial,"Idle fire original source revisions")
        mon=clickworld([995,332],"monitor");need(mon["runtime"]["independentMonitorActions"]==initial["runtime"]["independentMonitorActions"]+1,"Trusted monitor click")
        cat=clickworld(mon["targets"]["cat-left"],"cat-left");step(22)
        active=capture("cat-monitor-fire");need(player(active)["petPose"]["kind"]=="petting" and player(active)["riders"]==1 and active["backend"]["projectedTargets"]["targetCount"]==2 and media(active)["power"]=="on","Real cat pair plus original TV and monitor")
        need(active["rooms"]["desk-monitor"]["activation"]==mon["rooms"]["desk-monitor"]["activation"],"Monitor original shared activation")
        other=browser.context.new_page();other.bring_to_front()
        b.until(page,lambda x:x["hidden"] and x["life"] and not x["life"]["runtime"]["scheduler"]["pending"],"Actual persistent screen parked",report)
        p=state();q=target(p);need(p["hidden"] and q["textureCount"]==q["allocatedPixels"]==q["monitorSourcePixels"]==q["crtSourcePixels"]==0,"Park releases both sources/one texture")
        need(q["guards"]==target(active)["guards"],"Park must not query or upload")
        time.sleep(.35);p2=state();need(p2["runtime"]["revision"]==p["runtime"]["revision"] and p2["backend"]==p["backend"],"Hidden work")
        need(page.evaluate("Object.values(__LIFECYCLE_PROBE().hidden).every(n=>n===0)"),"Hidden native activity")
        report["parked"]={"state":p,"probe":page.evaluate("__LIFECYCLE_PROBE()")};save()
        page.bring_to_front();b.until(page,lambda x:not x["hidden"],"Actual return",report);step(3)
        returned=capture("returned");need(media(returned)["power"]=="on" and media(returned)["actions"]==3 and writes()==["on","off","on"],"Warm TV state preserved")
        need(returned["rooms"]["desk-monitor"]["activation"]==active["rooms"]["desk-monitor"]["activation"] and returned["runtime"]["independentMonitorActions"]==active["runtime"]["independentMonitorActions"],"Return duplicated source action")
        need(returned["runtime"]["assetRegistry"]==active["runtime"]["assetRegistry"] and target(returned)["allocations"]>target(active)["allocations"],"Warm return retains exact bitmap and rebuilds one texture")
        browser.send("bridge.drain");need(not report["pageErrors"] and not report["foreignRequests"] and not report["errors"],"Browser transport errors")
        report["behaviorPass"]=True
        report["monitorRawPass"]=all(c["monitorReference"]["raw"]["peak"]<=5 for c in report["captures"])
        report["crtRawPass"]=all(c["crtReference"]["raw"]["peak"]<=5 for c in report["captures"])
        report["monitorOpaquePass"]=all(c["opaqueMonitorPixelsInActualWorld"]["peak"]<=5 for c in report["captures"])
        report["crtOpaquePass"]=all(c["opaqueCrtPixelsInActualWorld"]["peak"]<=5 for c in report["captures"])
        report["strictFullOriginalVisualQualified"]=False
        report["passed"]=all(report[k] for k in ["behaviorPass","monitorRawPass","crtRawPass","monitorOpaquePass","crtOpaquePass"])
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
