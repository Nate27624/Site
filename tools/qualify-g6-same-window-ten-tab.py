"""Actual headed browser ten loaded same-build tabs; software GL only.
No synthetic visibility, no forced RAF output, no physical FPS claim.
"""
import functools,hashlib,http.server,json,pathlib,sys,threading,time,traceback
from playwright.sync_api import sync_playwright
P=pathlib.Path
BASE="607ee5a03b0454346e5adce69d3cf59b968f63d5"
TREE="4eb9d0fb0820eb7d36d478295e0e3e1c5750be8c"
def need(ok,msg):
    if not ok:raise AssertionError(msg)
def inventory(root):
    return {f.relative_to(root).as_posix():hashlib.sha256(f.read_bytes()).hexdigest() for f in root.rglob("*") if f.is_file()}
class Handler(http.server.SimpleHTTPRequestHandler):
    def log_message(self,*args):pass
def run(root,out):
    out.mkdir();prov=json.loads((root/"provenance.json").read_text())
    need(prov["normalBuildCommit"]==BASE and prov["normalBuildTree"]==TREE and inventory(root/"world")==prov["world"]["files"],"Exact source and stage")
    result={"build":BASE,"tree":TREE,"hostedSoftwareProxy":True,"physicalFPSVerified":False,"passed":False,"initial":[],"visits":[],"exports":[],"errors":[]}
    def save():(out/"report.json").write_text(json.dumps(result,indent=2)+"\n")
    srv=http.server.ThreadingHTTPServer(("127.0.0.1",0),functools.partial(Handler,directory=str(root)))
    threading.Thread(target=srv.serve_forever,daemon=True).start();url=f"http://127.0.0.1:{srv.server_port}/world/test/cursor.html?softwareCorrectness=1&profile=1"
    try:
      with sync_playwright() as pw:
        b=pw.chromium.launch(headless=False,ignore_default_args=["--disable-back-forward-cache","--disable-background-timer-throttling","--disable-renderer-backgrounding","--disable-backgrounding-occluded-windows"],args=["--use-angle=swiftshader","--enable-unsafe-swiftshader","--window-size=1360,900"])
        ctx=b.new_context(viewport={"width":1280,"height":800},device_scale_factor=1,accept_downloads=True)
        pages=[];identities=[];windows=[];browser_cdp=b.new_browser_cdp_session()
        def profile(p):return p.evaluate("__nativeWorldProfile()")
        def brief(p):
            r=profile(p)
            need(r["sourceSeal"]["buildCommit"]==BASE and r["sourceSeal"]["buildTree"]==TREE and r["device"]["gpuWitness"]["correctnessOnly"] is True,"Exact loopback native build")
            c=r["tabCohort"];need(c and c["channelAvailable"],"Real cohort missing")
            return {"tabId":c["tabId"],"local":c["local"],"authority":r["authority"],"boot":r["sourceCounters"]["bootCount"],"recovery":r["sourceCounters"]["recoveryCount"],"visibility":r["device"]["visibility"]}
        def ready(p):
            p.wait_for_function("window.__NATIVE_READY===true||window.__NATIVE_ERROR",timeout=90000)
            need(p.evaluate("window.__NATIVE_READY===true"),"Native boot rejected "+str(p.evaluate("window.__NATIVE_ERROR??null")))
            p.wait_for_function("()=>{const r=__nativeWorldProfile();return !document.hidden&&r.authority.status==='ready'&&!r.authority.blocked&&!r.authority.inputLocked&&r.tabCohort?.local?.phase==='draw';}",timeout=30000)
            return brief(p)
        def motion(p,point):
            s=p.evaluate("__EXTRA.snapshot()");v=s["view"];n=s["runtime"]["submitted"];p.mouse.move(v["left"]+point[0]*v["unit"],v["top"]+point[1]*v["unit"])
            p.wait_for_function("a=>{const q=__EXTRA.snapshot(),p=q.rooms['player-room']?.player;return q.runtime.status==='ready'&&q.runtime.submitted>a.n&&p&&Math.hypot(p[0]-a.p[0],p[1]-a.p[1])<4;}",arg={"n":n,"p":point},timeout=15000)
        def window_for(p):
            session=ctx.new_cdp_session(p)
            try:
                info=session.send("Target.getTargetInfo")["targetInfo"]
                return browser_cdp.send("Browser.getWindowForTarget",{"targetId":info["targetId"]})["windowId"]
            finally:session.detach()
        def visibility(active):
            rows=[p.evaluate("document.visibilityState") for p in pages]
            result["nativeWindows"]=windows
            need(len(set(windows))==1,"Tabs not in one actual browser window: "+str(windows))
            need(rows[active]=="visible" and rows.count("visible")==1 and all(v in ("visible","hidden") for v in rows),"No genuine single foreground: "+str(rows))
            return rows
        def visit(index,point,expect_return):
            p=pages[index];p.bring_to_front()
            p.wait_for_function("document.visibilityState==='visible'",timeout=15000)
            if expect_return:
                p.wait_for_function("()=>{const r=__nativeWorldProfile(),c=r.tabCohort?.local;return !r.authority.blocked&&!r.authority.inputLocked&&r.authority.status==='ready'&&c?.phase==='draw'&&c.lastReturn?.warm===true&&c.lastReturn?.zeroObservedWork===true;}",timeout=30000)
            r=ready(p);motion(p,point);q=brief(p);need(q["tabId"]==identities[index]["tabId"] and q["boot"]==identities[index]["boot"] and q["recovery"]==identities[index]["recovery"],"Unexpected cold rebuild or replacement")
            result["visits"].append({"index":index,"visibility":visibility(index),"profile":q});save()
        def export(p,label):
            # Exact built-in trusted button; a single foreground census, not ten independent loops.
            with p.expect_download(timeout=30000) as download:
                p.get_by_role("button",name="Download native world performance profile JSON").click()
            raw=P(download.value.path()).read_bytes();(out/(label+".json")).write_bytes(raw);r=json.loads(raw);c=r["tabCohort"]["lastCensus"]
            result["exports"].append({"label":label,"census":c,"callbackGap":r["profiler"]["callbackGapMs"],"callbackWork":r["profiler"]["callbackWorkMs"],"returnDelay":r["profiler"]["returnToFirstSubmissionMs"]});save()
            need(c and c["responsiveTabs"]==10 and c["observedVisibleTabs"]==1 and c["observedHiddenTabs"]==9 and c["observedParkedReadyZeroWorkTabs"]==9 and not c["unknownPeerIds"] and c["tenTabParkEvidence"] is True,"Ten-tab observed parked proof not satisfied")
            need({x["tabId"] for x in c["rows"]}=={x["tabId"] for x in identities},"Census peers not exact loaded cohort")
            return c
        try:
          for i in range(10):
            if i==0:
                p=ctx.new_page();p.goto(url,wait_until="domcontentloaded")
            else:
                # Playwright new_page created multiple visible browser documents in
                # the previous real run. Use a real trusted new-tab link instead.
                opener=pages[-1]
                opener.evaluate("""url=>{const a=document.createElement('a');a.id='history-test-new-tab';a.href=url;a.target='_blank';a.rel='noopener';a.textContent='Open qualification tab';a.style.cssText='position:fixed;left:10px;bottom:10px;padding:10px;z-index:10000;background:white;color:black;cursor:pointer';document.body.append(a);}""",url)
                with ctx.expect_page(timeout=15000) as popup:
                    opener.locator("#history-test-new-tab").click()
                p=popup.value
                opener.evaluate("document.querySelector('#history-test-new-tab')?.remove()")
                p.wait_for_url(url,wait_until="domcontentloaded",timeout=30000)
            pages.append(p);windows.append(window_for(p));p.on("pageerror",lambda e,i=i:result["errors"].append({"index":i,"error":str(e)}));p.bring_to_front()
            result["nativeWindows"]=list(windows);save()
            need(len(set(windows))==1,"Trusted link did not create same-window tab: "+str(windows))
            r=ready(p);motion(p,[560,340] if i%2 else [660,570]);q=brief(p)
            need(q["tabId"] not in {x["tabId"] for x in identities},"Duplicate native tab identities");identities.append(q)
            result["initial"].append({"index":i,"visibility":visibility(i),"profile":q});save()
          # Return to the first document after visiting all 9 others.
          visit(0,[560,340],True);export(pages[0],"first-return")
          # Actually revisit every warm hidden runtime and exercise trusted movement.
          for i in range(1,10):visit(i,[660,570] if i%2 else [560,340],True)
          visit(0,[660,570],True)
          # Sample real moving foreground while nine loaded tabs remain genuinely hidden,
          # with no extra work requested in the background. Data is diagnostic CPU only.
          for i in range(12):
            motion(pages[0],[560+8*i,340+5*i])
          pages[0].wait_for_timeout(1500)
          c=export(pages[0],"all-warm-returned")
          need(c["observedWarmReturns"]==10,"Every actual loaded tab must have a warm zero-work return")
          need(not result["errors"],"Page error")
          result["passed"]=True
        finally:
          save();ctx.close();b.close()
    except Exception as e:
        result["failure"]=str(e);result["trace"]=traceback.format_exc();save()
    finally:srv.shutdown();srv.server_close()
    print(json.dumps({"passed":result["passed"],"failure":result.get("failure"),"loaded":len(result["initial"]),"nativeWindows":result.get("nativeWindows"),"visits":len(result["visits"]),"exports":[{"label":x["label"],"responsive":(x["census"] or {}).get("responsiveTabs"),"parked":(x["census"] or {}).get("observedParkedReadyZeroWorkTabs"),"unknown":(x["census"] or {}).get("unknownPeerIds")} for x in result["exports"]]},indent=2))
    if not result["passed"]:raise SystemExit(1)
if __name__=="__main__":run(P(sys.argv[1]),P(sys.argv[2]))
