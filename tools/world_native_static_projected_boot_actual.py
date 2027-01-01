"""One bounded actual private mobile boot comparison; software correctness only."""
import argparse,base64,collections,functools,hashlib,http.server,json,pathlib,threading,traceback,io
from urllib.parse import urlsplit
from PIL import Image,ImageChops,ImageStat
from playwright.sync_api import sync_playwright
def rgb_max_diff(a,b):
    assert a.size==b.size
    channels=ImageChops.difference(a.convert("RGBA"),b.convert("RGBA")).split()
    return ImageChops.lighter(ImageChops.lighter(channels[0],channels[1]),channels[2]),channels

def metrics(a,b):
    r,c=rgb_max_diff(a,b);hist=r.histogram();alpha=c[3]
    box=r.point(lambda x:255 if x>5 else 0).getbbox()
    peak=r.getextrema()[1];ap=alpha.getextrema()[1]
    return dict(pixels=r.width*r.height,rgbPeak=peak,rgbOver2=sum(hist[3:]),rgbOver5=sum(hist[6:]),rgbOver10=sum(hist[11:]),rgbMean=sum(ImageStat.Stat(x).mean[0] for x in c[:3])/3,alphaPeak=ap,alphaChanged=sum(alpha.histogram()[1:]),bounds=None if box is None else list(box),strictPass=peak<=5 and ap==0)
OLD_DIRECT="3230b5df53a097e52c687e64596da7d2ec586d2c6d3cd1936847caaba0893fa6"
OLD_PRODUCTION="878329fd76a8059ee16bd2944448fcf5f55121e89572dd09a7408e1729718477"
OLD_LINEAR="82f8ba7dfdfebb1216a4e27bc4028ed851ddaf2309e1bcededc6a3a31ecff35e"
OLD_FIRST={"linear":"d593a99995d0d64d30081305410dee0695496c9d6cd5b2eb17df7008d3a7cea0","projected":"723b0f30f02d5e4cfb0682da68747a3a481957d15a0d84fc1d1b1e828fec362d"}
OLD_COMMAND="8d47141441defed692c643ecb9677cd66e78cc02dac93dadb4e4180cc18b6bc3"
W,H=780,1688
class Handler(http.server.SimpleHTTPRequestHandler):
    protocol_version="HTTP/1.1"
    extensions_map={**http.server.SimpleHTTPRequestHandler.extensions_map,".js":"text/javascript",".json":"application/json",".bin":"application/octet-stream"}
    def log_message(self,*args):pass
def need(ok,m):
    if not ok:raise AssertionError(m)
def dump(p,x):p.write_text(json.dumps(x,indent=2))
def read(p):return Image.open(p).convert("RGBA")
def ps(im):return hashlib.sha256(im.tobytes()).hexdigest()
def cs(commands):return hashlib.sha256(json.dumps(commands,sort_keys=True,separators=(",",":")).encode()).hexdigest()
def save(folder,label,data):
    path=folder/(label+".png");path.write_bytes(base64.b64decode(data));im=read(path);need(im.size==(W,H),"wrong raw dimensions");return ps(im)
def snap(p):return p.evaluate("window.__NATIVE_BOOT_DIAG.snapshot()")
def counters(q):
    b=q["backend"];r=q["runtime"]
    return {"logicalUploads":b["uploads"],"uploadedPixels":b["uploadedPixels"],"atlasPixels":b["allocatedPixels"],"pages":b["pages"],"static":b.get("privateBootProjection"),"assetRegistry":r.get("assetRegistry"),"bootCount":r["bootCount"],"recoveryCount":r["recoveryCount"]}
def static_seal(q):
    b=q["backend"];p=b.get("privateBootProjection");r=q["runtime"]
    return [b["uploads"],b["uploadedPixels"],b["allocatedPixels"],b["pages"],None if p is None else [p["logicalSources"],p["attemptedWrites"],p["acceptedWrites"],p["acceptedPixels"],p["complete"],p["disposed"]],r["bootCount"],r["recoveryCount"],r.get("assetRegistry")]
