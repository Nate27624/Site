"""Independent exact-stage portal A/B at the user's /Site/preview/ route.

Run with the frozen d932 candidate and a stage rebuilt with only the portal
patch. Do not substitute a combined feature candidate in the disabled-control
comparison: this verifies no unrelated pixel changes, not broad fidelity.
Hosted Chrome timings are not physical device performance or scanout.
"""
import argparse
import base64
import io
import json
import math
import platform
import shutil
import statistics
import tempfile
import time
from datetime import datetime, timezone
from hashlib import sha256
from pathlib import Path
from PIL import Image, ImageChops
from playwright.sync_api import sync_playwright
from renderer_acceptance import server_for
from world_manual_raf import first_manual_frame

VIEWPORTS = [(1536, 791, 2.5), (709, 775, 2), (390, 844, 2)]
# Preserve all eight strict legacy candidate-pose checks and add portal
# stationary, overlap and off-scene controls; never relax their thresholds.
POSES=[(0,None),(.2,None),(2,None),(4,None),(6,[55,50]),(8,[450,260]),(10,[450,330]),(12,[100,420]),
       (0,[100,420]),(.1,[390,420]),(.1,[390,480]),(.2,[480,490]),(.4,[720,563]),(.6,[720,650]),
       (1.1,[348,721]),(1.5,[991,427])]
PORTAL_BOX = (417.50666666666666, 198.06027397260272, 64.50333333333333, 138.81643835616438)
SEED = "let seed=123456789;Math.random=()=>((seed=(1664525*seed+1013904223)>>>0)/4294967296);"
RAF = """let cb,stamp;window.requestAnimationFrame=f=>(cb=f,1);
window.worldReplayQueued=()=>typeof cb==='function';
window.advanceFrames=n=>{stamp??=performance.now()+1000;for(let i=0;i<n;i++){cb(stamp);stamp+=16.6666667;}}"""
MEASURE = """(()=>{
 const native=window.requestAnimationFrame.bind(window);
 let phase=null;window.portalTimingStart=()=>phase={frames:[],gaps:[],costs:[],last:null};
 window.portalTimingStop=()=>{const r=phase;phase=null;return r;};
 window.requestAnimationFrame=callback=>native(stamp=>{
  const start=performance.now(),before=window.world?.frames??0;
  try{callback(stamp);}finally{
   if(phase&&window.world?.frames>before){
    phase.frames.push(stamp);if(phase.last!==null)phase.gaps.push(stamp-phase.last);
    phase.last=stamp;phase.costs.push(performance.now()-start);
   }
  }
 });
})();"""

def pixels(q):
    data=q.locator("canvas[data-ready]").evaluate("c=>c.toDataURL('image/png').split(',')[1]")
    return Image.open(io.BytesIO(base64.b64decode(data))).convert("RGB")

def geometry(viewport, backing):
    w,h,_=viewport
    u=min((w-2*min(26,max(8,w*.012)))/1344,h/862)
    return u,(w-1344*u)/2,(h-756*u)/2,backing[0]/w,backing[1]/h

def css_point(viewport,x,y):
    u,l,t,_,_=geometry(viewport,(viewport[0],viewport[1]))
    return l+x*u,t+y*u

def portal_roi(viewport,backing):
    u,l,t,sx,sy=geometry(viewport,backing);x,y,bw,bh=PORTAL_BOX
    # One physical drawing sample plus the existing renderer's 2px
    # damage/sampling guards; this must NOT become a broad scene mask.
    return (max(0,math.floor((l+x*u)*sx)-3),max(0,math.floor((t+y*u)*sy)-3),
            min(backing[0],math.ceil((l+(x+bw)*u)*sx)+3),
            min(backing[1],math.ceil((t+(y+bh)*u)*sy)+3))

def diff(a,b,roi=None):
    assert a.size==b.size,(a.size,b.size)
    d=ImageChops.difference(a,b)
    if roi:
        inside=d.crop(roi)
        outside=d.copy();outside.paste((0,0,0),roi)
    else:
        inside=d;outside=d
    def measure(im):
        r,g,b=im.split();mx=ImageChops.lighter(ImageChops.lighter(r,g),b)
        hist=mx.histogram()
        return {"peak":max(v for _,v in im.getextrema()),"over5":sum(hist[6:]),
                "changed":im.width*im.height-hist[0],"bbox":mx.getbbox()}
    return {"inside":measure(inside),"outside":measure(outside)}

def state(q):
    return q.evaluate("({frames:world.frames,time:world.time,moves:world.moves,depth:world.depth,portal:world.portalState?.()??null,canvasCount:document.querySelectorAll('canvas').length})")

