"""Coherent native dense atlas + ordered stroke batch 10 true Chrome tabs lifecycle only, no FPS claim."""
import argparse,json,re,tempfile,threading,time,traceback
from pathlib import Path
import world_native_pointer_ten_helper as b
def require(ok,msg):b.require(ok,msg)
def cat_active(s):
    if not s["life"]:return False
    p=s["life"]["player"];g=s["life"]["backend"]["typedGestures"]
    return p.get("petPose") and p["petPose"]["kind"]=="petting" and p["petPose"]["side"]=="left" and p["hand"]["reach"]>.99 and p["riders"]==1 and p["locatorPasses"]==0 and g["targetCount"]==2 and 0<g["residentPixels"]<=20000
def check_one_active(pages,active,report):
    snapshots=[b.read(p) for p in pages];report["lastTenSnapshot"]=snapshots;require(sum(not x["hidden"] for x in snapshots)==1 and not snapshots[active]["hidden"],"Exactly one true visible tab")
    for i,s in enumerate(snapshots):
        if i==active:
            e=s["life"];g=e["backend"];q=g["persistentScreens"];tx=g["sharedActorTransaction"]
            require(s["ready"] and not s["error"] and not e["fullDrawErrors"] and e["fullDrawChecks"]==e["runtime"]["submitted"] and e["fullDrawChecks"]>0 and g["analyticSingleSpriteClip"]["enabled"] and s["probe"]["analyticProgramCreates"]==1 and s["probe"]["analyticUniformLocations"]==3 and q["textureCount"]==1 and q["allocatedPixels"]==q["monitorSourcePixels"]==98174 and g["typedGestures"]["targetCount"]<=2 and tx["maxProjectedPixels"]<=20000 and tx["maxProjectedBytes"]<=80000 and not tx["failures"],"Active exact joint resources and GL state")
            continue
        require(s["hidden"],"Actual other document visible")
        if s["ready"]:
            r=s["life"]["runtime"];g=s["life"]["backend"]["typedGestures"]
            require(not r["scheduler"]["pending"] and g["targetCount"]==g["residentPixels"]==0 and s["life"]["backend"]["nativeSpriteShadows"]["targetCount"]==0 and s["life"]["backend"]["persistentScreens"]["textureCount"]==s["life"]["backend"]["persistentScreens"]["monitorSourcePixels"]==s["life"]["backend"]["persistentScreens"]["crtSourcePixels"]==0 and not s["life"]["ui"]["nativeCursorWitness"],f"Hidden tab {i} keeps active renderer/targets/cursor")
            require(not s["life"]["fullDrawErrors"] and s["life"]["runtime"]["assetRegistry"]["retainedBitmaps"]==1 and s["life"]["runtime"]["assetRegistry"]["retainedBitmapPixels"]==221277,"Hidden retained exact original bitmap or GL failure")
            require(s["life"]["backend"]["strokeBatch"]["enabled"] and s["probe"]["strokeVboAllocations"]==1 and s["life"]["backend"]["analyticSingleSpriteClip"]["enabled"] and s["probe"]["analyticProgramCreates"]==1 and s["probe"]["analyticUniformLocations"]==3,"Hidden stroke VBO ownership")
            require(all(v==0 for v in s["probe"]["hidden"].values()) and s["probe"]["readbacks"]==0,f"Hidden tab {i} resources/submissions")
        else:b.zero(s)
    return snapshots
def invariant(earlier,later,i):
    b.same(earlier,later,f"Parked tab {i}")
    for k in ("revision","updateCount","submitted"):
        require(earlier["life"]["runtime"][k]==later["life"]["runtime"][k],f"Hidden tab {i} changed {k}")
    require(earlier["life"]["backend"]==later["life"]["backend"] and earlier["life"]["fullDrawChecks"]==later["life"]["fullDrawChecks"],f"Parked tab {i} changed actor/stroke submissions")
    require(all(earlier["probe"][k]==later["probe"][k] for k in ("draws","offscreenContexts","textureAllocations","textureUploads","glErrorChecks","glLossChecks","strokeVboAllocations","programCreates","analyticProgramCreates","analyticUniformLocations","bufferCreates","rafRequests","readbacks","hidden")),f"Hidden tab {i} draw while parked")
