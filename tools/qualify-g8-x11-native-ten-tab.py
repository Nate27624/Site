"""Actual X11-window-manager focused browser ten loaded same-build tabs; software GL only.
No synthetic visibility, no forced RAF output, no physical FPS claim.
"""
import functools,hashlib,http.server,json,pathlib,sys,threading,time,traceback,tempfile,subprocess,os,urllib.parse
from playwright.sync_api import sync_playwright
P=pathlib.Path
BASE="e948d16eb96b1e65dc2a00a2a2e248c1eb6e2569"
TREE="195c4b25047b2d0cd4be28b93cec24183b2757e5"
def need(ok,msg):
    if not ok:raise AssertionError(msg)
def inventory(root):
    return {f.relative_to(root).as_posix():hashlib.sha256(f.read_bytes()).hexdigest() for f in root.rglob("*") if f.is_file()}
class Handler(http.server.SimpleHTTPRequestHandler):
    events={};lock=threading.Lock()
    def log_message(self,*args):pass
    def do_GET(self):
        url=urllib.parse.urlsplit(self.path)
        if url.path!="/__x11_visibility":return super().do_GET()
        tab=urllib.parse.parse_qs(url.query).get("tab",[""])[0]
        if tab not in ("a","b"):
            self.send_error(400);return
        page=('<!doctype html><meta charset="utf-8"><title>native-visibility-'+tab+'</title><script>'
              'const tab='+json.dumps(tab)+';const send=()=>navigator.sendBeacon("/__visibility_event",JSON.stringify({tab,hidden:document.hidden,state:document.visibilityState}));'
              'document.addEventListener("visibilitychange",send);send();</script>').encode()
        self.send_response(200);self.send_header("Content-Type","text/html");self.send_header("Content-Length",str(len(page)));self.end_headers();self.wfile.write(page)
    def do_POST(self):
        if self.path!="/__visibility_event":self.send_error(404);return
        try:
            q=json.loads(self.rfile.read(int(self.headers["Content-Length"])))
            if q["tab"] not in ("a","b") or q["state"] not in ("visible","hidden") or q["hidden"]!=(q["state"]=="hidden"):raise ValueError("state")
            with self.lock:self.events.setdefault(q["tab"],[]).append(q["state"])
            self.send_response(204);self.end_headers()
        except Exception:self.send_error(400)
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
        def xdo(*args):
            return subprocess.check_output(["xdotool",*args],text=True,stderr=subprocess.STDOUT).strip()
        for _ in range(100):
            try:
                candidates=xdo("search","--onlyvisible","--class","chromium").splitlines()
                if candidates:break
            except subprocess.CalledProcessError:pass
            time.sleep(.2)
        else:raise RuntimeError("No actual X11 Chromium window")
        window=candidates[-1];xdo("windowactivate","--sync",window)
        need(xdo("getwindowfocus")==window,"Window manager could not focus real Chromium window")
        def key(*keys):xdo("key","--clearmodifiers",*keys)
        def navigate(u):
            key("ctrl+l");xdo("type","--clearmodifiers","--delay","1",u);key("Return")
        def wait_visible_states(a,b):
            for _ in range(150):
                with Handler.lock:
                    got={k:v[-1] for k,v in Handler.events.items()}
                if got.get("a")==a and (b is None or got.get("b")==b):return got
                time.sleep(.1)
            raise AssertionError("Native X11 browser never produced actual visibility transitions: "+str(Handler.events))
        origin=f"http://127.0.0.1:{srv.server_port}"
        # Prove native visibility using browser UI keys and server-observed
        # document events BEFORE connecting Playwright or evaluating a page.
        navigate(origin+"/__x11_visibility?tab=a");wait_visible_states("visible",None)
        result["visibilityPreflight"]={"events":Handler.events,"nativeWindow":window,"nativeWindowManager":True,"firstTitle":xdo("getwindowfocus","getwindowname")};save()
        key("ctrl+t");navigate(origin+"/__x11_visibility?tab=b");wait_visible_states("hidden","visible")
        result["visibilityPreflight"]["secondTitle"]=xdo("getwindowfocus","getwindowname");save()
        key("ctrl+1");time.sleep(.3);result["visibilityPreflight"]["returnTitle"]=xdo("getwindowfocus","getwindowname");save();wait_visible_states("visible","hidden")
        result["visibilityPreflight"]["returned"]=True;save()
        key("ctrl+2");wait_visible_states("hidden","visible")
        key("ctrl+w");wait_visible_states("visible",None)
        b=pw.chromium.connect_over_cdp("http://127.0.0.1:"+port)
        ctx=b.contexts[0]
        need(len(ctx.pages)==1,"Native preflight did not leave exactly one tab")
        need(ctx.pages[0].evaluate("document.visibilityState")=="visible","CDP connection changed selected tab visibility")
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
        def select(index):
            if index<8:key("ctrl+"+str(index+1))
            elif index==8:key("ctrl+8");key("ctrl+tab")
            else:key("ctrl+9")
        def visit(index,point,expect_return):
            select(index);p=pages[index]
            p.wait_for_function("document.visibilityState==='visible'",timeout=15000)
            if expect_return:
                def return_evidence():
                    r=profile(p);return {"index":index,"title":p.title(),"docVisibility":p.evaluate("document.visibilityState"),"authority":r["authority"],"cohort":r["tabCohort"]["local"],"recent":r["tabCohort"]["recentLocalTransitions"],"scheduler":r["scheduler"],"boot":r["sourceCounters"]["bootCount"],"recovery":r["sourceCounters"]["recoveryCount"]}
                result.setdefault("returnDiagnostics",[]).append({"before":return_evidence()});save()
                try:p.wait_for_function("()=>{const r=__nativeWorldProfile(),c=r.tabCohort?.local;return !r.authority.blocked&&!r.authority.inputLocked&&r.authority.status==='ready'&&c?.phase==='draw'&&c.lastReturn?.warm===true&&c.lastReturn?.zeroObservedWork===true;}",timeout=30000)
                finally:
                    result["returnDiagnostics"][-1]["after"]=return_evidence();save()
                    print("ACTUAL RETURN",json.dumps(result["returnDiagnostics"][-1],indent=2))
            r=ready(p);motion(p,point);q=brief(p);need(q["tabId"]==identities[index]["tabId"] and q["boot"]==identities[index]["boot"] and q["recovery"]==identities[index]["recovery"],"Unexpected cold rebuild or replacement")
            need(p.evaluate("document.visibilityState")=="visible" and xdo("getwindowfocus")==window,"Selected real foreground lost")
            result["visits"].append({"index":index,"profile":q});save()
        def export(p,label):
            # Exact built-in trusted button; a single foreground census, not ten independent loops.
            with p.expect_download(timeout=30000) as download:
                p.get_by_role("button",name="Download native world performance profile JSON").click()
            raw=P(download.value.path()).read_bytes();(out/(label+".json")).write_bytes(raw);r=json.loads(raw);c=r["tabCohort"]["lastCensus"]
            result["exports"].append({"label":label,"census":c,"callbackGap":r["profiler"]["callbackGapMs"],"callbackWork":r["profiler"]["callbackWorkMs"],"returnDelay":r["profiler"]["returnToFirstSubmissionMs"]});save()
            print("ACTUAL CENSUS",json.dumps({"label":label,"census":c},indent=2))
            need(c and c["responsiveTabs"]==10 and c["observedVisibleTabs"]==1 and c["observedHiddenTabs"]==9 and c["observedParkedReadyZeroWorkTabs"]==9 and not c["unknownPeerIds"] and c["tenTabParkEvidence"] is True,"Ten-tab observed parked proof not satisfied")
            need({x["tabId"] for x in c["rows"]}=={x["tabId"] for x in identities},"Census peers not exact loaded cohort")
            return c
        try:
          for i in range(10):
            if i==0:
                p=ctx.pages[0];navigate(url);p.wait_for_url(url,wait_until="domcontentloaded",timeout=30000)
            else:
                with ctx.expect_page(timeout=30000) as popup:
                    key("ctrl+t");navigate(url)
                p=popup.value;p.wait_for_url(url,wait_until="domcontentloaded",timeout=30000)
            pages.append(p);windows.append(window_for(p));p.on("pageerror",lambda e,i=i:result["errors"].append({"index":i,"error":str(e)}))
            result["nativeWindows"]=list(windows);save()
            need(len(set(windows))==1,"Native Ctrl+T did not create same-window tab: "+str(windows))
            r=ready(p);motion(p,[560,340] if i%2 else [660,570]);q=brief(p)
            need(q["tabId"] not in {x["tabId"] for x in identities},"Duplicate native tab identities");identities.append(q)
            need(p.evaluate("document.visibilityState")=="visible" and xdo("getwindowfocus")==window,"Native loaded tab not visible")
            result["initial"].append({"index":i,"profile":q});save()
          # First census occurs before any return, on the last physically
          # selected tab. This distinguishes nine actual parked peer
          # receipts from the subsequent (possibly cold) first return.
          export(pages[-1],"all-loaded-before-first-return")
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
