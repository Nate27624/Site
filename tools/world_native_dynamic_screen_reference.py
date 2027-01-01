"""One bounded actual private mounted responsive comparison; software correctness only."""
import argparse,base64,collections,functools,hashlib,http.server,json,pathlib,threading,traceback,io
from urllib.parse import urlsplit
from PIL import Image,ImageChops,ImageStat,ImageDraw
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
def snap(p):return p.evaluate("window.__PRIVATE_DIAG.snapshot()")
def counters(q):
    b=q["backend"];r=q["runtime"]
    return {"logicalUploads":b["uploads"],"uploadedPixels":b["uploadedPixels"],"atlasPixels":b["allocatedPixels"],"pages":b["pages"],"static":b.get("privateBootProjection"),"assetRegistry":r.get("assetRegistry"),"bootCount":r["bootCount"],"recoveryCount":r["recoveryCount"]}
def static_seal(q):
    b=q["backend"];p=b.get("privateBootProjection");r=q["runtime"]
    return [b["uploads"],b["uploadedPixels"],b["allocatedPixels"],b["pages"],None if p is None else [p["logicalSources"],p["attemptedWrites"],p["acceptedWrites"],p["acceptedPixels"],p["complete"],p["disposed"]],r["bootCount"],r["recoveryCount"],r.get("assetRegistry")]
def capture_full(p,folder,label,c=None):
    c=c or p.evaluate("window.__PRIVATE_DIAG.capture()")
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

def masked_metrics(a,b,mask):
    d,c=rgb_max_diff(a,b);h=d.histogram(mask=mask);n=sum(h);ap=max((i for i,v in enumerate(c[3].histogram(mask=mask)) if v),default=0)
    peak=max((i for i,v in enumerate(h) if v),default=0)
    return {"pixels":n,"rgbPeak":peak,"rgbOver5":sum(h[6:]),"rgbOver10":sum(h[11:]),"alphaPeak":ap,"strictPass":peak<=5 and ap==0,"rgbMean":sum(ImageStat.Stat(x,mask=mask).mean[0] for x in c[:3])/3 if n else None}
def static_counts(q):
    b=q["backend"];a=b["privateResponsiveAtlas"]
    return [b["uploads"],b["allocatedPixels"],b["pages"],a["acceptedWrites"],a["acceptedPixels"]]
def check_authority(q):
    r=q["runtime"];h=q["host"]
    need(r["status"]=="ready" and not r["viewAuthority"]["blocked"] and not r["viewAuthority"]["inputLocked"],"Runtime not open")
    need(h["phase"]=="open" and h["finalFloor"]==r["viewAuthority"]["ingressBoundary"] and h["publications"]==r["viewAuthority"]["ingressEpoch"],"Actual shared publication floor disagreement")
def wait(p,expr,timeout=12000):p.wait_for_function(expr,timeout=timeout,polling=100)
def pump(p,n=12):
    q=snap(p)
    if q["heldClock"]["budget"]==0 and not q["heldClock"]["stopped"] and p.evaluate("!document.hidden"):
        p.evaluate("(n)=>window.__PRIVATE_DIAG.step(n)",n)
def settle(p,limit=12,target=None):
    for _ in range(limit):
        q=snap(p)
        if q["runtime"]["status"]=="renderer-held":raise AssertionError("HOLD "+str(q["runtime"]["failure"]))
        if q["runtime"]["status"]=="ready" and not q["runtime"]["viewAuthority"]["blocked"] and not q["runtime"]["viewAuthority"]["inputLocked"] and (target is None or q["view"]["w"]==target):
            check_authority(q);return q
        pump(p,8);p.wait_for_timeout(120)
    raise AssertionError("Responsive view not settled: "+str(snap(p)["host"]))
def point(p,key):
    q=snap(p);x,y=p.evaluate("(k)=>window.__PRIVATE_DIAG.targets()[k]",key);v=q["view"]
    return v["left"]+x*v["unit"],v["top"]+y*v["unit"]
def click_scene(p,key):
    x,y=point(p,key);p.mouse.move(x,y);pump(p,4);p.mouse.down();p.mouse.up();pump(p,5)
    return [x,y]
def draft_field(p):
    return p.locator("#compose input").nth(1)
