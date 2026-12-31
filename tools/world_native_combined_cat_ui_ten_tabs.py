"""Combined original native cat/UI 10 true Chrome tabs lifecycle only, no FPS claim."""
import argparse,json,re,tempfile,threading,time,traceback
from pathlib import Path
import world_native_combined_cat_ui_lifecycle as b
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
            require(not r["scheduler"]["pending"] and g["targetCount"]==g["residentPixels"]==0 and not s["life"]["ui"]["nativeCursorWitness"],f"Hidden tab {i} keeps active renderer/targets/cursor")
            require(all(v==0 for v in s["probe"]["hidden"].values()),f"Hidden tab {i} resources/submissions")
        else:b.zero(s)
    return snapshots
def invariant(earlier,later,i):
    b.same(earlier,later,f"Parked tab {i}")
    for k in ("revision","updateCount","submitted"):
        require(earlier["life"]["runtime"][k]==later["life"]["runtime"][k],f"Hidden tab {i} changed {k}")
    require(all(earlier["probe"][k]==later["probe"][k] for k in ("draws","offscreenContexts","textureAllocations","textureUploads","hidden")),f"Hidden tab {i} draw while parked")
def main(root,out,source):
    stage=b.stage_proof(root,source);out.mkdir(parents=True)
    report={"scope":"Actual 10 native Chrome tabs, combined cat+UI, no detached oracle, lifecycle correctness only","stage":stage,"fullWorld":False,"physicalDeviceVerified":False,"performanceMeasured":False,"releaseQualified":False,"pageErrors":[],"foreignRequests":[],"network":[],"errors":[],"initialHidden":[],"warm":[],"returns":[],"catCycles":[]}
    server=b.Server(("127.0.0.1",0),lambda *a,**k:b.Quiet(*a,directory=str(root/"stage"),**k))
    threading.Thread(target=server.serve_forever,daemon=True).start();origin=f"http://127.0.0.1:{server.server_port}";route=origin+"/Site/test/native-combined-cat-ui.html"
    def save():(out/"ten-tab-proof.json").write_text(json.dumps(report,indent=2)+"\n",encoding="utf8")
    pages=[]
    try:
      with tempfile.TemporaryDirectory() as td,b.NativeChrome(td,origin,report) as browser:
        ctx=browser.context;first=ctx.new_page();pages=[first]
        first.goto(route+"?combinedLifecycle=1");s=b.until(first,lambda x:x["ready"] or x["error"],"Normal strict hardware identity",report,100);report["strict"]=s;save()
        software=not s["ready"]
        if software:
            require("HOLD:" in str(s["error"]) and s["probe"]["fetch"]==s["probe"]["decode"]==0,"Strict hardware failed after boot work/nonhardware")
            first.goto(route+"?softwareCorrectness=1");s=b.until(first,lambda x:x["ready"] or x["error"],"Flag alone must HOLD",report,60);report["flagOnly"]=s;require(not s["ready"] and "HOLD:" in str(s["error"]),"Unqualified software flag bypass")
        q="?combinedLifecycle=1"+("&softwareCorrectness=1" if software else "")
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
        require(all(x["uploads"]==43 and x["allocatedPixels"]==17340251 and x["pages"]==2 for x in atlas),"Exact same two-page immutable atlas all ten")
        report["nominalAtlasBytesTen"]=sum(x["allocatedPixels"]*4 for x in atlas)
        # All ten warmed normal returns, including the tenth after wrapping.
        active=9
        for i in range(10):
            b.activate(pages[i],pages,report);parked[active]=b.park(pages[active],report)
            returned=b.returned(pages[i],parked.pop(i),report);active=i
            states=check_one_active(pages,i,report)
            for j,s in parked.items():invariant(s,states[j],j)
            report["returns"].append({"tab":i,"returned":returned});save()
        # Two deliberate active cat park/return cycles, first and tenth.
        for i in (0,9):
            if i!=active:
                b.activate(pages[i],pages,report);parked[active]=b.park(pages[active],report);b.returned(pages[i],parked.pop(i),report);active=i
            page=pages[i];before=b.read(page)["life"]["runtime"]["hitActions"];x,y=b.point(b.read(page),"cat-left");b.click(page,x,y)
            pet=b.until(page,cat_active,"Actual native cat engaged",report)
            require(pet["life"]["runtime"]["hitActions"]==before+1,"Trusted cat hit serial")
            other=1 if i==0 else 0
            b.activate(pages[other],pages,report);p=b.park(page,report);parked[i]=p;b.returned(pages[other],parked.pop(other),report);active=other
            require(p["life"]["backend"]["projectedTargets"]["releases"]>=pet["life"]["backend"]["projectedTargets"]["releases"]+2,"Active projected park release")
            states=check_one_active(pages,other,report)
            for j,s in parked.items():invariant(s,states[j],j)
            b.activate(page,pages,report);parked[other]=b.park(pages[other],report);b.returned(page,parked.pop(i),report);active=i
            r=b.until(page,cat_active,"Actual native cat active return",report)
            require(r["life"]["runtime"]["hitActions"]==before+1 and r["life"]["backend"]["projectedTargets"]["uploads"]>=p["life"]["backend"]["projectedTargets"]["uploads"]+2 and r["probe"]["offscreenContexts"]>=p["probe"]["offscreenContexts"]+2,"Actual source target reconstruction")
            x,y=b.point(r,"cat-leave");page.move(x,y)
            departed=b.until(page,lambda s:s["life"] and s["life"]["player"]["ordinary"] and s["life"]["backend"]["projectedTargets"]["targetCount"]==0,"Actual native cat departure",report)
            report["catCycles"].append({"tab":i,"pet":pet,"parked":p,"returned":r,"departed":departed,"offscreenContextsDelta":r["probe"]["offscreenContexts"]-p["probe"]["offscreenContexts"],"textureAllocationsDelta":r["probe"]["textureAllocations"]-p["probe"]["textureAllocations"]})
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
        server.shutdown();server.server_close();report["passed"]=bool(report.get("tenLoadedNineParked") and len(report["returns"])==10 and len(report["catCycles"])==2 and not report["errors"]);save()
    return 0 if report["passed"] else 1
if __name__=="__main__":
    p=argparse.ArgumentParser(description=__doc__);p.add_argument("root",type=Path);p.add_argument("out",type=Path);p.add_argument("--source",required=True);a=p.parse_args();raise SystemExit(main(a.root.resolve(),a.out.resolve(),a.source))
