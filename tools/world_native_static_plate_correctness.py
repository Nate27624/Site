"""Actual raw-original versus immutable sparse-static GPU correctness only."""
import argparse,base64,hashlib,io,json,threading,re
from functools import partial
from pathlib import Path
from http.server import ThreadingHTTPServer,SimpleHTTPRequestHandler
from urllib.parse import urlsplit
from PIL import Image,ImageChops,ImageDraw
from playwright.sync_api import sync_playwright
SOURCE="c75cf3221d10c9365889d8c5d1638bd71c513ec4"
MAP="2e0d8ef969e028270e086a205462d98bf7541941ad2d9bb51c793958a4786aa0"
MANIFEST="b72802d8dfc22c559c1b30b19929b0fd675263dfab7c7b557cb56252da309421"
PINS={"static-plates-0.webp":"4039e29593aadc2ecd7fcbf56b5f8d2211c44a7cf936369920139ffdefc96ea3","static-plates-vbo.bin":"bdc997c2aed04dfc2dbb6496ad31779b07539c945ca9f9d039c71a3611c8a3e7","static-plates.json":MANIFEST}
VIEWS={"desktop":(1920,1080,1),"mobile":(390,844,2)}
HOLD=re.compile(r"HOLD: (?:no live WebGL2 context|GPU identity unavailable|software or virtual renderer:|unrecognized GPU:)")
class Handler(SimpleHTTPRequestHandler):
    protocol_version="HTTP/1.1"
    extensions_map={**SimpleHTTPRequestHandler.extensions_map,".js":"text/javascript",".mjs":"text/javascript",".webp":"image/webp"}
    def log_message(self,*_):pass
class Server(ThreadingHTTPServer):
    request_queue_size=128
    daemon_threads=True
def sha(p):return hashlib.sha256(p.read_bytes()).hexdigest()
def dump(p,x):p.write_text(json.dumps(x,indent=2)+"\n",encoding="utf8")
def image(b):return Image.open(io.BytesIO(b)).convert("RGBA")
def rgbdiff(a,b):
    d=ImageChops.difference(a,b);return ImageChops.lighter(ImageChops.lighter(d.getchannel("R"),d.getchannel("G")),d.getchannel("B")),d.getchannel("A")
def metric(img,mask=None):
    z=ImageChops.multiply(img,mask) if mask is not None else img
    h=z.histogram();return {"peak":z.getextrema()[1],"changed":sum(h[1:]),"over2":sum(h[3:]),"over2Bounds":z.point(lambda v:255 if v>2 else 0).getbbox()}
def compare(a,b,seams):
    assert a.size==b.size==seams.size
    rgb,alpha=rgbdiff(a,b);r={"rgb":metric(rgb),"alpha":metric(alpha),"nearTileEdges":metric(rgb,seams),"outsideTileEdges":metric(rgb,ImageChops.invert(seams)),"edgePixels":seams.histogram()[255]}
    r["strictPass"]=r["rgb"]["peak"]<=2 and r["alpha"]["peak"]==0
    return r,rgb,alpha
def projected_seams(manifest,project,size):
    # Conservative 2-pixel projected bands around every sparse tile edge,
    # including outer transparent support edges; nonedge metric independent.
    sx,sy,ox,oy=project;im=Image.new("L",size,0);d=ImageDraw.Draw(im)
    for tile in manifest["tiles"]:
        p=manifest["plates"][tile["plate"]];rx,ry,rw,rh=p["worldRect"];W,H=p["size"];l,t,r,b=tile["core"]
        X0=(rx+l*rw/W)*sx+ox;X1=(rx+r*rw/W)*sx+ox;Y0=(ry+t*rh/H)*sy+oy;Y1=(ry+b*rh/H)*sy+oy
        d.line([(X0,Y0),(X1,Y0),(X1,Y1),(X0,Y1),(X0,Y0)],fill=255,width=5)
    return im
