"""One headed Windows smoke of the exact p2 test package. No timing claim or deployment."""
import argparse, hashlib, json, shutil, stat, tempfile, traceback, zipfile
from pathlib import Path, PurePosixPath
from urllib.parse import urlsplit, parse_qsl
from playwright.sync_api import sync_playwright, expect
from renderer_acceptance import server_for

SOURCE="2c7b8e6306ad364c2206ffff76cc267fbf556d5c"
ARTIFACT=18271350512
ZIP_SHA="a1d45fc936101eedb89c3f943d4113d78258ba1709225427015a81c88d9160bc"
STAGE_SHA="804cb092e77df3d81f8793e07295ec2bcd3b69e3a6ece838f579e541510d1a0d"
BUILD="d22356d1b86f52bd2f3759344f691c5da7f9b4b9d7571796fcacfddd2873ca4d"
ASSETS="31f50df742156a5fee6abba0dd72c001b62efa1cfdda3bcc34bb59b8025453e3"
WRAPPER_SHA="3bbdd1d531a3727e0d721b92515d35988fac1524b93ffe73cb3e53866a6dda8e"
PROVENANCE_SHA="ed82ed2b3486aa2f8cf4ff65f4413cdc4987910756f09b67cc043b84ad1f1c9e"
TARGET="test/?measure=1"
DIAGNOSTIC="test/?retain-avatar-damage&printer-changed-damage&measure=1"
sha=lambda d:hashlib.sha256(d).hexdigest()

def stage_exact(archive, site):
    assert sha(archive.read_bytes())==ZIP_SHA
    with zipfile.ZipFile(archive) as z:
        p=json.loads(z.read("provenance.json"))
        assert p["candidateSource"]==SOURCE and p["candidateStageSha"]==STAGE_SHA
        assert p["candidateBuild"]==BUILD and p["assetFingerprint"]==ASSETS
        assert p["baselineSource"]=="cddc3779686151dfb3442c0501d413847dd62bf6" and p["baselineArtifact"]==18269657792 and p["baselineArchiveSha"]=="584dff081fb34a79b28e36c2184c691f382c3ff000cb5c1d0c0ed5979159d275"
        raw=z.read("stage.sha256");assert sha(raw)==STAGE_SHA
        frozen=z.read("frozen-stage.sha256");assert sha(frozen)=="ba6da639f7801c4a3cdad8e757a833e5d10d7f49a30b7e54f733211ed3e53ffc"
        files={}
        for line in raw.decode().splitlines():
            h,n=line.split("  ",1);path=PurePosixPath(n)
            assert path.as_posix()==n and path.parts[0]=="stage" and len(path.parts)>1 and all(x not in ("",".","..") for x in path.parts)
            assert n not in files and len(h)==64;files[n]=h
        names=z.namelist();assert len(names)==len(set(names))
        assert len(files)==82 and {n for n in names if n.startswith("stage/") and not n.endswith("/")}==set(files)
        for n,h in files.items():
            e=z.getinfo(n);assert not stat.S_ISLNK(e.external_attr>>16)
            b=z.read(e);assert sha(b)==h,n
            dest=site/"p2"/Path(n).relative_to("stage");dest.parent.mkdir(parents=True,exist_ok=True);dest.write_bytes(b)
        frozen_files={line.split("  ",1)[1]:line.split("  ",1)[0] for line in frozen.decode().splitlines()}
        assert files.keys()==frozen_files.keys() and {n for n in files if files[n]!=frozen_files[n]}=={"stage/test/index.html","stage/test/world.js"}
        q={**p,"profileBuildSha256":BUILD,"profileAssetsSha256":ASSETS,"telemetryStageRun":52823453848,
           "mailboxRaceEvidenceRun":52819644132,"mailboxRaceEvidenceArtifact":18268018912,"artifactId":ARTIFACT,"artifactZipSha256":ZIP_SHA,"candidateStageFileCount":82,
           "path":"/Site/p2/","resolvedPath":"/Site/p2/"+TARGET,"testOnly":True,"releaseGatePass":False,"strictVisualQualified":False,"physicalDeviceVerified":False,
           "existingPagesArtifactId":18256346203,"existingPagesZipSha256":"3f03dbd988cf49a4b2dbe7bbb7d561f2b218f7e71ae779a023e8c980fcb025fd",
           "existingPagesInventorySHA256":"cd791bad76bcf9c69063a107db4145c2f10de3b140d192ad0a5c3da965e15bce","existingFileCount":1932,
           "enabledByDefault":[],"defaultQuery":"measure=1","diagnosticPath":"/Site/p2/"+DIAGNOSTIC,
           "notes":["Exact hosted 2c7b8e63 test stage with mailbox race fix and corrected measurement-only initial-visible/return lifecycle attribution; no windmill, portal, font or unrelated patch.","Measurement only by default; damage experiments remain explicitly opt-in for a separately requested diagnostic.","Not a qualified release; strict timing/visual gates remain unresolved."]}
        target=TARGET.replace("&","&amp;")
        html='<!doctype html>\n<meta charset="utf-8">\n<meta name="viewport" content="width=device-width,initial-scale=1">\n<meta name="robots" content="noindex">\n<title>Personal Realm test</title>\n<meta http-equiv="refresh" content="0;url='+target+'">\n<a href="'+target+'">Open the current performance test</a>\n'
        payload=html.encode();prov=(json.dumps(q,indent=2)+"\n").encode()
        assert sha(payload)==WRAPPER_SHA and sha(prov)==PROVENANCE_SHA
        (site/"p2/index.html").write_bytes(payload);(site/"p2/provenance.json").write_bytes(prov);(site/"p2/stage.sha256").write_bytes(raw)
        inventory={f.relative_to(site).as_posix():sha(f.read_bytes()) for f in site.rglob("*") if f.is_file()}
        assert inventory=={"p2/"+n.removeprefix("stage/"):h for n,h in files.items()}|{"p2/index.html":WRAPPER_SHA,"p2/provenance.json":PROVENANCE_SHA,"p2/stage.sha256":STAGE_SHA}
        return q,inventory

