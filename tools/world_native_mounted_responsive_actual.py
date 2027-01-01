"""One bounded actual private mounted responsive comparison; software correctness only."""
import argparse,base64,collections,functools,hashlib,http.server,json,pathlib,threading,traceback,io
from urllib.parse import urlsplit
from PIL import Image,ImageChops,ImageStat,ImageDraw
from playwright.sync_api import sync_playwright
def rgb_max_diff(a,b):
    assert a.size==b.size
    channels=ImageChops.difference(a.convert("RGBA"),b.convert("RGBA")).split()
    return ImageChops.lighter(ImageChops.lighter(channels[0],channels[1]),channels[2]),channels

def metrics(a,b):
    r,c=rgb_max_diff(a,b);hist=r.histogram();alpha=c[3]
    box=r.point(lambda x:255 if x>5 else 0).getbbox()
    peak=r.getextrema()[1];ap=alpha.getextrema()[1]
    return dict(pixels=r.width*r.height,rgbPeak=peak,rgbOver2=sum(hist[3:]),rgbOver5=sum(hist[6:]),rgbOver10=sum(hist[11:]),rgbMean=sum(ImageStat.Stat(x).mean[0] for x in c[:3])/3,alphaPeak=ap,alphaChanged=sum(alpha.histogram()[1:]),bounds=None if box is None else list(box),strictPass=peak<=5 and ap==0)
OLD_DIRECT="3230b5df53a097e52c687e64596da7d2ec586d2c6d3cd1936847caaba0893fa6"
OLD_PRODUCTION="878329fd76a8059ee16bd2944448fcf5f55121e89572dd09a7408e1729718477"
OLD_LINEAR="82f8ba7dfdfebb1216a4e27bc4028ed851ddaf2309e1bcededc6a3a31ecff35e"
OLD_FIRST={"linear":"d593a99995d0d64d30081305410dee0695496c9d6cd5b2eb17df7008d3a7cea0","projected":"723b0f30f02d5e4cfb0682da68747a3a481957d15a0d84fc1d1b1e828fec362d"}
OLD_COMMAND="8d47141441defed692c643ecb9677cd66e78cc02dac93dadb4e4180cc18b6bc3"
W,H=780,1688
class Handler(http.server.SimpleHTTPRequestHandler):
    protocol_version="HTTP/1.1"
    extensions_map={**http.server.SimpleHTTPRequestHandler.extensions_map,".js":"text/javascript",".json":"application/json",".bin":"application/octet-stream"}
    def log_message(self,*args):pass
def need(ok,m):
    if not ok:raise AssertionError(m)
def dump(p,x):p.write_text(json.dumps(x,indent=2))
def read(p):return Image.open(p).convert("RGBA")
def ps(im):return hashlib.sha256(im.tobytes()).hexdigest()
def cs(commands):return hashlib.sha256(json.dumps(commands,sort_keys=True,separators=(",",":")).encode()).hexdigest()
def save(folder,label,data):
    path=folder/(label+".png");path.write_bytes(base64.b64decode(data));im=read(path);need(im.size==(W,H),"wrong raw dimensions");return ps(im)
def snap(p):return p.evaluate("window.__PRIVATE_DIAG.snapshot()")
def counters(q):
    b=q["backend"];r=q["runtime"]
    return {"logicalUploads":b["uploads"],"uploadedPixels":b["uploadedPixels"],"atlasPixels":b["allocatedPixels"],"pages":b["pages"],"static":b.get("privateBootProjection"),"assetRegistry":r.get("assetRegistry"),"bootCount":r["bootCount"],"recoveryCount":r["recoveryCount"]}
def static_seal(q):
    b=q["backend"];p=b.get("privateBootProjection");r=q["runtime"]
    return [b["uploads"],b["uploadedPixels"],b["allocatedPixels"],b["pages"],None if p is None else [p["logicalSources"],p["attemptedWrites"],p["acceptedWrites"],p["acceptedPixels"],p["complete"],p["disposed"]],r["bootCount"],r["recoveryCount"],r.get("assetRegistry")]
