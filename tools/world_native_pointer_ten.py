"""Coherent native dense atlas + ordered stroke batch 10 true Chrome tabs lifecycle only, no FPS claim."""
import argparse,json,re,tempfile,threading,time,traceback
from pathlib import Path
import world_native_pointer_ten_helper as b
def require(ok,msg):b.require(ok,msg)
def cat_active(s):
    if not s["life"]:return False
    p=s["life"]["player"];g=s["life"]["backend"]["projectedTargets"]
    return p.get("petPose") and p["petPose"]["kind"]=="petting" and p["petPose"]["side"]=="left" and p["hand"]["reach"]>.99 and p["riders"]==1 and p["locatorPasses"]==0 and g["targetCount"]==2 and 0<g["residentPixels"]<=20000
def check_one_active(pages,active,report):
    snapshots=[b.read(p) for p in pages];report["lastTenSnapshot"]=snapshots;require(sum(not x["hidden"] for x in snapshots)==1 and not snapshots[active]["hidden"],"Exactly one true visible tab")
    for i,s in enumerate(snapshots):
        if i==active:continue
        require(s["hidden"],"Actual other document visible")
        if s["ready"]:
            r=s["life"]["runtime"];g=s["life"]["backend"]["projectedTargets"]
            require(not r["scheduler"]["pending"] and g["targetCount"]==g["residentPixels"]==0 and s["life"]["backend"]["nativeSpriteShadows"]["targetCount"]==0 and not s["life"]["ui"]["nativeCursorWitness"],f"Hidden tab {i} keeps active renderer/targets/cursor")
            require(s["life"]["backend"]["strokeBatch"]["enabled"] and s["probe"]["strokeVboAllocations"]==1,"Hidden stroke VBO ownership")
            require(all(v==0 for v in s["probe"]["hidden"].values()) and s["probe"]["readbacks"]==0,f"Hidden tab {i} resources/submissions")
        else:b.zero(s)
    return snapshots
def invariant(earlier,later,i):
    b.same(earlier,later,f"Parked tab {i}")
    for k in ("revision","updateCount","submitted"):
        require(earlier["life"]["runtime"][k]==later["life"]["runtime"][k],f"Hidden tab {i} changed {k}")
    require(earlier["life"]["backend"]["strokeBatch"]==later["life"]["backend"]["strokeBatch"],f"Parked tab {i} changed stroke submissions")
    require(all(earlier["probe"][k]==later["probe"][k] for k in ("draws","offscreenContexts","textureAllocations","textureUploads","strokeVboAllocations","bufferCreates","rafRequests","readbacks","hidden")),f"Hidden tab {i} draw while parked")