def page(browser,base,query,viewport,errors,*,manual=False,reduce=False,timed=False):
    w,h,dpr=viewport
    q=browser.new_page(viewport={"width":w,"height":h},device_scale_factor=dpr,
                       reduced_motion="reduce" if reduce else "no-preference")
    if not timed:q.clock.set_fixed_time(datetime(2026,12,29,1,tzinfo=timezone.utc))
    q.add_init_script(SEED+(RAF if manual else MEASURE if timed else ""))
    q.on("pageerror",lambda e:errors.append(str(e)))
    q.on("response",lambda r:errors.append(f"{r.status}: {r.url}") if r.url.startswith(base) and r.status>=400 else None)
    q.route("https://**/*",lambda r:r.abort())
    q.goto(base+"/Site/preview/"+query)
    if manual:first_manual_frame(q)
    else:q.wait_for_selector("canvas[data-ready]",timeout=30000)
    assert state(q)["canvasCount"]==1
    return q

def stage_inventory(stage):
    return {f.relative_to(stage).as_posix():sha256(f.read_bytes()).hexdigest()
            for f in stage.rglob("*") if f.is_file()}

def copy_route(stage,target):
    assert (stage/"test/world.js").is_file() and (stage/"test/world.json").is_file()
    shutil.copytree(stage,target)
    assert not (target/"preview").exists()
    (target/"test").rename(target/"preview")

def evaluating_poses():
    return sorted(POSES,key=lambda pose:pose[0])

def validate_pixels(browser,old,new,viewport,report,save,out):
    errors=[]
    # Controls use full poses and identical fixed date/random seed; disabled
    # candidate must match frozen (all pixels, including portal, <= 5).
    pages=[page(browser,base,query,viewport,errors) for base,query in
           [(old,"?pose"),(new,"?pose&no-portal-motion"),(new,"?pose")]]
    try:
        support=None
        prior_activation=None
        observed=0
        for t,point in evaluating_poses():
            for q in pages:q.evaluate("([p,t])=>world.pose(p,t)",[point,t])
            images=[pixels(q) for q in pages]
            support=portal_roi(viewport,images[0].size)
            disabled=diff(images[0],images[1]);enabled=diff(images[1],images[2],support)
            posed=[state(q) for q in pages]
            assert posed[0]["portal"] is None and posed[1]["portal"] is None
            assert posed[2]["portal"] is not None, "candidate did not activate"
            assert max(abs(a-b) for a,b in zip(posed[2]["portal"]["box"],PORTAL_BOX))<.03
            assert len(set(s["depth"] for s in posed))==1
            row={"viewport":viewport,"time":t,"point":point,"backing":images[0].size,"roi":support,
                 "frozenVsOff":disabled,"offVsOn":enabled,"portal":posed[2]["portal"]}
            report["poseRows"].append(row);save()
            # Match frozen full-pose control without any exception. For
            # intentional animation, compare all unrelated pixels unchanged.
            if disabled["outside"]["peak"]>5 or enabled["outside"]["peak"]>5 or enabled["inside"]["over5"]<20:
                for i,im in enumerate(images):im.save(out/f"portal-pose-{viewport[0]}-{t}-{i}.png")
            assert disabled["outside"]["peak"]<=5,row
            assert enabled["outside"]["peak"]<=5,row
            assert enabled["inside"]["over5"]>=20,row
            if point is None:
                # Isolate changed portal contribution at each pose by
                # comparing signed output differences using a zero-centered
                # RGB channel image; the control also advances other effects.
                on,off=images[2].crop(support),images[1].crop(support)
                activation=ImageChops.subtract(on,off,scale=2,offset=128)
                if prior_activation is not None:
                    motion=diff(prior_activation,activation)
                    row["temporalPortalChange"]=motion["inside"];save()
                    observed+=motion["inside"]["over5"]
                prior_activation=activation
        assert observed>100,"portal only differs statically; no temporal evidence"
        assert not errors,errors
    finally:
        for q in pages:q.close()

