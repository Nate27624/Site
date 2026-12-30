"""Bounded e236 Daily Dive diagnostic. Exact stage, no screenshot timing;
separate source-marked copy and visual cohort. No runtime/deployment changes.
Usage: python tools/world_daily_dive_diagnostic.py exact.zip _results
"""
import hashlib, json, math, gzip, shutil, stat, subprocess, sys, tempfile, time, zipfile, traceback
from pathlib import Path, PurePosixPath
from playwright.sync_api import sync_playwright
from renderer_acceptance import server_for

SOURCE="e236d8910f7add1a567873c7519e1761fbb806e1"
ZIP="3a9c3752af1cbe1db3d107c224380a568b7b8ef4bb4eeb446db30cf716f26775"
STAGE="1cb4314be7f091ad658960cc588767c8eee1dae012fd5746e4f351ef96a7f7f4"
BUILD="f532fd876d1d23658922a74f9abc3079cc3752970fa211b396d8e3a02f9d113c"
ASSET="31f50df742156a5fee6abba0dd72c001b62efa1cfdda3bcc34bb59b8025453e3"
sha=lambda b:hashlib.sha256(b).hexdigest()

def extract(archive,site):
    assert sha(archive.read_bytes())==ZIP
    with zipfile.ZipFile(archive) as z:
        p=json.loads(z.read("provenance.json"))
        assert (p["fixedSource"],p["fixedStage"],p["fixedBuild"],p["assetSet"])==(SOURCE,STAGE,BUILD,ASSET),p
        raw=z.read("fixed/stage.sha256");assert sha(raw)==STAGE
        files={}
        for line in raw.decode().splitlines():
            h,n=line.split("  ",1);path=PurePosixPath(n)
            assert path.as_posix()==n and path.parts[0]=="stage" and len(path.parts)>1 and all(x not in ("",".","..") for x in path.parts)
            assert n not in files and len(h)==64;files[n]=h
        names=z.namelist();assert len(names)==len(set(names))
        assert len(files)==82 and {n for n in names if n.startswith("fixed/stage/") and not n.endswith("/")}=={"fixed/"+n for n in files}
        for n,h in files.items():
            entry=z.getinfo("fixed/"+n);assert not stat.S_ISLNK(entry.external_attr>>16)
            b=z.read(entry);assert sha(b)==h,n
            d=site/Path(n).relative_to("stage");d.parent.mkdir(parents=True,exist_ok=True);d.write_bytes(b)
    return p

def mark(name):return 'performance.mark("DD:'+name+'");'
# Insert at exact source anchors in temporary staging checkout only. First
# reproduce byte-identical bundle, then assert every anchor matches once.
# A separate exact uninstrumented arm quantifies instrumentation overhead.
PATCH={
"src/ui/daily-deep-dive.js":[
 (" if(menu.open)return;\n onOpenRequest", " if(menu.open)return;\n "+mark("open-start")+"\n onOpenRequest"),
 (" menu.showModal();", " "+mark("show-modal-start")+"menu.showModal();"+mark("show-modal-end")),
 (" const source=positionMenu();", " "+mark("position-start")+"const source=positionMenu();"+mark("position-end")),
 (" guide.open(origin);", " "+mark("guide-open-start")+"guide.open(origin);"+mark("guide-open-end")),
 (" spray.launch(source);", " "+mark("spray-start")+"spray.launch(source);"+mark("spray-end")),
 (" menu.classList.add('splash-live');", " "+mark("splash-class-start")+"menu.classList.add('splash-live');"+mark("splash-class-end")),
 (" onOpen();", " "+mark("world-onopen-start")+"onOpen();"+mark("world-onopen-end")+mark("open-end")),
 ("function closeMenu(reason){", "function closeMenu(reason){"+mark("close-start")),
 ("spray.clear();handoffMouse();", "spray.clear();"+mark("handoff-start")+"handoffMouse();"+mark("handoff-end")),
 ("trigger.setAttribute('aria-expanded','false');menu.close(reason);", "trigger.setAttribute('aria-expanded','false');"+mark("native-close-start")+"menu.close(reason);"+mark("native-close-end")+mark("close-end")),
 ("function setReceding(active){", "function setReceding(active){if(active)"+mark("recede-start")),
 ("if(hoverPoint&&!menu.open)guide.prepare()", "if(hoverPoint&&!menu.open){"+mark("guide-prepare-start")+"guide.prepare();"+mark("guide-prepare-end")+"}"),
 ],
"src/ui/daily-dive-guide.js":[
 ("function drawGuide(now){", "function drawGuide(now){"+mark("guide-draw-start")+"try{"),
 (" placeGuide(localX,localY,aimAtTile(pointed,localX,localY,box,scaleX,scaleY,targetBox));\n}", " placeGuide(localX,localY,aimAtTile(pointed,localX,localY,box,scaleX,scaleY,targetBox));\n}finally{"+mark("guide-draw-end")+"}}"),
 (" const box=menu.getBoundingClientRect();", " "+mark("guide-layout-start")+"const box=menu.getBoundingClientRect();"),
 (" if(!box.width||!box.height){queueGuide();return}", " if(!box.width||!box.height){"+mark("guide-layout-end")+"queueGuide();return}"),
 (" applyGuideFacing(now);", " "+mark("guide-layout-end")+"applyGuideFacing(now);"),
 ],
"labs/world/world.js":[
 ('if(!document.hidden)render(clock.time,0);\n    },\n  });\n  stats.menuOpen=false;', 'if(!document.hidden){'+mark("world-close-render-start")+'render(clock.time,0);'+mark("world-close-render-end")+'}\n    },\n  });\n  stats.menuOpen=false;'),
 ]}
