"""One isolated actual behavior diagnostic; no repeat static/visibility matrix."""
import argparse,collections,functools,hashlib,http.server,json,pathlib,threading,traceback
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

STAGE_SHA="86bccbe7bb7074332d98f81804208f601672994ac0116ca7f74efe13d18fc279"
BUNDLE_SHA="b176426aac88f68d9338ddd2859dfb799c6e60926ab90ddc6f5e94f411e32da3"
SOURCE="60e0dc8051b3f1af6a108d3c8fc9b66a5d8fade7"
TREE="726372186a07121ad21c3aae2e959550f4b51ec1"
def verify_stage(root):
    raw=(root/"stage.sha256").read_bytes();need(hashlib.sha256(raw).hexdigest()==STAGE_SHA,"Exact staged manifest drift")
    expected={}
    for line in raw.decode().splitlines():
        digest,path=line.split("  stage/",1);expected[path]=digest
    files={p.relative_to(root/"stage").as_posix():hashlib.sha256(p.read_bytes()).hexdigest() for p in (root/"stage").rglob("*") if p.is_file() and not p.is_symlink()}
    need(len(expected)==99 and files==expected,"Exact staged file inventory drift")
    need(expected["test/native-mounted-responsive-actual-entry.js"]==BUNDLE_SHA,"Exact bundle drift")
    provenance=json.loads((root/"provenance.json").read_bytes());need(provenance["sourceCommit"]==SOURCE and provenance["sourceTree"]==TREE and provenance["stageSHA256"]==STAGE_SHA and provenance["bundleSHA256"]==BUNDLE_SHA,"Exact stage provenance drift")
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
def mailbox_arm(p,r,folder):
    old=open_mail(p,r,folder);before=snap(p)
    for w in (391,392,390):
        p.set_viewport_size({"width":w,"height":844});q=settle(p,w);state=draft_state(p)
        r.setdefault("resize",[]).append({"width":w,"state":state,"beforeEpoch":before["host"]["epoch"],"after":q});dump(folder/"report.json",r);screenshot(p,r,folder,"resize-"+str(w))
        need(q["host"]["layoutCount"]==before["host"]["layoutCount"]+1 and q["host"]["publications"]==before["host"]["publications"]+1,"Actual exactly once owner layout/publication")
        need(state==old,"Actual draft/focus/selection changed during guarded resize")
        before=q
    p.locator("#close").click(timeout=5000);pump(p,5);wait(p,"window.__PRIVATE_DIAG.snapshot().host.arbiter.owner===null")
    q=checkpoint(p,r,folder,"mailClosed");need(q["host"]["mail"]["closedNotifications"]==1,"Actual accepted close not once")
def daily_arm(p,r,folder,ctx):
    tr=p.locator("#daily-deep-dive .trigger");box=tr.bounding_box(timeout=5000);need(box and box["width"]>0 and box["height"]>0,"Original Daily trigger unavailable")
    p.mouse.click(box["x"]+box["width"]/2,box["y"]+box["height"]/2);wait(p,"window.__PRIVATE_DIAG.snapshot().host.arbiter.owner==='dailyDive'")
    q=checkpoint(p,r,folder,"dailyOpened");r["animationsAtOpen"]=p.locator("#daily-deep-dive dialog").evaluate("(el)=>el.getAnimations({subtree:true}).map(a=>({state:a.playState,pending:a.pending}))");dump(folder/"report.json",r)
    p.set_viewport_size({"width":391,"height":844});p.wait_for_timeout(100);during=checkpoint(p,r,folder,"duringCssResize")
    if during["runtime"]["viewAuthority"]["deferred"]:
        accepted=during["runtime"]["viewAuthority"]["ingressAccepted"];p.mouse.click(1,1);post=snap(p);need(post["runtime"]["viewAuthority"]["ingressAccepted"]==accepted,"Fresh stale view input admitted")
    opened=settle(p,391,limit=30);r["cssAfter"]=opened;dump(folder/"report.json",r);screenshot(p,r,folder,"daily-settled");need(opened["host"]["arbiter"]["owner"]=="dailyDive","Original Daily closed during view commit")
    link=p.locator("#daily-deep-dive .game").first;link.click(timeout=7000);p.wait_for_timeout(100)
    # Link default was real but all external navigation blocked; no fake
    # close/visibility, no external source action.
    r["popupCount"]=len(ctx.pages)-1;dump(folder/"report.json",r)
    for i in range(8):
        q=snap(p)
        if q["host"]["arbiter"]["owner"] is None or q["runtime"]["status"]=="renderer-held":break
        pump(p,8);p.wait_for_timeout(200)
    linked=checkpoint(p,r,folder,"dailyLinkAfter");need(linked["runtime"]["status"]=="ready" and linked["host"]["arbiter"]["owner"] is None,"Actual Daily link close HOLD")
    screenshot(p,r,folder,"daily-closed")