def validate_replay(browser,new,viewport,report,save,out,reduce):
    errors=[]
    modes=["","?full","?full&no-portal-motion"]
    pages=[page(browser,new,q,viewport,errors,manual=True,reduce=reduce) for q in modes]
    try:
        assert state(pages[0])["portal"] is not None and state(pages[2])["portal"] is None
        pulse_peak=0;visible_motion=0;prior=None
        # Keep identical trusted pointer events through actual input handler.
        # A click in the portal opening at frame 12 is followed by walking
        # behind the arch and away; wait another 2s after the pulse expires.
        frames=240
        sampled={0,1,2,10,11,12,13,14,18,24,36,42,60,72,90,120,130,132,133,150,180,210,239}
        for i in range(frames):
            if i==0:point=(55,60)
            elif i==10:point=(450,258)
            elif i==24:point=(450,330)
            elif i==40:point=(542,365)
            elif i==80:point=(55,60)
            else:point=None
            for q in pages:
                if point:q.mouse.move(*css_point(viewport,*point))
                if i==12:q.mouse.click(*css_point(viewport,450,258))
                q.evaluate("advanceFrames(1)")
            if i not in sampled:continue
            ss=[state(q) for q in pages];images=[pixels(q) for q in pages]
            # All pages should receive the same deterministic time and depth.
            assert max(s["time"] for s in ss)-min(s["time"] for s in ss)<1e-5,ss
            assert len(set(s["depth"] for s in ss))==1,ss
            assert ss[0]["portal"]["frame"]==ss[1]["portal"]["frame"],ss
            assert abs(ss[0]["portal"]["pull"]-ss[1]["portal"]["pull"])<1e-6,ss
            roi=portal_roi(viewport,images[0].size)
            dirty_full=diff(images[0],images[1],roi)
            active_off=diff(images[1],images[2],roi)
            portal=ss[0]["portal"];pulse_peak=max(pulse_peak,portal["pull"])
            row={"viewport":viewport,"reduce":reduce,"frame":i,"time":ss[0]["time"],
                 "dirtyFull":dirty_full,"onOff":active_off,"portal":portal,"roi":roi}
            report["replayRows"].append(row);save()
            if (dirty_full["inside"]["peak"]>5 or dirty_full["outside"]["peak"]>5 or active_off["outside"]["peak"]>5):
                for k,im in enumerate(images):im.save(out/f"portal-replay-{viewport[0]}-{int(reduce)}-{i}-{k}.png")
            # Strict full-frame check, not a relaxed inside-portal tolerance.
            assert dirty_full["inside"]["peak"]<=5 and dirty_full["outside"]["peak"]<=5,row
            assert active_off["outside"]["peak"]<=5,row
            a=ImageChops.subtract(images[1].crop(roi),images[2].crop(roi),scale=2,offset=128)
            if i>=150 and prior is not None:visible_motion+=diff(prior,a)["inside"]["over5"]
            if i>=150:prior=a
        end=state(pages[0])["portal"]
        assert end["pull"]==0
        if reduce:
            assert pulse_peak==0 and end["frame"]==0 and end["paints"]==1
            assert visible_motion==0,visible_motion
        else:
            assert pulse_peak>.8 and end["paints"]>90 and visible_motion>100,(pulse_peak,end,visible_motion)
        assert not errors,errors
        report["replayChecks"].append({"viewport":viewport,"reduce":reduce,"pulsePeak":pulse_peak,
                                       "motionPixels":visible_motion,"final":end});save()
    finally:
        for q in pages:q.close()

def percentile(values,p):
    return sorted(values)[max(0,math.ceil(len(values)*p)-1)]

def timing(browser,new,old,viewport,report,save,seconds):
    # Real browser RAF callbacks, not mocked/manual. No readbacks during
    # measurement; no claims about compositor or physical scanout.
    errors=[]
    for trial in (1,2):
        order=[("frozen",old,""),("off",new,"?no-portal-motion"),("on",new,"")]
        if trial==2:order.reverse()
        for label,base,query in order:
            q=page(browser,base,query,viewport,errors,timed=True)
            try:
                q.wait_for_timeout(1200)
                before=state(q);q.evaluate("portalTimingStart()")
                start=time.monotonic();n=0;click_done=False
                while time.monotonic()-start<seconds:
                    phase=time.monotonic()-start
                    if not click_done and phase>=seconds*.4:
                        q.mouse.click(*css_point(viewport,450,258));click_done=True
                    else:
                        q.mouse.move(*css_point(viewport,450+160*math.sin(phase*2),258+120*math.cos(phase*1.7)))
                    n+=1
                    time.sleep(max(0,min(start+seconds,start+n/60)-time.monotonic()))
                data=q.evaluate("portalTimingStop()");after=state(q)
                gaps=data["gaps"];costs=data["costs"]
                assert len(gaps)>=120 and len(costs)==len(gaps)+1 and click_done
                assert after["moves"]-before["moves"]>=math.floor(seconds*40)
                row={"viewport":viewport,"trial":trial,"mode":label,"trustedMoves":after["moves"]-before["moves"],
                     "recordedFrames":len(costs),"callbackFPS":1000*len(gaps)/sum(gaps),
                     "callbackGap":{"p50":percentile(gaps,.5),"p95":percentile(gaps,.95),"p99":percentile(gaps,.99),"worst":max(gaps)},
                     "synchronousRenderCost":{"p50":percentile(costs,.5),"p95":percentile(costs,.95),"p99":percentile(costs,.99),"worst":max(costs)},
                     "portal":after["portal"]}
                report["timingRows"].append(row);save()
            finally:q.close()
    assert not errors,errors
    rows=[r for r in report["timingRows"] if tuple(r["viewport"])==tuple(viewport)]
    # No averaging away candidate failure. Same numerical pacing limits as
    # existing strict presentation gate, but tagged as callback proxy only.
    for row in rows:
        if row["mode"]!="on":continue
        gap=row["callbackGap"]
        assert row["callbackFPS"]>=58 and gap["p95"]<=20 and gap["p99"]<=33.4 and gap["worst"]<=100,row
        control=next(r for r in rows if r["trial"]==row["trial"] and r["mode"]=="off")
        assert row["callbackFPS"]>=.95*control["callbackFPS"],(row,control)