def instrument(exact,marked,repo):
    shutil.copytree(exact,marked)
    output=marked/"test/world.js";original=output.read_bytes()
    def build():
        expr='require("esbuild").buildSync({entryPoints:["labs/world/world.js"],bundle:true,format:"esm",outfile:'+json.dumps(str(output.resolve()))+'})'
        subprocess.run(["node","-e",expr],cwd=repo,check=True)
    build();assert output.read_bytes()==original,"Exact esbuild reproduction failed; no marked-time claims."
    saved={}
    try:
        for path,patches in PATCH.items():
            f=repo/path;old=f.read_bytes();saved[f]=old
            s=old.decode().replace("\r\n","\n")
            for anchor,replacement in patches:
                assert s.count(anchor)==1,("non-unique patch anchor",path,anchor,s.count(anchor))
                s=s.replace(anchor,replacement,1)
            f.write_bytes(s.encode())
        build()
    finally:
        for f,b in saved.items():f.write_bytes(b)
    differences=[p.relative_to(exact).as_posix() for p in exact.rglob("*") if p.is_file() and p.read_bytes()!=(marked/p.relative_to(exact)).read_bytes()]
    assert differences==["test/world.js"],differences
    return {"markedBundleSHA":sha(output.read_bytes()),"exactBundleSHA":sha(original),"metaOriginalBuild":BUILD,"markedFiles":list(PATCH),"stageDifferences":differences}