def main(archive,out):
    out.parent.mkdir(parents=True,exist_ok=True)
    report={"headed":True,"testOnly":True,"physicalDeviceVerified":False,"releaseGatePass":False,"checks":[],"errors":[],"networkFailures":[],"requests":[]}
    def save():out.write_text(json.dumps(report,indent=2)+"\n")
    with tempfile.TemporaryDirectory(prefix="p2-route-smoke-") as tmp:
        site=Path(tmp)/"Site";site.mkdir()
        p,inventory=stage_exact(archive,site)
        report["provenance"]=p;report["inventory"]=inventory;save()
        stage=site/"p2/test";world_map=json.loads((stage/"world.json").read_text())
        server=server_for(Path(tmp));base=f"http://127.0.0.1:{server.server_port}"
        w,h,dpr=1536,791,2.5
        u=min((w-2*max(8,min(26,w*.012)))/1344,h/862)
        point=lambda a,b:(w/2+(a-672)*u,h/2+(b-378)*u)
        report["viewport"]=[w,h,dpr]
        try:
            with sync_playwright() as pw:
                browser=pw.chromium.launch(channel="chrome",headless=False)
                ctx=browser.new_context(viewport={"width":w,"height":h},device_scale_factor=dpr,accept_downloads=True)
                page=ctx.new_page();page.bring_to_front();report["browser"]=browser.version
                page.on("pageerror",lambda e:report["errors"].append(str(e)))
                def response(r):
                    path=urlsplit(r.url).path
                    report["requests"].append({"path":path,"status":r.status})
                    if r.url.startswith(base) and path.endswith("/favicon.ico"):return
                    if not r.url.startswith(base+"/Site/p2/") or r.status>=400:report["networkFailures"].append([r.url,r.status])
                page.on("response",response)
                page.on("requestfailed",lambda r:report["networkFailures"].append([r.url,r.failure]))
                ctx.route("https://**/*",lambda route:route.abort())
                def wait(js,arg=None,timeout=8000):page.wait_for_function(js,arg=arg,polling=50,timeout=timeout)
                def check(name,detail=None):report["checks"].append({"name":name,"evidence":detail});save();print(name,"PASS",flush=True)
                def move(x,y):
                    before=page.evaluate("world.moves");page.mouse.move(*point(x,y));wait("n=>world.moves>n",before)
                try:
                    page.goto(base+"/Site/p2/",wait_until="domcontentloaded")
                    page.wait_for_url("**/Site/p2/test/?*",timeout=30000)
                    assert urlsplit(page.url).path=="/Site/p2/test/"
                    assert dict(parse_qsl(urlsplit(page.url).query,keep_blank_values=True))=={"measure":"1"}
                    wait("document.querySelector('canvas[data-ready]')&&world.frames>=2",timeout=90000)
                    entry=page.evaluate("""()=>({build:document.querySelector('meta[name=realm-build]').content,assets:document.querySelector('meta[name=realm-asset-set]').content,canvases:document.querySelectorAll('canvas').length,hidden:document.hidden,retention:typeof world.avatarRetainedFrames==='number',printer:world.printerState(),profile:!!document.querySelector('#realm-performance')})""")
                    assert entry["build"]==BUILD and entry["assets"]==ASSETS and entry["canvases"]==1 and not entry["hidden"] and not entry["retention"] and entry["printer"] and entry["profile"],entry
                    assert page.evaluate("typeof world.lifecycleProfile===\"function\"")
                    check("exact p2 nested entry and flags",entry)
                    move(650,350);wait("world.drive?.contact==='upper'&&world.drive.extension===1")
                    frames=[page.evaluate("world.drive.wheel.frame")]
                    for x in (665,680,695):
                        move(x,350);page.wait_for_timeout(90);frames.append(page.evaluate("world.drive.wheel.frame"))
                    assert len(set(frames))>1,frames
                    wait("world.drive?.energy===0");wheel=page.evaluate("world.drive.wheel.frame")
                    page.wait_for_timeout(180);assert page.evaluate("world.drive.wheel.frame")==wheel
                    check("wheels rolling and stationary",frames)
                    move(944.5939851370371,682.45801309825)
                    wait("world.depthOcclusion().groups.includes('lab-bench')&&world.depthOcclusion().maskedPixels>0")
                    depth=page.evaluate("world.depthOcclusion()")
                    assert 0<depth["maskedPixels"]<depth["scratchPixels"] and depth["avatarScratchPixels"]>0 and not depth["railIds"],depth
                    page.screenshot(path=str(out.parent/"p2-partial-furniture.jpg"),type="jpeg",quality=85)
                    check("partial furniture mask and actual screenshot",depth)
                    move(55,50);wait("world.depthOcclusion().maskedPixels===0")
                    check("clear depth control")
                    px,py=point(464,448);page.mouse.click(px,py);wait("world.mugState()?.name==='left'")
                    page.mouse.move(px+1,py);wait("world.mugState()?.holding&&world.mugState().contact>.9")
                    mug=page.evaluate("world.mugState()");assert mug["clearance"]>=2.24 and mug["distance"]<=22,mug
                    wait("world.mugState()===null");check("mug sip and return",mug)
                    scope=page.evaluate("world.telescope.age")
                    page.mouse.click(*point(620,284));page.mouse.move(*point(1000,400))
                    wait("world.journal.age<.5&&world.journal.active")
                    assert page.evaluate("world.telescope.age")>=scope
                    wait("world.journal.age>1.65");check("journal right page beside telescope")
                    meta=world_map["mailMasks"]["mailbox"];l,t,ww,hh=meta["box"];cw,ch=meta["size"];raw=(stage/"mailbox-hit.bin").read_bytes()
                    hits=[(l+(i+.5)*ww/cw,t+(j+.5)*hh/ch) for j in range(2,ch-2) for i in range(2,cw-2) if all(raw[(j+dy)*cw+i+dx] for dy in (-2,0,2) for dx in (-2,0,2))]
                    hit=min(hits,key=lambda xy:(xy[0]-732)**2+(xy[1]-668)**2)
                    page.mouse.click(*point(*hit));dialog=page.get_by_role("dialog");expect(dialog).to_be_visible()
                    assert page.evaluate("world.mailboxState().open")
                    page.get_by_role("button",name="Write a letter").click()
                    page.get_by_label("Recipient").fill("Synthetic recipient")
                    page.get_by_label("Subject").fill("Smoke test")
                    page.get_by_label("Letter").fill("Local draft only.")
                    assert "Unsent" in dialog.get_by_role("status").last.inner_text()
                    page.get_by_role("button",name="Close mailbox").click();expect(dialog).not_to_be_visible()
                    page.mouse.click(*point(*hit));expect(dialog).to_be_visible()
                    page.get_by_role("button",name="Drafts").click();assert page.get_by_label("Letter").input_value()=="Local draft only."
                    page.get_by_role("button",name="Close mailbox").click();expect(dialog).not_to_be_visible()
                    # Repeat trusted immediate close/reopen without arbitrary
                    # wait. Native authoritative state must not drop clicks.
                    for _ in range(3):
                        page.mouse.click(*point(*hit));expect(dialog).to_be_visible()
                        assert page.evaluate("world.mailboxState().open")
                        page.get_by_role("button",name="Close mailbox").click();expect(dialog).not_to_be_visible()
                    # Native keyboard opening and Escape restore focus; no
                    # custom trap or DOM alteration is injected.
                    trigger_mail=page.get_by_role("button",name="Open mailbox")
                    trigger_mail.press("Enter");expect(dialog).to_be_visible()
                    focus=lambda:page.evaluate("""()=>{const h=[...document.body.children].find(h=>h.shadowRoot?.querySelector('#compose'));return {inner:h.shadowRoot.activeElement?.id??null,outer:document.activeElement?.getAttribute('aria-label')??null}}""")
                    assert focus()["inner"]=="write"
                    page.keyboard.press("Tab");assert focus()["inner"]=="close"
                    page.keyboard.press("Shift+Tab");assert focus()["inner"]=="write"
                    page.keyboard.press("Escape");expect(dialog).not_to_be_visible()
                    restored=focus();assert restored["outer"]=="Open mailbox",restored
                    move(650,350)
                    check("mailbox opens, draft persists, rapid reopen and keyboard focus return",{"rapidReopens":4,"escapeReturn":restored})
                    host=page.locator("#daily-deep-dive");trigger=host.locator(".trigger");menu=host.locator("dialog");bounds=trigger.bounding_box()
                    page.mouse.move(bounds["x"]+bounds["width"]/2,bounds["y"]+bounds["height"]/2);expect(menu).to_be_visible()
                    wait("world.menuOpen===true&&world.drive===null")
                    wait("""()=>document.querySelector('#daily-deep-dive').shadowRoot.querySelector('dialog').classList.contains('settled')""")
                    expect(menu.locator(".dive-guide")).to_be_visible()
                    # Observe actual browser font registration and usage before
                    # any explicit asset availability request. fonts.check may
                    # return true for fallback alone; the CDP glyph inventory
                    # is the direct witness and is not a rendering alteration.
                    font=page.evaluate("""async()=>{await document.fonts.ready;const s=document.querySelector('#daily-deep-dive').shadowRoot,t=s.querySelector('h2'),g=s.querySelector('.game strong');return {title:t.textContent,family:getComputedStyle(t).fontFamily,gameFamily:getComputedStyle(g).fontFamily,registeredFaces:[...document.fonts].map(f=>({family:f.family,status:f.status})),fontCheck:document.fonts.check('650 30px DynaPuff'),shadowFace:[...s.querySelectorAll('style')].map(e=>e.textContent).find(x=>x.includes('@font-face'))??null}}""")
                    try:
                        cdp=ctx.new_cdp_session(page);cdp.send("DOM.enable");cdp.send("CSS.enable")
                        dom=cdp.send("DOM.getDocument",{"depth":-1,"pierce":True})["root"]
                        def find(node,pred):
                            if pred(node):return node
                            for child in node.get("children",[])+node.get("shadowRoots",[]):
                                hit=find(child,pred)
                                if hit:return hit
                        hostNode=find(dom,lambda n:n.get("nodeName")=="DIV" and "daily-deep-dive" in n.get("attributes",[]))
                        titleNode=find(hostNode,lambda n:n.get("nodeName")=="H2") if hostNode else None
                        if not titleNode:raise AssertionError("CDP title node missing")
                        font["platformFonts"]=cdp.send("CSS.getPlatformFontsForNode",{"nodeId":titleNode["nodeId"]})["fonts"]
                        cdp.detach()
                    except Exception as e:font["platformFontsUnavailable"]=str(e)
                    font["runtimeRequested"]=any(x["path"]=="/Site/p2/assets/fonts/dynapuff-latin.woff2" for x in report["requests"])
                    font["fidelityQualified"]=font["runtimeRequested"] and any("dynapuff" in f.get("familyName","").lower() and f.get("isCustomFont") for f in font.get("platformFonts",[]))
                    report["dailyDiveFontFidelity"]=font;save()
                    menu.locator("a.game").nth(1).hover()
                    wait("""()=>document.querySelector('#daily-deep-dive').shadowRoot.querySelector('.dive-guide').hasAttribute('data-reach-layer')""")
                    page.mouse.move(w-5,5);expect(menu).not_to_be_visible();wait("!world.menuOpen")
                    move(650,350);wait("world.drive?.contact==='upper'&&world.drive.extension===1")
                    check("Daily Dive guide and world handoff")
                    # Actual background/foreground visibility, using an empty
                    # second tab (not a second world or synthetic visibility).
                    initial_lifecycle=page.evaluate("world.lifecycleProfile()")
                    startup=[x for x in initial_lifecycle["records"] if x["status"]=="ready" and x["kind"]=="startup"]
                    assert len(startup)==1 and initial_lifecycle["generation"]==1 and initial_lifecycle["pending"] is None and len(initial_lifecycle["records"])==1,initial_lifecycle
                    first=startup[0]
                    assert first["generation"]==1 and first["cause"]=="initial-visible" and first["visibilityHandlerMs"] is None and first["hiddenAtMs"] is None and first["parkedVisibilityDurationMs"] is None and first["imageDecodeInFlightAtVisibility"] is None,first
                    first_fields=["triggerMs","runtimeStartMs","rafStartMs","renderStartMs","drawCompletedMs","readyMs"]
                    first_values=[first[k] for k in first_fields]
                    assert all(isinstance(v,(int,float)) for v in first_values) and first_values==sorted(first_values) and first["frame"]==1,first
                    assert first["imageDecodeInFlightAtTrigger"]==0 and first["imageDecodeStarts"]>0 and first["imageDecodeFailures"]==0,first
                    check("actual initially visible startup completed once",first)
                    other=ctx.new_page();other.goto("about:blank");other.bring_to_front()
                    wait("document.hidden&&world.parked&&document.querySelector('canvas').width===1&&document.querySelector('canvas').height===1&&!document.querySelector('canvas').hasAttribute('data-ready')",timeout=10000)
                    hidden=page.evaluate("""()=>({hidden:document.hidden,parked:world.parked,frames:world.frames,backing:world.backingPixels,profile:world.lifecycleProfile()})""")
                    page.wait_for_timeout(150)
                    assert page.evaluate("world.frames")==hidden["frames"] and hidden["backing"]==1 and hidden["profile"]["generation"]==1 and hidden["profile"]["pending"] is None,hidden
                    page.bring_to_front()
                    wait("!document.hidden&&!world.parked&&document.querySelector('canvas[data-ready]')&&world.lifecycleProfile().records.some(r=>r.kind==='return'&&r.status==='ready')",timeout=10000)
                    returned=page.evaluate("world.lifecycleProfile()")
                    row=next(x for x in reversed(returned["records"]) if x["kind"]=="return" and x["status"]=="ready")
                    assert row["cause"]=="visibilitychange" and row["triggerMs"]==row["visibilityHandlerMs"],row
                    fields=["triggerMs","visibilityHandlerMs","runtimeStartMs","rafStartMs","renderStartMs","drawCompletedMs","readyMs"]
                    values=[row[k] for k in fields]
                    assert all(isinstance(v,(int,float)) for v in values) and values==sorted(values),row
                    assert row["generation"]==2 and row["frame"]>hidden["frames"] and row["previousReadyFrame"]==first["frame"] and row["previousSuccessfulReadyMs"]==first["readyMs"] and row["parkedVisibilityDurationMs"]>0 and row["hiddenAtMs"] is not None, row
                    assert returned["pending"] is None and len(returned["records"])==2 and returned["generation"]==2,returned
                    counters=("resizeAttempts","resizeChanges","resizeTotalMs","cacheBuildAttempts","cacheBuildInclusiveMs","imageDecodeInFlightAtTrigger","imageDecodeInFlightAtVisibility","imageDecodeStarts","imageDecodeCompletions","imageDecodeFailures","imageDecodeCompletedInclusiveMs")
                    assert all(isinstance(row[k],(int,float)) and row[k]>=0 for k in counters),row
                    assert row["resizeAttempts"]>=1 and row["resizeChanges"]>=1 and row["imageDecodeFailures"]==0,row
                    report["lifecycle"]={"initial":initial_lifecycle,"hidden":hidden,"returned":returned,"returnRow":row,"measurementCaveat":"Page monotonic clock through completed draw, not compositor presentation."}
                    other.close();check("actual hidden backing release and completed visible return attribution",row)
                    panel=page.locator("#realm-performance");panel.locator("summary").click();panel.get_by_role("button",name="Pause").click()
                    with page.expect_download() as dl:panel.get_by_role("button",name="Download JSON").click()
                    profile=json.loads(Path(dl.value.path()).read_text())
                    assert profile["context"]["urlPath"]=="/Site/p2/test/" and profile["context"]["build"]==BUILD and profile["context"]["assetSet"]==ASSETS,profile["context"]
                    assert profile["lifecycle"]["records"]==returned["records"] and profile["lifecycle"]["pending"] is None,profile["lifecycle"]
                    captured=profile["attribution"]["interactions"]
                    assert {"dailyDive","mailbox"}<={i["name"] for i in captured if i["inputToNextRenderMs"] is not None},captured
                    (out.parent/"p2-profile.json").write_text(json.dumps(profile,indent=2)+"\n")
                    seen={x["path"] for x in report["requests"] if x["status"]<400}
                    assert {"/Site/p2/","/Site/p2/test/","/Site/p2/test/world.js","/Site/p2/test/world.json","/Site/p2/test/world-depth-alpha.bin","/Site/p2/assets/game-icons/krillion.png"}<=seen,seen
                    assert not report["errors"] and not report["networkFailures"],report
                    # This direct API fetch establishes route availability only,
                    # not that the app loaded or rendered the face.
                    face=ctx.request.get(base+"/Site/p2/assets/fonts/dynapuff-latin.woff2")
                    assert face.ok and sha(face.body())==inventory["p2/assets/fonts/dynapuff-latin.woff2"]
                    report["dailyDiveFontFidelity"]["staticAvailable"]=True
                    report["dailyDiveFontFidelity"]["staticSHA256"]=sha(face.body())
                    check("local profiler identity, interactions, isolated assets",profile["context"])
                    report["pass"]=True
                except Exception as e:
                    report["pass"]=False;report["failure"]=str(e);report["traceback"]=traceback.format_exc();raise
                finally:
                    save();ctx.close();browser.close()
        finally:server.shutdown();server.server_close()

if __name__=="__main__":
    p=argparse.ArgumentParser();p.add_argument("archive",type=Path);p.add_argument("output",type=Path);a=p.parse_args();main(a.archive,a.output)