def capture_full(p,folder,label,c=None):
    c=c or p.evaluate("window.__NATIVE_BOOT_DIAG.capture()")
    row={k:v for k,v in c.items() if k not in ("raw","commands")};row["commandSHA256"]=cs(c["commands"]);row["rawSHA256"]=save(folder,label+"-raw",c["raw"])
    dump(folder/(label+"-commands.json"),c["commands"]);dump(folder/(label+".json"),row)
    need(c["gpuErrorFree"],"actual GPU draw/read guard failed")
    before=snap(p);need(before["runtime"]["revision"]==c["revision"] and before["runtime"]["hitActions"]==c["hitActions"],"same full source revision before compositor")
    p.evaluate("document.querySelector('aside').style.visibility='hidden'")
    try:p.locator("canvas").screenshot(path=str(folder/(label+"-compositor.png")),scale="device")
    finally:p.evaluate("document.querySelector('aside').style.visibility=''")
    after=snap(p);need(after["runtime"]["revision"]==c["revision"] and after["runtime"]["hitActions"]==c["hitActions"],"same full source revision after compositor")
    row["compositorSHA256"]=ps(read(folder/(label+"-compositor.png")));row["compositorVsRaw"]=metrics(read(folder/(label+"-compositor.png")),read(folder/(label+"-raw.png")))
    dump(folder/(label+".json"),row);return row
