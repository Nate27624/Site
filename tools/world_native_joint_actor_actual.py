"""One exact selected source A/B in real SwiftShader. No physical timing or release claim."""
import argparse,base64,functools,hashlib,http.server,json,pathlib,threading,traceback,io
from PIL import Image,ImageChops,ImageDraw
from playwright.sync_api import sync_playwright

def need(ok,m):
    if not ok: raise AssertionError(m)
def dump(p,v):p.write_text(json.dumps(v,indent=2),encoding="utf-8")
def sha(b):return hashlib.sha256(b).hexdigest()
def img(p):return Image.open(p).convert("RGBA")
def metrics(a,b,mask=None):
    need(a.size==b.size,"actual image dimensions differ")
    c=ImageChops.difference(a,b).split()
    d=ImageChops.lighter(ImageChops.lighter(c[0],c[1]),c[2])
    h=d.histogram(mask=mask);ah=c[3].histogram(mask=mask)
    return {"pixels":sum(h),"rgbPeak":max((i for i,v in enumerate(h) if v),default=0),"rgbChanged":sum(h[1:]),"alphaPeak":max((i for i,v in enumerate(ah) if v),default=0),"alphaChanged":sum(ah[1:])}
class Handler(http.server.SimpleHTTPRequestHandler):
    protocol_version="HTTP/1.1"
    extensions_map={**http.server.SimpleHTTPRequestHandler.extensions_map,".js":"text/javascript",".json":"application/json",".bin":"application/octet-stream"}
    def log_message(self,*args):pass
def snapshot(p):return p.evaluate("window.__PRIVATE_DIAG.snapshot()")
def authority(q):
    rt=q["runtime"];h=q["host"];b=q["backend"]
    need(rt["status"]=="ready" and not rt["viewAuthority"]["blocked"] and not rt["viewAuthority"]["inputLocked"],"Actual runtime not ready: "+str(rt["failure"]))
    need(h["phase"]=="open" and h["finalFloor"]==rt["viewAuthority"]["ingressBoundary"] and h["publications"]==rt["viewAuthority"]["ingressEpoch"],"Original host floor disagreement")
    need(b["uploads"]==55 and b["pages"]==2 and b["allocatedPixels"]==17777160 and b["persistentScreens"]["textureCount"]==1 and b["typedGestures"]["targetCount"]<=2,"Exact actor and atlas inventory")
    need(rt["submitted"]==b["frames"],"Backend acceptance/runtime submission count mismatch")
    if q["joint"]:
        a=b["sharedActorTransaction"];s=b["persistentScreens"]
        need(a["frames"]==b["frames"] and b["typedGestures"]["frames"]==b["frames"] and b["canonicalSourceOnly"]["jointActorCommit"],"Joint source acceptance mismatch")
        need(s["guards"]==a["dirtyBatches"]+a["fullGuards"],"Shared dirty/static final guard count")
    need(q["witness"]["correctnessOnly"] and "swiftshader" in q["witness"]["renderer"].lower(),"Not actual SwiftShader correctness")
def step(p,n):p.evaluate("(n)=>window.__PRIVATE_DIAG.step(n)",n)
def until(p,condition,label,limit=25):
    for _ in range(limit):
        q=snapshot(p);authority(q)
        if condition(q): return q
        step(p,4)
    raise AssertionError("Missing actual original "+label+": "+str(snapshot(p)["pose"]))
def point(p,key):
    q=snapshot(p);x,y=p.evaluate("(k)=>window.__PRIVATE_DIAG.targets()[k]",key);v=q["view"]
    return v["left"]+x*v["unit"],v["top"]+y*v["unit"]
def move(p,key):
    p.mouse.move(*point(p,key));step(p,4)
def click(p,key):
    move(p,key);p.mouse.down();p.mouse.up();step(p,5)
