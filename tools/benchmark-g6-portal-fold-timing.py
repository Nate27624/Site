"""Minimal loopback-only A/B trial of exact optional atomic portal transfer.
No per-GL-call instrumentation or frame replay in timed path; native opt-in
profiler only. Hosted software timing is diagnostic, never physical FPS.
"""
import functools,hashlib,http.server,json,pathlib,sys,threading,time,traceback
from playwright.sync_api import sync_playwright
P=pathlib.Path
PRODUCT="1c5398cf8f41a9954c94c8a5f61bad75830c9d5a"
TREE="a11e6ff15f23bab6bc95a9c0336e0fb49f479631"
def need(ok,msg):
    if not ok:raise AssertionError(msg)
class Handler(http.server.SimpleHTTPRequestHandler):
    def log_message(self,*args):pass
def main(root,out):
    out.mkdir();result={"source":PRODUCT,"tree":TREE,"softwareProxy":True,"physicalPerformanceVerified":False,"releaseQualified":False,"runs":[]}
    def save():(out/"report.json").write_text(json.dumps(result,indent=2)+"\n")
    srv=http.server.ThreadingHTTPServer(("127.0.0.1",0),functools.partial(Handler,directory=str(root)))
    threading.Thread(target=srv.serve_forever,daemon=True).start()
    origin=f"http://127.0.0.1:{srv.server_port}"
    try:
      with sync_playwright() as pw:
        browser=pw.chromium.launch(headless=True,args=["--use-angle=swiftshader","--enable-unsafe-swiftshader"])
        try:
          for view,viewport,dpr in (("desktop",{"width":1280,"height":800},1),("compact",{"width":420,"height":720},2)):
            for run,fold in enumerate((False,True,True,False)):
              ctx=browser.new_context(viewport=viewport,device_scale_factor=dpr,reduced_motion="no-preference");page=ctx.new_page();page.bring_to_front()
              row={"view":view,"order":run,"fold":fold,"passed":False,"pageErrors":[]};result["runs"].append(row)
              page.on("pageerror",lambda e:row["pageErrors"].append(str(e)))
              def profile():return page.evaluate("__nativeWorldProfile()")
              try:
                page.goto(origin+"/test/portal-fold-timing.html?softwareCorrectness=1&profile=1&fold="+str(int(fold)),wait_until="domcontentloaded")
                page.wait_for_function("window.__NATIVE_READY===true||window.__NATIVE_ERROR",timeout=90000)
                need(page.evaluate("window.__NATIVE_READY===true"),"Exact candidate boot rejected")
                before=profile();seal=before["sourceSeal"];need(seal["buildCommit"]==PRODUCT and seal["buildTree"]==TREE and before["device"]["gpuWitness"]["correctnessOnly"] is True and page.evaluate("window.__FOLD_TIMING_ARM") is fold,"Exact software timing arm")
                v=before["viewport"];scale_x=v["cssWidth"]/v["backingWidth"];scale_y=v["cssHeight"]/v["backingHeight"];sx,sy,ox,oy=v["projection"]
                def point(x,y):return ((ox+sx*x)*scale_x,(oy+sy*y)*scale_y)
                # Timed scenario: identical wall-duration idle followed by
                # trusted world pointer movement and one original stone click.
                # Browser-native profiler aggregates only, no GPU readback.
                started=time.monotonic();page.wait_for_timeout(4000)
                path=[(560,340),(660,570),(335,419),(615,419),(896,631),(560,340)]
                for i in range(48):
                    page.mouse.move(*point(*path[i%len(path)]));page.wait_for_timeout(100)
                mid=profile();actions=mid["actions"]["portalOpeningActions"]
                page.mouse.click(*point(405.675,278.495))
                page.wait_for_function("n=>__nativeWorldProfile().actions.portalOpeningActions===n+1",arg=actions,timeout=15000,polling=150)
                page.wait_for_timeout(2300);after=profile(); elapsed=(time.monotonic()-started)*1000
                need(after["authority"]["status"]=="ready" and not after["authority"]["blocked"] and not after["authority"]["inputLocked"] and not page.evaluate("window.__NATIVE_ERROR??null") and not row["pageErrors"],"Actual world failed")
                need(after["actions"]["portalOpeningActions"]==actions+1 and after["sourceCounters"]["frames"]>before["sourceCounters"]["frames"]+30,"Missing actual input or submitted frames")
                need(after["sourceCounters"]["allocatedPixels"]==17777160 and after["sourceCounters"]["pages"]==2 and after["sourceCounters"]["uploads"]==55,"Resource inventory drift")
                row.update(passed=True,elapsedMs=elapsed,startupMs=after["entryBoot"]["visibleToFirstSubmissionWallMs"],callbackGap=after["profiler"]["callbackGapMs"],callbackWork=after["profiler"]["callbackWorkMs"],submissionGap=after["profiler"]["successfulSubmissionGapMs"],renderCpu=after["profiler"]["renderAttemptCpuMs"],uiCpu=after["profiler"]["uiServiceCpuMs"],frames=after["sourceCounters"]["frames"]-before["sourceCounters"]["frames"],calls=after["sourceCounters"]["calls"]-before["sourceCounters"]["calls"],portal=after["sourceCounters"]["privatePortalOpening"],shared=after["sourceCounters"]["sharedActorTransaction"],viewport=v,device=after["device"])
              except Exception as e:row["error"]=str(e);row["trace"]=traceback.format_exc()
              finally:save();ctx.close()
        finally:browser.close()
    finally:srv.shutdown();srv.server_close()
    import statistics
    groups={}
    for v in ("desktop","compact"):
      rings={x:[r for r in result["runs"] if r["view"]==v and r["fold"]==x and r["passed"]] for x in (False,True)}
      groups[v]={}
      for label,rs in rings.items():
        if len(rs)!=2:continue
        groups[v][str(label)]={key:statistics.median(r["renderCpu"][key] for r in rs) for key in ("p50","p95","p99","worst")}
      if len(groups[v])==2:
        base=groups[v]["False"]["p95"];cand=groups[v]["True"]["p95"]
        groups[v]["p95DeltaPct"]=100*(cand-base)/base if base else None
    result["summary"]=groups;result["passed"]=all(r["passed"] for r in result["runs"]) and len(result["runs"])==8
    save();print(json.dumps({"passed":result["passed"],"summary":groups,"runs":[{"view":r["view"],"fold":r["fold"],"passed":r["passed"],"error":r.get("error"),"frames":r.get("frames"),"renderCpu":r.get("renderCpu")} for r in result["runs"]]},indent=2))
    if not result["passed"]:raise SystemExit(1)
if __name__=="__main__":main(P(sys.argv[1]),P(sys.argv[2]))
