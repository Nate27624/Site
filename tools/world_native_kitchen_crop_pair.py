"""Actual browser pair extension for existing headed test harness.
Import run_pairs into its loopback, request-guarded context factory.
No runner changes or performance claim. All 99 source samples per arm are
compared; screenshot compositor at representative poses. Fail after recording.
"""
import argparse, base64, hashlib, io, json, shutil, tempfile, traceback, stat
from functools import partial
from threading import Thread
from urllib.parse import urlsplit
from pathlib import Path
from PIL import Image, ImageChops
from playwright.sync_api import sync_playwright
# Exact previous G2 harness module, import path set by caller.
from world_native_kitchen_density_visible_resize import FIXTURE_DIGESTS, digest, snap, ready, assert_clip, assert_layout, Handler, Server
CROPS={
 "sky":[1344,756,300,193,175,187],
 "base-consolidated-0":[1997,1240,297,282,322,344],
 "house-3":[956,650,100,99,322,344],
 "sofa-0":[534,200,0,0,161,75],
 "table-consolidated-2":[1793,957,199,85,322,344],
}
BASE_COUNTS=(14,8614166,10095084,1)
CROP_COUNTS=(14,3054825,3706672,1)
SAMPLE_COMPOSITOR={1,24,78,144,186,360,599}
GATE_PEAK=2  # predeclared incremental same-raw renderer threshold; no alpha differences
def normalize_pair(a,b):
    assert len(a)==len(b)
    for original, cropped in zip(a,b):
        k=original.get("key")
        if k not in CROPS:
            assert original==cropped,(k,"dynamic command changed")
            continue
        w,h,x,y,cw,ch=CROPS[k];assert original["source"]==[0,0,w,h]
        assert {n:v for n,v in original.items() if n not in ("source","quad")}=={n:v for n,v in cropped.items() if n not in ("source","quad")}
        l,t,r,_,_,bot,*_=original["quad"];a0=l+(r-l)*x/w;b0=t+(bot-t)*y/h;r0=l+(r-l)*(x+cw)/w;t0=t+(bot-t)*(y+ch)/h
        want=[a0,b0,r0,b0,a0,t0,r0,t0]
        assert cropped["source"]==[0,0,cw,ch] and max(abs(a-b) for a,b in zip(cropped["quad"],want))<1e-9
def check_resources(s,crop,frame):
    r=s["raw"];b=s["lifecycle"]["boot"]
    assert tuple(r[k] for k in ("uploads","uploadedPixels","allocatedPixels","pages"))==(CROP_COUNTS if crop else BASE_COUNTS),r
    assert b["rendererBuilds"]==b["rawPreflights"]==1 and b["decodeStarts"]==14 and b["fetches"]==19,b
    assert r["frames"]==frame+1 and b["fixtureSimulationSteps"]==frame+1 and b["renderSubmissions"]==frame+1,b
    assert s["ready"]["witness"].get("staticCrop",False) is crop
    assert_clip(s)
