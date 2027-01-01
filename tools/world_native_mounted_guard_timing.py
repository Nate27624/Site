"""One isolated actual behavior diagnostic; no repeat static/visibility matrix."""
import os,argparse,collections,functools,hashlib,http.server,json,pathlib,threading,traceback
from urllib.parse import urlsplit
from playwright.sync_api import sync_playwright
class Handler(http.server.SimpleHTTPRequestHandler):
    protocol_version="HTTP/1.1"
    extensions_map={**http.server.SimpleHTTPRequestHandler.extensions_map,".js":"text/javascript",".json":"application/json",".bin":"application/octet-stream"}
    def log_message(self,*args):pass
def need(ok,m):
    if not ok:raise AssertionError(m)
def dump(p,x):p.write_text(json.dumps(x,indent=2))
def snap(p):return p.evaluate("window.__PRIVATE_DIAG.snapshot()")
def static_counts(q):
    b=q["backend"];a=b["privateResponsiveAtlas"]
    return [b["uploads"],b["allocatedPixels"],b["pages"],a["acceptedWrites"],a["acceptedPixels"]]
def check_authority(q):
    r=q["runtime"];h=q["host"]
    need(r["status"]=="ready" and not r["viewAuthority"]["blocked"] and not r["viewAuthority"]["inputLocked"],"Runtime not open")
    need(h["phase"]=="open" and h["finalFloor"]==r["viewAuthority"]["ingressBoundary"] and h["publications"]==r["viewAuthority"]["ingressEpoch"],"Actual shared publication floor disagreement")
def wait(p,expr,timeout=12000):p.wait_for_function(expr,timeout=timeout,polling=100)
def pump(p,n=12):
    q=snap(p)
    if q["heldClock"]["budget"]==0 and not q["heldClock"]["stopped"] and p.evaluate("!document.hidden"):
        p.evaluate("(n)=>window.__PRIVATE_DIAG.step(n)",n)
def settle(p,width=None,limit=20):
    for _ in range(limit):
        q=snap(p)
        if q["runtime"]["status"]=="renderer-held":raise AssertionError("HOLD "+str(q["runtime"]["failure"]))
        if q["runtime"]["status"]=="ready" and not q["runtime"]["viewAuthority"]["blocked"] and not q["runtime"]["viewAuthority"]["inputLocked"] and (width is None or q["view"]["w"]==width):
            check_authority(q);return q
        pump(p,8);p.wait_for_timeout(120)
    raise AssertionError("Responsive view not settled: "+str(snap(p)["host"]))
def point(p,key):
    q=snap(p);x,y=p.evaluate("(k)=>window.__PRIVATE_DIAG.targets()[k]",key);v=q["view"]
    return v["left"]+x*v["unit"],v["top"]+y*v["unit"]
def click_scene(p,key):
    x,y=point(p,key);p.mouse.move(x,y);pump(p,4);p.mouse.down();p.mouse.up();pump(p,5)
    return [x,y]
def draft_field(p):
    return p.locator("#compose input[name=title]")
def draft_state(p):
    f=draft_field(p)
    return f.evaluate("(el)=>({value:el.value,start:el.selectionStart,end:el.selectionEnd,focused:el.getRootNode().activeElement===el,open:el.getRootNode().querySelector('dialog').open})")
def current_report(p,r,folder,label):
    q=snap(p);r[label]=q;dump(folder/"report.json",r);return q

SOURCE="fc066f2d4d77c416c348ab8e7d1d35d5821c658d"
TREE="e4bd86caa7579d179b9221d474a4914e2baf00a6"
def verify_stage(root):
    raw=(root/"stage.sha256").read_bytes()
    expected={}
    for line in raw.decode().splitlines():
        digest,path=line.split("  stage/",1);need(path not in expected,"Duplicate inventory");expected[path]=digest
    files={p.relative_to(root/"stage").as_posix():hashlib.sha256(p.read_bytes()).hexdigest() for p in (root/"stage").rglob("*") if p.is_file() and not p.is_symlink()}
    need(len(expected)==99 and files==expected,"Exact staged file inventory drift")
    provenance=json.loads((root/"provenance.json").read_bytes());need(provenance["sourceCommit"]==os.environ["GITHUB_SHA"] and provenance["sourceTree"]==os.environ["EXACT_FIXTURE_TREE"] and provenance["parent"]==SOURCE and provenance["parentTree"]==TREE and provenance["stageSHA256"]==hashlib.sha256(raw).hexdigest() and provenance["bundleSHA256"]==expected["test/native-mounted-responsive-actual-entry.js"],"Exact stage provenance drift")
    return provenance
def screenshot(p,r,folder,label):
    try:
        f=folder/(label+".png");p.screenshot(path=str(f),scale="device",animations="allow",timeout=5000);r.setdefault("screenshots",{})[label]=hashlib.sha256(f.read_bytes()).hexdigest()
    except Exception as ex:r.setdefault("screenshotErrors",[]).append(label+": "+str(ex))
    dump(folder/"report.json",r)
