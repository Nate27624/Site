"""Scoped c75 native depth correctness only. No timing, hardware FPS, or full-world claim."""
import argparse,base64,hashlib,io,json,re,threading
from functools import partial
from http.server import ThreadingHTTPServer,SimpleHTTPRequestHandler
from pathlib import Path
from urllib.parse import urlsplit
from PIL import Image,ImageChops
from playwright.sync_api import sync_playwright

SOURCE="c75cf3221d10c9365889d8c5d1638bd71c513ec4"
MAP="2e0d8ef969e028270e086a205462d98bf7541941ad2d9bb51c793958a4786aa0"
DEPTH="86c5357a47123dcaf132b53c50d663650f62072191b44ccd94bed19064578e25"
FRAMES=[0,15,30,60,90,120,150,179]
CASES={"lounge":{"crop":[916,533,1026,659],"size":[110,126]},"crystal":{"crop":[1576,542,1714,678],"size":[138,136]}}
HOLD=re.compile(r"HOLD: (?:no live WebGL2 context|GPU identity unavailable|software or virtual renderer:|unrecognized GPU:)")
class Handler(SimpleHTTPRequestHandler):
    protocol_version="HTTP/1.1"
    extensions_map={**SimpleHTTPRequestHandler.extensions_map,".js":"text/javascript",".mjs":"text/javascript"}
    def log_message(self,*_):pass
class Server(ThreadingHTTPServer):
    request_queue_size=128
    daemon_threads=True
def sha(p):return hashlib.sha256(p.read_bytes()).hexdigest()
def dump(path,obj):path.write_text(json.dumps(obj,indent=2)+"\n",encoding="utf8")
def image(data):return Image.open(io.BytesIO(data)).convert("RGBA")
def rgbdiff(a,b):
    d=ImageChops.difference(a,b)
    return ImageChops.lighter(ImageChops.lighter(d.getchannel("R"),d.getchannel("G")),d.getchannel("B")),d.getchannel("A")
def stats(d,mask=None):
    if mask is not None:d=ImageChops.multiply(d,mask)
    h=d.histogram();return {"peak":d.getextrema()[1],"changed":sum(h[1:]),"over5":sum(h[6:]),"over5Bounds":d.point(lambda x:255 if x>5 else 0).getbbox()}
def diff(a,b,mask=None):
    assert a.size==b.size
    rgb,alpha=rgbdiff(a,b);r={"rgb":stats(rgb,mask),"alpha":stats(alpha,mask)}
    r["strictPass"]=r["rgb"]["peak"]<=5 and r["alpha"]["peak"]==0
    return r,rgb,alpha
def expected_mask(ref,size):
    x,y,w,h=ref["rect"];assert w*h==len(ref["alpha"])
    alpha=Image.new("L",size,255);part=Image.frombytes("L",(w,h),bytes(ref["alpha"]));alpha.paste(part,(x,y))
    return alpha
def effect(masked,unmasked,background,mask):
    m,u,b=map(lambda x:x.convert("RGBA"),(masked,unmasked,background))
    delta,_=rgbdiff(m,u);visible,_=rgbdiff(m,b);unmasked_visible,_=rgbdiff(u,b)
    body=ImageChops.multiply(unmasked_visible.point(lambda v:255 if v>5 else 0),mask)
    remaining=ImageChops.multiply(visible.point(lambda v:255 if v>5 else 0),body)
    return {"effect":stats(delta,mask),"unmaskedBodyPixels":body.histogram()[255],"maskedBodyPixels":remaining.histogram()[255]}
