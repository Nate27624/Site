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
SOURCE="3d298953e687a9b65f45946d117ed2d30835bcd2"
TREE="f4dac14b072723e1ed50ffb27c6b380712e38e4d"
def verify_stage(root):
    raw=(root/"stage.sha256").read_bytes();expected={}
    for line in raw.decode().splitlines():
        digest,path=line.split("  stage/",1);need(path not in expected,"Duplicate staged path");expected[path]=digest
    files={p.relative_to(root/"stage").as_posix():hashlib.sha256(p.read_bytes()).hexdigest() for p in (root/"stage").rglob("*") if p.is_file() and not p.is_symlink()}
    need(len(expected)==99 and files==expected,"Exact staged file inventory drift")
    provenance=json.loads((root/"provenance.json").read_bytes());need(provenance["sourceCommit"]==os.environ["GITHUB_SHA"] and provenance["sourceTree"]==os.environ["EXACT_FIXTURE_TREE"] and provenance["parent"]==SOURCE and provenance["parentTree"]==TREE and provenance["stageSHA256"]==hashlib.sha256(raw).hexdigest() and provenance["bundleSHA256"]==expected["test/native-mounted-responsive-actual-entry.js"],"Exact stage provenance drift")
    return provenance
DRAFT="Private profiler specimen"
def draft_state(p):
    return draft_field(p).evaluate("(el,expected)=>({expected:el.value===expected,length:el.value.length,start:el.selectionStart,end:el.selectionEnd,focused:el.getRootNode().activeElement===el,open:el.getRootNode().querySelector('dialog').open})",DRAFT)
def storage_shape(p):
    return p.evaluate("""expected=>{const keys=Object.keys(localStorage),prefix='personalrealm.mail.drafts.v2.',mail=keys.filter(k=>k.startsWith(prefix)),meta=mail.filter(k=>k.endsWith('.meta')),titles=mail.filter(k=>k.endsWith('.title'));return {total:keys.length,mailCount:mail.length,metaCount:meta.length,titleCount:titles.length,titleMatches:titles.length===1&&localStorage.getItem(titles[0])===expected,otherDraftFields:mail.length-meta.length-titles.length};}""",DRAFT)
def profile(q,enabled):
    x=q["runtime"].get("eventProfile")
    if not enabled:
        need(x is None,"Disabled runtime unexpectedly exported event profile");return []
    need(x is not None and x["limit"]==64 and "not compositor" in x["scope"],"Invalid event profiler scope")
    keys={"id","kind","action","mode","eventAt","receiptAt","receiptSource","beginAt","acceptedAt","acceptedRevision","lastCallbackSerialAtAcceptance","latestCallbackAtBegin","rafAt","rafSerial","submitAt","submitRevision","phases","outcome","submitScope"}
    phases={"guide-open","guide-prewarm","show-modal","position-menu","splash-launch","close-modal","close-cleanup","legacy-notice","draft-refresh","draft-sync","draft-render","mailbox-show","action","library-advance","library-snapshot","compose","gpu-submit"}
    modes={"mouse","touch","keyboard","hover","scene","pointer-exit","game-link","backdrop","escape","api","native","unknown"}
    for row in x["samples"]:
        need(set(row)<=keys and row["kind"] in ("mailbox","dailyDive","journal") and row["action"] in ("open","close","toggle") and row["mode"] in modes and set(row["phases"])<=phases,"Profile row privacy/label failure")
        for row_phase in row["phases"].values():need(set(row_phase)=={"count","totalMs","maxMs"} and all(isinstance(v,(float,int)) and v>=0 for v in row_phase.values()),"Invalid phase aggregate")
        if row["outcome"]=="submitted":
            need(row["beginAt"]<=row["acceptedAt"]<=row["submitAt"] and row["acceptedRevision"]<=row["submitRevision"] and row["submitScope"]=="CPU-submit-proxy","Invalid accepted CPU submission ordering")
            if row["eventAt"] is not None:need(row["eventAt"]<=(row["receiptAt"] if row["receiptAt"] is not None else row["beginAt"]),"Invalid input order")
    need(DRAFT not in json.dumps(x),"Draft payload leaked in event profile")
    return x["samples"]