def capture(p,folder,label):
    c=p.evaluate("window.__PRIVATE_DIAG.capture()");q=snapshot(p);authority(q)
    need(c["revision"]==q["runtime"]["revision"] and c["hitActions"]==q["runtime"]["hitActions"] and c["gpuErrorFree"],"Source capture not exact accepted frame")
    commands=c.pop("commands");dump(folder/(label+"-commands.json"),commands)
    raw=base64.b64decode(c.pop("raw"));(folder/(label+"-raw.png")).write_bytes(raw)
    need(img(folder/(label+"-raw.png")).size==(c["width"],c["height"]),"Raw drawing buffer size")
    tx=[]
    for i,t in enumerate(c.pop("textures")):
        bs=base64.b64decode(t.pop("raw"));need(len(bs)==t["w"]*t["h"]*4,"Raw texture length")
        name=label+"-texture-"+str(i)+".rgba";(folder/name).write_bytes(bs)
        t.update(file=name,sha=sha(bs),alphaOpaque=sum(x==255 for x in bs[3::4]),alphaPartial=sum(0<x<255 for x in bs[3::4]),alphaZero=sum(x==0 for x in bs[3::4]));tx.append(t)
    need(len(tx)==q["backend"]["typedGestures"]["targetCount"]+1,"Forensic actor target count")
    need(len(c["props"])==q["backend"]["typedGestures"]["targetCount"],"Typed actual draw support count")
    p.evaluate("document.querySelector('aside').style.visibility='hidden'")
    try:p.locator("canvas").screenshot(path=str(folder/(label+"-compositor.png")),scale="device",timeout=30000)
    finally:p.evaluate("document.querySelector('aside').style.visibility=''")
    after=snapshot(p);need(after["runtime"]["revision"]==c["revision"] and after["runtime"]["hitActions"]==c["hitActions"],"Compositor changed source phase")
    c.update(textureRows=tx,rawSHA=sha(img(folder/(label+"-raw.png")).tobytes()),compositorSHA=sha(img(folder/(label+"-compositor.png")).tobytes()),state=q)
    dump(folder/(label+".json"),c);return c
def compare(a,b,folderA,folderB,label):
    need(a["revision"]==b["revision"] and a["hitActions"]==b["hitActions"] and a["pose"]==b["pose"] and a["projection"]==b["projection"] and a["contextMasks"]==b["contextMasks"] and a["props"]==b["props"],"Unmatched actual source pose/projection "+label)
    ca=json.loads((folderA/(label+"-commands.json")).read_text());cb=json.loads((folderB/(label+"-commands.json")).read_text())
    need(ca==cb,"Actual complete ordered source stream differs "+label)
    ar=img(folderA/(label+"-raw.png"));br=img(folderB/(label+"-raw.png"))
    mask=Image.new("L",ar.size);draw=ImageDraw.Draw(mask)
    for l,t,r,bottom in a["contextMasks"]:
        if l<r and t<bottom:draw.rectangle([l,t,r-1,bottom-1],fill=255)
    full=metrics(ar,br);context=metrics(ar,br,mask);outside=metrics(ar,br,ImageChops.invert(mask))
    compositor=metrics(img(folderA/(label+"-compositor.png")),img(folderB/(label+"-compositor.png")))
    textures=[]
    aa=a["textureRows"];bb=b["textureRows"];need(len(aa)==len(bb),"Actor texture count differs "+label)
    for x,y in zip(aa,bb):
        need([x[k] for k in ("kind","w","h","uploads")]==[y[k] for k in ("kind","w","h","uploads")],"Actor texture shape/upload count differs "+label)
        # Raw bottom-up premultiplied RGBA, no Canvas color roundtrip.
        ia=Image.frombytes("RGBA",(x["w"],x["h"]),(folderA/x["file"]).read_bytes());ib=Image.frombytes("RGBA",(y["w"],y["h"]),(folderB/y["file"]).read_bytes())
        alpha=ia.getchannel("A");opaque=alpha.point(lambda v:255 if v==255 else 0);partial=alpha.point(lambda v:255 if 0<v<255 else 0)
        textures.append({"kind":x["kind"],"size":[x["w"],x["h"]],"full":metrics(ia,ib),"opaque":metrics(ia,ib,opaque),"partialAlpha":metrics(ia,ib,partial)})
    row={"sourceOrderedExact":True,"revision":a["revision"],"contextMasks":a["contextMasks"],"raw":full,"context":context,"outsideContext":outside,"compositor":compositor,"textures":textures}
    row["pass"]=all(q["rgbChanged"]==q["alphaChanged"]==0 for q in [full,context,outside,compositor,*[t["full"] for t in textures]])
    return row