def threshold_diagnostics(canvas,raw,unmasked_canvas,unmasked_raw,alpha,body_mask,ready):
    a,b,c,d=[list(i.getdata()) for i in (canvas,raw,unmasked_canvas,unmasked_raw)]
    mv=list(alpha.getdata());bv=list(body_mask.getdata());w,h=canvas.size;rows=[]
    for i,(A,B,C,D) in enumerate(zip(a,b,c,d)):
        if not bv[i]:continue
        err=max(abs((A[k]-C[k])-(B[k]-D[k])) for k in range(3))
        x,y=i%w,i//w;sx,sy,ox,oy=ready["project"]
        rows.append((err,x,y,mv[i],[(x+.5-ox)/sx,(y+.5-oy)/sy],A,B,C,D))
    rows.sort(key=lambda z:z[0],reverse=True)
    return {"maxMaskDeltaError":rows[0][0] if rows else 0,"over5":sum(r[0]>5 for r in rows),"top":[{"deltaError":e,"xy":[x,y],"sourceMaskAlpha":m,"world":v,"canvasMasked":A,"rawMasked":B,"canvasUnmasked":C,"rawUnmasked":D} for e,x,y,m,v,A,B,C,D in rows[:12]]}
def open_page(browser,url,out,name):
    ctx=browser.new_context(viewport={"width":640,"height":480},device_scale_factor=1)
    events={"console":[],"errors":[],"failed":[],"responses":[],"foreign":[]}
    origin=urlsplit(url).netloc
    def route(rt):
        u=urlsplit(rt.request.url)
        if u.scheme in ("http","https") and u.netloc!=origin:events["foreign"].append(rt.request.url);rt.abort()
        else:rt.continue_()
    ctx.route("**/*",route);p=ctx.new_page()
    p.on("console",lambda e:events["console"].append({"type":e.type,"text":e.text[:1000]}))
    p.on("pageerror",lambda e:events["errors"].append(str(e)))
    p.on("requestfailed",lambda e:events["failed"].append({"url":e.url,"failure":e.failure}))
    p.on("response",lambda e:events["responses"].append({"url":e.url,"status":e.status,"mime":e.headers.get("content-type")}) if e.url.endswith((".js",".mjs")) or e.status>=400 else None)
    try:
        p.goto(url,wait_until="domcontentloaded");p.bring_to_front()
        p.wait_for_function("window.__depthReady||window.__depthError",timeout=30000)
        state=p.evaluate("({ready:window.__depthReady??null,error:window.__depthError??null,status:document.querySelector('#status')?.textContent})")
        dump(out/f"{name}-startup.json",{"state":state,"events":events})
        if not state["ready"]:p.screenshot(path=str(out/f"{name}-hold.png"))
        return ctx,p,state,events
    except Exception as e:
        try:
            state=p.evaluate("({ready:window.__depthReady??null,error:window.__depthError??null,status:document.querySelector('#status')?.textContent})")
            dump(out/f"{name}-startup.json",{"exception":str(e),"state":state,"events":events});p.screenshot(path=str(out/f"{name}-exception.png"))
        finally:ctx.close()
        raise