def save(p,r,folder,label,enabled):
    q=snap(p);check_authority(q);samples=profile(q,enabled)
    h=q["host"];rt=q["runtime"];base=rt["profiler"]
    witness={"label":label,"owner":h["arbiter"]["owner"],"mailOpen":h["mail"]["reportedOpen"],"mailCloseCount":h["mail"]["closedNotifications"],"publication":h["publications"],"floorEqual":h["finalFloor"]==rt["viewAuthority"]["ingressBoundary"],"hitActions":rt["hitActions"],"ingressAccepted":rt["viewAuthority"]["ingressAccepted"],"revision":rt["revision"],"submissions":rt["submitted"],"callbacks":rt["scheduler"]["callbacks"],"acceptedStaticWrites":q["backend"]["privateResponsiveAtlas"]["acceptedWrites"],"scope":len(rt["trace"]),"storage":storage_shape(p),"profileRows":samples,"profilePending":rt.get("eventProfile",{}).get("pending",[]),"cpuProxy":{"scope":base["scope"],"count":base["samples"],"callbackWorkMs":base["callbackWorkMs"],"simulationPhaseCpuMs":base["simulationPhaseCpuMs"],"uiServiceCpuMs":base["uiServiceCpuMs"],"renderAttemptCpuMs":base["renderAttemptCpuMs"]}}
    r["checkpoints"].append(witness);dump(folder/"report.json",r);print(json.dumps({k:witness[k] for k in ("label","owner","mailOpen","mailCloseCount","publication","hitActions","scope","profilePending")}),flush=True)
    return q,samples
def expected(samples,enabled,kind,action,phases,mode=None,outcome="submitted"):
    if not enabled:return
    need(samples,"No event profile rows")
    row=samples[-1]
    need(row["kind"]==kind and row["action"]==action and row["outcome"]==outcome and (mode is None or row["mode"] in mode),"Unexpected originating profile row "+str({k:row[k] for k in ("kind","action","mode","outcome")}))
    need(all(row["phases"].get(x,{}).get("count",0)>0 for x in phases),"Required actual synchronous phase missing")