OBSERVE=r"""(mode)=>{
 const s=document.querySelector('#daily-deep-dive').shadowRoot, trigger=s.querySelector('.trigger'), menu=s.querySelector('dialog'), pane=s.querySelector('.dive-panel');
 const timeline=[],raf=[],eventTiming=[];
 const seen=new Set();let running=true, active=false;
 function m(name,extra={}){const t=performance.now();timeline.push({name,t,...extra});performance.mark('W:'+name);}
 function once(name,extra){if(seen.has(name))return;seen.add(name);m(name,extra);}
 const observer=new MutationObserver(()=>{
  if(menu.open){once('dom-open');if(menu.classList.contains('splash-live'))once('splash-live');if(menu.classList.contains('settled'))once('settled');
   if(menu.classList.contains('receding'))once('receding');}
  else if(active)once('dom-closed');
 });
 observer.observe(menu,{attributes:true,attributeFilter:['class','open']});
 const start=e=>{if(!e.isTrusted||active)return;active=true;
    once('input',{eventTime:e.timeStamp,type:e.type,callbackLagMs:performance.now()-e.timeStamp});};
 s.addEventListener(mode==='hover'?'pointerenter':mode==='click'?'click':'keydown',e=>{if(e.composedPath().includes(trigger))start(e)},true);
 menu.addEventListener('animationend',e=>{if(e.target===pane&&e.animationName==='resurface')once('panel-animation-end')},true);
 menu.addEventListener('pointermove',e=>{if(e.isTrusted&&e.clientX<2&&e.clientY<2)once('exit-input',{eventTime:e.timeStamp})},true);
 menu.addEventListener('close',()=>once('close-event'));
 const loop=t=>{if(running){raf.push({t,frames:world.frames,menu:world.menuOpen});requestAnimationFrame(loop)}};requestAnimationFrame(loop);
 const po=new PerformanceObserver(l=>eventTiming.push(...l.getEntries().map(e=>({name:e.name,start:e.startTime,duration:e.duration,handler:e.processingEnd-e.processingStart,delay:e.processingStart-e.startTime,interactionId:e.interactionId}))));
 try{po.observe({type:'event',durationThreshold:16})}catch(e){}
 window.__divePhase=m;
 window.__stopDive=()=>{running=false;observer.disconnect();po.disconnect();return {timeline,raf,eventTiming,marks:performance.getEntriesByType('mark').filter(e=>e.name.startsWith('DD:')||e.name.startsWith('W:')).map(e=>({name:e.name,t:e.startTime}))}};
}"""
def marks_for(samples):
    return {x["name"]:x["t"] for x in samples["timeline"]}
def stats(values):
    if not values:return {"count":0}
    a=sorted(values);return {"count":len(a),"p50":a[math.ceil(len(a)*.5)-1],"p95":a[math.ceil(len(a)*.95)-1],"p99":a[math.ceil(len(a)*.99)-1],"max":a[-1]}
def intervals(raf,lo,hi):
    return [b["t"]-a["t"] for a,b in zip(raf,raf[1:]) if b["t"]>lo and a["t"]<hi]
def phases(samples,events):
    m=marks_for(samples);assert all(name in m for name in ("input","dom-open","splash-live","settled","exit-input","receding","dom-closed","close-event")),m
    assert m["input"]<=m["dom-open"]<=m["settled"]<=m["exit-input"]<=m["dom-closed"],m
    # Trace clock independent of performance.now. Calibration at actual marks.
    witnesses={e["name"][2:]:e for e in events if e.get("name","").startswith("W:") and "ts"in e}
    assert "input" in witnesses,witnesses
    w=witnesses["input"];offset=w["ts"]-1000*m["input"]
    input_time=next(x["eventTime"] for x in samples["timeline"] if x["name"]=="input")
    pid,tid=w["pid"],w["tid"]
    # Separate actual main-thread and all other renderer threads. Events
    # overlap; inclusive durations by NAME are not summed across categories.
    windows={"preInput":(input_time-150,input_time),"inputToDOM":(input_time,m["dom-open"]),
             "splash650":(m["splash-live"],m["splash-live"]+650),
             "sprayTail":(m["splash-live"]+650,m["splash-live"]+1870),
             "settledMoving":(m["moving-start"],m["moving-end"]),
             "settledIdle":(m["moving-end"],m["exit-input"]),
             "exitGrace":(m["exit-input"],m["receding"]),
             "recedeClose":(m["receding"],m["dom-closed"]),
             "postClose":(m["dom-closed"],m["dom-closed"]+350)}
    names={"RunTask","FunctionCall","EventDispatch","Layout","UpdateLayoutTree","UpdateLayerTree","Paint","PrePaint","RasterTask","CompositeLayers","DrawFrame","Commit","ActivateLayerTree","BeginFrame","SubmitCompositorFrame","GPUTask","Animation"}
    summary={}
    for phase,(lo,hi) in windows.items():
        a,b=offset+1000*lo,offset+1000*hi
        counters={}
        for e in events:
            if e.get("name") not in names:continue
            ts=e.get("ts",-1);duration=e.get("dur",0) if e.get("ph")=="X" else 0
            if not (a<=ts<b or (ts<a and isinstance(duration,(float,int)) and ts+duration>a)):continue
            scope="main" if (e.get("pid"),e.get("tid"))==(pid,tid) else "rendererOtherThread" if e.get("pid")==pid else "otherProcessUnattributed"
            key=scope+":"+e["name"]
            d=counters.setdefault(key,{"count":0,"completeEventCount":0,"inclusiveClippedMs":0,"maxMs":0,"top":[]});d["count"]+=1
            if e.get("ph")=="X" and isinstance(e.get("dur"),(float,int)):
                dur=max(0,min(e["ts"]+e["dur"],b)-max(a,e["ts"]))/1000
                d["completeEventCount"]+=1;d["inclusiveClippedMs"]+=dur;d["maxMs"]=max(d["maxMs"],dur)
                d["top"].append({"atMs":(e["ts"]-w["ts"])/1000,"durationMs":dur,"pid":e.get("pid"),"tid":e.get("tid"),"args":e.get("args")})
        for d in counters.values():d["top"]=sorted(d["top"],key=lambda x:-x["durationMs"])[:3]
        summary[phase]={"windowMs":[lo,hi],"rafIntervalsMs":stats(intervals(samples["raf"],lo,hi)),"trace":counters}
    spans={}
    for row in samples["marks"]:
        name=row["name"]
        if name.startswith("DD:") and name.endswith("-start"):
            label=name.removesuffix("-start");spans.setdefault(label,{"starts":[],"durations":[]})["starts"].append(row["t"])
        elif name.startswith("DD:") and name.endswith("-end"):
            label=name.removesuffix("-end");p=spans.get(label)
            if p and p["starts"]:p["durations"].append(row["t"]-p["starts"].pop())
    return {"traceRendererPidTid":[pid,tid],"clockOffsetUs":offset,"phases":summary,
            "sourceSpans":{k:{"durationsMs":v["durations"],"unpairedStarts":v["starts"]} for k,v in spans.items()},
            "inputToDOMMs":m["dom-open"]-input_time,"inputCallbackLagMs":samples["timeline"][0].get("callbackLagMs"),
            "dwellIncluded":samples["timeline"][0].get("type")=="pointerenter",
            "caveats":"RAF is callback cadence; DOM observer is not actual visible paint or scanout. Trace complete events are inclusive and may overlap, no summation across names or unrelated PIDs."}

