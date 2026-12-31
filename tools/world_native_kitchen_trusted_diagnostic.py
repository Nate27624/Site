"""Test-only trusted mouse interactions on the frozen matched native kitchen.\nExplicit loopback software correctness only; no performance or release claim.\n"""
import argparse, hashlib, io, json, re, tempfile, traceback, zipfile
from pathlib import Path
from PIL import Image, ImageChops, ImageDraw
from playwright.sync_api import sync_playwright
from renderer_acceptance import server_for, Quiet
# Deterministic JavaScript response MIME on Windows; no staged-byte changes.
Quiet.extensions_map={**Quiet.extensions_map,'.js':'text/javascript','.mjs':'text/javascript'}

SOURCE="c75cf3221d10c9365889d8c5d1638bd71c513ec4"
STAGE="bbb348f9ba1a1ebb9785d4503475fe9cee9d885e4b4f6d7e4a767ef9374fc98c"
MAP="2e0d8ef969e028270e086a205462d98bf7541941ad2d9bb51c793958a4786aa0"
DEPTH="86c5357a47123dcaf132b53c50d663650f62072191b44ccd94bed19064578e25"
SIZE=(255,273)
ACTIONS=[6,24,42,60,78,126,186,246,306]
LABELS=["Pan 1","Pan 2","Pan 3","Pan 4","Fridge","Stool 1","Stool 2","Stool 3","Leave seat"]
NORMAL=[1,6,12,24,42,60,78,96,126,144,186,204,246,264,306,330,599]
REDUCED=[1,6,24,42,60,78,126,186,246,306,599]
EXTENDED=False
POINTS=[[255,210],[277,230],[299,207],[319,207],[341,215],[270.8683401639344,328.8713756443299],[304.34746413934425,321.7313949742268],[338.5705686475414,313.8774162371134],[300,230]]
PROJECTION=[1.206186104263341,1.2053364269141533,198.94293793503476-455,63.8828306264501-246]
def configure(extended):
    global EXTENDED,ACTIONS,LABELS,NORMAL,REDUCED,POINTS
    EXTENDED=extended
    if extended:
        ACTIONS=[6,24,42,60,78,126,186,246,306,360,390,420,450,480,510,540,570]
        LABELS=["Pan 1","Pan 2","Pan 3","Pan 4","Fridge","Stool 1","Stool 2","Stool 3","Leave seat","Move toward floor","Move","Roll","Roll","Roll","Roll","Roll","Lift off"]
        POINTS=POINTS[:9]+[[340,270],[355,290],[360,320],[365,335],[360,340],[350,350],[355,335],[320,250]]
        NORMAL=[1,12,24,42,60,78,96,144,204,264,330,360,420,450,510,570,599]
        REDUCED=[1,6,24,42,60,78,126,186,246,306,360,420,480,540,570,599]
# Only preflight identity/context failure may select the explicitly labeled
# software correctness fixture. Any later asset, scene or renderer error fails.
HOLD_RE=re.compile(r"HOLD: (?:no live WebGL2 context|GPU identity unavailable|software or virtual renderer:|unrecognized GPU:)")

def sha(path):return hashlib.sha256(path.read_bytes()).hexdigest()
def digest(obj):return hashlib.sha256(json.dumps(obj,sort_keys=True,separators=(",",":"),allow_nan=False).encode()).hexdigest()
def image(data):
    with Image.open(io.BytesIO(data)) as src:
        return src.convert("RGBA")
def region(boxes,size=SIZE):
    m=Image.new("L",size,0);d=ImageDraw.Draw(m)
    for r in boxes:
        assert len(r)==4 and all(isinstance(x,int) for x in r)
        l,t,rgt,b=r  # [left,top,right,bottom]
        assert 0<=l<rgt<=size[0] and 0<=t<b<=size[1]
        d.rectangle((l,t,rgt-1,b-1),fill=255)
    return m
def metric(x,m):
    v=ImageChops.multiply(x,m);h=v.histogram()
    return {"peak":v.getextrema()[1],"changed":sum(h[1:]),"over5":sum(h[6:]),
            "over5Bounds":v.point(lambda n:255 if n>5 else 0).getbbox()}