def checkpoint(p,r,folder,label):
    q=current_report(p,r,folder,label);print(label+" "+json.dumps({"status":q["runtime"]["status"],"host":q["host"]["phase"],"owner":q["host"]["arbiter"]["owner"],"revision":q["runtime"]["revision"],"submitted":q["runtime"]["submitted"],"view":q["view"]["w"] if q.get("view") else None,"epoch":q["host"]["epoch"],"publication":q["host"]["publications"],"delayed":q["delayed"]}),flush=True);return q
def open_mail(p,r,folder):
    pt=click_scene(p,"mailbox");wait(p,"window.__PRIVATE_DIAG.snapshot().host.arbiter.owner==='mailbox'")
    q=checkpoint(p,r,folder,"mailOpened");need(q["host"]["mail"]["reportedOpen"],"Original actual mailbox owner not open")
    p.locator("#write").click(timeout=5000);f=draft_field(p);f.click(timeout=5000);p.keyboard.type("Private draft check");p.keyboard.press("Shift+ArrowLeft")
    old=draft_state(p);r["mailPoint"]=pt;r["draftBefore"]=old;dump(folder/"report.json",r);screenshot(p,r,folder,"draft-before")
    need(old["value"]=="Private draft check" and old["focused"] and old["open"],"Actual trusted keyboard draft/focus missing")
    return old
def storage(p):
    v=p.evaluate("Object.keys(localStorage).sort().map(k=>[k,localStorage.getItem(k)])")
    return {"keys":len(v),"sha256":hashlib.sha256(json.dumps(v,separators=(",",":")).encode()).hexdigest()}
def timing(p):return p.evaluate("window.__PRIVATE_DIAG.timing()")
def terminal_arm(p,r,folder):
    old=open_mail(p,r,folder);before=snap(p)
    oldstore=storage(p);r["storageBefore"]=oldstore
    bounds=p.locator("#close").bounding_box(timeout=5000)
    need(bounds,"Actual close target missing")
    p.evaluate("window.__PRIVATE_DIAG.loseNextDraw()");p.set_viewport_size({"width":391,"height":844})
    for i in range(20):
        q=snap(p)
        if q["runtime"]["status"] in ("renderer-held","context-lost") and any(x["kind"]=="native-contextlost" for x in timing(p)):break
        pump(p,4);p.wait_for_timeout(100)
    end=checkpoint(p,r,folder,"nativeLossObserved")
    state=draft_state(p);events=timing(p)
    r["timingBeforeInput"]=events;r["draftAfterLoss"]=state;r["storageAfterLoss"]=storage(p);dump(folder/"report.json",r);screenshot(p,r,folder,"loss")
    req=next(i for i,x in enumerate(events) if x["kind"]=="loss-request-return")
    relevant=events[req:];first=next((x for x in relevant if x["lost"] is True),None)
    floors=[x for x in relevant if x["kind"]=="publication-floor"]
    actual=[x for x in relevant if x["kind"]=="native-contextlost" and x["trusted"]]
    need(actual and first,"No real observable trusted native loss")
    # The floor callback records after the arbiter already published. Its lost
    # flag is not evidence of loss before that earlier publication.
    pre=[x for x in relevant if x["kind"] in ("loss-request-return","accept-before","accept-after","confirm-before","confirm-after") and x["lost"] is True]
    if pre and (not floors or pre[0]["stamp"]<floors[0]["floor"]):
        r["classification"]="observable-before-floor"
        need(not floors and end["runtime"]["status"]=="renderer-held" and end["host"]["terminal"] and end["host"]["publications"]==before["host"]["publications"],"Pre-floor loss admitted publication")
    elif floors and all(x["stamp"]>=floors[0]["floor"] for x in relevant if x["lost"] is True):
        r["classification"]="observable-after-floor"
        need(len(floors)==1 and end["host"]["publications"]==before["host"]["publications"]+1 and end["runtime"]["status"]=="context-lost" and not end["host"]["terminal"],"Post-floor loss did not cleanly revoke")
    else:
        r["classification"]="hold-ambiguous-native-order";dump(folder/"report.json",r);raise AssertionError("Ambiguous actual loss vs publication order")
    need(end["runtime"]["viewAuthority"]["ingressBoundary"] is None and end["host"]["phase"]==("held" if r["classification"]=="observable-before-floor" else "locked") and state["value"]==old["value"] and state["open"] and state["start"]==old["start"] and state["end"]==old["end"] and r["storageAfterLoss"]==oldstore,"Loss failed to revoke/preserve draft/storage")
    p.keyboard.type("X");p.mouse.click(bounds["x"]+bounds["width"]/2,bounds["y"]+bounds["height"]/2)
    after=checkpoint(p,r,folder,"afterAttemptedRealInput");state=draft_state(p)
    r["timingAfterInput"]=timing(p);r["draftAfterInput"]=state;r["storageAfterInput"]=storage(p);dump(folder/"report.json",r)
    need(any(x["kind"]=="native-input" and x["trusted"] for x in r["timingAfterInput"]),"No actual trusted input attempt")
    need(after["runtime"]["viewAuthority"]["ingressAccepted"]==end["runtime"]["viewAuthority"]["ingressAccepted"] and after["host"]["publications"]==end["host"]["publications"] and state["value"]==old["value"] and state["open"] and r["storageAfterInput"]==oldstore,"Locked fresh input/save admitted")
    if r["classification"]=="observable-after-floor":
        p.evaluate("window.__PRIVATE_DIAG.restore()");recovered=settle(p,391,limit=35);state=draft_state(p)
        r["recovered"]=recovered;r["draftRecovered"]=state;r["storageRecovered"]=storage(p);r["timingRecovery"]=timing(p);dump(folder/"report.json",r);screenshot(p,r,folder,"recovered")
        need(recovered["backendGenerations"]==before["backendGenerations"]+1 and recovered["host"]["publications"]==end["host"]["publications"]+1 and state==old and r["storageRecovered"]==oldstore,"Actual clean recovery draft/storage/publication mismatch")