def capture(context,url,out,label,rows,crop,density):
    p=context.new_page();p.bring_to_front()
    requested=[];p.on("request",lambda r:requested.append(r.url))
    query="fixture=1&backend=raw&diagnosticInteraction=1&correctnessOnly=1"
    if crop:query+="&cropStatic=1"
    if density:query+="&fixtureDensity=1"
    if label=="reduced":query+="&reduced=1"
    p.goto(url+"?"+query,wait_until="domcontentloaded");s=ready(p)
    check_resources(s,crop,0);w,h=s["dimensions"]
    if density:
        assert [s["raw"]["drawingBufferWidth"],s["raw"]["drawingBufferHeight"]]==[w,h]
        cw,ch,bw,bh=assert_layout(s,settled=False);assert (w,h)==(bw,bh) and 255<w<=573 and 273<h<=614,(w,h,s["dpr"],(bw,bh))
    else:assert (w,h)==(255,273)
    captures=[]
    for frame,stateSHA,commandSHA in rows:
        # Keep synchronous draw and extraction in one browser JS call because
        # preserveDrawingBuffer is false. No pixel read in deployed runtime.
        r=p.evaluate("""n=>{const s=window.__kitchenFixture.stepTo(n);const canvas=document.querySelector('#stage');return {state:s.state,commands:s.commands,frame:s.frame,png:canvas.toDataURL('image/png')}}""",frame)
        assert r["frame"]==frame and digest(r["state"])==stateSHA,(label,frame)
        if not crop:assert digest(r["commands"])==commandSHA,(label,frame)
        png=base64.b64decode(r.pop("png").split(",",1)[1]);path=out/f"{frame}-raw.png";path.write_bytes(png)
        with Image.open(io.BytesIO(png)) as im:
            a=im.convert("RGBA");colors=a.convert("RGB").getcolors(maxcolors=256);assert im.size==(w,h) and a.getchannel("A").getextrema()==(255,255) and colors is None
        if frame in SAMPLE_COMPOSITOR:
            p.locator("#stage").screenshot(path=str(out/f"{frame}-screen.png"),scale="device",animations="disabled")
        captures.append(r)
    final=snap(p);check_resources(final,crop,599)
    art_names=[u.split("/")[-1] for u in requested if u.endswith((".png",".webp"))]
    assert len(art_names)==14 and sum(n.endswith("-kitchen-crop.png") for n in art_names)==(5 if crop else 0),art_names
    p.close()
    return {"captures":captures,"initial":s,"final":final,"artNames":art_names}
def compare_png(old,new,diffout):
    with Image.open(old) as i: a=i.convert("RGBA")
    with Image.open(new) as i: b=i.convert("RGBA")
    assert a.size==b.size
    d=ImageChops.difference(a,b);r,g,bl,alpha=d.split()
    rgb=ImageChops.lighter(ImageChops.lighter(r,g),bl);hist=rgb.histogram()
    peak=rgb.getextrema()[1];changed=sum(hist[1:]);over2=sum(hist[3:]);over5=sum(hist[6:]);ap=alpha.getextrema()[1]
    passed=peak<=GATE_PEAK and ap==0
    if not passed: d.convert("RGB").point(lambda x:min(x*16,255)).save(diffout)
    return {"peakRgb":peak,"changedPixels":changed,"over2":over2,"over5":over5,"peakAlpha":ap,"pass":passed}
def run_pairs(context_factory,url,out):
    """Existing caller supplies headed new-context factory with page-error and
    loopback request guards. Caller performs *unmodified* preflight first.
    url is loopback-only diagnostic HTML; never a public route.
    """
    out=Path(out);out.mkdir(parents=True,exist_ok=True);report={"scope":"paired static crop correctness; no GPU timing or physical claim","releaseGatePass":False,"gate":{"peakRgb":GATE_PEAK,"alphaPeak":0},"pairs":[],"failures":[]}
    try:
        for name,w,h,dpr,density in (("fixture",900,760,1,False),("wide-dpr1",900,760,1,True),("narrow-dpr2",320,568,2,True)):
            for label,rows in FIXTURE_DIGESTS.items():
                folder=out/name/label;original=folder/"original";cropped=folder/"cropped";original.mkdir(parents=True);cropped.mkdir()
                ctx=context_factory(w,h,dpr)
                try:
                    a=capture(ctx,url,original,label,rows,False,density)
                    b=capture(ctx,url,cropped,label,rows,True,density)
                finally:ctx.close()
                assert a["initial"]["dimensions"]==b["initial"]["dimensions"] and a["initial"]["rect"]==b["initial"]["rect"],(a["initial"]["rect"],b["initial"]["rect"])
                pair={"case":name,"poseMode":label,"dimensions":a["initial"]["dimensions"],"originalCounters":a["final"]["raw"],"croppedCounters":b["final"]["raw"],"samples":[]}
                for aa,bb in zip(a["captures"],b["captures"]):
                    n=aa["frame"];assert n==bb["frame"] and aa["state"]==bb["state"]
                    normalize_pair(aa["commands"],bb["commands"])
                    sample={"frame":n,"stateEqual":True,"normalizedCommandsEqual":True}
                    sample["raw"]=compare_png(original/f"{n}-raw.png",cropped/f"{n}-raw.png",folder/f"{n}-raw-diff.png")
                    if n in SAMPLE_COMPOSITOR:sample["screen"]=compare_png(original/f"{n}-screen.png",cropped/f"{n}-screen.png",folder/f"{n}-screen-diff.png")
                    if not sample["raw"]["pass"] or not sample.get("screen",{"pass":True})["pass"]:report["failures"].append([name,label,n,"incremental pixel gate"])
                    pair["samples"].append(sample)
                report["pairs"].append(pair)
                (out/"crop-pair-summary.json").write_text(json.dumps(report,indent=2)+"\n")
    except Exception as e:
        report["failures"].append(repr(e));raise
    finally:
        report["cropIncrementalPass"]=len(report["pairs"])==6 and sum(len(p["samples"]) for p in report["pairs"])==99 and not report["failures"]
        (out/"crop-pair-summary.json").write_text(json.dumps(report,indent=2)+"\n")
    if not report["cropIncrementalPass"]:raise AssertionError("Crop raw pair gate failed; see report")
    return report


