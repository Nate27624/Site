"""Test-only headed Canvas/raw WebGL2 correctness for the exact guided c75 kitchen slice.
This is not a timing benchmark, whole-world qualification, or physical-device claim.
"""
import argparse, base64, hashlib, io, json, re, shutil, tempfile
from pathlib import Path
from PIL import Image, ImageChops, ImageDraw
from playwright.sync_api import sync_playwright
from renderer_acceptance import server_for, Quiet
from urllib.request import urlopen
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
def assert_witness(ready,oracle=False):
    assert ready["seal"]=={"source":SOURCE,"stage":STAGE}
    assert (ready["width"],ready["height"])==SIZE
    assert ready["scope"]=="guided kitchen component; not whole world"
    w=ready["witness"]
    if oracle:assert w["backend"]=="canvas-reference" and w["correctnessOnly"] is True
    else:
        assert w["backend"]=="raw-native" and w["version"]=="scene-v2-mixed"
        assert w["fullCrop"]==list(SIZE) and w["performanceMeasured"] is False and isinstance(w["physicalCandidate"],bool)
    return w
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
def snapshot_frame(q,n):
    # preserveDrawingBuffer=false: read synchronously in the VERY SAME JS
    # task as the draw. Never trust a separate post-compositor toDataURL.
    q.bring_to_front()
    q.wait_for_function("document.hidden===false",timeout=10000)
    a=q.evaluate("""n=>{const f=window.__kitchenFixture;const s=f.stepTo(n),c=document.querySelector('#stage');
      return {snapshot:s,raw:c.toDataURL('image/png').split(',')[1],w:c.width,h:c.height,error:window.__kitchenError??null}}""",n)
    assert (a["w"],a["h"])==SIZE and a["error"] is None
    # Native screenshot comes after draw/readback; the browser compositor
    # represents actual displayed CSS-clipped output, independently.
    raw=base64.b64decode(a["raw"],validate=True)
    rect=q.locator("#stage").bounding_box()
    exact=rect=={"x":0,"y":0,"width":SIZE[0],"height":SIZE[1]}
    screen=q.screenshot(type="png",scale="css",clip=rect) if exact else q.locator("#stage").screenshot(type="png",scale="css")
    return a["snapshot"],raw,screen
def source_checks(rows,reduced):
    failures=[];by={r["frame"]:r["state"] for r in rows};cmds={r["frame"]:r["commands"] for r in rows}
    for r in rows:
        n=r["frame"];s=r["state"];idx=sum(a<=n for a in ACTIONS)
        if r["idx"]!=idx or s["events"]!=min(idx,8) or s["kitchen"]["serial"]!=min(idx,5):
            failures.append(f"action progression frame {n}")
        if abs(s["t"]-n/60)>1e-12 or s["still"]!=reduced:failures.append(f"clock/preferences frame {n}")
        keys=[c.get("key") for c in r["commands"]]
        if not keys or keys[0]!="sky" or len(keys)>(48 if EXTENDED else 16):failures.append(f"command order/count frame {n}")
        shapes=[c for c in r["commands"] if c.get("kind")=="shape"]
        if shapes and (not EXTENDED or any(c.get("shape") not in ("rect","ellipse","roundRect","radial") for c in shapes)):failures.append(f"unexpected shape command at {n}")
        if any(c.get("parentLocal") is not None for c in r["commands"]):failures.append(f"unexpected unsupported clip frame {n}")
        if keys.count("playerCompact")!=(0 if s["player"] is None and not s["petPose"] else 1):
            failures.append(f"avatar command missing/duplicate frame {n}")
    # Native actor-specific temporal witnesses: pan swing, fridge opening and
    # later closing, stool occupancy and departure, not just click counts.
    if not reduced:
        for i,n in enumerate([12,42,60,78]):
            if abs(by[n]["kitchen"]["angles"][i])<0.01:failures.append(f"pan {i+1} does not swing")
        if not 0<by[96]["kitchen"]["cell"]<32 or by[599]["kitchen"]["cell"]!=0:failures.append("fridge open/close")
        for n in (144,204,264):
            pose=by[n]["petPose"]
            if not pose or pose.get("seatKind")!="stool":failures.append(f"stool pose missing at {n}")
        if by[599]["petPose"] is not None:failures.append("leave-seat did not finish")
    else:
        if any(abs(a)>1e-12 for s in by.values() for a in s["kitchen"]["angles"]):failures.append("reduced-motion pan not still")
        if by[78]["kitchen"]["cell"]!=32:failures.append("reduced-motion fridge did not snap")
        for n in (126,186,246):
            pose=by[n]["petPose"]
            if not pose or pose.get("seatKind")!="stool" or not pose.get("seated"):failures.append(f"reduced-motion stool {n}")
        if by[599]["petPose"] is not None:failures.append("reduced-motion departure")
    if EXTENDED:
        rolling=480 if reduced else 450
        d=by[rolling]["drive"]
        if not d or d.get("contact")!="upper" or d.get("extension",0)<.95:failures.append("rolling wheel state missing")
        if sum(c.get("kind")=="shape" for c in cmds[rolling])<20:failures.append("rolling wheel vector commands missing")
        if not by[360]["drive"].get("shadow") or not any(c.get("shape")=="radial" for c in cmds[360]):failures.append("native shadow witness missing")
        if by[599]["drive"].get("extension",1)>.01 or by[599]["drive"].get("contact") is not None:failures.append("lift-off did not settle")
    return failures