def compare(a,b,m):
    assert a.size==b.size==m.size
    aa=a.getchannel("A");ba=b.getchannel("A")
    diff=ImageChops.difference(a,b)
    rgb=ImageChops.lighter(ImageChops.lighter(diff.getchannel("R"),diff.getchannel("G")),diff.getchannel("B"))
    both_hidden=ImageChops.lighter(aa,ba).point(lambda n:255 if n==0 else 0)
    visible=ImageChops.multiply(m,ImageChops.invert(both_hidden))
    hidden=ImageChops.multiply(m,both_hidden)
    r={"visibleRgb":metric(rgb,visible),"alpha":metric(diff.getchannel("A"),m),
       "hiddenRgbOnly":metric(rgb,hidden),
       "outsideRoiRgbDiagnostic":metric(rgb,ImageChops.invert(m)),
       "outsideRoiAlphaDiagnostic":metric(diff.getchannel("A"),ImageChops.invert(m)),
       "roiPixels":m.histogram()[255],"hiddenRoiPixels":hidden.histogram()[255]}
    # Never waive visible mismatch as hidden RGB. Alpha is independently exact.
    r["strictPass"]=r["visibleRgb"]["peak"]<=5 and r["alpha"]["peak"]==0
    return r,ImageChops.multiply(rgb,visible),ImageChops.multiply(diff.getchannel("A"),m)
ZIP_SHA="8744b805cb70830b0d7587a754f586257dc600d3498e01162aba70e44cfb7016"
MATCHED_MANIFEST="3360e3afcb72d8d681eb577db8eb725246d4dcec0fd95e110415604c99431044"
ENTRY="test/pixi-native-entry-matched.js"
ENTRY_SHA="44c4ce76225e7f7b9a2fd430bb6dcdd983e61165f6b0812f3a5fc1c9d4d79804"
PATCHED_ENTRY_SHA="723c45432e2a69181a99097c12fca898a2a52b7c0fd154da6fed38609fe5fbe5"
OLD=b'lr=H&&ne.get("correctnessOnly")==="1"'
NEW=b'lr=ne.get("correctnessOnly")==="1"&&(H||(!H&&location.protocol==="http:"&&location.hostname==="127.0.0.1"&&ne.get("diagnosticInteraction")==="1"))'

def verify_and_copy(archive,stage):
    assert sha(archive)==ZIP_SHA,"Wrong frozen matched-stage ZIP"
    with zipfile.ZipFile(archive) as z:
        manifest=z.read("stage.sha256")
        assert hashlib.sha256(manifest).hexdigest()==MATCHED_MANIFEST
        records={}
        for line in manifest.decode().splitlines():
            h,n=line.split("  ",1)
            assert re.fullmatch("[a-f0-9]{64}",h) and n.startswith("stage/") and n not in records
            assert all(x not in ("",".","..") for x in n.split("/")) and "\\" not in n and ":" not in n
            records[n]=h
        assert len(records)==91 and len(z.namelist())==95
        assert set(z.namelist())==set(records)|{"original.sha256","pixi.sha256","provenance.json","stage.sha256"}
        for name,expected in records.items():
            b=z.read(name);assert hashlib.sha256(b).hexdigest()==expected,name
            p=stage/name.removeprefix("stage/");p.parent.mkdir(parents=True,exist_ok=True);p.write_bytes(b)
    assert sha(stage/"test/world.json")==MAP and sha(stage/"test/world-depth-alpha.bin")==DEPTH
    p=stage/ENTRY;original=p.read_bytes();assert sha(p)==ENTRY_SHA and original.count(OLD)==1
    patched=original.replace(OLD,NEW)
    assert hashlib.sha256(patched).hexdigest()==PATCHED_ENTRY_SHA
    p.write_bytes(patched)
    # All other frozen bytes remain exactly identical, including raw backend.
    assert all(sha(stage/n.removeprefix("stage/"))==(PATCHED_ENTRY_SHA if n=="stage/"+ENTRY else h) for n,h in records.items())
    return {"artifact":18302380345,"zipSHA":ZIP_SHA,"manifestSHA":MATCHED_MANIFEST,"pathsVerified":91,
            "originalEntrySHA":ENTRY_SHA,"localPatchedEntrySHA":PATCHED_ENTRY_SHA,"changedPaths":[ENTRY]}

def diagnostic_url(url,backend):
    from urllib.parse import urlsplit
    p=urlsplit(url)
    assert p.scheme=="http" and p.hostname=="127.0.0.1" and p.port and not p.query and not p.fragment
    assert backend in ("pixi","raw")
    return url+"?diagnosticInteraction=1&correctnessOnly=1&witness=1"+("&backend=raw" if backend=="raw" else "")

