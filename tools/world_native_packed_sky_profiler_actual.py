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
def settle(p,limit=12,target=None):
    for _ in range(limit):
        q=snap(p)
        if q["runtime"]["status"]=="renderer-held":raise AssertionError("HOLD "+str(q["runtime"]["failure"]))
        if q["runtime"]["status"]=="ready" and not q["runtime"]["viewAuthority"]["blocked"] and not q["runtime"]["viewAuthority"]["inputLocked"] and (target is None or q["view"]["w"]==target):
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

def historical(ev):
    ref=read(ev/"reference-production.png");old=read(ev/"static-raw.png");mask=read(ev/"mandatory-screen-exclusion.png")
    report=json.loads((ev/"report.json").read_text());cmd=json.loads((ev/"static-commands.json").read_text())
    sx,sy,dx,dy=report["ready"]["view"]["projection"]
    boxes=[(dx+min(c["quad"][::2])*sx,dy+min(c["quad"][1::2])*sy,dx+max(c["quad"][::2])*sx,dy+max(c["quad"][1::2])*sy) for c in cmd[1:]]
    dif,_=rgb_max_diff(ref,old);d=dif.load();m=mask.load();isolated=[];mixed=[]
    for y in range(H):
      for x in range(W):
        if m[x,y][0] and d[x,y]>5:
          (mixed if any(l<=x+.5<=r and t<=y+.5<=b for l,t,r,b in boxes) else isolated).append((x,y))
    need(len(isolated)==558 and len(mixed)==27,"Exact historical sky/mixed split")
    return ref,mask,cmd,isolated,mixed

def selected(a,b,positions):
    av=a.load();bv=b.load()
    h=collections.Counter(max(abs(i-j) for i,j in zip(av[x,y][:3],bv[x,y][:3])) for x,y in positions)
    alpha=max(abs(av[x,y][3]-bv[x,y][3]) for x,y in positions)
    return {"count":len(positions),"peak":max(h),"over1":sum(v for k,v in h.items() if k>1),"over5":sum(v for k,v in h.items() if k>5),"alphaPeak":alpha,"hist":dict(h),"positions":[[x,y,list(av[x,y]),list(bv[x,y])] for x,y in positions]}