def main():
    ap=argparse.ArgumentParser();ap.add_argument("--stage",type=pathlib.Path,required=True);ap.add_argument("--out",type=pathlib.Path,required=True);a=ap.parse_args();a.out.mkdir()
    report={"sourceStage":str(a.stage.name),"fullOriginalQualified":False,"physicalDeviceVerified":False,"performanceMeasured":False,"softwareCorrectnessOnly":True,"passed":False,"arms":{},"comparisons":{},"errors":[]}
    def save():dump(a.out/"report.json",report)
    server=http.server.ThreadingHTTPServer(("127.0.0.1",0),functools.partial(Handler,directory=str(a.stage.resolve())))
    threading.Thread(target=server.serve_forever,daemon=True).start();origin=f"http://127.0.0.1:{server.server_port}"
    captures={}
    try:
      with sync_playwright() as pw:
        browser=pw.chromium.launch(headless=False,args=["--use-angle=swiftshader","--enable-unsafe-swiftshader","--window-size=1380,1024"],ignore_default_args=["--disable-background-timer-throttling","--disable-backgrounding-occluded-windows","--disable-renderer-backgrounding"])
        for arm in ("baseline","joint"):
          folder=a.out/arm;folder.mkdir();rows={};captures[arm]=rows;report["arms"][arm]={"captures":[],"errors":[],"requests":[]};rec=report["arms"][arm]
          ctx=browser.new_context(viewport={"width":390,"height":844},device_scale_factor=2,reduced_motion="no-preference");p=ctx.new_page()
          ctx.add_init_script("if(location.protocol==='http:')localStorage.setItem('personalRealm.loungeTvPower','off')")
          p.on("pageerror",lambda e:rec["errors"].append(str(e)))
          p.on("request",lambda r:rec["requests"].append(r.url) if not r.url.startswith(origin) and not r.url.startswith("data:") and not r.url.startswith("blob:") else None)
          p.goto(origin+"/test/"+arm+".html?diagnostic=1&softwareCorrectness=1&arm="+arm,wait_until="domcontentloaded")
          p.wait_for_function("window.__NATIVE_READY===true || typeof window.__NATIVE_ERROR==='string'",timeout=45000,polling=100)
          need(p.evaluate("window.__NATIVE_READY===true"),"Actual startup HOLD "+str(p.evaluate("window.__NATIVE_ERROR")))
          q=snapshot(p);authority(q);need(q["joint"]==(arm=="joint") and q["view"]["width"]==780 and q["view"]["height"]==1688,"Wrong actual compact arm")
          rec["initial"]=q
          def cap(label):
              rows[label]=capture(p,folder,label);rec["captures"].append(label);save()
          move(p,"cat-leave");cap("compact-idle")
          click(p,"monitor");need(snapshot(p)["runtime"]["independentMonitorActions"]==1,"Actual trusted monitor action")
          cap("compact-monitor")
          click(p,"mug-left");until(p,lambda q:q["pose"]["sipPose"] and q["backend"]["typedGestures"]["targetCount"]==2,"mug")
          cap("compact-mug")
          move(p,"mug-leave");until(p,lambda q:q["pose"]["sipPose"] is None and q["backend"]["typedGestures"]["targetCount"]==0,"mug leave",40)
          click(p,"cat");until(p,lambda q:q["pose"]["catLayer"] and q["backend"]["typedGestures"]["targetCount"]==2,"cat pet",40)
          cap("compact-cat")
          move(p,"cat-leave");until(p,lambda q:q["pose"]["petPose"] is None and q["backend"]["typedGestures"]["targetCount"]==0,"cat leave",40)
          click(p,"wii");until(p,lambda q:q["pose"]["petPose"] and q["pose"]["petPose"].get("wii") and q["backend"]["typedGestures"]["targetCount"]==1,"Wii props",40)
          cap("compact-wii")
          pre=snapshot(p);p.set_viewport_size({"width":1200,"height":860})
          p.wait_for_function("(()=>{const q=window.__PRIVATE_DIAG.snapshot();return q.runtime.status==='renderer-held'||(q.runtime.status==='ready'&&q.view.w===1200&&!q.runtime.viewAuthority.blocked&&!q.runtime.viewAuthority.inputLocked)})()",timeout=30000,polling=100)
          after=snapshot(p);authority(after);need(after["view"]["w"]==1200 and after["host"]["publications"]==pre["host"]["publications"]+1 and after["backend"]["privateResponsiveAtlas"]["presentations"]==pre["backend"]["privateResponsiveAtlas"]["presentations"]+1,"One guarded actual resize")
          rec["resize"]={"before":pre,"after":after};save()
          until(p,lambda q:q["pose"]["petPose"] and q["pose"]["petPose"].get("wii",{}).get("phase")=="bowling" and q["backend"]["typedGestures"]["targetCount"]==1,"desktop Wii bowling",40)
          cap("desktop-wii")
          rec["final"]=snapshot(p);need(not rec["errors"] and not rec["requests"] and not rec["final"]["errors"],"Browser error/foreign request");ctx.close();save()
        browser.close()
      need(list(captures["baseline"])==list(captures["joint"]),"Incomplete matched captures")
      for label in captures["baseline"]:
          report["comparisons"][label]=compare(captures["baseline"][label],captures["joint"][label],a.out/"baseline",a.out/"joint",label);save()
      need(all(v["pass"] for v in report["comparisons"].values()),"Strict actual raw/compositor/actor texture parity RED")
      report["passed"]=True
    except Exception as exc:report["errors"].append(repr(exc));(a.out/"exception.txt").write_text(traceback.format_exc(),encoding="utf-8")
    finally:server.shutdown();server.server_close();save();print(json.dumps({"passed":report["passed"],"errors":report["errors"],"captures":{a:x["captures"] for a,x in report["arms"].items()},"comparisons":report["comparisons"]}),flush=True)
    return 0 if report["passed"] else 1
if __name__=="__main__":raise SystemExit(main())