def draft_state(p):
    f=draft_field(p)
    return f.evaluate("(el)=>({value:el.value,start:el.selectionStart,end:el.selectionEnd,focused:el.getRootNode().activeElement===el,open:el.getRootNode().querySelector('dialog').open})")
def current_report(p,r,folder,label):
    q=snap(p);r[label]=q;dump(folder/"report.json",r);return q

def historical(ev):
    ref=read(ev/"reference-production.png");old=read(ev/"static-raw.png");mask=read(ev/"mandatory-screen-exclusion.png")
    report=json.loads((ev/"report.json").read_text());cmd=json.loads((ev/"static-commands.json").read_text())
    sx,sy,dx,dy=report["ready"]["view"]["projection"]
    boxes=[(dx+min(c["quad"][::2])*sx,dy+min(c["quad"][1::2])*sy,dx+max(c["quad"][::2])*sx,dy+max(c["quad"][1::2])*sy) for c in cmd[1:]]
    dif,_=rgb_max_diff(ref,old);d=dif.load();m=mask.load();isolated=[];mixed=[]
    for y in range(H):
      for x in range(W):
        if m[x,y][0] and d[x,y]>5:
          (mixed if any(l<=x+.5<=r and t<=y+.5<=b for l,t,r,b in boxes) else isolated).append((x,y))
    need(len(isolated)==558 and len(mixed)==27,"Exact historical sky/mixed split")
    return ref,mask,cmd,isolated,mixed

def selected(a,b,positions):
    av=a.load();bv=b.load()
    h=collections.Counter(max(abs(i-j) for i,j in zip(av[x,y][:3],bv[x,y][:3])) for x,y in positions)
    alpha=max(abs(av[x,y][3]-bv[x,y][3]) for x,y in positions)
    return {"count":len(positions),"peak":max(h),"over1":sum(v for k,v in h.items() if k>1),"over5":sum(v for k,v in h.items() if k>5),"alphaPeak":alpha,"hist":dict(h),"positions":[[x,y,list(av[x,y]),list(bv[x,y])] for x,y in positions]}


def save_any(folder,label,data,size=None):
 p=folder/(label+".png");p.write_bytes(base64.b64decode(data));im=read(p)
 if size:need(im.size==size,"Reference dimensions "+label)
 return ps(im)

def premult_metrics(a,b):
    aa=a.load();bb=b.load()
    h=collections.Counter();alpha=collections.Counter()
    for y in range(a.height):
      for x in range(a.width):
       p=aa[x,y];q=bb[x,y];pa,qa=p[3],q[3]
       h[max(abs(round(p[k]*pa/255)-round(q[k]*qa/255)) for k in range(3))]+=1
       alpha[abs(pa-qa)]+=1
    return {"pixels":a.width*a.height,"premultPeak":max(h),"over1":sum(v for k,v in h.items() if k>1),"over5":sum(v for k,v in h.items() if k>5),"alphaPeak":max(alpha),"alphaChanged":sum(v for k,v in alpha.items() if k>0)}