def center(box):assert box;return box["x"]+box["width"]/2,box["y"]+box["height"]/2
def boot(p,base,reduce=False):
    browser=p.chromium.launch(channel="chrome",headless=False)
    ctx=browser.new_context(viewport={"width":1536,"height":791},device_scale_factor=2.5,
                            reduced_motion="reduce" if reduce else "no-preference",accept_downloads=True)
    # No external navigation; authored icon assets are same origin.
    ctx.route("https://**/*",lambda r:r.abort())
    page=ctx.new_page();errors=[];page.on("pageerror",lambda e:errors.append(str(e)))
    page.goto(base+"/test/?measure=1");page.wait_for_function("document.querySelector('canvas[data-ready]')&&world.frames>=2",timeout=90000)
    page.bring_to_front();assert not page.evaluate("document.hidden")
    page.mouse.move(1500,10)
    host=page.locator("#daily-deep-dive");trigger=host.locator(".trigger");menu=host.locator("dialog")
    return browser,ctx,page,errors,trigger,menu

def input_open(page,trigger,mode):
    if mode=="hover":page.mouse.move(*center(trigger.bounding_box()))
    elif mode=="click":page.mouse.click(*center(trigger.bounding_box()))
    else:trigger.press("Enter")
def timing(ctx,page,trigger,menu,mode,raw):
    # Seed only spray RNG during user-triggered session; exact and marked
    # receive identical deterministic sequence for comparison. It is test
    # only, no runtime code or visual thinning.
    page.evaluate("""()=>{performance.clearMarks();let s=0xdec30;Math.random=()=>((s=(Math.imul(s,1664525)+1013904223)>>>0)/4294967296)}""")
    page.evaluate(OBSERVE,mode)
    cdp=ctx.new_cdp_session(page);events=[];ended=[]
    cdp.on("Tracing.dataCollected",lambda e:events.extend(e.get("value",[])))
    cdp.on("Tracing.tracingComplete",lambda e:ended.append(True))
    cdp.send("Tracing.start",{"categories":"blink.user_timing,devtools.timeline,disabled-by-default-devtools.timeline,cc,benchmark,gpu","transferMode":"ReportEvents"})
    page.wait_for_timeout(200)
    input_open(page,trigger,mode)
    # Class polling is outside input sync callback, no screenshot or geometry
    # read during splash. The browser's actual class is observed.
    page.wait_for_function("document.querySelector('#daily-deep-dive').shadowRoot.querySelector('dialog').classList.contains('settled')",timeout=12000,polling=100)
    page.wait_for_timeout(1500)
    assert page.evaluate("world.menuOpen===true")
    choice0=menu.locator(".game").nth(0);choice1=menu.locator(".game").nth(1)
    a,b=center(choice0.bounding_box()),center(choice1.bounding_box())
    page.evaluate("window.__divePhase('moving-start')")
    for j in range(9):
        page.mouse.move(*(b if j%2 else a),steps=3);page.wait_for_timeout(30)
    page.mouse.move(*b)
    page.evaluate("window.__divePhase('moving-end')")
    page.wait_for_timeout(1000)
    page.mouse.move(0,0)
    page.wait_for_function("!document.querySelector('#daily-deep-dive').shadowRoot.querySelector('dialog').open",timeout=12000,polling=100)
    page.wait_for_timeout(450)
    samples=page.evaluate("__stopDive()")
    cdp.send("Tracing.end");deadline=time.monotonic()+15
    while not ended and time.monotonic()<deadline:page.wait_for_timeout(50)
    assert ended,"CDP trace did not complete"
    with gzip.open(raw,"wt",encoding="utf-8") as f:json.dump({"traceEvents":events},f,separators=(",",":"))
    assert not any(e.get("name")=="Screenshot" for e in events)
    raw.with_suffix('.samples.json').write_text(json.dumps(samples,indent=2))
    out={"mode":mode,"raw":str(raw.name),"samples":samples,**phases(samples,events)}
    assert not page.evaluate("world.menuOpen")
    return out