def run_arm(browser,base,folder,name):
    folder.mkdir();r={"arm":name,"success":False,"actualIME":False,"physicalPerformance":False,"visibilityOverride":False};ctx=browser.new_context(viewport={"width":390,"height":844},device_scale_factor=2,reduced_motion="no-preference")
    ctx.add_init_script("Date.now=()=>1700000000000;")
    external=[];ctx.route("**/*",lambda route:route.continue_() if urlsplit(route.request.url).hostname in ("127.0.0.1","localhost") else (external.append(urlsplit(route.request.url).hostname),route.abort()))
    p=ctx.new_page();pageErrors=[];failed=[];p.on("pageerror",lambda err:pageErrors.append(str(err)));p.on("requestfailed",lambda req:failed.append((urlsplit(req.url).path,req.failure)))
    try:
        p.goto(base,wait_until="domcontentloaded");wait(p,"window.__NATIVE_READY===true||typeof window.__NATIVE_ERROR==='string'",90000)
        need(p.evaluate("window.__NATIVE_READY===true"),p.evaluate("window.__NATIVE_ERROR??'private host not ready'"))
        q=checkpoint(p,r,folder,"ready");check_authority(q)
        b=q["backend"];need(q["witness"]["correctnessOnly"] and not q["witness"]["physicalCandidate"] and "SwiftShader" in q["witness"]["renderer"] and b["uploads"]==55 and b["allocatedPixels"]==17777160 and b["pages"]==2 and len(q["runtime"]["trace"])==53,"Exact private actual renderer scope")
        terminal_arm(p,r,folder)
        r["success"]=True
    except Exception as ex:
        r["error"]=str(ex);r["trace"]=traceback.format_exc()
        try:r["lastSnapshot"]=snap(p)
        except Exception as ex2:r["snapshotError"]=str(ex2)
        try:r["lastDraft"]=draft_state(p)
        except Exception:pass
        screenshot(p,r,folder,"failure")
    finally:
        r["pageErrors"]=pageErrors;r["failedRequests"]=failed;r["externalBlocked"]=external;dump(folder/"report.json",r);ctx.close()
        print(json.dumps({"arm":name,"success":r["success"],"error":r.get("error"),"lastStatus":r.get("lastSnapshot",{}).get("runtime",{}).get("status")}),flush=True)
    return r
def main():
    q=argparse.ArgumentParser();q.add_argument("--stage",type=pathlib.Path,required=True);q.add_argument("--out",type=pathlib.Path,required=True);a=q.parse_args();a.out.mkdir();provenance=verify_stage(a.stage)
    server=http.server.ThreadingHTTPServer(("127.0.0.1",0),functools.partial(Handler,directory=str(a.stage/"stage")));threading.Thread(target=server.serve_forever,daemon=True).start()
    base=f"http://127.0.0.1:{server.server_port}/test/native-mounted-responsive-actual.html?diagnostic=1&softwareCorrectness=1"
    summary={"exactStage":provenance,"actualSoftwareOnly":True,"physicalPerformance":False,"visibilityNotRetested":True,"staticNotRetested":True,"actualIME":False,"releaseGatePass":False,"arms":[]}
    try:
        with sync_playwright() as pw:
            browser=pw.chromium.launch(headless=False,args=["--use-angle=swiftshader","--enable-unsafe-swiftshader","--window-size=900,869"],ignore_default_args=["--disable-background-timer-throttling","--disable-backgrounding-occluded-windows","--disable-renderer-backgrounding"])
            summary["chromium"]=browser.version
            for name in ("near-guard-timing",):
                summary["arms"].append(run_arm(browser,base,a.out/name,name));dump(a.out/"summary.json",summary)
            browser.close()
    finally:server.shutdown();server.server_close();dump(a.out/"summary.json",summary)
    return 0 if all(x["success"] for x in summary["arms"]) and len(summary["arms"])==1 else 1
if __name__=="__main__":raise SystemExit(main())