def main():
    q=argparse.ArgumentParser();q.add_argument("--stage-package",type=pathlib.Path,required=True);q.add_argument("--out",type=pathlib.Path,required=True);a=q.parse_args();a.out.mkdir();folder=a.out
    stageRows={line.split("  ",1)[1]:line.split("  ",1)[0] for line in (a.stage_package/"stage.sha256").read_text().splitlines()}
    actualRows={f.relative_to(a.stage_package).as_posix():hashlib.sha256(f.read_bytes()).hexdigest() for f in (a.stage_package/"stage").rglob("*") if f.is_file()}
    need(len(stageRows)==100 and stageRows==actualRows,"Exact downloaded source stage")
    hist,oldMask,oldCmd,isolated,mixed=historical(a.stage_package/"historical")
    server=http.server.ThreadingHTTPServer(("127.0.0.1",0),functools.partial(Handler,directory=str(a.stage_package/"stage")));threading.Thread(target=server.serve_forever,daemon=True).start()
    base=f"http://127.0.0.1:{server.server_port}/test/native-dynamic-screen-reference.html?diagnostic=1&softwareCorrectness=1"
    r={"softwareCorrectnessOnly":True,"physicalDeviceVerified":False,"performanceMeasured":False,"fullWorld":False,"releaseGatePass":False,"firstPoseOnly":True,"errors":[]}
    dump(folder/"report.json",r)
    try:
      with sync_playwright() as pw:
       browser=pw.chromium.launch(headless=False,args=["--use-angle=swiftshader","--enable-unsafe-swiftshader","--window-size=900,869"])
       ctx=browser.new_context(viewport={"width":390,"height":844},device_scale_factor=2,reduced_motion="no-preference");ctx.add_init_script("Date.now=()=>1700000000000;")
       errors=[];foreign=[];failed=[]
       ctx.route("**/*",lambda route:route.continue_() if urlsplit(route.request.url).hostname in ("127.0.0.1","localhost") else (foreign.append(route.request.url),route.abort()))
       p=ctx.new_page();p.on("pageerror",lambda e:errors.append(str(e)));p.on("requestfailed",lambda req:failed.append([urlsplit(req.url).path,req.failure]))
       p.goto(base+"&packed=1",wait_until="domcontentloaded");wait(p,"window.__NATIVE_READY===true||typeof window.__NATIVE_ERROR==='string'",90000);need(p.evaluate("window.__NATIVE_READY===true"),p.evaluate("window.__NATIVE_ERROR??'not ready'"))
       init=r["ready"]=snap(p);check_authority(init);need(init["packed"] and init["witness"]["correctnessOnly"] and "SwiftShader" in init["witness"]["renderer"] and init["rawSkyRetired"]["rawBytes"]==0,"Exact actual packed source")
       r["first"]=capture_full(p,folder,"first",p.evaluate("window.__PRIVATE_DIAG.first()"))
       phase=p.evaluate("window.__PRIVATE_DIAG.screenPhase()");r["phase"]=phase;r["candidateDOM"]=p.evaluate("window.__PRIVATE_DIAG.domWitness()");dump(folder/"report.json",r)
       st=p.evaluate("window.__PRIVATE_DIAG.staticWitness()");after=p.evaluate("window.__PRIVATE_DIAG.screenPhase()")
       need(phase["observations"]==after["observations"] and phase["player"]==after["player"] and phase["media"]==after["media"] and phase["monitor"]==after["monitor"] and phase["commands"]==st["commands"]==oldCmd,"Same actual immutable first-phase owner snapshots and original roots")
       r["static"]={"candidateSHA256":save(folder,"static-raw",st["raw"]),"restoredSHA256":save(folder,"static-restored",st["restored"]),"mixedCommands":st["mixedCommands"],"mandatoryScreenBounds":st["mandatoryScreenBounds"],"sameObservedOwners":True};dump(folder/"report.json",r)
       need(r["static"]["restoredSHA256"]==r["first"]["rawSHA256"],"Same full frame restored")
       # Existing original literal ten-root oracle is kept intact.
       sr=p.evaluate("window.__PRIVATE_DIAG.referenceStatic()")
       need(sr["commands"]==phase["commands"],"Same exact static root order")
       r["staticReference"]={"direct":save(folder,"reference-static-direct",sr["direct"]),"production":save(folder,"reference-static-production",sr["production"])}
       need(r["staticReference"]["direct"]==OLD_DIRECT and r["staticReference"]["production"]==OLD_PRODUCTION,"Historical original literal roots preserved")
       raw=read(folder/"first-raw.png");static=read(folder/"static-raw.png");comp=read(folder/"first-compositor.png")
       mask=Image.new("L",(W,H),0);mm=ImageDraw.Draw(mask);expanded=Image.new("L",(W,H),0);ex=ImageDraw.Draw(expanded)
       for l,t,x,y in st["mandatoryScreenBounds"]:mm.rectangle((l,t,x,y),fill=255);ex.rectangle((max(0,l-2),max(0,t-2),min(W-1,x+2),min(H-1,y+2)),fill=255)
       need(ImageChops.difference(ImageChops.invert(mask),oldMask.convert("L")).getbbox() is None,"Exact original mandatory screen union")
       r["fullContextWitness"]={"fullVsMixedUnion":masked_metrics(raw,static,mask),"fullVsMixedExpanded":masked_metrics(raw,static,expanded),"rawVsCompositorUnion":masked_metrics(comp,raw,mask)}
       r["oldStaticOutside"]=masked_metrics(hist,static,ImageChops.invert(mask));dump(folder/"report.json",r)
       p.close()
       # New origin-local reference page, original patch profile only, no native runtime.
       ref=ctx.new_page();ref.on("pageerror",lambda e:errors.append(str(e)));ref.on("requestfailed",lambda req:failed.append([urlsplit(req.url).path,req.failure]))
       ref.goto(base+"&referenceOnly=1&batch=scene-v2-sharp-gpu-static-balanced",wait_until="domcontentloaded");wait(ref,"window.__REFERENCE_READY===true")
       dyn=ref.evaluate("(w)=>window.__DYNAMIC_REFERENCE.paint(w)",phase)
       r["originalSource"]={k:v for k,v in dyn.items() if k not in ("literalDirect","literalProduction","patchDirect","patchProduction","legacyFull","legacyPatches","literalFull","bitmapFull")}
       local={}
       for k in ("legacyFull","legacyPatches","literalFull","bitmapFull"):save_any(folder,k,dyn[k],(514,191));local[k]=read(folder/(k+".png"))
       r["localMonitor"]={"originalFullVsThreePatches":premult_metrics(local["legacyFull"],local["legacyPatches"]),"originalFullVsLiteralFull":premult_metrics(local["legacyFull"],local["literalFull"]),"literalHTMLImageVsIndependentBitmap":premult_metrics(local["literalFull"],local["bitmapFull"])}
       r["dynamic"]={}
       for k in ("literalDirect","literalProduction","patchDirect","patchProduction"):
        save_any(folder,k,dyn[k]["png"],(W,H));im=read(folder/(k+".png"))
        r["dynamic"][k]={"cache":dyn[k]["cache"],"whole":metrics(im,static),"screenUnion":masked_metrics(im,static,mask),"expandedUnion":masked_metrics(im,static,expanded),"expandedFullContext":masked_metrics(im,raw,expanded),"screenFullContext":masked_metrics(im,raw,mask),"outsideDeclaredScreens":masked_metrics(im,static,ImageChops.invert(mask)),"perScreen":[metrics(im.crop((l,t,x+1,y+1)),static.crop((l,t,x+1,y+1))) for l,t,x,y in st["mandatoryScreenBounds"]]}
       dump(folder/"report.json",r)
       # Closed original CSS island drawn over the exact same raw backdrop.
       raw64=base64.b64encode((folder/"first-raw.png").read_bytes()).decode()
       dom=ref.evaluate("([w,raw])=>window.__DYNAMIC_REFERENCE.dom(w,raw)",[phase,raw64]);save_any(folder,"original-dom-backdrop",dom["backdrop"],(W,H))
       ref.locator("canvas").screenshot(path=str(folder/"original-dom-compositor.png"),scale="device")
       originalDOM=read(folder/"original-dom-compositor.png");r["dom"]={"reference":dom["dom"],"candidate":r["candidateDOM"],"backdrop":metrics(raw,read(folder/"original-dom-backdrop.png")),"compositor":metrics(comp,originalDOM),"dailyCrop":metrics(comp.crop((39,989,139,1038)),originalDOM.crop((39,989,139,1038))),"withoutDOMIsNotBug":True}
       r["dom"]["sameGeometryAndStyle"]=dom["dom"]==r["candidateDOM"]
       r["pageErrors"]=errors;r["foreign"]=foreign;r["failedRequests"]=failed
       r["strictDynamicMixed"]=all(v["whole"]["strictPass"] and v["expandedUnion"]["strictPass"] and v["expandedFullContext"]["strictPass"] for v in r["dynamic"].values())
       r["strictClosedDOM"]=r["dom"]["backdrop"]["rgbPeak"]==0 and r["dom"]["compositor"]["strictPass"] and r["dom"]["sameGeometryAndStyle"]
       dump(folder/"report.json",r)
       need(not errors and not foreign and not failed,"Actual reference request/page errors")
       need(r["strictDynamicMixed"] and r["strictClosedDOM"],"Strict original screen/closed CSS context HOLD; no threshold waiver")
       ctx.close();browser.close()
    except Exception as e:
      r["errors"].append(str(e));r["trace"]=traceback.format_exc();dump(folder/"report.json",r);raise
    finally:server.shutdown()
if __name__=="__main__":main()