def profile(page):
    panel=page.locator("#realm-performance")
    panel.locator("summary").click();panel.get_by_role("button",name="Pause").click()
    with page.expect_download() as d:panel.get_by_role("button",name="Download JSON").click()
    return json.loads(Path(d.value.path()).read_text())

def visual(p,base,out,reduce):
    browser,ctx,page,errors,trigger,menu=boot(p,base,reduce)
    try:
        page.evaluate("""()=>{let s=0xdec30;Math.random=()=>((s=(Math.imul(s,1664525)+1013904223)>>>0)/4294967296)}""")
        input_open(page,trigger,"hover");menu.wait_for(state="visible")
        check=page.evaluate("""()=>{const s=document.querySelector('#daily-deep-dive').shadowRoot,m=s.querySelector('dialog'),g=m.querySelector('.dive-guide'),p=m.querySelector('.dive-panel'),d=m.querySelector('.scene-drop');return {drops:m.querySelectorAll('.scene-drop').length,rings:m.querySelectorAll('.scene-ripple').length,guide:g&&!g.hidden,guideInput:m.dataset.guideInput,open:m.open,panelAnimation:getComputedStyle(p).animationName,panelDuration:getComputedStyle(p).animationDuration,dropAnimation:d&&getComputedStyle(d).animationName,dropVars:d&&d.getAttribute('style'),games:[...m.querySelectorAll('.game')].map(x=>({name:x.innerText,url:x.href}))}}""")
        # Separate authored visual reference, snapshots are not timed samples.
        assert check["open"] and check["guide"] and check["guideInput"]=="mouse" and len(check["games"])==4,check
        if reduce:assert check["drops"]==check["rings"]==0,check
        else:assert check["drops"]==18 and check["rings"]>=9 and check["panelAnimation"]=="resurface" and check["dropAnimation"]=="scene-bead",check
        page.screenshot(path=str(out/"open.jpg"),type="jpeg",quality=87)
        page.wait_for_function("document.querySelector('#daily-deep-dive').shadowRoot.querySelector('dialog').classList.contains('settled')")
        a=center(menu.locator(".game").first.bounding_box());page.mouse.move(*a)
        page.wait_for_timeout(900);page.screenshot(path=str(out/"settled-guide.jpg"),type="jpeg",quality=87)
        page.keyboard.press("ArrowRight");page.wait_for_timeout(100)
        focused=page.evaluate("""()=>document.querySelector('#daily-deep-dive').shadowRoot.activeElement?.className""")
        assert focused and "game" in focused,focused
        page.keyboard.press("Escape");menu.wait_for(state="hidden")
        assert not page.evaluate("world.menuOpen")
        page.wait_for_function("document.querySelector('#daily-deep-dive').shadowRoot.activeElement?.className==='trigger'")
        focus=page.evaluate("""()=>document.querySelector('#daily-deep-dive').shadowRoot.activeElement?.className""")
        assert focus=="trigger",focus
        page.mouse.move(1500,10);page.wait_for_timeout(100)
        input_open(page,trigger,"hover");menu.wait_for(state="visible")
        page.wait_for_function("document.querySelector('#daily-deep-dive').shadowRoot.querySelector('dialog').classList.contains('settled')")
        page.mouse.move(0,0)
        if not reduce:
            page.wait_for_function("document.querySelector('#daily-deep-dive').shadowRoot.querySelector('dialog').classList.contains('receding')")
            simultaneous=page.evaluate("""()=>{const s=document.querySelector('#daily-deep-dive').shadowRoot;return s.querySelector('.trigger').hasAttribute('data-receding')}""")
            assert simultaneous,"title and menu did not begin receding together"
            page.screenshot(path=str(out/"recede.jpg"),type="jpeg",quality=87)
        menu.wait_for(state="hidden");assert not page.evaluate("world.menuOpen")
        assert not errors,errors
        return {"reduce":reduce,"opening":check,"keyboardFocused":focused,"escapeRestored":focus,"pointerClose":True,"errors":errors}
    finally:browser.close()

