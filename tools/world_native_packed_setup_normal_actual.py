"""One private actual normal native RAF state setup comparison. Software correctness only."""
import argparse,base64,functools,hashlib,http.server,json,os,pathlib,threading
from urllib.parse import urlsplit
from playwright.sync_api import sync_playwright
SOURCE="edb01bcd539d38786a3325049c62b606e8ec9e19"
TREE="fd7b5a4c1192fbcd8aca6cd16de1e62617821c9b"
class Handler(http.server.SimpleHTTPRequestHandler):
    protocol_version="HTTP/1.1"
    extensions_map={**http.server.SimpleHTTPRequestHandler.extensions_map,".js":"text/javascript",".json":"application/json",".bin":"application/octet-stream"}
    def log_message(self,*args):pass
def need(ok,why):
    if not ok:raise AssertionError(why)
def dump(path,obj):path.write_text(json.dumps(obj,indent=2))
def verify_stage(root):
    raw=(root/"stage.sha256").read_bytes();expected={}
    for line in raw.decode().splitlines():
        digest,path=line.split("  stage/",1);need(path not in expected,"Duplicate staged path");expected[path]=digest
    files={p.relative_to(root/"stage").as_posix():hashlib.sha256(p.read_bytes()).hexdigest() for p in (root/"stage").rglob("*") if p.is_file() and not p.is_symlink()}
    need(len(expected)==99 and files==expected,"Exact staged file inventory drift")
    p=json.loads((root/"provenance.json").read_bytes());need(p["sourceCommit"]==os.environ["GITHUB_SHA"] and p["sourceTree"]==os.environ["EXACT_FIXTURE_TREE"] and p["parent"]==SOURCE and p["parentTree"]==TREE and p["stageSHA256"]==hashlib.sha256(raw).hexdigest() and p["bundleSHA256"]==expected["test/native-mounted-responsive-actual-entry.js"],"Exact staged provenance drift")
    return p
def snap(p):return p.evaluate("window.__PRIVATE_DIAG.snapshot()")
def wait(p,expr,timeout=45000):p.wait_for_function(expr,timeout=timeout,polling=500)
def frames(p,n):
    q=p.evaluate("window.__PRIVATE_DIAG.frames()")
    # Observe the renderer's naturally advancing frame sequence; never
    # grant permits, synthesize timestamps, or schedule its callbacks.
    p.wait_for_function("(n)=>window.__PRIVATE_DIAG.frames()>=n",arg=q+n,timeout=45000,polling=500)
def world(p,xy):
    v=snap(p)["view"]
    return v["left"]+xy[0]*v["unit"],v["top"]+xy[1]*v["unit"]
def target(p,name):return p.evaluate("(key)=>window.__PRIVATE_DIAG.targets()[key]",name)
def move(p,xy):p.mouse.move(*world(p,xy),steps=4)
def click(p,key):
    xy=target(p,key);move(p,xy);frames(p,2);p.mouse.click(*world(p,xy))