def main():
    q=argparse.ArgumentParser();q.add_argument("--stage-package",type=pathlib.Path,required=True);q.add_argument("--out",type=pathlib.Path,required=True);a=q.parse_args();a.out.mkdir()
    stageRows={line.split("  ",1)[1]:line.split("  ",1)[0] for line in (a.stage_package/"stage.sha256").read_text().splitlines()}
    actualRows={f.relative_to(a.stage_package).as_posix():hashlib.sha256(f.read_bytes()).hexdigest() for f in (a.stage_package/"stage").rglob("*") if f.is_file()}
    need(len(stageRows)==100 and stageRows==actualRows,"Exact downloaded stage 100-path integrity")
    oldRows=json.loads((a.stage_package/"historical.json").read_text());need(oldRows=={f.relative_to(a.stage_package/"historical").as_posix():hashlib.sha256(f.read_bytes()).hexdigest() for f in (a.stage_package/"historical").rglob("*") if f.is_file()},"Historical evidence integrity")
    ref,oldMask,oldCmd,isolated,mixed=historical(a.stage_package/"historical")
    server=http.server.ThreadingHTTPServer(("127.0.0.1",0),functools.partial(Handler,directory=str(a.stage_package/"stage")));threading.Thread(target=server.serve_forever,daemon=True).start()
    base=f"http://127.0.0.1:{server.server_port}/test/native-packed-sky-profiler-actual.html?diagnostic=1&softwareCorrectness=1"
    r={"actualSoftwareOnly":True,"physicalDeviceVerified":False,"performanceMeasured":False,"releaseGatePass":False,"fullWorld":False,"fullOriginalParityNotEstablished":True,"actualVisibility":"not rerun: genuine hosted Windows visibility held","cases":{},"errors":[]}
    dump(a.out/"report.json",r)
    try:
      with sync_playwright() as pw:
        browser=pw.chromium.launch(headless=False,args=["--use-angle=swiftshader","--enable-unsafe-swiftshader","--window-size=900,869"],ignore_default_args=["--disable-background-timer-throttling","--disable-backgrounding-occluded-windows","--disable-renderer-backgrounding"])
        r["chromium"]=browser.version
        for label in ("rgba-off","packed-off","packed-on"):
          folder=a.out/label;folder.mkdir();case=r["cases"][label]={};ctx=browser.new_context(viewport={"width":390,"height":844},device_scale_factor=2,reduced_motion="no-preference")
          ctx.add_init_script("Date.now=()=>1700000000000;")
          external=[];ctx.route("**/*",lambda route:route.continue_() if urlsplit(route.request.url).hostname in ("127.0.0.1","localhost") else (external.append(urlsplit(route.request.url).hostname),route.abort()))
          p=ctx.new_page();pageErrors=[];failed=[];requests=[]
          p.on("pageerror",lambda err:pageErrors.append(str(err)));p.on("requestfailed",lambda req:failed.append((urlsplit(req.url).path,req.failure)));p.on("request",lambda req:requests.append(urlsplit(req.url).path))
          try:
            p.goto(base+("&packed=1" if label.startswith("packed") else "")+("&eventProfile=1" if label=="packed-on" else ""),wait_until="domcontentloaded");wait(p,"window.__NATIVE_READY===true||typeof window.__NATIVE_ERROR==='string'",90000)
            need(p.evaluate("window.__NATIVE_READY===true"),p.evaluate("window.__NATIVE_ERROR??'private host not ready'"))
            init=case["ready"]=snap(p);check_authority(init)
            need(init["witness"]["correctnessOnly"] and not init["witness"]["physicalCandidate"] and "SwiftShader" in init["witness"]["renderer"],"Explicit software identity")
            need(init["view"]["width"]==W and init["view"]["height"]==H and init["runtime"]["submitted"]==1 and init["runtime"]["revision"]==0 and len(init["runtime"]["trace"])==53,"Exact initial full actual 53 pose")
            b=init["backend"];need(b["uploads"]==55 and b["pages"]==2 and b["allocatedPixels"]==17777160 and b["strokeBatch"]["bufferBytes"]==13312 and b["analyticSingleSpriteClip"]["enabled"] and b["privateResponsiveAtlas"]["activeMode"]=="projected","Exact atlas/cap")
            if label.startswith("packed"):need(init["packed"] and init["rawSkyRetired"]["rawBytes"]==0 and b["privateBootProjection"]["acceptedRawBytes"]==4064256 and b["packedSky"]["draws"]==b["frames"],"Exact packed lease/shader")
            else:need(not init["packed"] and "packedSky" not in b,"Default RGBA path")
            case["runtimeRequestsAtReady"]=dict(collections.Counter(requests));dump(a.out/"report.json",r)
            case["first"]=capture_full(p,folder,"first",p.evaluate("window.__PRIVATE_DIAG.first()"));dump(a.out/"report.json",r)
            st=p.evaluate("window.__PRIVATE_DIAG.staticWitness()")
            case["static"]={"candidateSHA256":save(folder,"static-raw",st["raw"]),"restoredSHA256":save(folder,"static-restored",st["restored"]),"commandsSHA256":cs(st["commands"]),"mandatoryScreenBounds":st["mandatoryScreenBounds"],"mixedCommandsSHA256":cs(st["mixedCommands"]),"before":st["before"],"after":st["after"]}
            dump(folder/"static-commands.json",st["commands"]);dump(folder/"static-mixed-commands.json",st["mixedCommands"]);dump(a.out/"report.json",r)
            need(case["static"]["restoredSHA256"]==case["first"]["rawSHA256"],"Unfiltered actual scene restore")
            reference=p.evaluate("window.__PRIVATE_DIAG.referenceStatic()");case["reference"]={"directSHA256":save(folder,"reference-direct",reference["direct"]),"productionSHA256":save(folder,"reference-production",reference["production"]),"cacheStats":reference["cacheStats"],"copyStats":reference["originalCopyStats"],"commandsSHA256":cs(reference["commands"])}
            need(reference["commands"]==st["commands"]==oldCmd,"Exact original ten root sequence")
            need(case["reference"]["directSHA256"]==OLD_DIRECT and case["reference"]["productionSHA256"]==OLD_PRODUCTION,"Historical literal references reproduced")
            need(ps(ref)==case["reference"]["productionSHA256"],"Saved production raw pixels")
            candidate=read(folder/"static-raw.png");mask=Image.new("L",(W,H),255);draw=ImageDraw.Draw(mask)
            for l,t,x,y in st["mandatoryScreenBounds"]:draw.rectangle((l,t,x,y),fill=0)
            need(ImageChops.difference(mask,oldMask.convert("L")).getbbox() is None,"Exact historical screen support")
            mask.save(folder/"mandatory-screen-exclusion.png")
            case["static"]["unmasked"]=metrics(ref,candidate);case["static"]["outsideMandatoryScreens"]=masked_metrics(ref,candidate,mask)
            case["static"]["directOutsideMandatoryScreens"]=masked_metrics(read(folder/"reference-direct.png"),candidate,mask)
            case["static"]["houseOutsideMandatoryScreens"]=masked_metrics(ref.crop((0,600,W,1100)),candidate.crop((0,600,W,1100)),mask.crop((0,600,W,1100)))
            case["static"]["historical558"]=selected(ref,candidate,isolated);case["static"]["historicalMixed27"]=selected(ref,candidate,mixed)
            case["static"]["strictUnmasked"]=case["static"]["unmasked"]["strictPass"];case["static"]["strictOutsideDeclaredScreens"]=case["static"]["outsideMandatoryScreens"]["strictPass"]
            dump(a.out/"report.json",r)
            before=snap(p);pt=click_scene(p,"journal");after=snap(p);need(after["runtime"]["hitActions"]==before["runtime"]["hitActions"]+1,"Trusted original journal exactly once")
            case["journal"]={"point":pt,"hitActionsBefore":before["runtime"]["hitActions"],"hitActionsAfter":after["runtime"]["hitActions"],"input":after["runtime"]["inputQueueWitness"]};dump(a.out/"report.json",r)

            profile_on=label=="packed-on"
            def owner_now(expected):
                q=snap(p);need(q["runtime"]["status"]=="ready" and q["host"]["arbiter"]["owner"]==expected,"Unexpected actual original owner "+str(q["host"]["arbiter"]));return q
            def pump_owner(expected,limit=15):
                for _ in range(limit):
                    q=snap(p)
                    if q["runtime"]["status"]=="renderer-held":raise AssertionError("Actual owner held "+str(q["runtime"].get("failure")))
                    if q["host"]["arbiter"]["owner"]==expected and q["runtime"]["status"]=="ready":
                        pump(p,3);return owner_now(expected)
                    pump(p,3);p.wait_for_timeout(100)
                raise AssertionError("Actual owner did not settle "+str(snap(p)["host"]))
            def profile_rows():
                q=snap(p)["runtime"].get("eventProfile")
                if profile_on:
                    need(q is not None and q["limit"]==64 and "CPU" in q["scope"] and "not compositor" in q["scope"],"Actual CPU-proxy profile scope")
                    need("Private draft check" not in json.dumps(q),"Draft text leaked into profile")
                    return q["samples"]
                need(q is None,"Disabled profiler retained samples");return []
            def expect_sample(kind,act,phases):
                if not profile_on:
                    profile_rows();return None
                rows=profile_rows();matching=[q for q in rows if q["kind"]==kind and q["action"]==act and q["outcome"]=="submitted"]
                need(len(matching)==1,"Exact actual submitted profile action "+kind+" "+act+" "+str(matching))
                row=matching[0];need(row["submitScope"] in ("CPU-submit-proxy","guarded-CPU-submit-proxy") and row["submitRevision"]>=row["acceptedRevision"],"Actual CPU submit sample")
                need(all(row["phases"].get(ph,{}).get("count",0)>0 for ph in phases),"Actual event phase evidence "+kind+" "+str(row["phases"]))
                return row
            case["journal"]["sample"]=expect_sample("journal","toggle",["action","library-advance","library-snapshot","compose","gpu-submit"]);dump(a.out/"report.json",r)
            # Original native scene mailbox and actual draft/selection after actual guarded resize.
            pt=click_scene(p,"mailbox");pump_owner("mailbox")
            case["mailboxOpen"]={"point":pt,"sample":expect_sample("mailbox","open",["legacy-notice","mailbox-show","draft-render","show-modal","compose","gpu-submit"])}
            p.locator("#write").click();f=draft_field(p);f.click();p.keyboard.type("Private draft check");p.keyboard.press("Shift+ArrowLeft");old=draft_state(p)
            need(old["value"]=="Private draft check" and old["focused"] and old["open"],"Actual trusted draft input and selection")
            q0=snap(p);p.set_viewport_size({"width":391,"height":844})
            q1=settle(p,target=391);need(q1["view"]["w"]==391 and q1["host"]["layoutCount"]==q0["host"]["layoutCount"]+1,"Actual guarded mailbox viewport resize")
            new=draft_state(p);need(new==old,"Actual draft selection/focus/text retention")
            need(q1["backend"]["uploads"]==q0["backend"]["uploads"]==55 and q1["backend"]["pages"]==q0["backend"]["pages"]==2 and q1["backend"]["allocatedPixels"]==q0["backend"]["allocatedPixels"]==17777160,"Same logical atlas")
            if label.startswith("packed"):need(q1["backend"]["privateBootProjection"]["acceptedRawBytes"]==q0["backend"]["privateBootProjection"]["acceptedRawBytes"]==4064256 and q1["rawSkyRetired"]["rawBytes"]==0,"No raw sky re-upload on resize")
            case["resize"]={"before":q0,"after":q1,"draft":{"same":new==old,"focused":new["focused"],"open":new["open"],"selection":[new["start"],new["end"]]}};dump(a.out/"report.json",r)
            p.keyboard.press("Escape");mailClosed=pump_owner(None);need(not p.locator("#compose").is_visible(),"Actual Escape closes mailbox")
            case["mailboxClose"]={"sample":expect_sample("mailbox","close",["compose","gpu-submit"]),"owner":mailClosed["host"]["arbiter"]["owner"]};dump(a.out/"report.json",r)
            # Genuine hover/press and CSS dialog; never navigate an external page.
            trigger=p.locator("#daily-deep-dive .trigger");box=trigger.bounding_box();need(box is not None,"Actual Daily trigger")
            p.mouse.click(box["x"]+box["width"]/2,box["y"]+box["height"]/2)
            wait(p,"window.__PRIVATE_DIAG.snapshot().host.arbiter.owner==='dailyDive'")
            css=p.locator("#daily-deep-dive dialog").evaluate("(el)=>el.getAnimations({subtree:true}).map(a=>({state:a.playState,pending:a.pending}))")
            opened=pump_owner("dailyDive")
            case["dailyOpen"]={"actualCSSAnimations":css,"sample":expect_sample("dailyDive","open",["show-modal","position-menu","guide-open","splash-launch","compose","gpu-submit"]),"owner":opened["host"]["arbiter"]["owner"]};dump(a.out/"report.json",r)
            need(css,"Actual CSS animation witness missing")
            game=p.locator("#daily-deep-dive .game").first;href=game.get_attribute("href")
            expected=urlsplit(href).hostname;need(expected and expected not in ("127.0.0.1","localhost"),"Expected actual external game link")
            game.click();p.wait_for_timeout(150)
            for other in list(ctx.pages):
                if other!=p:other.close()
            p.bring_to_front();closed=pump_owner(None)
            need(external==[expected],"Exactly one locally blocked actual link request "+str(external))
            case["dailyClose"]={"sample":expect_sample("dailyDive","close",["close-cleanup","close-modal","compose","gpu-submit"]),"owner":closed["host"]["arbiter"]["owner"],"oneLocallyAbortedLink":True};dump(a.out/"report.json",r)
            # Trusted keyboard open queued before a new runtime frame; a view lock must cancel
            # the pending profiling token rather than emit a stale successful sample.
            btn=p.get_by_role("button",name="Open mailbox");btn.focus();p.keyboard.press("Enter")
            pending=owner_now("mailbox");pendingProfile=pending["runtime"].get("eventProfile")
            if profile_on:need(any(x["kind"]=="mailbox" and x["action"]=="open" for x in pendingProfile["pending"]),"Actual pending mailbox event before view lock")
            p.set_viewport_size({"width":392,"height":844});resized=settle(p,target=392)
            check_authority(resized);need(resized["host"]["arbiter"]["owner"]=="mailbox","Mounted mailbox owner retained through cancellation")
            if profile_on:
                q=resized["runtime"]["eventProfile"];need(not q["pending"] and q["samples"][-1]["kind"]=="mailbox" and q["samples"][-1]["action"]=="open" and q["samples"][-1]["outcome"]=="canceled","No stale successful event submit after actual view lock")
            else:profile_rows()
            if label.startswith("packed"):need(resized["backend"]["privateBootProjection"]["acceptedRawBytes"]==4064256 and resized["rawSkyRetired"]["rawBytes"]==0,"No extra RAW write on second resize")
            case["canceledViewAction"]={"owner":resized["host"]["arbiter"]["owner"],"publicationDelta":resized["host"]["publications"]-pending["host"]["publications"],"sample":resized["runtime"].get("eventProfile",{}).get("samples",[None])[-1] if profile_on else None}
            case["profile"]=resized["runtime"].get("eventProfile")
            if profile_on:need("Private draft check" not in json.dumps(case["profile"]) and href not in json.dumps(case["profile"]),"Profile privacy leak")
            case["behavior"]={"journalOnce":case["journal"]["hitActionsAfter"]-case["journal"]["hitActionsBefore"],"mailboxDraftRetained":case["resize"]["draft"]["same"],"mailboxClosed":case["mailboxClose"]["owner"] is None,"dailyOpened":case["dailyOpen"]["owner"]=="dailyDive","dailyClosed":case["dailyClose"]["owner"] is None,"linkBlocked":case["dailyClose"]["oneLocallyAbortedLink"],"cancelRetainedOwner":case["canceledViewAction"]["owner"],"finalFloor":resized["host"]["finalFloor"]==resized["runtime"]["viewAuthority"]["ingressBoundary"],"publications":resized["host"]["publications"]}
            dump(a.out/"report.json",r)
          except Exception as ex:
            case["armError"]=str(ex);case["trace"]=traceback.format_exc()
            r["errors"].append(label+": "+str(ex));dump(a.out/"report.json",r)
          finally:
            case["pageErrors"]=pageErrors;case["foreign"]=external;case["failedRequests"]=failed;case["requests"]=dict(collections.Counter(requests));dump(a.out/"report.json",r);ctx.close()
          if not case.get("armError") and (pageErrors or len(external)!=1 or failed):
            case["armError"]="Unexpected actual browser errors/requests";r["errors"].append(label+": "+case["armError"]);dump(a.out/"report.json",r)
        browser.close()
      ar=a.out/"rgba-off";br=a.out/"packed-off";cr=a.out/"packed-on"
      need(r["cases"]["rgba-off"]["first"]["commandSHA256"]==r["cases"]["packed-off"]["first"]["commandSHA256"],"Exact same-phase full unfiltered frame command sequence")
      need(r["cases"]["rgba-off"]["static"]["mixedCommandsSHA256"]==r["cases"]["packed-off"]["static"]["mixedCommandsSHA256"],"Exact mandatory screen actor phase/order")
      r["matched"]={"fullRawRGBAtoPacked":metrics(read(ar/"first-raw.png"),read(br/"first-raw.png")),"fullCompositorRGBAtoPacked":metrics(read(ar/"first-compositor.png"),read(br/"first-compositor.png")),"staticRGBAtoPacked":metrics(read(ar/"static-raw.png"),read(br/"static-raw.png")),"sameFullCommandSequence":True,"sameMandatoryScreenPhase":True}
      need(r["cases"]["packed-on"]["first"]["commandSHA256"]==r["cases"]["packed-off"]["first"]["commandSHA256"] and r["cases"]["packed-on"]["static"]["mixedCommandsSHA256"]==r["cases"]["packed-off"]["static"]["mixedCommandsSHA256"],"Profiler cannot change exact full/mandatory source command phase")
      r["behaviorParity"]=all("behavior" in r["cases"][key] for key in ("rgba-off","packed-off","packed-on")) and r["cases"]["rgba-off"]["behavior"]==r["cases"]["packed-off"]["behavior"]==r["cases"]["packed-on"]["behavior"]
      r["matched"]["packedProfileOffOnFullRaw"]=metrics(read(br/"first-raw.png"),read(cr/"first-raw.png"))
      r["matched"]["packedProfileOffOnCompositor"]=metrics(read(br/"first-compositor.png"),read(cr/"first-compositor.png"))
      r["matched"]["packedProfileOffOnStatic"]=metrics(read(br/"static-raw.png"),read(cr/"static-raw.png"))
      need(r["matched"]["packedProfileOffOnFullRaw"]["rgbPeak"]==0 and r["matched"]["packedProfileOffOnStatic"]["rgbPeak"]==0,"Actual profile off/on same exact source raster")
      r["qualification"]={"strictOutsideMandatoryScreens":r["cases"]["packed-off"]["static"]["strictOutsideDeclaredScreens"],"strictUnmasked":r["cases"]["packed-off"]["static"]["strictUnmasked"],"allHistoricalSky558Within1":r["cases"]["packed-off"]["static"]["historical558"]["over1"]==0,"historicalMixed27Strict":r["cases"]["packed-off"]["static"]["historicalMixed27"]["over5"]==0}
      r["qualification"]["profileOnStrictOutsideMandatoryScreens"]=r["cases"]["packed-on"]["static"]["strictOutsideDeclaredScreens"];r["qualification"]["profileOnHistorical558"]=r["cases"]["packed-on"]["static"]["historical558"]["over1"]==0;r["qualification"]["profileOnHistoricalMixed27"]=r["cases"]["packed-on"]["static"]["historicalMixed27"]["over5"]==0
      dump(a.out/"report.json",r)
      need(not r["errors"] and r["behaviorParity"],"Actual original action/owner/profile HOLD: "+str(r["errors"]))
      need(r["qualification"]["profileOnStrictOutsideMandatoryScreens"] and r["qualification"]["profileOnHistorical558"] and r["qualification"]["profileOnHistoricalMixed27"] and r["qualification"]["strictOutsideMandatoryScreens"] and r["qualification"]["allHistoricalSky558Within1"] and r["qualification"]["historicalMixed27Strict"],"Contextual static strict remains HOLD; no threshold waiver")
    except Exception as e:
      r["errors"].append(str(e));dump(a.out/"report.json",r);raise
    finally:server.shutdown()
if __name__=="__main__":main()