def capture_full(p,folder,label,c=None):
    c=c or p.evaluate("window.__PRIVATE_DIAG.capture()")
    row={k:v for k,v in c.items() if k not in ("raw","commands")};row["commandSHA256"]=cs(c["commands"]);row["rawSHA256"]=save(folder,label+"-raw",c["raw"])
    dump(folder/(label+"-commands.json"),c["commands"]);dump(folder/(label+".json"),row)
    need(c["gpuErrorFree"],"actual GPU draw/read guard failed")
    before=snap(p);need(before["runtime"]["revision"]==c["revision"] and before["runtime"]["hitActions"]==c["hitActions"],"same full source revision before compositor")
    p.evaluate("document.querySelector('aside').style.visibility='hidden'")
    try:p.locator("canvas").screenshot(path=str(folder/(label+"-compositor.png")),scale="device")
    finally:p.evaluate("document.querySelector('aside').style.visibility=''")
    after=snap(p);need(after["runtime"]["revision"]==c["revision"] and after["runtime"]["hitActions"]==c["hitActions"],"same full source revision after compositor")
    row["compositorSHA256"]=ps(read(folder/(label+"-compositor.png")));row["compositorVsRaw"]=metrics(read(folder/(label+"-compositor.png")),read(folder/(label+"-raw.png")))
    dump(folder/(label+".json"),row);return row

def masked_metrics(a,b,mask):
    d,c=rgb_max_diff(a,b);h=d.histogram(mask=mask);n=sum(h);ap=max((i for i,v in enumerate(c[3].histogram(mask=mask)) if v),default=0)
    peak=max((i for i,v in enumerate(h) if v),default=0)
    return {"pixels":n,"rgbPeak":peak,"rgbOver5":sum(h[6:]),"rgbOver10":sum(h[11:]),"alphaPeak":ap,"strictPass":peak<=5 and ap==0,"rgbMean":sum(ImageStat.Stat(x,mask=mask).mean[0] for x in c[:3])/3 if n else None}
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
def settle(p,limit=12):
    for _ in range(limit):
        q=snap(p)
        if q["runtime"]["status"]=="renderer-held":raise AssertionError("HOLD "+str(q["runtime"]["failure"]))
        if q["runtime"]["status"]=="ready" and not q["runtime"]["viewAuthority"]["blocked"] and not q["runtime"]["viewAuthority"]["inputLocked"]:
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
    return p.locator("#compose input").nth(1)
def draft_state(p):
    f=draft_field(p)
    return f.evaluate("(el)=>({value:el.value,start:el.selectionStart,end:el.selectionEnd,focused:el.getRootNode().activeElement===el,open:el.getRootNode().querySelector('dialog').open})")
def current_report(p,r,folder,label):
    q=snap(p);r[label]=q;dump(folder/"report.json",r);return q