def ensure_owner(p,kind):wait(p,f"window.__PRIVATE_DIAG.snapshot().host.arbiter.owner==={json.dumps(kind)}")
def action_case(p,ctx,r,folder,enabled):
    q,rows=save(p,r,folder,"ready",enabled);need(q["runtime"]["hitActions"]==0 and q["host"]["publications"]==1,"Initial host drift")
    b=q["backend"];need(q["witness"]["correctnessOnly"] and not q["witness"]["physicalCandidate"] and "SwiftShader" in q["witness"]["renderer"] and b["uploads"]==55 and b["allocatedPixels"]==17777160 and b["pages"]==2 and len(q["runtime"]["trace"])==53,"Exact private actual renderer scope")
    click_scene(p,"mailbox");ensure_owner(p,"mailbox");pump(p,4)
    q,rows=save(p,r,folder,"mail-open",enabled);expected(rows,enabled,"mailbox","open",["legacy-notice","mailbox-show","draft-render","show-modal","compose","gpu-submit"],["scene"])
    p.locator("#write").click(timeout=5000);f=draft_field(p);f.click(timeout=5000);p.keyboard.type(DRAFT);p.keyboard.press("Shift+ArrowLeft")
    state=draft_state(p);need(state["expected"] and state["focused"] and state["open"] and state["end"]-state["start"]==1,"Original actual draft/focus/selection invalid")
    shape=storage_shape(p);need(shape["metaCount"]==1 and shape["titleMatches"],"Original actual local draft persistence missing")
    r["draftBeforeEscape"]=state;pump(p,4);q,after=save(p,r,folder,"mail-draft",enabled)
    need(len(after)==len(rows),"Unrelated draft input created modal profile row")
    p.keyboard.press("Escape");ensure_owner(p,None);pump(p,5)
    q,rows=save(p,r,folder,"mail-escape",enabled);need(q["host"]["mail"]["closedNotifications"]==1 and storage_shape(p)==shape,"Escape did not preserve saved draft/close once")
    expected(rows,enabled,"mailbox","close",["compose","gpu-submit"],["escape","native"])
    click_scene(p,"mailbox");ensure_owner(p,"mailbox");pump(p,4)
    q,rows=save(p,r,folder,"mail-reopen",enabled);expected(rows,enabled,"mailbox","open",["legacy-notice","mailbox-show","draft-render","show-modal","compose","gpu-submit"],["scene"])
    p.locator("#drafts").click(timeout=5000);f.click(timeout=5000);p.keyboard.press("End");p.keyboard.press("Shift+ArrowLeft")
    state2=draft_state(p);need(state2==state,"Actual saved draft/focus/selection not restored")
    r["draftAfterReopen"]=state2;need(storage_shape(p)==shape,"Read/switch changed storage")
    p.locator("#close").click(timeout=5000);ensure_owner(p,None);pump(p,5)
    q,rows=save(p,r,folder,"mail-button-close",enabled);need(q["host"]["mail"]["closedNotifications"]==2 and storage_shape(p)==shape,"Mailbox close ordering or storage drift")
    expected(rows,enabled,"mailbox","close",["close-modal","compose","gpu-submit"],["mouse","keyboard"])
    trigger=p.locator("#daily-deep-dive .trigger");box=trigger.bounding_box(timeout=5000);need(box and box["width"]>0 and box["height"]>0,"Actual Daily trigger unavailable")
    p.mouse.click(box["x"]+box["width"]/2,box["y"]+box["height"]/2);ensure_owner(p,"dailyDive");pump(p,5)
    q,rows=save(p,r,folder,"daily-open",enabled);expected(rows,enabled,"dailyDive","open",["show-modal","position-menu","guide-open","splash-launch","compose","gpu-submit"],["mouse","touch","keyboard","hover"])
    dialog=p.locator("#daily-deep-dive dialog");r["dailyAnimationsAtOpen"]=dialog.evaluate("(el)=>el.getAnimations({subtree:true}).length")
    # Actual CSS completion, no synthetic transition events. The popup's
    # external fetch is aborted by the loopback-only route, not navigated.
    for _ in range(16):
        if dialog.evaluate("(el)=>el.classList.contains('settled')"):break
        pump(p,5);p.wait_for_timeout(100)
    need(dialog.evaluate("(el)=>el.classList.contains('settled')"),"Actual Daily opening CSS did not settle")
    link=p.locator("#daily-deep-dive .game").first;link.click(timeout=7000)
    for _ in range(15):
        if len(ctx.pages)>1:break
        p.wait_for_timeout(50)
    r["popupCount"]=len(ctx.pages)-1;need(r["popupCount"]==1,"Actual link default did not open popup")
    for other in ctx.pages:
        if other is not p:other.close()
    ensure_owner(p,None);pump(p,5)
    q,rows=save(p,r,folder,"daily-link-close",enabled);expected(rows,enabled,"dailyDive","close",["close-cleanup","close-modal","compose","gpu-submit"],["game-link"])
    # Exact previously actual-qualified 390-wide journal source target.
    before=q["runtime"]["hitActions"];click_scene(p,"journal");pump(p,4)
    q,rows=save(p,r,folder,"journal-toggle",enabled);need(q["runtime"]["hitActions"]==before+1,"Actual journal source did not accept")
    expected(rows,enabled,"journal","toggle",["action","library-advance","library-snapshot","compose","gpu-submit"],["scene"])
    p.emulate_media(reduced_motion="reduce");click_scene(p,"journal");pump(p,4)
    q,rows=save(p,r,folder,"journal-reduced",enabled);need(q["runtime"]["hitActions"]==before+1,"Original reduced motion unexpectedly accepted journal")
    expected(rows,enabled,"journal","toggle",[],["scene"],"canceled")
    need(storage_shape(p)==shape,"Final original draft storage drift")
    need(not q["runtime"].get("eventProfile",{}).get("pending"),"Unfinished event rows at end")
    if enabled:
        need(sum(x["outcome"]=="submitted" for x in rows)==7 and sum(x["kind"]=="journal" and x["outcome"]=="canceled" for x in rows)==1 and all(x["outcome"]=="submitted" or (x["kind"],x["action"],x["outcome"])==("journal","toggle","canceled") or x["kind"]=="dailyDive" and x["action"]=="open" and x["mode"]=="hover" and x["outcome"] in ("canceled","superseded") for x in rows),"Missing, duplicate or unaccepted event rows")