def checkpoint(p,r,folder,label,mode):
    q=snap(p);rt=q["runtime"];b=q["backend"];g=q["gl"];h=q["host"];v=q["view"];setup=b.get("privateStateSetup")
    need(q["normalNativeRaf"] and q["mode"]==mode and q["outsideReads"]==0 and not q["errors"] and q["backendGenerations"]==1,"Unexpected actual normal runtime diagnostic state")
    need(q["witness"]["correctnessOnly"] and not q["witness"]["physicalCandidate"] and "SwiftShader" in q["witness"]["renderer"],"Hosted arm not explicitly software correctness")
    need(rt["status"]=="ready" and not rt["viewAuthority"]["blocked"] and not rt["viewAuthority"]["inputLocked"] and h["phase"]=="open" and h["finalFloor"]==rt["viewAuthority"]["ingressBoundary"] and h["publications"]==rt["viewAuthority"]["ingressEpoch"]==1,"Actual committed host authority differs")
    need(b["uploads"]==55 and b["allocatedPixels"]==17777160 and b["pages"]==2 and b["strokeBatch"]["bufferBytes"]==13312 and b["analyticSingleSpriteClip"]["enabled"] and len(rt["trace"])==53,"Exact53 resource/scope drift")
    need(b["frames"]==g["frames"]==rt["submitted"] and g["sourceGlErrors"]==0 and g["readPixels"]==0 and b["privateResponsiveAtlas"]["acceptedWrites"]==0,"Actual native frame or source guard/cap discrepancy")
    need(g["attributeWrites"]==10*g["spriteRuns"] and g["spriteRuns"]==g["repeatOffsetRuns"]+g["changedOffsetRuns"]==g["spriteInstancedDraws"],"Actual main sprite setup tuple discrepancy")
    need(g["sizeLookupInit"]==(1 if mode=="cache" else 0) and g["sizeLookupDraw"]==(0 if mode=="cache" else g["flatFlushes"]),"Actual lifetime uniform query mismatch")
    if mode=="stock":need(setup is None,"Unexpected source setup probe in stock arm")
    else:
        need(setup and setup["acceptedFrames"]==g["frames"] and not setup["timingDisabled"] and not setup["skipAttributeWrites"] and setup["abortedFrames"]==0,"Private opt-in source setup count/fault drift")
        for k in ["flatFlushes","mainProgramBinds","mainVaoBinds","mainVboBinds","sizeLookupInit","sizeLookupDraw","mainUniformWrites","attributeWrites","repeatOffsetRuns","changedOffsetRuns","spriteRuns","spriteTextureBinds","spriteBufferUploads","spriteBufferBytes","spriteInstancedDraws"]:
            need(setup["counts"][k]==g[k],"Actual independent GL observer disagreement "+k)
    base=rt["profiler"];prior=r["checkpoints"][-1]["gl"] if r["checkpoints"] else {k:0 for k in g}
    delta={k:g[k]-prior[k] for k in g}
    row={"label":label,"view":{"w":v["w"],"h":v["h"],"width":v["width"],"height":v["height"]},"revision":rt["revision"],"submitted":rt["submitted"],"hitActions":rt["hitActions"],"ingressAccepted":rt["viewAuthority"]["ingressAccepted"],"publication":h["publications"],"owner":h["arbiter"]["owner"],"mailCloseCount":h["mail"]["closedNotifications"],"journalSlot":next(x for x in rt["trace"] if x["key"]=="effect:open-journal"),"gl":g,"deltaGl":delta,"setup":setup,"cpuProxy":{"count":base["samples"],"scope":base["scope"],"callbackGapMs":base["callbackGapMs"],"callbackWorkMs":base["callbackWorkMs"],"simulationPhaseCpuMs":base["simulationPhaseCpuMs"],"uiServiceCpuMs":base["uiServiceCpuMs"],"renderAttemptCpuMs":base["renderAttemptCpuMs"],"successfulSubmissionGapMs":base["successfulSubmissionGapMs"]}}
    r["checkpoints"].append(row);dump(folder/"report.json",r);print(json.dumps({k:row[k] for k in ["label","revision","submitted","hitActions","owner","journalSlot"]}|{"mode":mode,"deltaGl":delta}),flush=True);return row
def actions(p,r,folder,mode):
    checkpoint(p,r,folder,"ready",mode);frames(p,8);warm=checkpoint(p,r,folder,"warm",mode)
    frames(p,12);idle=checkpoint(p,r,folder,"idle",mode);need(idle["submitted"]-warm["submitted"]>=12,"Naturally visible idle did not advance")
    for xy in ([355,304],[370,330],[390,350]):
        move(p,xy);frames(p,2)
    moved=checkpoint(p,r,folder,"movement",mode);need(moved["hitActions"]==0,"Unintended movement action")
    click(p,"journal");wait(p,"window.__PRIVATE_DIAG.snapshot().runtime.hitActions===1")
    journal=checkpoint(p,r,folder,"journal-accepted",mode);need(journal["journalSlot"]["count"]>0,"Actual original journal source not visible after click")
    frames(p,10);active=checkpoint(p,r,folder,"journal-window",mode);need(active["submitted"]-journal["submitted"]>=10,"Naturally visible active journal did not advance")
    click(p,"mailbox");wait(p,"window.__PRIVATE_DIAG.snapshot().host.arbiter.owner==='mailbox'");opened=checkpoint(p,r,folder,"mailbox-open",mode);need(opened["hitActions"]==2,"Original actual mailbox source did not accept")
    p.keyboard.press("Escape");wait(p,"window.__PRIVATE_DIAG.snapshot().host.arbiter.owner===null");frames(p,3)
    final=checkpoint(p,r,folder,"timed-final",mode);need(final["hitActions"]==2 and final["mailCloseCount"]==1,"Actual original trusted close not one")
    # All timed evidence is persisted before a single diagnostic raw read
    # and compositor screenshot. These are different native animation
    # timestamps, not a claimed exact raster parity comparison.
    cap=p.evaluate("window.__PRIVATE_DIAG.outsideCapture()");need(cap["reads"]==1 and cap["sourceScope"]==53 and cap["revision"]>=final["revision"],"Outside-timing actual command/raw guard")
    raw=base64.b64decode(cap["raw"]);need(raw.startswith(b"\x89PNG\r\n\x1a\n"),"Actual raw PNG missing")
    (folder/"outside-raw.png").write_bytes(raw);cmd=json.dumps({"commands":cap["commands"],"projection":cap["projection"],"rects":cap["rects"],"revision":cap["revision"]},separators=(",",":")).encode();(folder/"outside-commands.json").write_bytes(cmd)
    f=folder/"outside-compositor.png";p.screenshot(path=str(f),scale="device",animations="allow",timeout=20000)
    r["outsideTiming"]={"revision":cap["revision"],"commandCount":len(cap["commands"]),"commandSHA256":hashlib.sha256(cmd).hexdigest(),"rawSHA256":hashlib.sha256(raw).hexdigest(),"compositorSHA256":hashlib.sha256(f.read_bytes()).hexdigest(),"rawReads":1,"strictPixelParity":False}
    dump(folder/"report.json",r)
