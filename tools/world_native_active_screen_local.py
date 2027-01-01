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


def local_metrics(actual,straight,rects,width,height):
    need(len(actual)==len(straight)==width*height*4,"Exact local byte extent")
    h=collections.Counter();alpha=collections.Counter();opaque=0
    for l,t,w,h0 in rects:
      for y in range(t,t+h0):
       for x in range(l,l+w):
        o=(y*width+x)*4;p=straight[o:o+4];q=actual[o:o+4];a=p[3];opaque+=a==255
        h[max(abs((int(p[i])*a+127)//255-int(q[i])) for i in range(3))]+=1
        alpha[abs(int(a)-int(q[3]))]+=1
    return {"pixels":sum(h.values()),"premultPeak":max(h),"over1":sum(v for k,v in h.items() if k>1),"over5":sum(v for k,v in h.items() if k>5),"alphaPeak":max(alpha),"alphaChanged":sum(v for k,v in alpha.items() if k>0),"opaque":opaque,"strict":max(h)<=5 and max(alpha)==0}
def crop_bytes(raw,x,y,w,h):
    return b"".join(raw[((y+i)*514+x)*4:((y+i)*514+x+w)*4] for i in range(h))
def image_bytes(folder,label,raw,w,h,premult=False):
    (folder/(label+".rgba")).write_bytes(raw);v=bytearray(raw)
    if premult:
      for o in range(0,len(v),4):
       a=v[o+3]
       for i in range(3):v[o+i]=min(255,(v[o+i]*255+a//2)//a) if a else 0
    Image.frombytes("RGBA",(w,h),bytes(v)).save(folder/(label+".png"))
def local_capture(p,folder,label,kind):
    obj=p.evaluate("(k)=>window.__PRIVATE_DIAG.localActive(k)",kind);top=base64.b64decode(obj.pop("atlasTopPremult"));ref=base64.b64decode(obj.pop("referenceStraight"))
    need(len(top)==514*191*4,"Actual screen texture dimensions")
    if kind=="monitor":
      actual=top;w,h=514,191;rects=obj["details"]["regions"]
    else:
      x,y,w,h=obj["details"]["plan"]["atlas"];actual=crop_bytes(top,x,y,w,h);rects=[[0,0,w,h]]
    image_bytes(folder,label+"-actual",actual,w,h,True);image_bytes(folder,label+"-reference",ref,w,h)
    obj["actualPremultSHA256"]=hashlib.sha256(actual).hexdigest();obj["referenceStraightSHA256"]=hashlib.sha256(ref).hexdigest();obj["metrics"]=local_metrics(actual,ref,rects,w,h);dump(folder/(label+"-local.json"),obj)
    return obj
def main():
    q=argparse.ArgumentParser();q.add_argument("--stage-package",type=pathlib.Path,required=True);q.add_argument("--out",type=pathlib.Path,required=True);a=q.parse_args();a.out.mkdir();folder=a.out
    stageRows={line.split("  ",1)[1]:line.split("  ",1)[0] for line in (a.stage_package/"stage.sha256").read_text().splitlines()}
    actualRows={f.relative_to(a.stage_package).as_posix():hashlib.sha256(f.read_bytes()).hexdigest() for f in (a.stage_package/"stage").rglob("*") if f.is_file()}
    need(len(stageRows)==100 and stageRows==actualRows,"Exact downloaded source stage")
    server=http.server.ThreadingHTTPServer(("127.0.0.1",0),functools.partial(Handler,directory=str(a.stage_package/"stage")));threading.Thread(target=server.serve_forever,daemon=True).start()
    base=f"http://127.0.0.1:{server.server_port}/test/native-active-screen-local.html?diagnostic=1&softwareCorrectness=1&packed=1"
    r={"softwareCorrectnessOnly":True,"physicalDeviceVerified":False,"performanceMeasured":False,"fullWorld":False,"releaseGatePass":False,"fullOriginalContextHeld":True,"activeLegacyDOMHeld":True,"typedPropsLocalHeld":True,"errors":[]}
    dump(folder/"report.json",r)
    try:
      with sync_playwright() as pw:
       browser=pw.chromium.launch(headless=False,args=["--use-angle=swiftshader","--enable-unsafe-swiftshader","--window-size=900,869"])
       ctx=browser.new_context(viewport={"width":390,"height":844},device_scale_factor=2,reduced_motion="no-preference");ctx.add_init_script("Date.now=()=>1700000000000;")
       errors=[];foreign=[];failed=[]
       ctx.route("**/*",lambda route:route.continue_() if urlsplit(route.request.url).hostname in ("127.0.0.1","localhost") else (foreign.append(route.request.url),route.abort()))
       p=ctx.new_page();p.on("pageerror",lambda e:errors.append(str(e)));p.on("requestfailed",lambda req:failed.append([urlsplit(req.url).path,req.failure]))
       p.goto(base,wait_until="domcontentloaded");wait(p,"window.__NATIVE_READY===true||typeof window.__NATIVE_ERROR==='string'",90000);need(p.evaluate("window.__NATIVE_READY===true"),p.evaluate("window.__NATIVE_ERROR??'not ready'"))
       init=r["ready"]=snap(p);check_authority(init);need(init["packed"] and init["witness"]["correctnessOnly"] and "SwiftShader" in init["witness"]["renderer"] and init["rawSkyRetired"]["rawBytes"]==0,"Exact real packed runtime")
       state=lambda:p.evaluate("window.__PRIVATE_DIAG.activeState()")
       r["initialSource"]=state();dump(folder/"report.json",r)
       need(r["initialSource"]["clock"]["revision"]==0 and r["initialSource"]["rng"]["total"]==0 and r["initialSource"]["rng"]["pristineRestored"],"No original RNG call at construction/idle")
       before=state();pt=click_scene(p,"monitor");activated=state()
       need(activated["runtime"]["independentMonitorActions"]==before["runtime"]["independentMonitorActions"]+1 and activated["monitor"]["activation"]>=0,"Genuine trusted independent monitor action")
       p.mouse.move(2,2);pump(p,7)
       r["monitorAction"]={"point":pt,"before":before["runtime"]["independentMonitorActions"],"after":activated["runtime"]["independentMonitorActions"],"activation":activated["monitor"]["activation"],"lastInput":activated["runtime"]["inputQueueWitness"]};dump(folder/"report.json",r)
       r["monitorFull"]=capture_full(p,folder,"monitor-active")
       r["monitorLocal"]=local_capture(p,folder,"monitor-active","monitor");dump(folder/"report.json",r)
       mon=r["monitorLocal"];need(mon["before"]["runtime"]["independentMonitorActions"]==activated["runtime"]["independentMonitorActions"] and mon["details"]["pose"]["activation"]==activated["monitor"]["activation"] and mon["before"]["monitor"]["revision"]>before["monitor"]["revision"],"Exact accepted active monitor pose")
       need(mon["metrics"]["strict"],"Actual active monitor local strict HOLD; stop")
       before=state();pt=click_scene(p,"wii");clicked=state()
       r["wiiAction"]={"point":pt,"beforeHits":before["runtime"]["hitActions"],"afterHits":clicked["runtime"]["hitActions"],"beforeWake":before["player"]["wiiWake"],"afterWake":clicked["player"]["wiiWake"],"state":clicked};dump(folder/"report.json",r)
       need(clicked["player"]["wiiWake"]==before["player"]["wiiWake"]+1 and clicked["runtime"]["hitActions"]==before["runtime"]["hitActions"]+1 and clicked["player"]["wii"] is not None and clicked["media"]["state"]["power"]=="on","Genuine trusted original Wii route")
       # Advance the same real native scheduler, never force a state/time jump.
       step=lambda n:p.evaluate("(n)=>window.__PRIVATE_DIAG.step(n)",n)
       boot=None;current=clicked
       for _ in range(20):
        step(10);current=state()
        if current["media"]["state"]["revision"].startswith("boot:") and boot is None:boot=current
        if current["media"]["state"]["revision"].startswith("bowling:"):break
       r["wiiBootWitness"]=boot;r["firstBowlingWitness"]=current["rng"]["firstBowling"];dump(folder/"report.json",r)
       need(boot and current["media"]["state"]["revision"].startswith("bowling:") and current["player"]["petPose"]["wii"]["phase"]=="bowling" and current["rng"]["total"]==3,"Actual boot→bowling original source and exact RNG evidence")
       r["bowlingFull"]=capture_full(p,folder,"bowling-first")
       r["bowlingLocal"]=local_capture(p,folder,"bowling-first","crt");dump(folder/"report.json",r)
       need(r["bowlingLocal"]["metrics"]["strict"],"Actual first bowling local strict HOLD; stop")
       current=state()
       def shot_phase(q):return (q["media"]["state"]["sourceTime"]-q["player"]["wii"]["readyAt"])/4.4
       for _ in range(40):
        if shot_phase(current)>=.86:break
        step(6);current=state()
       need(.86<=shot_phase(current)<.95 and current["clock"]["revision"]-clicked["clock"]["revision"]<420,"Bounded genuine original outcome phase")
       r["outcomeFull"]=capture_full(p,folder,"bowling-outcome")
       r["outcomeLocal"]=local_capture(p,folder,"bowling-outcome","crt");dump(folder/"report.json",r)
       first=r["bowlingLocal"];out=r["outcomeLocal"];need(out["metrics"]["strict"],"Actual bowling outcome local strict HOLD; stop")
       need(out["details"]["shot"]["phase"]>=.86 and out["details"]["shot"]["shot"]==first["details"]["shot"]["shot"] and out["before"]["rng"]["total"]==3 and out["before"]["player"]["wii"]["readyAt"]==first["before"]["player"]["wii"]["readyAt"] and out["actualPremultSHA256"]!=first["actualPremultSHA256"],"Actual original sampled first shot and moving outcome")
       r["sameActualShot"]={"outcome":out["details"]["shot"]["shot"]["label"],"phase":out["details"]["shot"]["phase"],"actualCrtChanged":True,"originalRngDelegated":True,"sameStart":True}
       r["pageErrors"]=errors;r["foreign"]=foreign;r["failedRequests"]=failed;need(not errors and not foreign and not failed,"Actual browser request/page failure")
       r["localActiveQualified"]=True;dump(folder/"report.json",r);ctx.close();browser.close()
    except Exception as e:
      r["errors"].append(str(e));r["trace"]=traceback.format_exc();dump(folder/"report.json",r);raise
    finally:server.shutdown()
if __name__=="__main__":main()