def main(root,out,source):
    stage=b.stage_proof(root,source);out.mkdir(parents=True,exist_ok=True)
    report={"scope":"Actual 10 native Chrome tabs, dense coherent 51-slot scene, no detached oracle, lifecycle correctness only","stage":stage,"fullWorld":False,"physicalDeviceVerified":False,"performanceMeasured":False,"releaseQualified":False,"pageErrors":[],"foreignRequests":[],"network":[],"errors":[],"initialHidden":[],"warm":[],"returns":[],"catCycles":[]}
    server=b.Server(("127.0.0.1",0),lambda *a,**k:b.Quiet(*a,directory=str(root/"stage"),**k))
    threading.Thread(target=server.serve_forever,daemon=True).start();origin=f"http://127.0.0.1:{server.server_port}";route=origin+"/Site/test/native-pointer-ten.html"
    def save():(out/"ten-tab-proof.json").write_text(json.dumps(report,indent=2)+"\n",encoding="utf8")
    pages=[]
    try:
      with tempfile.TemporaryDirectory() as td,b.NativeChrome(td,origin,report) as browser:
        ctx=browser.context;first=ctx.new_page();pages=[first]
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
        require(all(x["uploads"]==54 and x["uploadedPixels"]==16476022 and x["allocatedPixels"]==17777160 and x["pages"]==2 for x in atlas),"Exact same two-page immutable atlas all ten")
        report["nominalAtlasBytesTen"]=sum(x["allocatedPixels"]*4 for x in atlas)
        require(all(s["probe"]["strokeVboAllocations"]==1 and s["life"]["backend"]["strokeBatch"]["bufferBytes"]==13312 for s in report["warm"]),"Exactly one bounded stroke VBO per native tab")
        report["nominalStrokeVboBytesTen"]=13312*10
        # All ten warmed normal returns, including the tenth after wrapping.
        active=9
        for i in range(10):
            b.activate(pages[i],pages,report);parked[active]=b.park(pages[active],report)
            returned=b.returned(pages[i],parked.pop(i),report);active=i
            states=check_one_active(pages,i,report)
            for j,s in parked.items():invariant(s,states[j],j)
            report["returns"].append({"tab":i,"returned":returned});save()
        # One trusted pond feed on tab 9, park active native shadows, return.
        i=active;page=pages[i];initial=b.read(page);before=initial["life"]["runtime"]["hitActions"];feeds=initial["life"]["pond"]["pond"]["feeds"]
        x,y=b.point(initial,"pond");b.click(page,x,y)
        fed=b.until(page,lambda s:s["life"] and s["life"]["pond"]["pond"]["feeds"]==feeds+1 and s["life"]["runtime"]["hitActions"]==before+1 and s["life"]["backend"]["nativeSpriteShadows"]["targetCount"]==2,"Trusted pond feed + native shadows",report)
        report["pondFed"]=fed;save()
        other=0 if i!=0 else 1
        b.activate(pages[other],pages,report);p=b.park(page,report);parked[i]=p;b.returned(pages[other],parked.pop(other),report);active=other
        sh=lambda s:s["life"]["backend"]["nativeSpriteShadows"]
        require(sh(p)["targetCount"]==sh(p)["residentPixels"]==0 and sh(p)["releases"]>=sh(fed)["releases"]+2,"Pond shadow release")
        states=check_one_active(pages,other,report)
        for j,s in parked.items():invariant(s,states[j],j)
        report["pondParked"]=p;save()
        b.activate(page,pages,report);parked[other]=b.park(pages[other],report);b.returned(page,parked.pop(i),report);active=i
        r=b.until(page,lambda s:s["life"] and sh(s)["targetCount"]==2,"Native pond shadow returns",report)
        require(r["life"]["runtime"]["hitActions"]==before+1 and r["life"]["pond"]["pond"]["feeds"]==feeds+1 and sh(r)["allocations"]>=sh(p)["allocations"]+2,"Pond state / shadows reconstruct without duplicate feed")
        require(r["probe"]["readbacks"]==0,"No framebuffer readbacks")
        report["pondReturned"]=r;report["pondCyclePass"]=True;save()
        # Trusted original journal and previously qualified static tree locator
        # on the returned active tab; no new action in any parked tab.
        before=r["life"]["runtime"]["hitActions"];events=r["life"]["library"]["events"]
        x,y=b.point(r,"journal");b.click(page,x,y)
        journal=b.until(page,lambda s:s["life"] and s["life"]["library"]["events"]==events+1 and s["life"]["runtime"]["hitActions"]==before+1 and s["life"]["library"]["target"]=="open-journal","Trusted original journal after warm return",report)
        report["journalAction"]=journal;save()
        v=journal["life"]["view"];page.move(v["left"]+128*v["unit"],v["top"]+476*v["unit"])
        tree=b.until(page,lambda s:s["life"] and s["life"]["player"]["staticTreeMask"] is False and s["life"]["player"]["locatorPasses"]==1 and s["life"]["player"]["riders"]==1 and s["life"]["player"]["ordinary"] and s["life"]["runtime"]["hitActions"]==before+1,"Actual original static tree locator",report)
        require(tree["life"]["player"]["band"]=="tree" and tree["canvas"]["cursor"]=="none" and tree["probe"]["strokeVboAllocations"]==1,"Tree locator or stroke VBO ownership")
        report["treeLocator"]=tree;report["journalTreePass"]=True;save()
        states=check_one_active(pages,i,report)
        for j,s in parked.items():invariant(s,states[j],j)
        save()
        browser.send("bridge.drain")
        require(not report["pageErrors"] and not report["foreignRequests"] and not report["errors"],"Native browser transport/application failure")
        require(not [n for n in report["network"] if n.get("url","").startswith(origin+"/Site/") and n.get("status",0)>=400],"Missing exact staged asset")
        report["tenLoadedNineParked"]=True;report["softwareCorrectnessOnly"]=software
    except Exception as e:
        report["errors"].append(repr(e));(out/"exception.txt").write_text(traceback.format_exc(),encoding="utf8")
    finally:
        server.shutdown();server.server_close();report["passed"]=bool(report.get("tenLoadedNineParked") and len(report["returns"])==10 and report.get("pondCyclePass") and report.get("journalTreePass") and not report["errors"]);save()
    return 0 if report["passed"] else 1
if __name__=="__main__":
    p=argparse.ArgumentParser(description=__doc__);p.add_argument("root",type=Path);p.add_argument("out",type=Path);p.add_argument("--source",required=True);a=p.parse_args();raise SystemExit(main(a.root.resolve(),a.out.resolve(),a.source))