def fixture_pair(browser,url,pixi_query,out,reduced=False):
    name="reduced" if reduced else "normal";folder=out/name;folder.mkdir()
    frames=REDUCED if reduced else NORMAL;extra="&reduced=1" if reduced else ""
    pages=[];result={"reducedMotion":reduced,"samples":[],"failures":[],"scriptedSourceActions":len(ACTIONS),"scriptedNotTrusted":True}
    try:
        for label,query,oracle in (("canvas","?fixture=1&backend=canvas",True),("raw",pixi_query,False)):
            ctx,q,state,err,bad=open_page(browser,url+query+extra,folder,label)
            pages.append((ctx,q,err,bad))
            if not state["ready"] or state["error"]:raise RuntimeError(f"{label} fixture {state}")
            witness=assert_witness(state["ready"],oracle)
            result[label+"Witness"]=witness
            if label=="raw":result["rawCountersBefore"]=q.evaluate("window.__kitchenRawCounters()")
            box=q.evaluate("window.__kitchenFixture.boxes")
            initial=q.evaluate("window.__kitchenFixture.snapshot()")
            if label=="canvas":result["boxes"]=box;initial_ref=initial
            else:assert box==result["boxes"] and initial==initial_ref
            assert initial["frame"]==0 and initial["idx"]==0
        m=region(result["boxes"]["verify"])
        states=[]
        for n in frames:
            pair=[]
            for (ctx,q,err,bad),label in zip(pages,("canvas","raw")):
                snap,raw,screen=snapshot_frame(q,n)
                pair.append((snap,raw,screen))
                # Preserve originals for every sample; failure diagnosis can
                # inspect both raw framebuffer and independent compositor.
                (folder/f"{n:03}-{label}-raw.png").write_bytes(raw)
                (folder/f"{n:03}-{label}-screen.png").write_bytes(screen)
            a,b=pair;assert a[0]["frame"]==n==b[0]["frame"]
            ar,br=image(a[1]),image(b[1]);ascr,bscr=image(a[2]),image(b[2])
            assert ar.size==br.size==SIZE,(ar.size,br.size)
            raw,rd,ra=compare(ar,br,m)
            layout_ok=ascr.size==bscr.size==SIZE and all(not (folder/f"{label}-layout-hold.json").exists() for label in ("canvas","raw"))
            if layout_ok:screen,sd,sa=compare(ascr,bscr,m)
            else:
                screen={"strictPass":False,"layoutHold":True,"sizes":[ascr.size,bscr.size]};sd=sa=Image.new("L",SIZE,0)
            # The actual fixture is opaque inside the audited union.
            # Refuse all-clear/blank samples (WebGL preserveDrawingBuffer caveat).
            opaque=(raw["hiddenRoiPixels"]==0 and all(im.getchannel("A").getextrema()==(255,255) for im in (ar,br)))
            varied=all(len({p[:3] for p,v in zip(im.getdata(),m.getdata()) if v})>1 for im in (ar,br))
            state_equal=a[0]["state"]==b[0]["state"] and a[0]["idx"]==b[0]["idx"]
            commands_equal=a[0]["commands"]==b[0]["commands"]
            row={"frame":n,"idx":a[0]["idx"],"events":a[0]["state"]["events"],"stateEqual":state_equal,
                 "commandsEqual":commands_equal,"stateSHA":digest(a[0]["state"]),"commandSHA":digest(a[0]["commands"]),
                 "commandCount":len(a[0]["commands"]),"raw":raw,"compositor":screen,"opaqueRaw":opaque,"variedRaw":varied}
            result["samples"].append(row);states.append(a[0])
            if not(raw["strictPass"] and screen["strictPass"] and state_equal and commands_equal and opaque and varied):
                result["failures"].append(f"strict sample {n}")
                for im,kind in ((rd,"raw-rgb-diff"),(ra,"raw-alpha-diff"),(sd,"screen-rgb-diff"),(sa,"screen-alpha-diff")):
                    im.save(folder/f"{n:03}-{kind}.png")
            for im in (ar,br,ascr,bscr):im.close()
            (folder/"states.json").write_text(json.dumps({"scriptedNotTrusted":True,"reference":states},indent=2)+"\n")
            (folder/"report.json").write_text(json.dumps(result,indent=2)+"\n")
        result["failures"].extend(source_checks(states,reduced))
        assert len(states)==len(frames) and states[-1]["idx"]==len(ACTIONS)
        result["completeSourceActions"]=True
        result["rawCountersAfter"]=pages[1][1].evaluate("window.__kitchenRawCounters()")
        initial_counter,final_counter=result["rawCountersBefore"],result["rawCountersAfter"]
        assert initial_counter["uploads"]==final_counter["uploads"] and initial_counter["uploadedPixels"]==final_counter["uploadedPixels"] and final_counter["frames"]>initial_counter["frames"] and final_counter["lastStrips"]==1,(initial_counter,final_counter)
    except Exception as e:
        import traceback
        result["failures"].append(f"fixture exception: {e!r}")
        (folder/"exception.txt").write_text(traceback.format_exc())
    finally:
        for (ctx,q,err,bad),label in zip(pages,("canvas","raw")):
            if err:result["failures"].append(f"{label} page errors: {err}")
            if bad:result["failures"].append(f"{label} foreign requests: {bad}")
            try:q.screenshot(path=str(folder/f"{label}-last.png"))
            except Exception:pass
            ctx.close()
    result["pass"]=not result["failures"]
    (folder/"report.json").write_text(json.dumps(result,indent=2)+"\n")
    return result