def delayed_loss_arm(p,r,folder):
    old=open_mail(p,r,folder);before=snap(p)
    p.evaluate("window.__PRIVATE_DIAG.armDelay()");p.set_viewport_size({"width":1200,"height":860});wait(p,"window.__PRIVATE_DIAG.snapshot().delayed===true")
    delay=checkpoint(p,r,folder,"delayBeforeLoss");need(delay["host"]["phase"]=="locked","Actual delayed owner not locked")
    p.keyboard.type("X");need(draft_state(p)["value"]==old["value"],"Locked fresh draft edit admitted")
    p.evaluate("window.__PRIVATE_DIAG.lose()");wait(p,"['context-lost','renderer-held'].includes(window.__PRIVATE_DIAG.snapshot().runtime.status)")
    lost=checkpoint(p,r,folder,"actualLoss");need(lost["runtime"]["status"]=="context-lost" and lost["host"]["phase"]=="locked","Unexpected terminal clean loss")
    p.evaluate("window.__PRIVATE_DIAG.restore()");p.wait_for_timeout(150);draining=checkpoint(p,r,folder,"draining")
    need(draining["backendGenerations"]==before["backendGenerations"],"New backend before old source drain")
    p.evaluate("window.__PRIVATE_DIAG.releaseDelay()");recovered=settle(p,1200,limit=35)
    state=draft_state(p);r["recovered"]=recovered;r["draftAfter"]=state;dump(folder/"report.json",r);screenshot(p,r,folder,"recovered")
    need(recovered["backendGenerations"]==before["backendGenerations"]+1 and state["value"]==old["value"] and state["open"] and state["focused"],"Real clean context recovery draft/owner mismatch")
def terminal_arm(p,r,folder):
    old=open_mail(p,r,folder);before=snap(p)
    p.evaluate("window.__PRIVATE_DIAG.loseNextDraw()");p.set_viewport_size({"width":391,"height":844});
    for i in range(12):
        q=snap(p)
        if q["runtime"]["status"]=="renderer-held":break
        pump(p,4);p.wait_for_timeout(100)
    end=checkpoint(p,r,folder,"terminalGuardLoss");state=draft_state(p);r["draftAfter"]=state;dump(folder/"report.json",r);screenshot(p,r,folder,"held")
    need(end["runtime"]["status"]=="renderer-held" and end["host"]["terminal"] and end["runtime"]["viewAuthority"]["ingressBoundary"] is None and end["host"]["publications"]==before["host"]["publications"] and state["value"]==old["value"] and state["open"],"Terminal actual loss admitted stale publication or discarded draft")
    p.keyboard.type("X");need(draft_state(p)["value"]==old["value"],"Terminal draft accepted fresh edit")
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
        if name=="mailbox":mailbox_arm(p,r,folder)
        elif name=="daily":daily_arm(p,r,folder,ctx)
        elif name=="delayed-loss":delayed_loss_arm(p,r,folder)
        else:terminal_arm(p,r,folder)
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
            for name in ("mailbox","daily","delayed-loss","terminal-loss"):
                summary["arms"].append(run_arm(browser,base,a.out/name,name));dump(a.out/"summary.json",summary)
            browser.close()
    finally:server.shutdown();server.server_close();dump(a.out/"summary.json",summary)
    return 0 if all(x["success"] for x in summary["arms"]) and len(summary["arms"])==4 else 1
if __name__=="__main__":raise SystemExit(main())
