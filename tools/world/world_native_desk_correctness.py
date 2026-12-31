"""Test-only actual browser c75 desk source/native sprite-depth correctness.
No physical performance, no publication, no automatic retry.
"""
import argparse,base64,hashlib,http.server,json,threading,traceback
from pathlib import Path,PurePosixPath
from playwright.sync_api import sync_playwright

EXPECTED_STAGE="071a158d40aab3440346ec3ec1a66fea510beaf56659123382bf51ffaaf715e1"
EXPECTED_BUNDLE="08fbdab5fc33dcd02ce76da7d70c42458500e5955a09bdc5ff0e7c3d2b5e027c"
CURRENT_CONSUMER_PINS={
    "labs/world/native-scene-order.js": "59e5f72eba83ff6b558998ba54e2a8b7a81c5b9e",
    "labs/world/pond-gpu.js": "74f889674acca2d64c5540fd6e22cd255b31891a",
    "labs/world/gpu-atlas-actors.js": "aa68d5af522c6f6b83add44d4bdb1da8e5ff2bf9",
    "labs/world/gpu-blossom.js": "eaf1efdaa3112e6db3c269d1ed518809ed5c7c93",
    "labs/world/painter-slots.js": "e5547e617d4dbb8d65821251a834addc98c7b00f"
}
EXPECTED_PARENT="bae266749e18e065be6d7e9894a6a81af00c84ff"
def sha(b):return hashlib.sha256(b).hexdigest()
def require(ok,msg):
    if not ok:raise RuntimeError(msg)
def verify_stage(stage,manifest_path,provenance_path):
    raw=manifest_path.read_bytes();p=json.loads(provenance_path.read_text())
    require(sha(raw)==p["stageManifestSHA256"]==EXPECTED_STAGE and p["bundleSHA256"]==EXPECTED_BUNDLE and p["reviewedParent"]==EXPECTED_PARENT and p["artifactInputs"] is False,"Wrong checkout-only stage provenance")
    require(not stage.is_symlink() and all(not f.is_symlink() for f in stage.rglob("*")),"Linked staged input")
    rows={}
    for line in raw.decode().splitlines():
        h,n=line.split("  ",1);q=PurePosixPath(n)
        require(q.as_posix()==n and not q.is_absolute() and all(x not in ("",".","..") for x in n.split("/")) and n not in rows,"Unsafe staged path")
        f=stage/n;require(f.is_file() and not f.is_symlink() and sha(f.read_bytes())==h,"Staged byte drift "+n);rows[n]=h
    require(len(rows)==86 and set(rows)=={f.relative_to(stage).as_posix() for f in stage.rglob("*") if f.is_file()},"Stage inventory drift")
    require(p["currentConsumerSourcePinsVerified"] is True and p["currentConsumerSourcePins"]==CURRENT_CONSUMER_PINS and p["materialized"]["consumerSourcePinsVerified"] is False and p["materialized"]["artPaths"]==83 and p["materialized"]["artBytes"]==10575045 and p["materialized"]["assetSetSHA256"]=="7af014016a9a5408744df06a591e24b8c2f5e25a2558ec08061763424c1375c7" and p["materialized"]["stageArtManifestSHA256"]=="cd6860a127699339ea8403bb7f581f788c771d1ea637ba52d0b64db6ee008cd0","Current exact consumer pins or frozen art provenance mismatch")
    require(rows["test/native-desk-fixture.js"]==p["bundleSHA256"],"Fixture bundle pin")
    return p
class Handler(http.server.SimpleHTTPRequestHandler):
    extensions_map={**http.server.SimpleHTTPRequestHandler.extensions_map,".js":"application/javascript",".mjs":"application/javascript",".webp":"image/webp"}
    def log_message(self,*args):pass
def serve(stage):
    server=http.server.ThreadingHTTPServer(("127.0.0.1",0),lambda *a,**kw:Handler(*a,directory=str(stage),**kw))
    threading.Thread(target=server.serve_forever,daemon=True).start();return server