def assert_witness(ready,backend):
    assert ready["seal"]=={"source":SOURCE,"stage":STAGE}
    assert (ready["width"],ready["height"])==SIZE
    assert ready["scope"]=="guided kitchen component; not whole world"
    w=ready["witness"]
    if backend=="raw":
        assert w["backend"]=="raw-native" and w["version"]=="scene-v2-mixed"
        assert w["fullCrop"]==list(SIZE) and w["performanceMeasured"] is False
    else:
        assert w["backend"]=="pixi-native" and w["version"]=="8.24.0"
        assert w["framesPrepared"]>16 and w["shadowAtlasBytes"]>0
    # The explicit goal is software interaction correctness, not an emulated
    # claim of physical hardware. A genuine GPU must use the normal harness.
    assert w["physicalCandidate"] is False and w["correctnessOnly"] is True
    assert HOLD_RE.search(w["reason"]),w
    return w

def final_diagnostics(q,folder,result,errors,bad):
    try:
        last=q.evaluate("""()=>({status:document.querySelector('#status')?.textContent,caption:document.querySelector('#caption')?.textContent,
          ready:window.__kitchenReady??null,error:window.__kitchenError??null,snapshot:window.__kitchenLiveSnapshot?.()??null,
          guidedClicks:window.__guidedTestClicks??null,pointerEvents:window.__freeTestEvents??null})""")
        result["finalWitness"]=last
        if last["error"]:result["failures"].append(last["error"])
        if errors or bad:result["failures"].append({"pageErrors":errors,"foreignRequests":bad})
    except Exception as e:result["failures"].append("final witness: "+str(e))
    try:q.screenshot(path=str(folder/"final-page.png"))
    except Exception as e:result["screenshotError"]=str(e)

def open_page(browser,url,out,name,fixture=True):
    ctx=browser.new_context(viewport={"width":900,"height":760},device_scale_factor=1,reduced_motion="no-preference")
    # Exact fixture is entirely local; reject any foreign network access.
    bad=[];errors=[]
    from urllib.parse import urlsplit
    origin=urlsplit(url).netloc
    def route(request_route):
        q=urlsplit(request_route.request.url)
        if q.scheme in ("http","https") and q.netloc!=origin:
            bad.append(request_route.request.url);request_route.abort()
        else:request_route.continue_()
    ctx.route("**/*",route)
    q=ctx.new_page();q.on("pageerror",lambda e:errors.append(str(e)))
    console=[];responses=[];failed=[]
    q.on("console",lambda m:console.append({"type":m.type,"text":m.text}))
    q.on("response",lambda r:responses.append({"url":r.url,"status":r.status,"mime":r.headers.get("content-type")}))
    q.on("requestfailed",lambda r:failed.append({"url":r.url,"failure":r.failure}))
    def diagnostic():
        try: state=q.evaluate("({status:document.querySelector('#status')?.textContent,ready:window.__kitchenReady??null,error:window.__kitchenError??null,fixture:!!window.__kitchenFixture})")
        except Exception as e: state={"evaluate":str(e)}
        (out/f"{name}-startup.json").write_text(json.dumps({"state":state,"errors":errors,"console":console,"responses":responses,"failed":failed,"foreign":bad},indent=2)+"\n")
    try:
        q.goto(url,wait_until="domcontentloaded");q.bring_to_front()
        q.wait_for_function("!!window.__kitchenReady||!!window.__kitchenError",timeout=30000)
        diagnostic()
        state=q.evaluate("({ready:window.__kitchenReady??null,error:window.__kitchenError??null,fixture:!!window.__kitchenFixture,status:document.querySelector('#status')?.textContent})")
        if not state["ready"] or state["error"]:
            q.screenshot(path=str(out/f"{name}-hold.png"));return ctx,q,state,errors,bad
        assert state["fixture"]==fixture
        if fixture:
            # Pin diagnostic canvas layout only; staged art remains unchanged.
            layout=q.evaluate("""()=>{const c=document.querySelector('#stage');const before=c.getBoundingClientRect().toJSON();for(const [p,v] of Object.entries({position:'fixed',left:'0px',top:'0px',margin:'0px',transform:'none'}))c.style.setProperty(p,v,'important');const after=c.getBoundingClientRect().toJSON();const s=getComputedStyle(c);return {before,after,position:s.position,top:s.top,left:s.left,bodyClass:document.body.className}}""")
            (out/f"{name}-layout.json").write_text(json.dumps(layout,indent=2)+"\n")
            rect=q.locator("#stage").bounding_box()
            if rect!={"x":0,"y":0,"width":SIZE[0],"height":SIZE[1]}:
                (out/f"{name}-layout-hold.json").write_text(json.dumps(rect,indent=2)+"\n")
        return ctx,q,state,errors,bad
    except Exception:
        diagnostic()
        try:q.screenshot(path=str(out/f"{name}-exception.png"))
        finally:ctx.close()
        raise