def main(archive,out):
    out.mkdir(parents=True,exist_ok=True)
    report={"source":SOURCE,"physicalDeviceVerified":False,"releaseGatePass":False,"timing":[],"visual":[]}
    save=lambda:(out/"report.json").write_text(json.dumps(report,indent=2)+"\n")
    with tempfile.TemporaryDirectory(prefix="dive-diagnostic-") as tmp:
        exact=Path(tmp)/"exact";marked=Path(tmp)/"marked";exact.mkdir()
        report["sourceProvenance"]=extract(archive,exact)
        report["instrumentation"]=instrument(exact,marked,Path.cwd());save()
        servers={x:server_for(path) for x,path in (("exact",exact),("marked",marked))}
        try:
            with sync_playwright() as p:
                # Fresh processes alternate exact vs source-marked. Two
                # hover pairs capture first/reopen variance, one click and
                # one keyboard pair isolate intended hover delay.
                for pair,mode in enumerate(("hover","hover","click","keyboard")):
                    for label in (("exact","marked") if pair%2==0 else ("marked","exact")):
                        base=f"http://127.0.0.1:{servers[label].server_port}"
                        browser,ctx,page,errors,trigger,menu=boot(p,base);version=browser.version
                        try:
                            for phase in ("first","reopen"):
                                if phase=="reopen":
                                    page.mouse.move(1500,10);page.wait_for_timeout(300)
                                row=timing(ctx,page,trigger,menu,mode,out/f"{pair}-{label}-{phase}.json.gz")
                                report["timing"].append({"label":label,"pair":pair,"phase":phase,"browser":version,**row});save()
                            prof=profile(page);(out/f"{pair}-{label}-profile.json").write_text(json.dumps(prof,indent=2))
                            report["timing"][-1]["profileAttribution"]=prof.get("attribution")
                            assert not errors,errors;save()
                        finally:browser.close()
                for reduced in (False,True):
                    folder=out/("visual-reduced" if reduced else "visual-normal");folder.mkdir()
                    report["visual"].append(visual(p,f"http://127.0.0.1:{servers['exact'].server_port}",folder,reduced));save()
        except Exception:
            report["failure"]=traceback.format_exc();save();raise
        finally:
            for server in servers.values():server.shutdown();server.server_close()
    save()
if __name__=="__main__":main(Path(sys.argv[1]),Path(sys.argv[2]))
