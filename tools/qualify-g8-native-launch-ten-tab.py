"""Actual headed browser ten loaded same-build tabs; software GL only.
No synthetic visibility, no forced RAF output, no physical FPS claim.
"""
import functools,hashlib,http.server,json,pathlib,sys,threading,time,traceback,tempfile,subprocess,os
from playwright.sync_api import sync_playwright
P=pathlib.Path
BASE="e948d16eb96b1e65dc2a00a2a2e248c1eb6e2569"
TREE="195c4b25047b2d0cd4be28b93cec24183b2757e5"
def need(ok,msg):
    if not ok:raise AssertionError(msg)
def inventory(root):
    return {f.relative_to(root).as_posix():hashlib.sha256(f.read_bytes()).hexdigest() for f in root.rglob("*") if f.is_file()}
class Handler(http.server.SimpleHTTPRequestHandler):
    def log_message(self,*args):pass
def run(root,out):
    out.mkdir();need((root/"patch/test/g7-coalesce.js").is_file(),"Exact pinned package extracted by workflow")
    result={"build":BASE,"tree":TREE,"hostedSoftwareProxy":True,"physicalFPSVerified":False,"passed":False,"initial":[],"visits":[],"exports":[],"errors":[]}
    def save():(out/"report.json").write_text(json.dumps(result,indent=2)+"\n")
    srv=http.server.ThreadingHTTPServer(("127.0.0.1",0),functools.partial(Handler,directory=str(root)))
    threading.Thread(target=srv.serve_forever,daemon=True).start();url=f"http://127.0.0.1:{srv.server_port}/patch/test/g7-coalesce.html?softwareCorrectness=1&profile=1"
    try:
      with sync_playwright() as pw:
        # Independent native Chromium process: no Playwright launch switches
        # or renderer background overrides. Connect only for observations and trusted input.
        profile_dir=tempfile.TemporaryDirectory(prefix="realm-native-ten-tabs-")
        native_log=(out/"chrome.log").open("wb")
        args=[pw.chromium.executable_path,"--remote-debugging-port=0",f"--user-data-dir={profile_dir.name}","--no-first-run","--no-default-browser-check","--use-angle=swiftshader","--enable-unsafe-swiftshader","--window-size=1360,900","about:blank"]
        if sys.platform.startswith("linux"):args.insert(1,"--no-sandbox")
        proc=subprocess.Popen(args,stdout=native_log,stderr=subprocess.STDOUT)
        for i in range(150):
            if (P(profile_dir.name)/"DevToolsActivePort").exists():break
            time.sleep(.1)
        else:raise RuntimeError("Native Chromium debugging endpoint missing")
        port=(P(profile_dir.name)/"DevToolsActivePort").read_text().splitlines()[0]
        b=pw.chromium.connect_over_cdp("http://127.0.0.1:"+port)
        ctx=b.contexts[0]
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
        def motion(p,point,activate=True):
            r=profile(p);v=r["viewport"];sx,sy,ox,oy=v["projection"];n=r["sourceCounters"]["frames"]
            def project(x,y):return ((ox+sx*x)*v["cssWidth"]/v["backingWidth"],(oy+sy*y)*v["cssHeight"]/v["backingHeight"])
            p.mouse.move(*project(*point));p.wait_for_function("n=>__nativeWorldProfile().sourceCounters.frames>n",arg=n,timeout=30000)
            if activate:
                # Real trusted activation, not merely a redraw.
                n=profile(p)["actions"]["hitActions"];p.mouse.click(*project(761,595))
                p.wait_for_function("n=>__nativeWorldProfile().actions.hitActions>n",arg=n,timeout=30000)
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
                p=ctx.pages[0];p.goto(url,wait_until="domcontentloaded")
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
            motion(pages[0],[560+8*i,340+5*i],False)
          pages[0].wait_for_timeout(1500)
          c=export(pages[0],"all-warm-returned")
          need(c["observedWarmReturns"]==10,"Every actual loaded tab must have a warm zero-work return")
          need(not result["errors"],"Page error")
          result["passed"]=True
        finally:
          save();b.close()
          if proc.poll() is None:proc.terminate()
          proc.wait(timeout=15);native_log.close();profile_dir.cleanup()
    except Exception as e:
        result["failure"]=str(e);result["trace"]=traceback.format_exc();save()
    finally:srv.shutdown();srv.server_close()
    print(json.dumps({"passed":result["passed"],"failure":result.get("failure"),"loaded":len(result["initial"]),"nativeWindows":result.get("nativeWindows"),"visits":len(result["visits"]),"exports":[{"label":x["label"],"responsive":(x["census"] or {}).get("responsiveTabs"),"parked":(x["census"] or {}).get("observedParkedReadyZeroWorkTabs"),"unknown":(x["census"] or {}).get("unknownPeerIds")} for x in result["exports"]]},indent=2))
    if not result["passed"]:raise SystemExit(1)
if __name__=="__main__":run(P(sys.argv[1]),P(sys.argv[2]))