def datafile(path,data_url):
    require(data_url.startswith("data:image/png;base64,"),"Unexpected screenshot data")
    path.write_bytes(base64.b64decode(data_url.split(",",1)[1],validate=True))
def save_artifacts(out,index,name,artifacts):
    folder=out/f"{index:03d}-{name}";folder.mkdir(parents=True,exist_ok=True)
    for view,items in artifacts.items():
        w,h=items["width"],items["height"];require(w>0 and h>0,"Invalid actor evidence dimensions")
        for key,value in items.items():
            if key in ("width","height"):continue
            if key.endswith("RGBA"):
                raw=base64.b64decode(value,validate=True);require(len(raw)==w*h*4,"Wrong raw desk raster bytes")
                (folder/f"{view}-{key}-{w}x{h}.rgba").write_bytes(raw)
            else:datafile(folder/f"{view}-{key}.png",value)
def pointer(page,point,click=False):
    xy=page.evaluate("p=>window.__deskFixture.pointFor(p)",point)
    if click:page.mouse.click(xy[0],xy[1])
    else:page.mouse.move(xy[0],xy[1])
    return page.evaluate("()=>window.__deskFixture.inputState()")
def phases(page,out):
    samples=[];clicks=[];failed_screens=0
    def sample(name,t,reduced=False,fractional=False,evidence=False):
        nonlocal failed_screens
        row=page.evaluate("p=>window.__deskFixture.sample(p)",{"name":name,"t":t,"reduced":reduced,"fractional":fractional,"evidence":evidence})
        artifacts=row.pop("evidence");samples.append(row)
        if artifacts:save_artifacts(out,len(samples),name,artifacts)
        if not row["pass"] and failed_screens<3:
            page.screenshot(path=str(out/f"failed-composite-{len(samples):03d}.png"));failed_screens+=1
        if len(samples)%10==0 or artifacts:(out/"phases.json").write_text(json.dumps(samples,indent=2))
        return row
    sample("ordinary-initial",0,fractional=True,evidence=True)
    wrong=pointer(page,[920,420],True);clicks.append({"kind":"wrong","state":wrong})
    require(wrong["activationSerial"]==0 and not wrong["lastClick"]["accepted"] and wrong["lastClick"]["trusted"],"Wrong trusted desk click activated")
    page.locator("#gpu").dispatch_event("click",{"button":0,"clientX":10,"clientY":10})
    synth=page.evaluate("()=>window.__deskFixture.inputState()");clicks.append({"kind":"synthetic","state":synth});require(synth["activationSerial"]==0 and not synth["lastClick"]["trusted"],"Synthetic desk click accepted")
    pointer(page,[940,420]);sample("approach-drive-a",.03,fractional=True)
    pointer(page,[970,415]);sample("approach-drive-b",.06,fractional=True)
    sit=pointer(page,[1000,410],True);clicks.append({"kind":"sit","state":sit})
    require(sit["activationSerial"]==1 and sit["lastClick"]["trusted"] and sit["lastClick"]["valid"] and sit["lastClick"]["owner"]=="desk" and sit["lastClick"]["accepted"],"Trusted source chair click did not activate")
    require(any(abs(x)>.1 for x in sit["lastClick"]["travel"]),"No recent source momentum at landing")
    full=[]
    # Deterministic 120Hz source sampling (not measured display rate). All
    # 96 original atlas headings through a full actual controller turn.
    for i in range(241):
        row=sample(f"swivel-{i:03d}",.06+i/120,fractional=i%20==0,evidence=i in (0,60,120,180,240));full.append(row)
    indices=set(r["frameIndex"] for r in full);require(len(indices)==96 and max(r["angle"] for r in full)>6.25,"Incomplete original 360-degree swivel source")
    require(full[-1]["pose"]["kind"]=="settled" and full[-1]["angle"]==0,"Chair did not settle at source home")
    pointer(page,[1060,450]);sample("full-exit-start",2.06,fractional=True,evidence=True)
    for i in range(1,43):
        t=2.06+i/60
        if i==15:pointer(page,[1080,475])
        row=sample(f"full-exit-{i:02d}",t,fractional=i in (8,16,24,39,42),evidence=i in (16,42))
    require(row["ordinary"],"Ordinary avatar absent after full departure")
    pointer(page,[1040,430]);sample("return-approach",2.8)
    sit2=pointer(page,[1000,410],True);clicks.append({"kind":"sit-again","state":sit2});require(sit2["activationSerial"]==2 and sit2["lastClick"]["accepted"],"Repeat source seat action failed")
    for i in range(52):row=sample(f"early-spin-{i:02d}",2.8+i/60,fractional=i in (0,30,51))
    require(row["angle"]>.1 and row["pose"]["kind"] in ("swivel","contact"),"Early departure did not catch moving chair")
    start=2.8+51/60;pointer(page,[1065,455]);early=sample("early-exit-start",start,fractional=True,evidence=True)
    require(early["coasting"],"Moving chair did not preserve source coast")
    for i in range(1,43):
        if i==14:pointer(page,[1080,475])
        row=sample(f"early-exit-{i:02d}",start+i/60,fractional=i in (8,16,30,42),evidence=i==42)
    require(row["ordinary"],"Ordinary avatar absent after early exit")
    t=start+42/60+.04;sample("reduced-before-seat",t,True,fractional=True)
    sit3=pointer(page,[1000,410],True);clicks.append({"kind":"reduced-seat","state":sit3});require(sit3["activationSerial"]==3 and sit3["lastClick"]["accepted"],"Reduced source seat activation failed")
    row=sample("reduced-seat",t,True,fractional=True,evidence=True);require(row["pose"]["kind"]=="settled" and row["angle"]==0,"Reduced source seat not settled")
    pointer(page,[1080,475]);row=sample("reduced-exit",t+.01,True,fractional=True,evidence=True);require(row["ordinary"],"Reduced source departure did not return avatar")
    t+=.04;sample("ordinary-resume",t,False,fractional=True,evidence=True)
    # Keyboard is original monitor hit, not a chair-mask click. No monitor
    # rendering here: actual monitor ink ROI is above the audited desk ROI.
    keyboard=pointer(page,[1000,355],True);clicks.append({"kind":"keyboard-monitor-route","state":keyboard})
    require(keyboard["activationSerial"]==3 and keyboard["monitorSerial"]==1 and keyboard["lastClick"]["owner"]=="monitor" and keyboard["lastClick"]["trusted"],"Original keyboard/desk route coexistence failed")
    report=page.evaluate("()=>window.__deskFixture.report()")
    (out/"phases.json").write_text(json.dumps(samples,indent=2))
    depthFrames=sum(1 for r in samples if r["activeDepth"] and r["ordinary"]);wheelFrames=sum(1 for r in samples if r["ordinary"] and r.get("drive") and r["drive"]["extension"]>.001)
    require(depthFrames>0 and wheelFrames>0 and report["backend"]["depth"]["groups"]>0,"No actual ordinary avatar native depth/wheel witness")
    require(any(r["pose"] and r["pose"]["occlude"] for r in samples) and any(r["pose"] and not r["pose"]["occlude"] for r in samples),"Missing both chair/rider order cases")
    strict=all(r["pass"] for r in samples) and all(r["peak"]<=5 for r in report["baselineMetrics"])
    return {"scope":"actual c75 scoped desk/ordinary avatar source correctness only","samples":len(samples),"originalChairHeadings":len(indices),"maxAngle":max(r["angle"] for r in full),"trustedClicks":clicks,"sourceCoast":True,"depthFrames":depthFrames,"wheelFrames":wheelFrames,"strictVisualPass":strict,"counterPass":all(r["counterPass"] for r in samples),"report":report}