def main():
    q=argparse.ArgumentParser();q.add_argument("--stage",type=pathlib.Path,required=True);q.add_argument("--out",type=pathlib.Path,required=True);a=q.parse_args();a.out.mkdir();folder=a.out
    server=http.server.ThreadingHTTPServer(("127.0.0.1",0),functools.partial(Handler,directory=str(a.stage)));threading.Thread(target=server.serve_forever,daemon=True).start()
    base=f"http://127.0.0.1:{server.server_port}/test/native-mounted-responsive-actual.html?diagnostic=1&softwareCorrectness=1"
    r={"actualSoftwareOnly":True,"physicalDeviceVerified":False,"performanceMeasured":False,"releaseGatePass":False,"fullWorld":False,"responsiveQualified":False,"actualIME":"not covered: no invented CDP composition","cases":{},"errors":[]}
    try:
      with sync_playwright() as pw:
        browser=pw.chromium.launch(headless=False,args=["--use-angle=swiftshader","--enable-unsafe-swiftshader","--window-size=900,869"],ignore_default_args=["--disable-background-timer-throttling","--disable-backgrounding-occluded-windows","--disable-renderer-backgrounding"])
        r["chromium"]=browser.version
        ctx=browser.new_context(viewport={"width":390,"height":844},device_scale_factor=2,reduced_motion="no-preference")
        ctx.add_init_script("Date.now=()=>1700000000000;")
        # Real link default action, never fetch an external game site.
        external=[];ctx.route("**/*",lambda route:route.continue_() if urlsplit(route.request.url).hostname in ("127.0.0.1","localhost") else (external.append(urlsplit(route.request.url).hostname),route.abort()))
        p=ctx.new_page();pageErrors=[];failed=[];requests=[]
        p.on("pageerror",lambda err:pageErrors.append(str(err)));p.on("requestfailed",lambda req:failed.append((urlsplit(req.url).path,req.failure)));p.on("request",lambda req:requests.append(urlsplit(req.url).path))
        p.goto(base,wait_until="domcontentloaded");wait(p,"window.__NATIVE_READY===true||typeof window.__NATIVE_ERROR==='string'",90000)
        need(p.evaluate("window.__NATIVE_READY===true"),p.evaluate("window.__NATIVE_ERROR??'private host not ready'"))
        init=current_report(p,r,folder,"ready");check_authority(init)
        need(init["witness"]["correctnessOnly"] and not init["witness"]["physicalCandidate"] and "SwiftShader" in init["witness"]["renderer"],"Explicit software identity")
        need(init["view"]["width"]==W and init["view"]["height"]==H and init["runtime"]["submitted"]==1 and init["runtime"]["revision"]==0 and len(init["runtime"]["trace"])==53,"Exact initial full actual 53 pose")
        b=init["backend"];need(b["uploads"]==55 and b["pages"]==2 and b["allocatedPixels"]==17777160 and b["strokeBatch"]["bufferBytes"]==13312 and b["analyticSingleSpriteClip"]["enabled"] and b["privateResponsiveAtlas"]["activeMode"]=="projected","Exact atlas/cap")
        r["runtimeRequestsAtReady"]=dict(collections.Counter(requests));dump(folder/"report.json",r)
        first=p.evaluate("window.__PRIVATE_DIAG.first()")
        r["first"]=capture_full(p,folder,"first",first);dump(folder/"report.json",r)
        # Source root comparator keeps the exact mandatory CRT/monitor groups.
        st=p.evaluate("window.__PRIVATE_DIAG.staticWitness()")
        r["static"]={"candidateSHA256":save(folder,"static-raw",st["raw"]),"restoredSHA256":save(folder,"static-restored",st["restored"]),"commandsSHA256":cs(st["commands"]),"mandatoryScreenBounds":st["mandatoryScreenBounds"],"mixedCommandsSHA256":cs(st["mixedCommands"]),"before":st["before"],"after":st["after"]}
        dump(folder/"static-commands.json",st["commands"]);dump(folder/"static-mixed-commands.json",st["mixedCommands"]);dump(folder/"report.json",r)
        need(r["static"]["restoredSHA256"]==r["first"]["rawSHA256"],"Static diagnostic restore did not reproduce actual first frame")
        reference=p.evaluate("window.__PRIVATE_DIAG.referenceStatic()");r["reference"]={"directSHA256":save(folder,"reference-direct",reference["direct"]),"productionSHA256":save(folder,"reference-production",reference["production"]),"cacheStats":reference["cacheStats"],"copyStats":reference["originalCopyStats"],"commandsSHA256":cs(reference["commands"])}
        need(r["reference"]["commandsSHA256"]==r["static"]["commandsSHA256"],"Exact same ten root commands")
        need(r["reference"]["directSHA256"]==OLD_DIRECT and r["reference"]["productionSHA256"]==OLD_PRODUCTION,"Historic literal original static reference did not reproduce")
        ref,candidate=read(folder/"reference-production.png"),read(folder/"static-raw.png");mask=Image.new("L",(W,H),255);draw=ImageDraw.Draw(mask)
        for l,t,x,y in st["mandatoryScreenBounds"]:draw.rectangle((l,t,x,y),fill=0)
        mask.save(folder/"mandatory-screen-exclusion.png")
        r["static"]["unmasked"]=metrics(ref,candidate);r["static"]["outsideMandatoryScreens"]=masked_metrics(ref,candidate,mask)
        # Keep original exact threshold, not a waiver or a full-world claim.
        r["static"]["strictStaticPass"]=r["static"]["unmasked"]["strictPass"]
        r["static"]["houseOutsideMandatoryScreens"]=masked_metrics(ref.crop((0,600,W,1100)),candidate.crop((0,600,W,1100)),mask.crop((0,600,W,1100)))
        dump(folder/"report.json",r)
        try:
            before=snap(p);pt=click_scene(p,"journal");after=snap(p);need(after["runtime"]["hitActions"]==before["runtime"]["hitActions"]+1,"Trusted journal did not admit exactly once")
            r["cases"]["journal"]={"point":pt,"hitActionsBefore":before["runtime"]["hitActions"],"hitActionsAfter":after["runtime"]["hitActions"],"input":after["runtime"]["inputQueueWitness"]};dump(folder/"report.json",r)
        except Exception as ex:r["errors"].append("journal: "+str(ex));current_report(p,r,folder,"journalHeld")
        # Actual same-window visibility lifecycle without override.
        cdp=browser.new_browser_cdp_session();pcdp=ctx.new_cdp_session(p);ta=pcdp.send("Target.getTargetInfo")["targetInfo"];win=cdp.send("Browser.getWindowForTarget",{"targetId":ta["targetId"]})["windowId"]
        spare=ctx.new_page();spare.goto("about:blank");scdp=ctx.new_cdp_session(spare);tb=scdp.send("Target.getTargetInfo")["targetInfo"];need(ta.get("browserContextId")==tb.get("browserContextId") and cdp.send("Browser.getWindowForTarget",{"targetId":tb["targetId"]})["windowId"]==win,"Actual same window/context")
        cdp.send("Target.activateTarget",{"targetId":tb["targetId"]});wait(p,"document.visibilityState==='hidden'");wait(p,"!window.__PRIVATE_DIAG.snapshot().runtime.scheduler.pending")
        park=snap(p);p.wait_for_timeout(150);park2=snap(p);need(park["runtime"]["revision"]==park2["runtime"]["revision"] and park["runtime"]["submitted"]==park2["runtime"]["submitted"] and static_counts(park)==static_counts(park2),"Hidden work")
        cdp.send("Target.activateTarget",{"targetId":ta["targetId"]});wait(p,"document.visibilityState==='visible'");warm=settle(p);spare.close()
        need(static_counts(warm)==static_counts(park) and warm["host"]["layoutCount"]==park["host"]["layoutCount"]+1,"Warm return source writes or layout mismatch")
        r["cases"]["warm"]={"park":park,"after":warm,"sameWindow":True,"zeroNewStaticWrites":True};dump(folder/"report.json",r)
        # Original mailbox interaction and actual trusted keyboard (not IME).
        pt=click_scene(p,"mailbox");wait(p,"window.__PRIVATE_DIAG.snapshot().host.arbiter.owner==='mailbox'")
        p.locator("#write").click();f=draft_field(p);f.click();p.keyboard.type("Private draft check");p.keyboard.press("Shift+ArrowLeft");old=draft_state(p);need(old["value"]=="Private draft check" and old["focused"] and old["open"],"Actual draft input/focus")
        q0=snap(p);p.set_viewport_size({"width":391,"height":844});q1=settle(p);need(q1["view"]["w"]==391 and q1["host"]["layoutCount"]==q0["host"]["layoutCount"]+1,"Actual viewport projection")
        new=draft_state(p);need(new==old,"Draft focus/selection/text mismatch across guarded resize")
        r["cases"]["mailbox"]={"point":pt,"before":old,"after":new,"beforeView":q0["view"],"afterView":q1["view"],"actualKeyboard":True,"actualIME":False};dump(folder/"report.json",r)
        p.locator("#close").click();pump(p,5);wait(p,"window.__PRIVATE_DIAG.snapshot().host.arbiter.owner===null")
        # Original real CSS opening. Resize while the accepted opening is
        # still active; the event-driven owner should settle without new
        # direct input (independent source previously had real CSS HOLD).
        p.locator("#daily-deep-dive .trigger").click();wait(p,"window.__PRIVATE_DIAG.snapshot().host.arbiter.owner==='dailyDive'")
        css=p.locator("#daily-deep-dive dialog").evaluate("(el)=>el.getAnimations({subtree:true}).map(a=>({state:a.playState,pending:a.pending}))")
        p.set_viewport_size({"width":392,"height":844});p.wait_for_timeout(100);during=snap(p)
        r["cases"]["dailyOpening"]={"actualCssAnimations":css,"during":during};dump(folder/"report.json",r)
        if during["runtime"]["viewAuthority"]["deferred"]:
            before=during["runtime"]["viewAuthority"]["ingressAccepted"];p.mouse.click(1,1);after=snap(p);need(after["runtime"]["viewAuthority"]["ingressAccepted"]==before,"Fresh stale view input admitted")
        opened=settle(p,limit=20);need(opened["host"]["arbiter"]["owner"]=="dailyDive" and opened["view"]["w"]==392,"Actual CSS defer did not settle")
        r["cases"]["dailyOpening"]["after"]=opened;dump(folder/"report.json",r)
        # Trusted external anchor default action, navigation blocked locally.
        p.locator("#daily-deep-dive .game").first.click();p.wait_for_timeout(100)
        for other in list(ctx.pages):
            if other!=p:other.close()
        cdp.send("Target.activateTarget",{"targetId":ta["targetId"]});wait(p,"document.visibilityState==='visible'")
        pump(p,8);wait(p,"window.__PRIVATE_DIAG.snapshot().host.arbiter.owner===null||window.__PRIVATE_DIAG.snapshot().runtime.status==='renderer-held'")
        linked=snap(p);need(linked["runtime"]["status"]=="ready" and linked["host"]["arbiter"]["owner"] is None,"Actual Daily link completion HOLD")
        r["cases"]["dailyLink"]={"after":linked,"externalRequestsBlocked":external};dump(folder/"report.json",r)
        # Restore real existing mailbox draft, then deliberately lose actual
        # WebGL context during a delayed source reacquisition. No new source
        # generation may start before cancellation drain completes.
        click_scene(p,"mailbox");wait(p,"window.__PRIVATE_DIAG.snapshot().host.arbiter.owner==='mailbox'");p.locator("#drafts").click();f=draft_field(p);f.click();need(draft_state(p)["value"]=="Private draft check","Existing draft missing prior to loss")
        lostDraft=draft_state(p);preLoss=snap(p)
        p.evaluate("window.__PRIVATE_DIAG.armDelay()");p.set_viewport_size({"width":1200,"height":860});wait(p,"window.__PRIVATE_DIAG.snapshot().delayed===true")
        delayed=current_report(p,r,folder,"delayedBeforeLoss");need(delayed["host"]["phase"]=="locked","Delayed owner not locked")
        p.keyboard.type("X");need(draft_state(p)["value"]==lostDraft["value"],"Locked draft edit admitted")
        p.evaluate("window.__PRIVATE_DIAG.lose()");wait(p,"window.__PRIVATE_DIAG.snapshot().runtime.status==='context-lost'||window.__PRIVATE_DIAG.snapshot().runtime.status==='renderer-held'")
        loss=current_report(p,r,folder,"contextLoss");need(loss["runtime"]["status"]=="context-lost" and loss["host"]["phase"]=="locked","Unexpected terminal during clean loss")
        p.evaluate("window.__PRIVATE_DIAG.restore()");p.wait_for_timeout(150);draining=snap(p);need(draining["backendGenerations"]==preLoss["backendGenerations"],"New backend before old decode drain")
        p.evaluate("window.__PRIVATE_DIAG.releaseDelay()");recovered=settle(p,limit=30);need(recovered["backendGenerations"]==preLoss["backendGenerations"]+1 and draft_state(p)["value"]==lostDraft["value"] and draft_state(p)["open"],"Clean context recovery draft/owner mismatch")
        r["cases"]["contextRecovery"]={"loss":loss,"draining":draining,"after":recovered,"draft":draft_state(p)};dump(folder/"report.json",r)
        # Terminal actual loss immediately after new full backend submission
        # but before the runtime guard/DOM host publication.
        preTerminal=snap(p);p.evaluate("window.__PRIVATE_DIAG.loseNextDraw()");p.set_viewport_size({"width":1201,"height":860});wait(p,"window.__PRIVATE_DIAG.snapshot().runtime.status==='renderer-held'")
        end=snap(p);need(end["host"]["terminal"] and end["runtime"]["viewAuthority"]["ingressBoundary"] is None and end["host"]["publications"]==preTerminal["host"]["publications"] and draft_state(p)["value"]==lostDraft["value"],"Terminal guarded loss admitted stale publication or discarded draft")
        r["cases"]["terminalGuardLoss"]={"after":end,"draft":draft_state(p)};dump(folder/"report.json",r)
        r["complete"]=True;r["pageErrors"]=pageErrors;r["failedRequests"]=failed;r["externalBlocked"]=external
        ctx.close();browser.close()
    except Exception as ex:r["errors"].append(str(ex));r["trace"]=traceback.format_exc();r["complete"]=False
    finally:server.shutdown();server.server_close();dump(folder/"summary.json",r)
    print(json.dumps({"complete":r.get("complete"),"cases":list(r["cases"]),"errors":r["errors"],"staticStrict":r.get("static",{}).get("strictStaticPass"),"outsideScreenStrict":r.get("static",{}).get("outsideMandatoryScreens",{}).get("strictPass")},indent=2))
    return 0 if r.get("complete") and not r["errors"] and r.get("static",{}).get("strictStaticPass") else 1
if __name__=="__main__":raise SystemExit(main())