def run_arm(browser,base,folder,mode):
    folder.mkdir();r={"mode":mode,"success":False,"checkpoints":[],"softwareOnly":True,"physicalPerformance":False,"nativeRaf":True,"controlledClock":False};ctx=browser.new_context(viewport={"width":390,"height":844},device_scale_factor=2,reduced_motion="no-preference")
    external=[];ctx.route("**/*",lambda route:route.continue_() if urlsplit(route.request.url).hostname in ("127.0.0.1","localhost") else (external.append(1),route.abort()))
    p=ctx.new_page();pageErrors=[];failed=[];p.on("pageerror",lambda e:pageErrors.append(str(e)[:300]));p.on("requestfailed",lambda req:failed.append(req.failure))
    try:
        p.goto(base+"&setupMode="+mode,wait_until="domcontentloaded");wait(p,"window.__NATIVE_READY===true||typeof window.__NATIVE_ERROR==='string'",90000)
        need(p.evaluate("window.__NATIVE_READY===true"),"Private normal native RAF entry not ready: "+str(p.evaluate("window.__NATIVE_ERROR")))
        actions(p,r,folder,mode);need(not pageErrors and not failed and not external,"Actual page/network error")
        r["success"]=True
    except Exception as e:
        r["error"]=str(e)[:1000]
        try:r["last"]={k:v for k,v in snap(p).items() if k in ("errors","gl","witness","mode")}
        except Exception:pass
    finally:
        r["pageErrors"]=pageErrors;r["failedRequests"]=failed;r["externalBlocked"]=len(external);dump(folder/"report.json",r);ctx.close()
        print(json.dumps({"mode":mode,"success":r["success"],"error":r.get("error")}),flush=True)
    return r
def semantic(r):return [(q["label"],q["view"],q["hitActions"],q["owner"],q["mailCloseCount"],q["publication"]) for q in r["checkpoints"]]
def main():
    ap=argparse.ArgumentParser();ap.add_argument("--stage",type=pathlib.Path,required=True);ap.add_argument("--out",type=pathlib.Path,required=True);a=ap.parse_args();a.out.mkdir();prov=verify_stage(a.stage)
    server=http.server.ThreadingHTTPServer(("127.0.0.1",0),functools.partial(Handler,directory=str(a.stage/"stage")));threading.Thread(target=server.serve_forever,daemon=True).start()
    base=f"http://127.0.0.1:{server.server_port}/test/native-mounted-responsive-actual.html?diagnostic=1&softwareCorrectness=1"
    summary={"exactStage":prov,"actualSoftwareOnly":True,"physicalPerformance":False,"uncontrolledNativeRaf":True,"noSyntheticDate":True,"releaseGatePass":False,"arms":[],"semanticParity":False,"strictPixelParity":False,"causalTimingClaim":False}
    try:
        with sync_playwright() as pw:
            browser=pw.chromium.launch(headless=False,args=["--use-angle=swiftshader","--enable-unsafe-swiftshader","--window-size=900,869"],ignore_default_args=["--disable-background-timer-throttling","--disable-backgrounding-occluded-windows","--disable-renderer-backgrounding"])
            summary["chromium"]=browser.version
            for mode in ("stock","count","cache"):
                summary["arms"].append(run_arm(browser,base,a.out/mode,mode));dump(a.out/"summary.json",summary)
            browser.close()
        if all(x["success"] for x in summary["arms"]):
            summary["semanticParity"]=all(semantic(x)==semantic(summary["arms"][0]) for x in summary["arms"])
    finally:server.shutdown();server.server_close();dump(a.out/"summary.json",summary)
    return 0 if summary["semanticParity"] and len(summary["arms"])==3 else 1
if __name__=="__main__":raise SystemExit(main())