def run_mode(pw,base,out,mode,expected_bundle):
    out.mkdir(parents=True,exist_ok=True)
    args=[] if mode=="normal" else ["--use-angle=swiftshader","--enable-unsafe-swiftshader"]
    browser=pw.chromium.launch(headless=True,args=args);page=browser.new_page(viewport={"width":900,"height":500},device_scale_factor=1)
    consoles=[];page_errors=[];responses=[];run={"mode":mode,"performanceMeasured":False,"physicalDeviceVerified":False,"releaseQualified":False}
    page.on("console",lambda m:consoles.append({"type":m.type,"text":m.text}))
    page.on("pageerror",lambda e:page_errors.append(str(e)))
    page.on("response",lambda r:responses.append(r))
    try:
        url=base+"/test/native-desk-fixture.html?fixture=1"+("&correctnessOnly=1" if mode=="software-correctness-only" else "")
        page.goto(url,wait_until="domcontentloaded",timeout=30000)
        page.wait_for_function("()=>window.__deskReady||window.__deskHold||window.__deskError",timeout=30000)
        state=page.evaluate("()=>({ready:!!window.__deskReady,hold:window.__deskHold??null,error:window.__deskError??null})")
        run["state"]=state
        match=[r for r in responses if r.url.split("?")[0].endswith("/test/native-desk-fixture.js")]
        require(len(match)==1 and match[0].status==200 and sha(match[0].body())==expected_bundle,"Actual served bundle mismatch")
        run["servedBundleSHA256"]=expected_bundle
        if state["hold"]:
            run["hold"]=state["hold"];page.screenshot(path=str(out/"hold.png"));return run
        require(state["ready"] and not state["error"],"Fixture boot failed "+str(state["error"]))
        report=page.evaluate("()=>window.__deskFixture.report()")
        require(report["physicalCandidate"] or mode=="software-correctness-only" and report["contextMeta"]["diagnostic"],"Software passed normal physical gate")
        run.update(phases(page,out))
        run["browserVersion"]=browser.version
        run["diagnosticReadbacksExcludedFromRuntimeCounters"]=True
        run["strictVisualPass"]=bool(run["strictVisualPass"] and not page_errors)
        return run
    except Exception as e:
        run["error"]=str(e);run["traceback"]=traceback.format_exc();run["strictVisualPass"]=False
        try:page.screenshot(path=str(out/"error.png"))
        except Exception:pass
        return run
    finally:
        run["console"]=consoles;run["pageErrors"]=page_errors
        run["http"]=[{"url":r.url.split("?")[0],"status":r.status,"contentType":r.headers.get("content-type")} for r in responses]
        (out/"result.json").write_text(json.dumps(run,indent=2));browser.close()