def guided(browser,url,out):
    folder=out/"guided";folder.mkdir()
    result={"trustedActualClicks":[],"failures":[],"physicalCandidate":False,"scope":"guided slice only"}
    ctx=None
    try:
        ctx,q,s,errors,bad=open_page(browser,url+"?backend=raw&witness=1",folder,"guided",fixture=False)
        if not s["ready"] or s["error"]:raise RuntimeError(str(s))
        witness=assert_witness(s["ready"])
        result["physicalCandidate"]=witness["physicalCandidate"]
        assert witness["physicalCandidate"] is True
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
            live=q.evaluate("typeof window.__kitchenLiveSnapshot===\x27function\x27?window.__kitchenLiveSnapshot():null")
            if EXTENDED:assert live is not None,"Missing requested read-only guided state witness"
            if live is not None:
                assert live["idx"]==i+1 and live["state"]["events"]==min(i+1,8) and live["state"]["kitchen"]["serial"]==min(i+1,5)
            result["trustedActualClicks"].append({"action":label,**clicks[-1],"changedScreenPixels":r["visibleRgb"]["changed"],"liveSnapshot":live})
        if errors or bad:result["failures"].append({"errors":errors,"foreignRequests":bad})
    except Exception as e:result["failures"].append(str(e))
    finally:
        if ctx:ctx.close()
    result["pass"]=not result["failures"] and len(result["trustedActualClicks"])==len(LABELS)
    (folder/"report.json").write_text(json.dumps(result,indent=2)+"\n")
    return result
def free_pointer(browser,url,out):
    folder=out/"free";folder.mkdir()
    result={"failures":[],"trustedPointerEvents":[],"stateWitnessAvailable":False,"checks":[]}
    ctx=None
    try:
        ctx,q,state,errors,bad=open_page(browser,url+"?backend=raw&witness=1",folder,"free",fixture=False)
        assert state["ready"] and not state["error"]
        assert assert_witness(state["ready"])["physicalCandidate"] is True
        q.locator("#free").click()
        q.wait_for_function("document.querySelector('#free').textContent==='Guided replay'")
        q.evaluate("""()=>{window.__freeTestEvents=[];for(const k of ['pointermove','pointerdown','pointerup'])document.querySelector('#stage').addEventListener(k,e=>window.__freeTestEvents.push({type:k,trusted:e.isTrusted,x:e.clientX,y:e.clientY}),true)}""")
        live=bool(q.evaluate("typeof window.__kitchenLiveSnapshot==='function'"))
        result["stateWitnessAvailable"]=live
        if live:assert q.evaluate("window.__kitchenLiveSnapshot().free===true&&window.__kitchenLiveSnapshot().idx===0")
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
        result["visualAndInputPass"]=True
        if not live:result["failures"].append("Read-only live state witness unavailable; captions, screenshots and trusted input only")
    except Exception as e:result["failures"].append(str(e))
    finally:
        if ctx:ctx.close()
    result["pass"]=not result["failures"] and result.get("visualAndInputPass") is True and result["stateWitnessAvailable"]
    (folder/"report.json").write_text(json.dumps(result,indent=2)+"\n")
    return result