def encoded(c):return base64.b64decode(c["png"],validate=True)
def scene_pair(browser,url,case,still,software,out):
    folder=out/f'{case}-{"reduced" if still else "normal"}';folder.mkdir()
    q=f"?fixture=1&scene={case}&reduced={int(still)}&backend="
    pages=[];report={"case":case,"still":still,"softwareCorrectnessOnly":software,"samples":[],"failures":[]}
    try:
        for arm in ("canvas","raw"):
            ctx,p,s,ev=open_page(browser,url+q+arm+("&correctnessOnly=1" if arm=="raw" and software else ""),folder,arm)
            pages.append((ctx,p,s,ev));assert s["ready"] and not s["error"],(arm,s)
            ready=s["ready"];assert ready["source"]==SOURCE and ready["map"]==MAP and ready["depth"]==DEPTH and ready["backend"]==arm
            assert ready["crop"]==CASES[case]["crop"] and [ready["width"],ready["height"]]==CASES[case]["size"] and ready["performanceMeasured"] is False
            if arm=="raw":
                assert ready["witness"]["physicalCandidate"] is (not software)
                assert ready["witness"]["correctnessOnly"] is software
            report[arm+"Ready"]=ready
            startup=p.evaluate("window.__depthFixture.snapshot()")
            if arm=="raw":
                report["rawCountersBefore"]=startup["counters"]
                assert startup["counters"]["uploads"]==len(ready["keys"])
                assert startup["counters"]["depth"]["uploads"]==39 and startup["counters"]["depth"]["allocatedAlphaPixels"]==578144
                assert startup["counters"]["depth"]["avatarScratchPixels"]==65536
        size=tuple(CASES[case]["size"]);bg=[]
        for ctx,p,s,ev in pages:
            p.bring_to_front()
            c=p.evaluate("window.__depthFixture.capture('background')")
            bg.append(image(encoded(c)))
        bg_metric,_,_=diff(*bg);report["background"]=bg_metric
        for (ctx,p,s,ev),arm,im in zip(pages,("canvas","raw"),bg):im.save(folder/f"{arm}-background.png")
        for n in FRAMES:
            pair=[];screens=[];controls=[];shadows=[]
            for (ctx,p,s,ev),arm in zip(pages,("canvas","raw")):
                p.bring_to_front()
                c=p.evaluate("n=>{const f=window.__depthFixture;f.stepTo(n);return f.capture('masked')}",n)
                raw=encoded(c);(folder/f"{n:03}-{arm}-masked-raw.png").write_bytes(raw);pair.append((c,image(raw)))
                ss=p.locator("#stage").screenshot(type="png",scale="css");(folder/f"{n:03}-{arm}-screen.png").write_bytes(ss);screens.append(image(ss))
                u=p.evaluate("window.__depthFixture.capture('unmasked')");ub=encoded(u);(folder/f"{n:03}-{arm}-unmasked.png").write_bytes(ub);controls.append(image(ub))
                sh=p.evaluate("window.__depthFixture.capture('shadow-only')");sb=encoded(sh);(folder/f"{n:03}-{arm}-shadow-only.png").write_bytes(sb);shadows.append(image(sb))
            a,b=pair
            assert all(im.size==size for im in [*screens,*controls,*shadows,a[1],b[1],*bg])
            assert a[0]["reference"]==b[0]["reference"] and a[0]["state"]==b[0]["state"] and a[0]["commands"]==b[0]["commands"]
            assert all(im.getchannel("A").getextrema()==(255,255) and len(set(im.getdata()))>1 for im in [a[1],b[1],*screens])
            ref=a[0]["reference"];alpha=expected_mask(ref,size);alpha.save(folder/f"{n:03}-expected-depth-alpha.png");region=alpha.point(lambda x:255 if x<255 else 0)
            raw,rgb,al=diff(a[1],b[1]);screen,srgb,sal=diff(*screens);um,_,_=diff(*controls);localized,_,_=diff(a[1],b[1],region)
            maskEffects=[effect(pair[i][1],controls[i],shadows[i],region) for i in range(2)]
            _,_=rgbdiff(a[1],b[1]);body=ImageChops.multiply(rgbdiff(controls[0],shadows[0])[0].point(lambda v:255 if v>5 else 0),region)
            local=threshold_diagnostics(a[1],b[1],controls[0],controls[1],alpha,body,report["rawReady"])
            native=a[0]["counters"];assert native["maskedPixels"]==ref["maskedPixels"] and native["overlap"]==ref["overlap"]
            r={"frame":n,"stateEqual":True,"commandsEqual":True,"referenceEqual":True,"point":a[0]["state"]["point"],"band":a[0]["state"]["band"],"drive":a[0]["state"]["drive"],"mask":{k:v for k,v in ref.items() if k!="alpha"},"raw":raw,"compositor":screen,"background":bg_metric,"unmasked":um,"localizedMask":localized,"nativePainter":native,"effectCanvas":maskEffects[0],"effectRaw":maskEffects[1],"thresholdDiagnostic":local}
            r["strictPass"]=raw["strictPass"] and screen["strictPass"]
            if not r["strictPass"]:
                report["failures"].append(f"strict sample {n}");rgb.save(folder/f"{n:03}-raw-rgb-diff.png");srgb.save(folder/f"{n:03}-screen-rgb-diff.png")
            report["samples"].append(r);dump(folder/"report.json",report)
            for im in [a[1],b[1],*screens,*controls,*shadows]:im.close()
        counter=pages[1][1].evaluate("window.__depthFixture.snapshot().counters")
        report["rawCountersAfter"]=counter
        assert counter["uploads"]==report["rawCountersBefore"]["uploads"] and counter["depth"]["uploads"]==39
        assert counter["depth"]["groups"]>0
        report["partialFadeWitness"]=any(s["mask"]["maskedPixels"]>0 and s["effectCanvas"]["effect"]["changed"]>0 and s["effectRaw"]["effect"]["changed"]>0 and s["effectCanvas"]["maskedBodyPixels"]>0 and s["effectRaw"]["maskedBodyPixels"]>0 for s in report["samples"])
        assert report["partialFadeWitness"],"No visible partial-fade witness"
        for (ctx,p,s,ev),arm in zip(pages,("canvas","raw")):
            assert not ev["errors"] and not ev["foreign"] and not ev["failed"],(arm,ev)
            p.evaluate("window.__depthFixture.dispose()")
        report["sourceCoverageComplete"]=True
    except Exception as e:report["failures"].append(f"diagnostic exception: {e}")
    finally:
        for ctx,p,s,ev in pages:ctx.close()
    report["strictPass"]=not report["failures"] and len(report["samples"])==len(FRAMES) and report.get("sourceCoverageComplete") is True
    dump(folder/"report.json",report);return report