def arm(browser,base,folder,mode):
    folder.mkdir();ctx=browser.new_context(viewport={"width":390,"height":844},device_scale_factor=2,reduced_motion="reduce")
    ctx.add_init_script("Date.now=()=>1700000000000;");p=ctx.new_page();err=[];failed=[];req=[]
    p.on("pageerror",lambda e:err.append(str(e)));p.on("requestfailed",lambda r:failed.append((urlsplit(r.url).path,r.failure)));p.on("request",lambda r:req.append(urlsplit(r.url).path))
    r={"mode":mode,"error":None,"frames":[]}
    try:
      p.goto(base+"&mode="+mode,wait_until="domcontentloaded");p.wait_for_function("window.__NATIVE_READY===true||typeof window.__NATIVE_ERROR==='string'",timeout=90000)
      need(p.evaluate("window.__NATIVE_READY===true"),p.evaluate("window.__NATIVE_ERROR??'private view not ready'"))
      init=snap(p);r["ready"]=init;r["runtimeRequestsAtReady"]=dict(collections.Counter(req));dump(folder/"report.json",r)
      need(init["witness"]["correctnessOnly"] is True and not init["witness"]["physicalCandidate"] and "SwiftShader" in init["witness"]["renderer"],"software-only witness")
      need(init["view"]["width"]==W and init["view"]["height"]==H and len(init["runtime"]["trace"])==51 and init["runtime"]["status"]=="ready" and init["runtime"]["submitted"]==1 and init["runtime"]["revision"]==0 and init["heldClock"]["callbacks"]==1 and init["heldClock"]["budget"]==0 and not init["heldClock"]["nativeScheduled"],"exact held first full compose")
      b=init["backend"];need(b["pages"]==2 and b["allocatedPixels"]==17777160 and b["uploads"]==54 and b["strokeBatch"]["enabled"] and b["strokeBatch"]["bufferBytes"]==13312,"identical global resource caps")
      ar=init["runtime"]["assetRegistry"];need(ar["decoded"]==54 and ar["uploaded"] and ar["bootMetrics"]["liveDecodedPixels"]==0,"same verified runtime decode ownership, no retained bitmap")
      if mode=="projected":
          q=b["privateBootProjection"];need(q["logicalSources"]==54 and q["logicalOriginals"]==45 and q["logicalProjected"]==9 and q["projectedParts"]==12 and q["acceptedWrites"]==q["attemptedWrites"]==57 and q["acceptedPixels"]==q["attemptedPixels"]==10367859 and q["acceptedBytes"]==41471436 and q["disposed"] and q["firstComposeAccepted"] and q["preUploadGuard"] and q["postUploadGuard"] and q["complete"],"exact projected boot transaction")
      else:need(b["uploadedPixels"]==16476022 and "privateBootProjection" not in b,"unchanged linear source inventory")
      # First full actual frame always retained. Stable same-state compositor
      # screenshot uses the first raw and must not cross source revision.
      first=p.evaluate("window.__NATIVE_BOOT_DIAG.first()");r["frames"].append(capture_full(p,folder,"first",first));dump(folder/"report.json",r)
      need(r["frames"][0]["commandSHA256"]==OLD_COMMAND and r["frames"][0]["rawSHA256"]==OLD_FIRST[mode],"HOLD prior actual first raw/source witness did not reproduce")
      # Real static root witness from same GPU/atlas; restore actual first
      # full scene before any interaction. Diagnostic draws separately counted.
      static=p.evaluate("window.__NATIVE_BOOT_DIAG.staticWitness()");r["static"]={k:v for k,v in static.items() if k not in ("raw","restored","commands")}
      r["static"]["commandSHA256"]=cs(static["commands"]);dump(folder/"static-commands.json",static["commands"])
      r["static"]["rawSHA256"]=save(folder,"static-raw",static["raw"]);r["static"]["restoredSHA256"]=save(folder,"static-restored",static["restored"])
      need(r["static"]["restoredSHA256"]==r["frames"][0]["rawSHA256"],"restored exact full painter output after bounded static diagnostic")
      need(static["gpuErrorFree"] and static_seal(static["before"])==static_seal(static["after"]),"static readback altered immutable source resources")
      dump(folder/"report.json",r)
      # Original HTMLImage production reference is deliberately separate from
      # native runtime startup requests. Old exact direct + production hashes.
      if mode=="linear":
          before=len(req);ref=p.evaluate("window.__NATIVE_BOOT_DIAG.referenceStatic()");r["reference"]={"directSHA256":save(folder,"reference-direct",ref["direct"]),"productionSHA256":save(folder,"reference-production",ref["production"]),"commandSHA256":cs(ref["commands"]),"cacheStats":ref["cacheStats"],"originalCopyStats":ref["originalCopyStats"],"nonRuntimeRequests":req[before:]}
          need(r["reference"]["commandSHA256"]==r["static"]["commandSHA256"],"independent reference root command mismatch")
          dump(folder/"report.json",r)
      # Trusted real source journal click, same original hit position.
      q=snap(p);v=q["view"];x=v["left"]+590.5*v["unit"];y=v["top"]+292.5*v["unit"];before=q["runtime"]["hitActions"]
      p.mouse.move(x,y);p.mouse.down();p.mouse.up();p.evaluate("window.__NATIVE_BOOT_DIAG.step(3)");p.wait_for_function("(n)=>window.__NATIVE_BOOT_DIAG.snapshot().runtime.hitActions===n",arg=before+1,timeout=8000)
      r["journal"]={"point":[x,y],"hitActionsBefore":before,"hitActionsAfter":before+1}
      r["frames"].append(capture_full(p,folder,"journal"));dump(folder/"report.json",r)
      # Real two tabs in the same actual browser context/window. No visibility
      # override. The spare tab has no app or image activity.
      cdp=browser.new_browser_cdp_session();pcdp=ctx.new_cdp_session(p);a=pcdp.send("Target.getTargetInfo")["targetInfo"];win=cdp.send("Browser.getWindowForTarget",{"targetId":a["targetId"]})["windowId"]
      spare=ctx.new_page();spare.goto("about:blank");scdp=ctx.new_cdp_session(spare);binfo=scdp.send("Target.getTargetInfo")["targetInfo"]
      need(a.get("browserContextId")==binfo.get("browserContextId") and cdp.send("Browser.getWindowForTarget",{"targetId":binfo["targetId"]})["windowId"]==win,"actual same window/context")
      cdp.send("Target.activateTarget",{"targetId":binfo["targetId"]});p.wait_for_function("document.visibilityState==='hidden'",timeout=8000,polling=100)
      p.wait_for_function("!window.__NATIVE_BOOT_DIAG.snapshot().runtime.scheduler.pending",timeout=8000,polling=100);park=snap(p);p.wait_for_timeout(150);park2=snap(p)
      need(not park["heldClock"]["nativeScheduled"] and not park["heldClock"]["pending"] and park["runtime"]["submitted"]==park2["runtime"]["submitted"] and park["runtime"]["revision"]==park2["runtime"]["revision"] and static_seal(park)==static_seal(park2),"hidden native work or source drift")
      cdp.send("Target.activateTarget",{"targetId":a["targetId"]});p.wait_for_function("document.visibilityState==='visible'",timeout=8000)
      p.evaluate("window.__NATIVE_BOOT_DIAG.step(1)")
      p.wait_for_function("(n)=>window.__NATIVE_BOOT_DIAG.snapshot().runtime.submitted>n",arg=park["runtime"]["submitted"],timeout=8000)
      ret=snap(p);need(static_seal(ret)==static_seal(park),"same-view return static source changed");spare.close()
      r["lifecycle"]={"actualSameWindow":True,"controlledFrameGate":True,"hidden":park["runtime"]["scheduler"],"hiddenSubmitted":park["runtime"]["submitted"],"hiddenSubmittedAfterWait":park2["runtime"]["submitted"],"returned":ret,"sameStaticSource":True};dump(folder/"report.json",r)
      # Actual resize is intentionally terminal, not responsive. Verify no
      # stale accepted input, no draw after source view invalidation.
      prior=snap(p);p.set_viewport_size({"width":391,"height":844});p.wait_for_function("window.__NATIVE_READY===false && typeof window.__NATIVE_ERROR==='string'",timeout=8000)
      stop=snap(p);need(stop["viewGuard"]["invalid"] and stop["heldClock"]["stopped"] and not stop["heldClock"]["nativeScheduled"] and not stop["heldClock"]["pending"] and stop["runtime"]["status"]=="disposed" and stop["backend"]["closed"] and stop["runtime"]["hitActions"]==prior["runtime"]["hitActions"],"resize failed closed")
      p.mouse.click(x,y);p.wait_for_timeout(100);end=snap(p)
      need(end["runtime"]["hitActions"]==stop["runtime"]["hitActions"] and end["runtime"]["submitted"]==stop["runtime"]["submitted"],"stale input or draw after resize")
      r["resize"]={"failedClosed":True,"sourceError":p.evaluate("window.__NATIVE_ERROR"),"after":end}
      need(not err and not failed,"browser page/request error")
      r["success"]=True
    except Exception as ex:r["error"]=str(ex);r["trace"]=traceback.format_exc();r["success"]=False
    finally:r["pageErrors"]=err;r["failedRequests"]=failed;dump(folder/"report.json",r);ctx.close()
    return r