def run_arm(browser,base,folder,enabled):
    folder.mkdir();r={"enabled":enabled,"success":False,"checkpoints":[],"actualIME":False,"physicalPerformance":False,"actualAT":False};ctx=browser.new_context(viewport={"width":390,"height":844},device_scale_factor=2,reduced_motion="no-preference")
    ctx.add_init_script("Date.now=()=>1700000000000;")
    external=[];ctx.route("**/*",lambda route:route.continue_() if urlsplit(route.request.url).hostname in ("127.0.0.1","localhost") else (external.append(1),route.abort()))
    p=ctx.new_page();pageErrors=[];failed=[];p.on("pageerror",lambda _:pageErrors.append(1));p.on("requestfailed",lambda req:failed.append(1))
    try:
        p.goto(base+"&eventProfile="+("1" if enabled else "0"),wait_until="domcontentloaded");wait(p,"window.__NATIVE_READY===true||typeof window.__NATIVE_ERROR==='string'",90000)
        need(p.evaluate("window.__NATIVE_READY===true"),"Exact private host not ready")
        action_case(p,ctx,r,folder,enabled);need(not pageErrors and not failed,"Unexpected actual page/request error")
        r["success"]=True
    except Exception as ex:
        # No screenshots or raw draft/storage/link content exported. Fixture
        # errors contain fixed assertions only; Playwright traces are withheld.
        r["error"]=str(ex)[:500] if isinstance(ex,AssertionError) else type(ex).__name__
        try:
            q=snap(p);r["last"]={ "status":q["runtime"]["status"],"failure":q["runtime"]["failure"],"owner":q["host"]["arbiter"]["owner"],"profile":profile(q,enabled)}
        except Exception:pass
    finally:
        r["pageErrorCount"]=len(pageErrors);r["failedRequestCount"]=len(failed);r["externalBlockedCount"]=len(external);dump(folder/"report.json",r);ctx.close()
        print(json.dumps({"enabled":enabled,"success":r["success"],"error":r.get("error")}),flush=True)
    return r
def behavior(r):
    return [{"label":q["label"],"owner":q["owner"],"mailOpen":q["mailOpen"],"mailCloseCount":q["mailCloseCount"],"publication":q["publication"],"floorEqual":q["floorEqual"],"hitActions":q["hitActions"],"scope":q["scope"],"storage":q["storage"],"acceptedStaticWrites":q["acceptedStaticWrites"]} for q in r["checkpoints"]]
def main():
    q=argparse.ArgumentParser();q.add_argument("--stage",type=pathlib.Path,required=True);q.add_argument("--out",type=pathlib.Path,required=True);a=q.parse_args();a.out.mkdir();provenance=verify_stage(a.stage)
    server=http.server.ThreadingHTTPServer(("127.0.0.1",0),functools.partial(Handler,directory=str(a.stage/"stage")));threading.Thread(target=server.serve_forever,daemon=True).start()
    base=f"http://127.0.0.1:{server.server_port}/test/native-mounted-responsive-actual.html?diagnostic=1&softwareCorrectness=1"
    summary={"exactStage":provenance,"actualSoftwareOnly":True,"physicalPerformance":False,"visibilityNotRetested":True,"staticNotRetested":True,"actualIME":False,"actualAT":False,"releaseGatePass":False,"arms":[],"parity":False}
    try:
        with sync_playwright() as pw:
            browser=pw.chromium.launch(headless=False,args=["--use-angle=swiftshader","--enable-unsafe-swiftshader","--window-size=900,869"],ignore_default_args=["--disable-background-timer-throttling","--disable-backgrounding-occluded-windows","--disable-renderer-backgrounding"])
            summary["chromium"]=browser.version
            for enabled in (False,True):
                summary["arms"].append(run_arm(browser,base,a.out/("enabled" if enabled else "disabled"),enabled));dump(a.out/"summary.json",summary)
            browser.close()
        off,on=summary["arms"]
        if off["success"] and on["success"]:
            summary["parity"]=behavior(off)==behavior(on) and off["draftBeforeEscape"]==on["draftBeforeEscape"] and off["draftAfterReopen"]==on["draftAfterReopen"] and off["popupCount"]==on["popupCount"]
    finally:server.shutdown();server.server_close();dump(a.out/"summary.json",summary)
    return 0 if summary["parity"] and all(x["success"] for x in summary["arms"]) else 1
if __name__=="__main__":raise SystemExit(main())