BASE_MANIFEST="40e3e6d50122e115960a6eb6fd75003aa514288f871c3c3a35b62f3bc1489c68"
STAGE_MANIFEST="f659aa66f787f5190a65278beba236a2f06e31d14e841e688d7cc5a532b3ac9c"
DIAG_MANIFEST="7eac9679d4e5f5f84186b74811194199e78c76d73e974ccfb770ce256a5fa199"
def sha(x):return hashlib.sha256(x).hexdigest()
def verified_manifest(root,name,want,prefix,count):
    data=(root/name).read_bytes();assert sha(data)==want,(name,sha(data))
    inv={}
    for line in data.decode("utf-8").splitlines():
        h,n=line.split(maxsplit=1);p=Path(n)
        assert n.startswith(prefix+"/") and not p.is_absolute() and p.as_posix()==n and all(x not in ("",".","..") for x in n.split("/"))
        assert not any(x in n for x in ("\\",":","\x00")) and len(h)==64 and n not in inv
        f=root/p;assert not f.is_symlink() and f.is_file() and stat.S_ISREG(f.lstat().st_mode) and sha(f.read_bytes())==h,n
        inv[n]=h
    assert len(inv)==count and len({n.casefold() for n in inv})==count
    return inv
def run(staged,out):
    staged=Path(staged).resolve();out=Path(out).resolve();out.mkdir(parents=True,exist_ok=True)
    report={"scope":"native raw static crop pair correctness only; no timing/physical GPU claim",
      "releaseGatePass":False,"performanceMeasured":False,"physicalDeviceVerified":False,
      "strictAttempts":[],"pageErrors":[],"foreignRequests":[],"failures":[]}
    try:
        old=verified_manifest(staged,"baseline-stage.sha256",BASE_MANIFEST,"stage",24)
        normal=verified_manifest(staged,"stage.sha256",STAGE_MANIFEST,"stage",31)
        diagnostic=verified_manifest(staged,"diagnostic.sha256",DIAG_MANIFEST,"diagnostic",2)
        assert all(normal[k]==v for k,v in old.items())
        assert set(normal)=={p.relative_to(staged).as_posix() for p in (staged/"stage").rglob("*") if p.is_file()}
        assert set(diagnostic)=={p.relative_to(staged).as_posix() for p in (staged/"diagnostic").rglob("*") if p.is_file()}
        provenance=json.loads((staged/"provenance.json").read_text())
        assert provenance["artifactInputs"] is False and provenance["baselineUnchanged"] is True and provenance["diagnosticNeverDeploy"] is True and provenance["releaseGatePass"] is False
        assert provenance["stageManifest"]==STAGE_MANIFEST and provenance["diagnosticManifest"]==DIAG_MANIFEST
        for n in ("baseline-stage.sha256","stage.sha256","diagnostic.sha256","provenance.json","baseline-provenance.json"):shutil.copy2(staged/n,out/n)
        with tempfile.TemporaryDirectory() as td,sync_playwright() as pw:
            root=Path(td);stage=root/"Site"/"p2";shutil.copytree(staged/"stage",stage)
            server=Server(("127.0.0.1",0),partial(Handler,directory=str(root)))
            Thread(target=server.serve_forever,daemon=True).start()
            browser=None
            try:
                origin=f"http://127.0.0.1:{server.server_port}"
                browser=pw.chromium.launch(channel="chrome",headless=False)
                strict_url=origin+"/Site/p2/test/pixi-native-cropped.html"
                diag_url=origin+"/Site/p2/test/pixi-native-cropped-diagnostic.html"
                def context(w,h,dpr,errors):
                    c=browser.new_context(viewport={"width":w,"height":h},device_scale_factor=dpr)
                    def guard(r):
                        u=urlsplit(r.request.url)
                        if u.scheme in ("http","https") and u.netloc!=urlsplit(origin).netloc:
                            report["foreignRequests"].append(r.request.url);r.abort()
                        else:r.continue_()
                    c.route("**/*",guard);c.on("page",lambda p:p.on("pageerror",lambda e:errors.append(str(e))))
                    return c
                # Prove unchanged direct hardware HOLD in the hosted software
                # environment, with and without the crop toggle, with explicit
                # software-bypass query attempts. The diagnostic files do not
                # even exist under the loopback server until these pass.
                for crop in (False,True):
                    for attempt in ("","&correctnessOnly=1&diagnosticInteraction=1&fixtureDensity=1"):
                        errors=[];ctx=context(900,760,1,errors)
                        try:
                            p=ctx.new_page();p.bring_to_front()
                            q="?backend=raw&witness=1"+("&cropStatic=1" if crop else "")+attempt
                            p.goto(strict_url+q,wait_until="domcontentloaded")
                            p.wait_for_function("!!window.__kitchenReady||!!window.__kitchenError",timeout=30000,polling=100)
                            s=snap(p);row={"crop":crop,"bypassAttempt":bool(attempt),"snapshot":s,"pageErrors":errors};report["strictAttempts"].append(row)
                            assert s["ready"] is None and s["error"] and any(x in s["error"] for x in ("no live WebGL2 context","GPU identity unavailable","software or virtual renderer:","unrecognized GPU:")),row
                            b=s["lifecycle"]["boot"];assert b["renderSubmissions"]==b["decodeStarts"]==b["fetches"]==b["rendererBuilds"]==0,b
                            p.screenshot(path=str(out/f"strict-{crop}-{bool(attempt)}.png"))
                        finally:ctx.close()
                assert not report["foreignRequests"],report["foreignRequests"]
                for name,h in diagnostic.items():
                    f=staged/name;dest=stage/"test"/f.name;assert not dest.exists() and sha(f.read_bytes())==h
                    shutil.copy2(f,dest)
                report["strictSoftwareHoldPass"]=True
                report["paired"]=run_pairs(lambda w,h,dpr:context(w,h,dpr,report["pageErrors"]),diag_url,out/"pairs")
                assert not report["pageErrors"] and not report["foreignRequests"],(report["pageErrors"],report["foreignRequests"])
            finally:
                if browser:browser.close()
                server.shutdown();server.server_close()
    except Exception as e:
        report["failures"].append(repr(e));(out/"exception.txt").write_text(traceback.format_exc(),encoding="utf-8")
    report["cropPairCorrectnessPass"]=not report["failures"] and report.get("strictSoftwareHoldPass") is True and report.get("paired",{}).get("cropIncrementalPass") is True
    (out/"summary.json").write_text(json.dumps(report,indent=2)+"\n",encoding="utf-8")
    return 0 if report["cropPairCorrectnessPass"] else 1
if __name__=="__main__":
    p=argparse.ArgumentParser(description=__doc__);p.add_argument("stage");p.add_argument("out")
    a=p.parse_args();raise SystemExit(run(a.stage,a.out))
