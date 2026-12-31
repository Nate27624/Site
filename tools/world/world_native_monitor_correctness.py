"""Test-only actual browser c75 monitor source/native target correctness.
No physical performance, no publication, no automatic retry.
"""
import argparse,base64,hashlib,http.server,json,threading,traceback
from pathlib import Path,PurePosixPath
from playwright.sync_api import sync_playwright

EXPECTED_STAGE="797bbacbf1ffa9391814f291d10a8bac640c23949271418a3b47f0b084b4f35d"
EXPECTED_BUNDLE="fc51d3e062fbdf1fbcb536e9cee0259530b372833ced850ca1520c2efeeaba16"
EXPECTED_PARENT="78cb399f973b9b276a76cbe9a8eedb6a003dd97e"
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
    require(rows["test/native-monitor-fixture.js"]==p["bundleSHA256"],"Fixture bundle pin")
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
        for key,value in items.items():
            if key.endswith("RGBA"):
                raw=base64.b64decode(value,validate=True);require(len(raw)==514*191*4,"Wrong raw source raster bytes")
                (folder/f"{view}-{key}.rgba").write_bytes(raw)
            else:datafile(folder/f"{view}-{key}.png",value)
def click(page,point):
    xy=page.evaluate("p=>window.__monitorFixture.pointFor(p)",point)
    page.mouse.click(xy[0],xy[1]);return page.evaluate("()=>window.__monitorFixture.clickState()")
def phases(page,out):
    samples=[];errors=[];clicks=[];failed_screens=0
    def sample(name,t,reduced=False,evidence=False):
        nonlocal failed_screens
        row=page.evaluate("p=>window.__monitorFixture.sample(p)",{"name":name,"t":t,"reduced":reduced,"evidence":evidence})
        artifacts=row.pop("artifacts");samples.append(row)
        if artifacts:save_artifacts(out,len(samples),name,artifacts)
        if not row["pass"] and failed_screens<3:
            page.screenshot(path=str(out/f"failed-composite-{len(samples):03d}.png"));failed_screens+=1
        # Preserve progress after every sample, even if later source/GPU fails.
        (out/"phases.json").write_text(json.dumps(samples,indent=2))
        return row
    times=[0,.012,.067,.13,.169,.171,.25,.42,.68,.93,1.18,1.31,1.34,1.48,1.67,2.15,2.7,3.3,4.85,4.91,5.08,5.4,6.1,7.25,7.31,7.44,8.05]
    for i,t in enumerate(times):sample(f"idle-{i:02d}",t,evidence=i in (0,19,24))
    # Real source hit ownership: one trusted wrong click, one synthetic click,
    # one trusted primary completion inside original monitor hit region.
    wrong=click(page,[900,288]);clicks.append({"kind":"wrong","state":wrong});require(wrong["activationSerial"]==0 and not wrong["lastClick"]["accepted"] and wrong["lastClick"]["trusted"],"Wrong trusted monitor click activated")
    page.locator("#gpu").dispatch_event("click",{"button":0,"clientX":10,"clientY":10});synthetic=page.evaluate("()=>window.__monitorFixture.clickState()");clicks.append({"kind":"synthetic","state":synthetic});require(synthetic["activationSerial"]==0 and not synthetic["lastClick"]["trusted"],"Synthetic monitor click accepted")
    valid=click(page,[995,332]);clicks.append({"kind":"valid","state":valid});require(valid["activationSerial"]==1 and valid["lastClick"]["trusted"] and valid["lastClick"]["valid"] and valid["lastClick"]["accepted"],"Trusted original monitor click did not activate")
    sample("click-immediate",8.05,evidence=True)
    for i,t in enumerate([8.06,8.12,8.21,8.35,8.7,9.15,9.5]):sample(f"response-{i:02d}",t,evidence=i==2)
    sample("reduced-on",9.6,True,evidence=True);blocked=click(page,[995,332]);clicks.append({"kind":"reduced","state":blocked});require(blocked["activationSerial"]==1 and blocked["lastClick"]["trusted"] and not blocked["lastClick"]["accepted"],"Reduced monitor activation occurred")
    sample("reduced-held",9.8,True);sample("reduced-off",10.1,evidence=True);sample("resume-10-2",10.2)
    report=page.evaluate("()=>window.__monitorFixture.report()")
    active=[r for r in samples if r["active"]];distinct=len(set(r["revision"] for r in active))
    require(distinct>=25,"Insufficient actual target source revisions")
    orientation_ok=any(r["orientation"]["normal"]<r["orientation"]["bottomUp"] for r in active)
    strict=all(r["pass"] for r in samples) and all(r["peak"]<=5 for r in report["baselineMetrics"]) and orientation_ok
    return {"scope":"actual monitor source/native WebGL correctness only","samples":len(samples),"distinctRevisions":distinct,"trustedClicks":clicks,"orientationCheck":orientation_ok,"strictVisualPass":strict,"counterPass":all(r["counterPass"] and r["rawStable"] for r in samples),"report":report}
def run_mode(pw,base,out,mode,expected_bundle):
    out.mkdir(parents=True,exist_ok=True)
    args=[] if mode=="normal" else ["--use-angle=swiftshader","--enable-unsafe-swiftshader"]
    browser=pw.chromium.launch(headless=True,args=args);page=browser.new_page(viewport={"width":900,"height":500},device_scale_factor=1)
    consoles=[];page_errors=[];responses=[];run={"mode":mode,"performanceMeasured":False,"physicalDeviceVerified":False,"releaseQualified":False}
    page.on("console",lambda m:consoles.append({"type":m.type,"text":m.text}))
    page.on("pageerror",lambda e:page_errors.append(str(e)))
    page.on("response",lambda r:responses.append(r))
    try:
        url=base+"/test/native-monitor-fixture.html?fixture=1"+("&correctnessOnly=1" if mode=="software-correctness-only" else "")
        page.goto(url,wait_until="domcontentloaded",timeout=30000)
        page.wait_for_function("()=>window.__monitorReady||window.__monitorHold||window.__monitorError",timeout=30000)
        state=page.evaluate("()=>({ready:!!window.__monitorReady,hold:window.__monitorHold??null,error:window.__monitorError??null})")
        run["state"]=state
        match=[r for r in responses if r.url.split("?")[0].endswith("/test/native-monitor-fixture.js")]
        require(len(match)==1 and match[0].status==200 and sha(match[0].body())==expected_bundle,"Actual served bundle mismatch")
        run["servedBundleSHA256"]=expected_bundle
        if state["hold"]:
            run["hold"]=state["hold"];page.screenshot(path=str(out/"hold.png"));return run
        require(state["ready"] and not state["error"],"Fixture boot failed "+str(state["error"]))
        report=page.evaluate("()=>window.__monitorFixture.report()")
        require(report["physicalCandidate"] or mode=="software-correctness-only" and report["contextMeta"]["softwareAllowed"],"Software passed normal physical gate")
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