def open_page(browser,url,out,name,view):
    w,h,dpr=VIEWS[view];ctx=browser.new_context(viewport={"width":w,"height":h},device_scale_factor=dpr)
    events={"errors":[],"console":[],"failed":[],"foreign":[],"responses":[]};origin=urlsplit(url).netloc
    def route(r):
        u=urlsplit(r.request.url)
        if u.scheme in ("http","https") and u.netloc!=origin:events["foreign"].append(r.request.url);r.abort()
        else:r.continue_()
    ctx.route("**/*",route);p=ctx.new_page();p.on("pageerror",lambda e:events["errors"].append(str(e)));p.on("console",lambda e:events["console"].append({"type":e.type,"text":e.text[:1000]}));p.on("requestfailed",lambda e:events["failed"].append({"url":e.url,"failure":e.failure}))
    p.on("response",lambda e:events["responses"].append({"url":e.url,"status":e.status,"mime":e.headers.get("content-type")}) if e.url.endswith((".js",".mjs")) or e.status>=400 else None)
    try:
        p.goto(url,wait_until="domcontentloaded");p.bring_to_front();p.wait_for_function("window.__staticReady||window.__staticError",timeout=60000)
        s=p.evaluate("({ready:window.__staticReady??null,error:window.__staticError??null,status:document.querySelector('#status')?.textContent})");dump(out/f"{name}-startup.json",{"state":s,"events":events})
        if not s["ready"]:p.screenshot(path=str(out/f"{name}-hold.png"))
        return ctx,p,s,events
    except Exception as e:
        try:dump(out/f"{name}-startup.json",{"exception":str(e),"events":events});p.screenshot(path=str(out/f"{name}-exception.png"))
        finally:ctx.close()
        raise
def decode_case(browser,url,out):
    ctx,p,s,ev=open_page(browser,url+"?fixture=1&view=desktop&mode=decode",out,"decode","desktop")
    try:
        assert s["ready"] and not s["error"],s
        r=s["ready"];assert r["source"]==SOURCE and r["map"]==MAP and r["manifest"]==MANIFEST
        assert not ev["errors"] and not ev["failed"] and not ev["foreign"],ev
        return r["report"]
    finally:ctx.close()
def view_case(browser,url,manifest,out,view,software):
    folder=out/view;folder.mkdir();pages=[];report={"view":view,"softwareCorrectnessOnly":software,"failures":[]}
    try:
        for mode in ("original","sparse"):
            ctx,p,s,ev=open_page(browser,url+f"?fixture=1&view={view}&mode={mode}"+("&correctnessOnly=1" if software else ""),folder,mode,view)
            pages.append((ctx,p,s,ev));assert s["ready"] and not s["error"],s
            r=s["ready"];assert r["source"]==SOURCE and r["map"]==MAP and r["manifest"]==MANIFEST and r["mode"]==mode and r["plateOrder"]==manifest["plateOrder"]
            assert r["witness"]["physicalCandidate"] is (not software) and r["witness"]["correctnessOnly"] is software and r["performanceMeasured"] is False
            report[mode+"Ready"]=r
        a,b=report["originalReady"],report["sparseReady"];assert a["project"]==b["project"] and a["backing"]==b["backing"] and a["css"]==b["css"] and a["dpr"]==b["dpr"]
        size=tuple(a["backing"]);seams=projected_seams(manifest,a["project"],size);seams.save(folder/"projected-tile-edges.png")
        images=[];screens=[]
        for (ctx,p,s,ev),mode in zip(pages,("original","sparse")):
            p.bring_to_front();c=p.evaluate("window.__staticFixture.capture()");png=base64.b64decode(c["png"],validate=True);(folder/f"{mode}-raw.png").write_bytes(png);images.append(image(png))
            sc=p.locator("#stage").screenshot(type="png",scale="device");(folder/f"{mode}-compositor.png").write_bytes(sc);screens.append(image(sc))
            # Repeat identical view correctness capture; validate no geometry
            # or image upload churn in the sparse program. No timing.
            again=p.evaluate("window.__staticFixture.capture()");assert encoded(again)==png,"Same static frame changed"
            report[mode+"CountersAfter"]=again["counters"]
            assert again["counters"]["uploads"]==s["ready"]["counters"]["uploads"]
            if mode=="sparse":
                assert again["counters"]["uploads"]==1 and again["counters"]["vertexUploads"]==1 and again["counters"]["vertexBytes"]==13920 and again["counters"]["allocatedPixels"]==3773025
                assert again["counters"]["draws"]==27 # 3 draws of each of nine plate spans
            else:assert again["counters"]["uploads"]==9
            assert not ev["errors"] and not ev["failed"] and not ev["foreign"],ev
        assert all(im.size==size and im.getchannel("A").getextrema()==(255,255) and len(set(im.getdata()))>1 for im in images+screens)
        raw,dr,da=compare(*images,seams);compositor,sr,sa=compare(*screens,seams)
        for im,n in [(dr,"raw-rgb-diff"),(da,"raw-alpha-diff"),(sr,"screen-rgb-diff"),(sa,"screen-alpha-diff")]:im.save(folder/(n+".png"))
        report.update({"raw":raw,"compositor":compositor,"scopeCoverageComplete":True,"strictPass":raw["strictPass"] and compositor["strictPass"]})
        if not report["strictPass"]:report["failures"].append("strict incremental RGB/alpha gate")
        for ctx,p,s,ev in pages:p.evaluate("window.__staticFixture.dispose()")
    except Exception as e:report["failures"].append(f"diagnostic exception: {e}")
    finally:
        for ctx,p,s,ev in pages:ctx.close()
    report["strictPass"]=not report["failures"] and report.get("scopeCoverageComplete") is True
    dump(folder/"report.json",report);return report