def main():
    a=argparse.ArgumentParser();a.add_argument("--stage",type=Path,required=True);a.add_argument("--stage-manifest",type=Path,required=True);a.add_argument("--provenance",type=Path,required=True);a.add_argument("--out",type=Path,required=True);args=a.parse_args()
    args.out.mkdir(parents=True,exist_ok=True);p=verify_stage(args.stage,args.stage_manifest,args.provenance)
    server=serve(args.stage);base=f"http://127.0.0.1:{server.server_port}"
    summary={"provenance":p,"performanceMeasured":False,"physicalDeviceVerified":False,"releaseQualified":False,"hardwareGate":"not-run","strictVisualPass":False}
    try:
        with sync_playwright() as pw:
            normal=run_mode(pw,base,args.out/"normal","normal",p["bundleSHA256"]);summary["normal"]=normal
            gate=normal.get("hold",{}).get("reason")
            if gate in ("context-unavailable","unidentified-or-software","stencil-unavailable"):
                summary["hardwareGate"]="HOLD "+gate
                diagnostic=run_mode(pw,base,args.out/"software-correctness-only","software-correctness-only",p["bundleSHA256"])
                summary["softwareCorrectnessOnly"]=diagnostic;summary["strictVisualPass"]=diagnostic.get("strictVisualPass",False)
            else:
                summary["hardwareGate"]="recognized context (not physical device qualification)" if normal.get("state",{}).get("ready") else "HOLD normal fixture error"
                summary["strictVisualPass"]=normal.get("strictVisualPass",False)
    finally:
        server.shutdown();server.server_close();(args.out/"summary.json").write_text(json.dumps(summary,indent=2))
    print(json.dumps({k:v for k,v in summary.items() if k not in ("normal","softwareCorrectnessOnly","provenance")},indent=2))
    return 0 if summary["strictVisualPass"] else 1
if __name__=="__main__":raise SystemExit(main())