def run(stage,out):
    stage=stage.resolve();out=out.resolve();out.mkdir(parents=True,exist_ok=True)
    assert sha(stage/"test/world.json")==MAP and sha(stage/"test/world-depth-alpha.bin")==DEPTH
    files=["pixi-native-lifecycle.html","pixi-native-entry-lifecycle.js","pixi.vendor.mjs","raw-native-kitchen-backend.mjs"]
    files.extend(n for n in ("pixi-native-renderer.js","gpu-command-stream.js","kitchen-gpu-scene.js") if (stage/"test"/n).is_file())
    report={"source":SOURCE,"stage":STAGE,"fileSHA":{n:sha(stage/"test"/n) for n in files},
            "scope":("matched raw WebGL2 mixed sprite/vector kitchen fixture; not whole world" if EXTENDED else "initial sprite-only guided kitchen fixture; not whole world"),"extended":EXTENDED,"diagnosticOnly":True,"performanceMeasured":False,
            "physicalDeviceVerified":False,"releaseGatePass":False,"failures":[]}
    def save():(out/"summary.json").write_text(json.dumps(report,indent=2)+"\n")
    with tempfile.TemporaryDirectory() as td,sync_playwright() as pw:
        root=Path(td);shutil.copytree(stage,root/"Site"/"p2")
        server=server_for(root)
        url=f"http://127.0.0.1:{server.server_port}/Site/p2/test/pixi-native-lifecycle.html"
        browser=None
        try:
            report["httpModuleMimes"]={}
            for name in files:
                with urlopen(url.rsplit("/",1)[0]+"/"+name,timeout=5) as response:
                    report["httpModuleMimes"][name]=response.headers.get_content_type()
            assert all(report["httpModuleMimes"][name]=="text/javascript" for name in files[1:]),report["httpModuleMimes"]
            save()
            browser=pw.chromium.launch(channel="chrome",headless=False)
            ctx,q,s,err,bad=open_page(browser,url+"?fixture=1&backend=raw",out,"hardware-preflight")
            try:
                report["hardwarePreflight"]={**s,"pageErrors":err,"foreignRequests":bad}
                hardware=bool(s["ready"]) and not s["error"]
                if hardware:
                    w=assert_witness(s["ready"]);assert w["physicalCandidate"] is True
                    assert not err and not bad
                else:
                    assert HOLD_RE.search(str(s["error"])),"Not a valid hardware preflight hold"
                    assert not bad
            finally:ctx.close()
            report["hardwareCandidate"]=hardware
            report["correctnessOnly"]=not hardware
            pixi_query="?fixture=1&backend=raw" if hardware else "?fixture=1&backend=raw&correctnessOnly=1"
            report["normal"]=fixture_pair(browser,url,pixi_query,out,False);save()
            report["reduced"]=fixture_pair(browser,url,pixi_query,out,True);save()
            for k in ("normal","reduced"):
                if not report[k]["pass"]:report["failures"].append(k+" strict fixture failure")
                w=report[k].get("rawWitness",{})
                if hardware and not w.get("physicalCandidate"):report["failures"].append(k+" hardware identity changed")
                if not hardware and w.get("physicalCandidate"):report["failures"].append(k+" hardware identity inconsistent with strict preflight")
            if hardware:
                report["guided"]=guided(browser,url,out)
                if not report["guided"]["pass"]:report["failures"].append("trusted guided clicks failed")
                if EXTENDED:
                    report["free"]=free_pointer(browser,url,out)
                    if not report["free"]["pass"]:report["failures"].append("trusted free pointer checks failed")
            else:
                report["guided"]={"pass":False,"status":"HOLD: strict hardware preflight; non-fixture software mode is not permitted by this entry","trustedActualClicks":[]}
                if EXTENDED:report["free"]={"pass":False,"status":"HOLD: strict hardware preflight; non-fixture software mode is not permitted"}
            save()
        except Exception as e:report["failures"].append(f"diagnostic exception: {e}")
        finally:
            if browser:browser.close()
            server.shutdown();server.server_close()
    report["correctnessPass"]=not report["failures"] and report.get("normal",{}).get("pass") is True and report.get("reduced",{}).get("pass") is True
    report["guidedPhysicalPass"]=report["correctnessPass"] and report.get("hardwareCandidate") is True and report.get("guided",{}).get("pass") is True
    # Success on software means correctness fixture only, no guided/hardware
    # release claim, no benchmark, not permission to publish.
    save();return 0 if report["correctnessPass"] else 1
if __name__=="__main__":
    p=argparse.ArgumentParser();p.add_argument("stage",type=Path);p.add_argument("out",type=Path);p.add_argument("--extended",action="store_true")
    a=p.parse_args();configure(a.extended);raise SystemExit(run(a.stage,a.out))