def guided(browser,url,out,backend):
    folder=out/"guided";folder.mkdir()
    result={"trustedActualClicks":[],"failures":[],"physicalCandidate":False,"diagnosticInteractionOnly":True,"scope":"guided slice only"}
    ctx=None;q=None;errors=[];bad=[]
    try:
        ctx,q,s,errors,bad=open_page(browser,diagnostic_url(url,backend),folder,"guided",fixture=False)
        if not s["ready"] or s["error"]:raise RuntimeError(str(s))
        witness=assert_witness(s["ready"],backend)
        result["physicalCandidate"]=witness["physicalCandidate"]
        result["witness"]=witness
        assert q.locator("#status").inner_text().startswith("Diagnostic renderer only")
        q.evaluate("""()=>{window.__guidedTestClicks=[];document.addEventListener('click',e=>{
          if(e.target.id==='next'||e.target.id==='target')window.__guidedTestClicks.push({id:e.target.id,trusted:e.isTrusted,text:document.querySelector('#next').textContent});
        },true)}""")
        prev=None
        for i,label in enumerate(LABELS):
            q.wait_for_function("l=>{const n=document.querySelector('#next');return n&&!n.disabled&&n.textContent==='Next: '+l}",arg=label,timeout=25000)
            # Hide only the overlay in screenshot capture, not during clicks.
            before=q.locator("#stage").screenshot(type="png",scale="css",style="#target{visibility:hidden!important}")
            (folder/f"{i:02}-before.png").write_bytes(before)
            target=q.locator("#target");nxt=q.locator("#next")
            # Real click alternating actual highlighted target and Next button.
            (target if i%2==0 else nxt).click(timeout=8000)
            if i<len(LABELS)-1:
                q.wait_for_function("l=>{const n=document.querySelector('#next');return n&&!n.disabled&&n.textContent==='Next: '+l}",arg=LABELS[i+1],timeout=25000)
            else:q.wait_for_function("document.querySelector('#caption').textContent==='Sequence complete. Reset to replay.'&&document.querySelector('#next').disabled",timeout=25000)
            after=q.locator("#stage").screenshot(type="png",scale="css",style="#target{visibility:hidden!important}")
            (folder/f"{i:02}-after.png").write_bytes(after)
            ai,bi=image(before),image(after)
            m=Image.new("L",ai.size,255);r,_,_=compare(ai,bi,m)
            # Actual scene changed after native trusted click; target overlay
            # excluded, no fake fixture advancement or JS dispatch.
            assert r["visibleRgb"]["changed"]>0,f"No rendered scene change for {label}"
            ai.close();bi.close()
            clicks=q.evaluate("window.__guidedTestClicks")
            assert len(clicks)==i+1 and clicks[-1]["trusted"] is True and clicks[-1]["text"]=="Next: "+label
            assert clicks[-1]["id"]==("target" if i%2==0 else "next")
            live=q.evaluate("typeof window.__kitchenLiveSnapshot===\x27function\x27?window.__kitchenLiveSnapshot():null")
            if EXTENDED:assert live is not None,"Missing requested read-only guided state witness"
            if live is not None:
                assert live["idx"]==i+1 and live["state"]["events"]==min(i+1,8) and live["state"]["kitchen"]["serial"]==min(i+1,5)
            result["trustedActualClicks"].append({"action":label,**clicks[-1],"changedScreenPixels":r["visibleRgb"]["changed"],"liveSnapshot":live})
        if errors or bad:result["failures"].append({"errors":errors,"foreignRequests":bad})
    except Exception as e:
        result["failures"].append(f"{type(e).__name__}: {e}")
        result["traceback"]=traceback.format_exc()
    finally:
        if q is not None:
            final_diagnostics(q,folder,result,errors,bad)
        if ctx:ctx.close()
    result["pass"]=not result["failures"] and len(result["trustedActualClicks"])==len(LABELS)
    (folder/"report.json").write_text(json.dumps(result,indent=2)+"\n")
    return result