def main():
    parser=argparse.ArgumentParser(description=__doc__)
    parser.add_argument("original",type=Path);parser.add_argument("candidate",type=Path)
    parser.add_argument("output",type=Path);parser.add_argument("--seconds",type=float,default=8)
    parser.add_argument("--headless-diagnostic",action="store_true")
    a=parser.parse_args();assert a.seconds>=5
    a.output.parent.mkdir(parents=True,exist_ok=True)
    report={"physicalDeviceVerified":False,"completeNativeParity":False,"headless":a.headless_diagnostic,
            "host":platform.platform(),"entry":"/Site/preview/","poseRows":[],"replayRows":[],
            "replayChecks":[],"timingRows":[],"errors":[],"pass":False}
    def save():a.output.write_text(json.dumps(report,indent=2)+"\n")
    try:
        old_files,new_files=stage_inventory(a.original),stage_inventory(a.candidate)
        assert old_files.keys()==new_files.keys(),"stage inventory changed"
        report["changedStageFiles"]=sorted(k for k in old_files if old_files[k]!=new_files[k])
        assert report["changedStageFiles"]==["test/index.html","test/world.js"],"candidate changed artwork or unrelated stage bytes"
        old_html=(a.original/"test/index.html").read_bytes()
        new_html=(a.candidate/"test/index.html").read_bytes()
        assert old_html.replace(old_files["test/world.js"].encode(),new_files["test/world.js"].encode(),1)==new_html,"candidate HTML changed beyond build fingerprint"
        assert old_files["test/world.json"]==new_files["test/world.json"],"different artwork manifests"
        for label,stage in (("frozen",a.original),("candidate",a.candidate)):
            report[label+"BundleSHA256"]=sha256((stage/"test/world.js").read_bytes()).hexdigest()
        assert report["frozenBundleSHA256"]!=report["candidateBundleSHA256"],"no candidate source rebuild"
        with tempfile.TemporaryDirectory(prefix="realm-portal-preview-") as tmp:
            tmp=Path(tmp);copy_route(a.original,tmp/"original/Site");copy_route(a.candidate,tmp/"candidate/Site")
            servers=[server_for(tmp/label) for label in ("original","candidate")]
            old,new=[f"http://127.0.0.1:{s.server_port}" for s in servers]
            try:
                with sync_playwright() as p:
                    b=p.chromium.launch(channel="chrome",headless=a.headless_diagnostic)
                    report["browserVersion"]=b.version;save()
                    try:
                        for v in VIEWPORTS:
                            try:validate_pixels(b,old,new,v,report,save,a.output.parent)
                            except Exception as exc:report["errors"].append(f"pose {v}: {type(exc).__name__}: {exc}");save()
                            for reduce in (False,True):
                                try:validate_replay(b,new,v,report,save,a.output.parent,reduce)
                                except Exception as exc:report["errors"].append(f"replay {v} reduce={reduce}: {type(exc).__name__}: {exc}");save()
                        try:timing(b,new,old,VIEWPORTS[0],report,save,a.seconds)
                        except Exception as exc:report["errors"].append(f"timing: {type(exc).__name__}: {exc}");save()
                    finally:b.close()
            finally:
                for s in servers:s.shutdown();s.server_close()
        report["pass"]=not a.headless_diagnostic and not report["errors"] and (
            len(report["poseRows"])==len(VIEWPORTS)*len(POSES) and len(report["replayChecks"])==len(VIEWPORTS)*2 and
            len(report["timingRows"])==6)
        if a.headless_diagnostic:report["errors"].append("headless diagnostic cannot qualify portal")
    except Exception as exc:
        report["errors"].append(f"{type(exc).__name__}: {exc}")
    finally:
        save()
    print(json.dumps({k:v for k,v in report.items() if k not in ("poseRows","replayRows","timingRows")},indent=2))
    return 0 if report["pass"] else 1

if __name__=="__main__":raise SystemExit(main())