def encoded(c):return base64.b64decode(c["png"],validate=True)
def run(stage,out,allow_software):
    stage=stage.resolve();out=out.resolve();out.mkdir(parents=True,exist_ok=True)
    assert sha(stage/"test/world.json")==MAP
    for n,h in PINS.items():assert sha(stage/"test/static-plates"/n)==h,n
    manifest=json.loads((stage/"test/static-plates/static-plates.json").read_text())
    for p in manifest["plates"].values():assert sha(stage/"test"/p["file"])==p["sourceSHA256"]
    report={"source":SOURCE,"map":MAP,"manifest":MANIFEST,"fileSHA":{n:sha(stage/"test"/n) for n in ("static-plate-witness.html","static-plate-witness.js")},"scope":"all nine static source layers in painter order over original clear color; no actors/sky/full world","performanceMeasured":False,"physicalDeviceVerified":False,"releaseGatePass":False,"failures":[]}
    server=Server(("127.0.0.1",0),partial(Handler,directory=str(stage)));threading.Thread(target=server.serve_forever,daemon=True).start();url=f"http://127.0.0.1:{server.server_port}/test/static-plate-witness.html"
    try:
        with sync_playwright() as pw:
            browser=pw.chromium.launch(channel="chrome",headless=False)
            try:
                report["browserDecode"]=decode_case(browser,url,out)
                if not report["browserDecode"]["strictPass"]:report["failures"].append("browser source decode strict gate")
                dump(out/"summary.json",report)
                ctx,p,s,ev=open_page(browser,url+"?fixture=1&view=desktop&mode=original",out,"hardware-preflight","desktop")
                try:
                    report["hardwarePreflight"]={**s,"events":ev}
                    if s["ready"]:assert s["ready"]["witness"]["physicalCandidate"] is True;software=False
                    else:
                        assert HOLD.search(str(s["error"])),"Not capability hold"
                        if not allow_software:raise RuntimeError("HOLD: no accelerated backend")
                        software=True
                finally:ctx.close()
                report["hardwareCandidate"]=not software;report["correctnessOnly"]=software
                for view in VIEWS:
                    report[view]=view_case(browser,url,manifest,out,view,software)
                    if not report[view]["strictPass"]:report["failures"].append(view+" strict failure")
                    dump(out/"summary.json",report)
            finally:browser.close()
    except Exception as e:report["failures"].append(str(e))
    finally:server.shutdown();server.server_close()
    report["correctnessPass"]=not report["failures"] and report.get("browserDecode",{}).get("strictPass") is True and all(report.get(v,{}).get("strictPass") for v in VIEWS)
    dump(out/"summary.json",report);return 0 if report["correctnessPass"] else 1
if __name__=="__main__":
    p=argparse.ArgumentParser();p.add_argument("stage",type=Path);p.add_argument("out",type=Path);p.add_argument("--allow-software-correctness",action="store_true");a=p.parse_args();raise SystemExit(run(a.stage,a.out,a.allow_software_correctness))