def free_pointer(browser,url,out,backend):
    folder=out/"free";folder.mkdir()
    result={"failures":[],"diagnosticInteractionOnly":True,"physicalCandidate":False,"trustedPointerEvents":[],"stateWitnessAvailable":False,"checks":[]}
    ctx=None;q=None;errors=[];bad=[]
    try:
        ctx,q,state,errors,bad=open_page(browser,diagnostic_url(url,backend),folder,"free",fixture=False)
        assert state["ready"] and not state["error"]
        result["witness"]=assert_witness(state["ready"],backend)
        assert q.locator("#status").inner_text().startswith("Diagnostic renderer only")
        q.locator("#free").click()
        q.wait_for_function("document.querySelector('#free').textContent==='Guided replay'")
        q.evaluate("""()=>{window.__freeTestEvents=[];for(const k of ['pointermove','pointerdown','pointerup'])document.querySelector('#stage').addEventListener(k,e=>window.__freeTestEvents.push({type:k,trusted:e.isTrusted,x:e.clientX,y:e.clientY}),true)}""")
        live=bool(q.evaluate("typeof window.__kitchenLiveSnapshot==='function'"))
        result["stateWitnessAvailable"]=live
        assert live,"Missing read-only live state witness"
        assert q.evaluate("window.__kitchenLiveSnapshot().free===true&&window.__kitchenLiveSnapshot().idx===0")
        def snap():
            return q.evaluate("window.__kitchenLiveSnapshot()") if live else None
        def pixels(name):
            b=q.locator("#stage").screenshot(type="png",scale="css",style="#target{visibility:hidden!important}")
            (folder/f"{name}.png").write_bytes(b);return b
        def screen_change(a,b):
            x,y=image(a),image(b);r,_,_=compare(x,y,Image.new("L",x.size,255));x.close();y.close();return r["visibleRgb"]["changed"]
        def move(p,accepted=True):
            b=q.locator("#stage").bounding_box();sx,sy,ox,oy=PROJECTION
            x=b["x"]+(p[0]*sx+ox)*b["width"]/SIZE[0];y=b["y"]+(p[1]*sy+oy)*b["height"]/SIZE[1]
            q.mouse.move(x,y)
            if accepted:
                q.wait_for_function("document.querySelector('#caption').textContent==='Native kitchen pointer — supported region'")
                if live:q.wait_for_function("p=>{const q=window.__kitchenLiveSnapshot().state.player;return q&&Math.hypot(q[0]-p[0],q[1]-p[1])<1.5}",arg=p,timeout=8000)
            else:q.wait_for_function("document.querySelector('#caption').textContent.startsWith('Outside supported depth')")
            return x,y
        for label,i,expr in (("pan",0,"s.kitchen.serial===1&&Math.abs(s.kitchen.angles[0])>0.1"),
                             ("fridge",4,"s.kitchen.serial===2&&s.kitchen.cell>0"),
                             ("stool",6,"s.events===3&&s.petPose?.seatKind==='stool'&&s.petPose.seated")):
            x,y=move(POINTS[i]);before=pixels(label+"-before")
            q.mouse.click(x,y)
            if live:q.wait_for_function("()=>{const s=window.__kitchenLiveSnapshot().state;return "+expr+"}",timeout=8000)
            else:q.wait_for_timeout({"pan":120,"fridge":350,"stool":700}[label])
            after=pixels(label+"-after");changed=screen_change(before,after);assert changed>0,f"{label} rendered no difference"
            result["checks"].append({"label":label,"changedScreenPixels":changed,"snapshot":snap()})
        before=pixels("floor-before")
        for i in [8,9,10,11,12,13,14,15]:move(POINTS[i])
        if live:q.wait_for_function("()=>{const d=window.__kitchenLiveSnapshot().state.drive;return d?.contact==='upper'&&d.extension>.95}",timeout=8000)
        else:q.wait_for_timeout(700)
        after=pixels("floor-rolling");changed=screen_change(before,after);assert changed>0
        roll=snap();result["checks"].append({"label":"floor rolling","changedScreenPixels":changed,"snapshot":roll})
        # Exact source inspection shows this stool-0 center is rejected for
        # ordinary pointer movement but accepted as an explicit stool action.
        move(POINTS[5],False);outside=pixels("unsupported-edge")
        edge=snap()
        if live:assert edge["state"]["player"]==roll["state"]["player"],"Rejected pointer moved the player"
        result["checks"].append({"label":"unsupported movement","caption":q.locator("#caption").inner_text(),"snapshot":edge})
        move(POINTS[16])
        if live:q.wait_for_function("()=>{const d=window.__kitchenLiveSnapshot().state.drive;return d?.extension<.01&&d.contact===null}",timeout=8000)
        else:q.wait_for_timeout(700)
        after=pixels("lift-off");assert screen_change(outside,after)>0
        result["checks"].append({"label":"lift off","snapshot":snap()})
        events=q.evaluate("window.__freeTestEvents");result["trustedPointerEvents"]=events
        assert all(e["trusted"] for e in events)
        assert sum(e["type"]=="pointerdown" for e in events)==3 and sum(e["type"]=="pointerup" for e in events)==3
        assert sum(e["type"]=="pointermove" for e in events)>=12
        assert not errors and not bad
        result["interactionWitnessPass"]=True
        if not live:result["failures"].append("Read-only live state witness unavailable; captions, screenshots and trusted input only")
    except Exception as e:
        result["failures"].append(f"{type(e).__name__}: {e}")
        result["traceback"]=traceback.format_exc()
    finally:
        if q is not None:
            final_diagnostics(q,folder,result,errors,bad)
        if ctx:ctx.close()
    result["pass"]=not result["failures"] and result.get("interactionWitnessPass") is True and result["stateWitnessAvailable"]
    (folder/"report.json").write_text(json.dumps(result,indent=2)+"\n")
    return result