def masked_metrics(a,b,mask):
    d,c=rgb_max_diff(a,b);h=d.histogram(mask=mask);n=sum(h);return {"pixels":n,"rgbPeak":max((i for i,v in enumerate(h) if v),default=0),"rgbOver5":sum(h[6:]),"rgbOver10":sum(h[11:]),"rgbMean":sum(ImageStat.Stat(x,mask=mask).mean[0] for x in c[:3])/3 if n else None}
def main():
    q=argparse.ArgumentParser();q.add_argument("--stage",type=pathlib.Path,required=True);q.add_argument("--out",type=pathlib.Path,required=True);a=q.parse_args();a.out.mkdir()
    server=http.server.ThreadingHTTPServer(("127.0.0.1",0),functools.partial(Handler,directory=str(a.stage)));threading.Thread(target=server.serve_forever,daemon=True).start()
    base=f"http://127.0.0.1:{server.server_port}/test/native-static-projected-boot.html?diagnostic=1&softwareCorrectness=1"
    report={"actualSoftwareOnly":True,"controlledDiagnosticClock":True,"physicalDeviceVerified":False,"performanceMeasured":False,"releaseGatePass":False,"fullWorld":False,"responsiveQualified":False,"cases":[]}
    try:
      with sync_playwright() as pw:
        # Actual visible same-window tabs; no visibility override, no
        # background-timer/rendering bypass. Software explicit correctness.
        browser=pw.chromium.launch(headless=False,args=["--use-angle=swiftshader","--enable-unsafe-swiftshader","--window-size=900,869"],ignore_default_args=["--disable-background-timer-throttling","--disable-backgrounding-occluded-windows","--disable-renderer-backgrounding"])
        report["chromium"]=browser.version
        for mode in ("linear","projected"):
          report["cases"].append(arm(browser,base,a.out/mode,mode));dump(a.out/"summary.json",report)
        browser.close()
      l,p=report["cases"];need(l["success"] and p["success"],"actual one comparator case incomplete")
      need(l["runtimeRequestsAtReady"]==p["runtimeRequestsAtReady"],"extra runtime startup requests")
      need(l["static"]["commandSHA256"]==p["static"]["commandSHA256"],"exact original static commands differ")
      need(l["reference"]["directSHA256"]==OLD_DIRECT and l["reference"]["productionSHA256"]==OLD_PRODUCTION,"HOLD exact historical original direct/production reference did not reproduce")
      for x,y in zip(l["frames"],p["frames"]):
          need(x["commandSHA256"]==y["commandSHA256"] and x["hitActions"]==y["hitActions"],"matched full source command/state witness differs")
      root=a.out/"linear";ref=read(root/"reference-production.png");li=read(root/"static-raw.png");pr=read(a.out/"projected"/"static-raw.png")
      need(all(im.getchannel("A").getextrema()==(255,255) for im in (ref,li,pr)),"actual opaque static outputs")
      report["static"]={"originalDirectVsProduction":metrics(read(root/"reference-direct.png"),ref),"oldLinearPixelSHA256":OLD_LINEAR,"newDenseLinearSHA256":ps(li),"oldLinearReproduced":ps(li)==OLD_LINEAR,"linear":metrics(ref,li),"projected":metrics(ref,pr),"regions":{}}
      for name,box in {"house":[0,600,W,1100],"skyUpper":[0,0,W,600],"belowHouse":[0,1100,W,H]}.items():
          report["static"]["regions"][name]={"linear":metrics(ref.crop(tuple(box)),li.crop(tuple(box))),"projected":metrics(ref.crop(tuple(box)),pr.crop(tuple(box)))}
      report["fullContext"]={}
      for label in ("first","journal"):
        lf=read(root/(label+"-raw.png"));pf=read(a.out/"projected"/(label+"-raw.png"))
        # Joint exact static-only pixels in actual full scene; no claims for
        # dynamic actor regions, nor selecting only candidate improvements.
        a0,_=rgb_max_diff(lf,li);b0,_=rgb_max_diff(pf,pr);mask=ImageChops.multiply(a0.point(lambda x:255 if x==0 else 0),b0.point(lambda x:255 if x==0 else 0))
        report["fullContext"][label]={"nativeFullAB":metrics(lf,pf),"nativeCompositorAB":metrics(read(root/(label+"-compositor.png")),read(a.out/"projected"/(label+"-compositor.png"))),"jointStaticAgainstOriginal":{"linear":masked_metrics(lf,ref,mask),"projected":masked_metrics(pf,ref,mask)}}
      report["diagnosticComplete"]=True;report["strictStaticProjectedPass"]=report["static"]["projected"]["strictPass"]
    except Exception as ex:report["error"]=str(ex);report["trace"]=traceback.format_exc();report["diagnosticComplete"]=False;report["strictStaticProjectedPass"]=False
    finally:server.shutdown();server.server_close();dump(a.out/"summary.json",report)
    print(json.dumps({k:v for k,v in report.items() if k!="cases"},indent=2))
    # Strict original static visual threshold unchanged. Intentional red when
    # complete evidence still differs. No physical or responsive claim.
    return 0 if report.get("diagnosticComplete") and report.get("strictStaticProjectedPass") else 1
if __name__=="__main__":raise SystemExit(main())