def run(stage,out,software_allowed):
    stage=stage.resolve();out=out.resolve();out.mkdir(parents=True,exist_ok=True)
    assert sha(stage/"test/world.json")==MAP and sha(stage/"test/world-depth-alpha.bin")==DEPTH
    report={"source":SOURCE,"map":MAP,"depth":DEPTH,"fileSHA":{n:sha(stage/"test"/n) for n in ["native-depth-witness.html","depth-witness-entry.js"]},"scope":"source authored static furniture crops, ordinary avatar/shadow; no full-world claim","performanceMeasured":False,"physicalDeviceVerified":False,"releaseGatePass":False,"failures":[]}
    server=Server(("127.0.0.1",0),partial(Handler,directory=str(stage)));threading.Thread(target=server.serve_forever,daemon=True).start()
    url=f"http://127.0.0.1:{server.server_port}/test/native-depth-witness.html"
    try:
        with sync_playwright() as pw:
            browser=pw.chromium.launch(channel="chrome",headless=False)
            try:
                ctx,p,s,ev=open_page(browser,url+"?fixture=1&scene=lounge&backend=raw&reduced=0",out,"hardware-preflight")
                try:
                    report["hardwarePreflight"]={**s,"events":ev}
                    if s["ready"]:
                        assert s["ready"]["witness"]["physicalCandidate"] is True
                        software=False
                    else:
                        assert HOLD.search(str(s["error"])),"Not a valid capability hold"
                        if not software_allowed:raise RuntimeError("HOLD: no accelerated backend; software correctness not authorized for this diagnostic")
                        software=True
                finally:ctx.close()
                report["hardwareCandidate"]=not software;report["correctnessOnly"]=software
                for case in CASES:
                    for still in (False,True):
                        key=f'{case}-{"reduced" if still else "normal"}';report[key]=scene_pair(browser,url,case,still,software,out)
                        if not report[key]["strictPass"]:report["failures"].append(key+" strict failure")
                        dump(out/"summary.json",report)
            finally:browser.close()
    except Exception as e:report["failures"].append(str(e))
    finally:server.shutdown();server.server_close()
    report["correctnessPass"]=not report["failures"] and all(report.get(f"{case}-{mode}",{}).get("strictPass") for case in CASES for mode in ("normal","reduced"))
    dump(out/"summary.json",report);return 0 if report["correctnessPass"] else 1
if __name__=="__main__":
    p=argparse.ArgumentParser();p.add_argument("stage",type=Path);p.add_argument("out",type=Path);p.add_argument("--allow-software-correctness",action="store_true");a=p.parse_args();raise SystemExit(run(a.stage,a.out,a.allow_software_correctness))