def run(archive,out):
    out=out.resolve();out.mkdir(parents=True,exist_ok=True)
    report={"scope":"trusted real pointer interactions, matched native kitchen crop only","diagnosticInteractionOnly":True,
            "hardwarePerformanceMeasured":False,"performanceMeasured":False,"physicalDeviceVerified":False,
            "strictPixelGatePass":False,"releaseGatePass":False,"failures":[],"backends":{}}
    def save():(out/"summary.json").write_text(json.dumps(report,indent=2)+"\n")
    try:
        with tempfile.TemporaryDirectory() as td,sync_playwright() as pw:
            root=Path(td);stage=root/"Site"/"p2"
            report["provenance"]=verify_and_copy(archive,stage);save()
            server=server_for(root);browser=None
            try:
                assert server.server_address[0]=="127.0.0.1"
                url=f"http://127.0.0.1:{server.server_port}/Site/p2/test/pixi-native-matched.html"
                browser=pw.chromium.launch(channel="chrome",headless=False)
                # Normal nonfixture production-like gate must still reject
                # software, even with correctnessOnly=1 but no explicit flag.
                for backend in ("pixi","raw"):
                    folder=out/backend;folder.mkdir()
                    row={"backend":backend};report["backends"][backend]=row
                    try:
                        strict_url=url+"?correctnessOnly=1&witness=1"+("&backend=raw" if backend=="raw" else "")
                        ctx,q,s,err,bad=open_page(browser,strict_url,folder,"strict-normal",fixture=False)
                        try:
                            row["normalGateWitness"]={**s,"errors":err,"foreignRequests":bad}
                            row["normalHardwareHold"]=not s["ready"] and bool(HOLD_RE.search(str(s["error"]))) and not bad
                        finally:ctx.close()
                        if not row["normalHardwareHold"]:
                            report["failures"].append(backend+" normal software hold not verified; do not bypass unexpected readiness/error")
                            save();continue
                        row["guided"]=guided(browser,url,folder,backend);save()
                        row["free"]=free_pointer(browser,url,folder,backend);save()
                        row["trustedInteractionsPass"]=row["guided"]["pass"] and row["free"]["pass"]
                        if not row["trustedInteractionsPass"]:report["failures"].append(backend+" trusted interactions incomplete")
                    except Exception as e:
                        row["failure"]=f"{type(e).__name__}: {e}"
                        row["traceback"]=traceback.format_exc()
                        report["failures"].append(backend+" exception: "+row["failure"])
                        save()
            finally:
                if browser:browser.close()
                server.shutdown();server.server_close()
    except Exception as e:
        report["failures"].append(f"{type(e).__name__}: {e}")
        report["traceback"]=traceback.format_exc()
    report["trustedInteractionDiagnosticPass"]=not report["failures"] and all(report["backends"].get(b,{}).get("trustedInteractionsPass") is True for b in ("pixi","raw"))
    save();return 0 if report["trustedInteractionDiagnosticPass"] else 1
if __name__=="__main__":
    p=argparse.ArgumentParser();p.add_argument("archive",type=Path);p.add_argument("out",type=Path)
    a=p.parse_args();configure(True);raise SystemExit(run(a.archive,a.out))