def main(root,out,source):
    stage=b.stage_proof(root,source);out.mkdir(parents=True,exist_ok=True)
    report={"scope":"Actual 10 native Chrome tabs, dense coherent 53-slot typed Wii/TV/monitor + stroke + analytic clip scene, no detached oracle, lifecycle correctness only","stage":stage,"fullWorld":False,"physicalDeviceVerified":False,"performanceMeasured":False,"releaseQualified":False,"pageErrors":[],"foreignRequests":[],"network":[],"errors":[],"initialHidden":[],"warm":[],"returns":[],"catCycles":[]}
    server=b.Server(("127.0.0.1",0),lambda *a,**k:b.Quiet(*a,directory=str(root/"stage"),**k))
    threading.Thread(target=server.serve_forever,daemon=True).start();origin=f"http://127.0.0.1:{server.server_port}";route=origin+"/Site/test/native-pointer-ten.html"
    def save():(out/"ten-tab-proof.json").write_text(json.dumps(report,indent=2)+"\n",encoding="utf8")
    pages=[]
    try:
      with tempfile.TemporaryDirectory() as td,b.NativeChrome(td,origin,report) as browser:
        ctx=browser.context;first=ctx.new_page();pages=[first]
        first.send("Page.addScriptToEvaluateOnNewDocument",{"source":"""(()=>{if(location.origin!==ORIGIN)return;if(!sessionStorage.getItem('__screenSeed')){localStorage.setItem('personalRealm.loungeTvPower','off');sessionStorage.setItem('__screenSeed','1');}})();""".replace("ORIGIN",json.dumps(origin))})
        first.goto(route+"?denseLifecycle=1&denseAtlas=1");s=b.until(first,lambda x:x["ready"] or x["error"],"Normal strict hardware identity",report,100);report["strict"]=s;save()
        software=not s["ready"]
        if software:
            require("HOLD:" in str(s["error"]) and s["probe"]["fetch"]==s["probe"]["decode"]==0,"Strict hardware failed after boot work/nonhardware")
            
        q="?denseLifecycle=1&denseAtlas=1"+("&softwareCorrectness=1" if software else "")
        first.goto(route+q+"&tab=0");report["warm"].append(b.ready(first,software,report));save()
        info=browser.send("Target.getTargetInfo",{"targetId":first.target_id})["targetInfo"];window=browser.send("Browser.getWindowForTarget",{"targetId":first.target_id})["windowId"]
        for i in range(1,10):
            page=ctx.new_page();pages.append(page);first.bring_to_front()
            b.until(page,lambda x:x["hidden"] and x["url"]=="about:blank","Actual hidden blank before app navigation",report)
            ti=browser.send("Target.getTargetInfo",{"targetId":page.target_id})["targetInfo"]
            require(ti.get("browserContextId")==info.get("browserContextId") and browser.send("Browser.getWindowForTarget",{"targetId":page.target_id})["windowId"]==window,"Different actual browser window/context")
            page.goto(route+q+f"&tab={i}");b.until(page,lambda x:x["probe"] and x["canvas"],"Actual hidden entry DOM loaded",report)
            time.sleep(.25);s=b.read(page);b.zero(s);report["initialHidden"].append(s);save()
        require(ctx.actual_page_ids()=={p.target_id for p in pages} and len(pages)==10,"Expected exactly 10 actual native tabs")
        check_one_active(pages,0,report);parked={}
        for i in range(1,10):
            b.activate(pages[i],pages,report);previous=b.park(pages[i-1],report);parked[i-1]=previous
            warm=b.ready(pages[i],software,report);report["warm"].append(warm)
            states=check_one_active(pages,i,report)
            for j,s in parked.items():invariant(s,states[j],j)
            save()
        require(len(report["initialHidden"])==9 and len(report["warm"])==10,"All ten actual tabs warmed")
        atlas=[s["life"]["backend"] for s in report["warm"]]
        require(all(x["uploads"]==55 and x["uploadedPixels"]==16697299 and x["allocatedPixels"]==17777160 and x["pages"]==2 for x in atlas),"Exact same two-page immutable atlas all ten")
        report["nominalAtlasBytesTen"]=sum(x["allocatedPixels"]*4 for x in atlas); report["nominalRetainedMonitorBitmapBytesTen"]=221277*4*10
        require(all(s["probe"]["strokeVboAllocations"]==1 and s["life"]["backend"]["strokeBatch"]["bufferBytes"]==13312 for s in report["warm"]),"Exactly one bounded stroke VBO per native tab")
        report["nominalStrokeVboBytesTen"]=13312*10
        require(all(s["probe"]["analyticProgramCreates"]==1 and s["probe"]["analyticUniformLocations"]==3 and s["life"]["backend"]["analyticSingleSpriteClip"]["enabled"] for s in report["warm"]),"One analytic variant and three retained clip uniforms per warm tab")
        report["analyticProgramAdmissionsTen"]=sum(s["probe"]["analyticProgramCreates"] for s in report["warm"])
        # All ten warmed normal returns, including the tenth after wrapping.
        active=9
        for i in range(10):
            b.activate(pages[i],pages,report);parked[active]=b.park(pages[active],report)
            returned=b.returned(pages[i],parked.pop(i),report);active=i
            states=check_one_active(pages,i,report)
            for j,s in parked.items():invariant(s,states[j],j)
            report["returns"].append({"tab":i,"returned":returned});save()
        # Real journal and live shelf through the same native route, then
        # one actual park/return while maintaining guarded authoritative view.
        j=active;journal_page=pages[j];before_j=b.read(journal_page);before_hits=before_j["life"]["runtime"]["hitActions"];before_clips=before_j["life"]["backend"]["analyticSingleSpriteClip"]["draws"]
        b.click(journal_page,*b.point(before_j,"journal"))
        live=b.until(journal_page,lambda s:s["life"] and s["life"]["runtime"]["hitActions"]==before_hits+1 and s["life"]["library"]["target"]=="open-journal" and s["life"]["library"]["journalActive"] and s["life"]["library"]["liveShelves"] and s["life"]["backend"]["analyticSingleSpriteClip"]["draws"]>before_clips,"Trusted journal activates live shelf analytic path",report,80)
        require(any(e["type"]=="click" and e["trusted"] for e in live["probe"]["events"]) and not live["life"]["fullDrawErrors"],"Actual trusted journal and guarded draw");report["journalAction"]=live;save()
        other=0 if j!=0 else 1
        b.activate(pages[other],pages,report);parked[j]=b.park(journal_page,report);report["journalParked"]=parked[j];b.returned(pages[other],parked.pop(other),report);active=other
        states=check_one_active(pages,other,report)
        for k,s in parked.items():invariant(s,states[k],k)
        b.activate(journal_page,pages,report);parked[other]=b.park(pages[other],report);jr=b.returned(journal_page,parked.pop(j),report);active=j
        require(jr["life"]["runtime"]["hitActions"]==before_hits+1 and jr["life"]["library"]["target"]=="open-journal" and jr["life"]["backend"]["analyticSingleSpriteClip"]["draws"]>=live["life"]["backend"]["analyticSingleSpriteClip"]["draws"],"Original journal event and analytic counters survive return")
        report["journalReturned"]=jr;report["journalCyclePass"]=True;save()
        # Exactly one trusted Wii console click on tab 9 after all ordinary
        # warm returns. Keep the original saved-off storage value; wake is
        # runtime-local and not a second persistent action.
        i=active;page=pages[i];initial=b.read(page);before=initial["life"]["runtime"]["hitActions"];v=initial["life"]["view"]
        require(initial["life"]["media"]["power"]=="off" and page.evaluate("localStorage.getItem('personalRealm.loungeTvPower')")=="off","Saved-off all-tab baseline")
        b.click(page,v["left"]+272.5*v["unit"],v["top"]+457.5*v["unit"])
        wii=b.until(page,lambda s:s["life"] and s["life"]["player"]["wii"] and s["life"]["player"]["wii"]["phase"]=="bowling" and s["life"]["player"]["wiiWake"]==1 and s["life"]["runtime"]["hitActions"]==before+1 and s["life"]["backend"]["typedGestures"]["targetCount"]==1,"One trusted original Wii starts bowling",report,80)
        require(wii["life"]["media"]["power"]=="on" and wii["life"]["media"]["actions"]==0 and wii["life"]["media"]["revision"].startswith("bowling:") and page.evaluate("localStorage.getItem('personalRealm.loungeTvPower')")=="off","Original Wii wake no persistence")
        report["wiiAction"]=wii;save()
        other=0 if i!=0 else 1
        b.activate(pages[other],pages,report);q=b.park(page,report);parked[i]=q;b.returned(pages[other],parked.pop(other),report);active=other
        require(q["life"]["backend"]["typedGestures"]["releases"]>=wii["life"]["backend"]["typedGestures"]["releases"]+1 and q["life"]["backend"]["persistentScreens"]["releases"]>=wii["life"]["backend"]["persistentScreens"]["releases"]+1,"Release gesture and shared screen on park")
        states=check_one_active(pages,other,report)
        for j,s in parked.items():invariant(s,states[j],j)
        report["wiiParked"]=q;save()
        b.activate(page,pages,report);parked[other]=b.park(pages[other],report);b.returned(page,parked.pop(i),report);active=i
        r=b.until(page,lambda s:s["life"] and s["life"]["player"]["wii"] is None and s["life"]["backend"]["typedGestures"]["targetCount"]==0 and s["life"]["backend"]["persistentScreens"]["textureCount"]==1,"Original pointer leave releases Wii pose after warm return",report,80)
        require(r["life"]["runtime"]["hitActions"]==before+1 and r["life"]["player"]["wiiWake"]==1 and r["life"]["media"]["power"]=="on" and r["life"]["media"]["actions"]==0 and page.evaluate("localStorage.getItem('personalRealm.loungeTvPower')")=="off","One original Wii wake, source state preserved")
        require(r["life"]["backend"]["persistentScreens"]["allocations"]>=q["life"]["backend"]["persistentScreens"]["allocations"]+1 and r["probe"]["readbacks"]==0 and not r["life"]["fullDrawErrors"],"Warm rebuild only shared screen")
        report["wiiReturned"]=r;report["wiiCyclePass"]=True;save()
        states=check_one_active(pages,i,report)
        for j,s in parked.items():invariant(s,states[j],j)
        report["finalStates"]=states;save()
        browser.send("bridge.drain")
        require(not report["pageErrors"] and not report["foreignRequests"] and not report["errors"],"Native browser transport/application failure")
        require(not [n for n in report["network"] if n.get("url","").startswith(origin+"/Site/") and n.get("status",0)>=400],"Missing exact staged asset")
        report["tenLoadedNineParked"]=True;report["softwareCorrectnessOnly"]=software
    except Exception as e:
        report["errors"].append(repr(e));(out/"exception.txt").write_text(traceback.format_exc(),encoding="utf8")
    finally:
        server.shutdown();server.server_close();report["passed"]=bool(report.get("tenLoadedNineParked") and len(report["returns"])==10 and report.get("journalCyclePass") and report.get("wiiCyclePass") and not report["errors"]);save()
    return 0 if report["passed"] else 1
if __name__=="__main__":
    p=argparse.ArgumentParser(description=__doc__);p.add_argument("root",type=Path);p.add_argument("out",type=Path);p.add_argument("--source",required=True);a=p.parse_args();raise SystemExit(main(a.root.resolve(),a.out.resolve(),a.source))
