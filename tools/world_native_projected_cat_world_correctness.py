"""Actual shared projected cat source interaction, real browser pointer and RAF."""
import argparse,base64,functools,http.server,io,json,pathlib,re,threading
from PIL import Image,ImageChops
from playwright.sync_api import sync_playwright
HOLD=re.compile(r"HOLD: (?:no live WebGL2 context|GPU identity unavailable|software or virtual renderer:|unrecognized GPU:)")
VIEWS={"desktop":(1920,1080,1),"mobile":(390,844,2)}
class Handler(http.server.SimpleHTTPRequestHandler):
    extensions_map={**http.server.SimpleHTTPRequestHandler.extensions_map,".js":"text/javascript",".json":"application/json",".bin":"application/octet-stream"}
    def log_message(self,*args):pass
def need(ok,msg):
    if not ok:raise AssertionError(msg)
def dump(path,x):path.write_text(json.dumps(x,indent=2))
def image(data):return Image.open(io.BytesIO(base64.b64decode(data.split(",",1)[1]))).convert("RGBA")
def metrics(a,b):
    need(a.size==b.size,"Actual source/compositor size mismatch")
    d=ImageChops.difference(a,b);r,g,bl,alpha=d.split();rgb=ImageChops.lighter(ImageChops.lighter(r,g),bl);h=rgb.histogram();ah=alpha.histogram()
    return {"peak":max(i for i,n in enumerate(h) if n),"over5":sum(h[6:]),"changed":sum(h[1:]),"alphaPeak":max(i for i,n in enumerate(ah) if n),"alphaChanged":sum(ah[1:]),"strict":sum(h[6:])==0 and sum(ah[1:])==0}
def state(p):return p.evaluate("window.__MULTI.evidence()")
def wait(p,js,timeout=12000):p.wait_for_function("()=>{if(window.__MULTI_ERROR)throw Error(window.__MULTI_ERROR);const e=window.__MULTI.evidence(),s=e.rooms['player-room'].state,g=e.backend.projectedTargets;return "+js+"}",timeout=timeout)
def position(e,key):
    x,y=e["targets"][key];v=e["view"];return [v["left"]+x*v["unit"],v["top"]+y*v["unit"]]
def capture(p,folder,name,full=False):
    c=p.evaluate("window.__MULTI.capture()");e=c["evidence"];a,b=image(c["raw"]),image(c["reference"]);d=metrics(a,b)
    p.evaluate("document.querySelector('aside').style.visibility='hidden'")
    try:z=Image.open(io.BytesIO(p.locator("canvas").screenshot(scale="device"))).convert("RGBA")
    finally:p.evaluate("document.querySelector('aside').style.visibility=''")
    # Real RAF can advance between raw and actual compositor capture. Retain
    # observed actual screenshot separately, never relabel as same-state proof.
    screen=metrics(z,b);sx,sy,ox,oy=e["view"]["projection"];box=(max(0,int(290*sx+ox)),max(0,int(300*sy+oy)),min(a.width,int(705*sx+ox+1)),min(a.height,int(505*sy+oy+1)))
    for im,suf in [(a,"native"),(b,"original"),(z,"compositor")]:im.crop(box).save(folder/(name+"-"+suf+".png"))
    ImageChops.difference(a.crop(box),b.crop(box)).convert("RGB").save(folder/(name+"-diff.png"))
    if full:a.save(folder/(name+"-full-native.png"));b.save(folder/(name+"-full-original.png"))
    v=e["rooms"]["player-room"];s=v["state"];cmds=v["slots"]["effect:cat"]["commands"];order=[q.get("key",q.get("shape")) for q in cmds];keys=[q["key"] for q in cmds if q.get("kind")=="projected-authored-target"];g=e["backend"]["projectedTargets"]
    need(s["riders"]<=1 and s.get("locatorPasses",0)<=1,"Duplicate primary body or locator")
    if s.get("locatorPasses",0):need(s["ordinary"] and not s["depthActive"] and s["riders"]==1,"Original locator only ordinary/no static mask")
    if s.get("petPose") and s["petPose"]["kind"]=="petting" and s.get("hand") and s["hand"]["reach"]>0:
        need(keys==["cat-pet-arm","cat-pet-glove-heart"] and s["riders"]==1,"Two projected authored passes/one primary body")
        i,j,k,l=order.index(keys[0]),order.index(keys[1]),order.index("cat"),order.index("playerCompact");need(l<i<j and (i<k<j if s["petPose"]["side"]=="right" else k<l<i),"Original left/right cat source order")
    after=state(p);same=e["runtime"]["revision"]==after["runtime"]["revision"]
    row={"name":name,"raw":d,"contextRoi":metrics(a.crop(box),b.crop(box)),"compositorObservation":screen,"compositorSameSourceRevision":same,"sourceClock":v["clock"],"source":{"pose":s.get("petPose"),"hand":s.get("hand"),"ordinary":s["ordinary"],"primaryRiders":s["riders"],"locatorPasses":s.get("locatorPasses",0),"slotOrder":order,"projectedCommands":keys,"owner":g},"runtime":{k:e["runtime"][k] for k in ["revision","hitActions","queuedInput","rejectedInput"]}}
    dump(folder/(name+"-evidence.json"),row);return row
def prepared(browser,url,view,reduced,software):
    w,h,dpr=VIEWS[view];ctx=browser.new_context(viewport={"width":w,"height":h},device_scale_factor=dpr,reduced_motion="reduce" if reduced else "no-preference");p=ctx.new_page();errs=[];p.on("pageerror",lambda e:errs.append(str(e)));p.goto(url+"?catFixture=1"+("&softwareCorrectness=1" if software else ""),wait_until="domcontentloaded");p.wait_for_function("window.__MULTI_READY===true||typeof window.__MULTI_ERROR==='string'",timeout=90000);return ctx,p,errs
EVENTS="""()=>{window.__catEvents=[];for(const type of ['pointerdown','pointerup','click'])document.addEventListener(type,e=>window.__catEvents.push({type:e.type,isTrusted:e.isTrusted,pointerId:e.pointerId,pointerType:e.pointerType,button:e.button,isPrimary:e.isPrimary,timeStamp:e.timeStamp,clientX:e.clientX,clientY:e.clientY}),true);}"""
def click(p,key,count):
    p.evaluate("window.__catEvents=[]");p.mouse.click(*position(state(p),key));wait(p,"e.runtime.hitActions==="+str(count)+" && e.runtime.queuedInput===0");ev=p.evaluate("window.__catEvents");need([e["type"] for e in ev]==["pointerdown","pointerup","click"] and all(e["isTrusted"] for e in ev) and len({e["pointerId"] for e in ev})==1,"Actual trusted source pointer transaction");return ev
def run_case(browser,url,out,view,reduced,software):
    folder=out/(view+("-reduced" if reduced else "-normal"));folder.mkdir();ctx,p,errs=prepared(browser,url,view,reduced,software);row={"view":view,"reduced":reduced,"frames":[],"input":[],"failures":[],"checkpoint":"startup"}
    def record(name,full=False):row["frames"].append(capture(p,folder,name,full));dump(folder/"report.json",row)
    try:
        need(not p.evaluate("typeof window.__MULTI_ERROR==='string'"),p.evaluate("window.__MULTI_ERROR??''"));e=state(p);need(len(e["runtime"]["trace"])==33 and e["backend"]["projectedTargets"]["targetCount"]==0,"Exact scoped cat source / zero local targets at start");p.evaluate(EVENTS);record("initial",full=not reduced)
        for index,side in enumerate(["left","right"]):
            row["checkpoint"]=side+" ordinary locator";p.mouse.move(*position(state(p),"cat-"+side));wait(p,"s.ordinary&&s.riders===1&&s.locatorPasses===1&&!s.depthActive");record(side+"-locator")
            row["checkpoint"]=side+" trusted cat click";row["input"].append({"target":"cat-"+side,"events":click(p,"cat-"+side,index+1)})
            if not reduced:wait(p,"s.petPose?.kind==='landing' || s.petPose?.kind==='petting'");record(side+"-approach")
            row["checkpoint"]=side+" actual settled pet";wait(p,"s.petPose?.kind==='petting'&&s.petPose.side==='"+side+"'&&s.hand?.reach>.99&&g.targetCount===2");record(side+"-petting")
            if not reduced:wait(p,"s.petPose?.kind==='petting'&&s.hand?.heart>.3&&s.hand?.heart<.7&&g.targetCount===2",timeout=16000);record(side+"-heart")
            current=state(p)["backend"]["projectedTargets"];need(current["uploads"]>0 and current["residentPixels"]<=20000 and current["targetCount"]==2,"Actual bounded target residency")
            row["checkpoint"]=side+" leave";p.mouse.move(*position(state(p),"cat-leave"))
            if not reduced:wait(p,"s.petPose?.kind==='departing' || s.ordinary");record(side+"-depart")
            wait(p,"s.ordinary&&s.riders===1&&s.petPose===null&&s.drive?.extension>.9&&g.targetCount===0&&g.residentPixels===0");record(side+"-left");after=state(p)["backend"]["projectedTargets"];need(after["releases"]>=current["releases"]+2,"Actual hand target release on departure")
        row["checkpoint"]="ordinary original sofa seat";row["input"].append({"target":"sofa-seat","events":click(p,"sofa-seat",3)});wait(p,"s.petPose?.kind==='seated'&&s.petPose.seatKind==='sofa'&&s.riders===1&&g.targetCount===0");record("sofa-seat")
        row["checkpoint"]="final";row["final"]=state(p);need(row["final"]["runtime"]["hitActions"]==3 and not errs,"Exact trusted action count/no browser error")
        if not all(f["raw"]["strict"] and (not f["compositorSameSourceRevision"] or f["compositorObservation"]["strict"]) for f in row["frames"]):row["failures"].append("Strict raw/full source RGB<=5 alpha0 hold; same-revision compositor where available")
        g=row["final"]["backend"]["projectedTargets"];row["sourceTargetGuardWitness"]={k:g[k] for k in ["uploads","uploadedBytes","reused","releases","maxFramePaintMs","maxFrameUploadCallMs","maxFrameCpuMs","maxRollingPaintMs","maxPrepareMs","proposedCpuExceededFrames"]};row["sourceTargetGuardWitness"]["physicalTimingQualified"]=False;row["behaviorPass"]=True
    except Exception as ex:
        row["failures"].append(row["checkpoint"]+": "+repr(ex));p.screenshot(path=str(folder/"failure.png"))
        try:dump(folder/"failure-state.json",state(p))
        except Exception as inner:row["failures"].append(repr(inner))
    finally:ctx.close()
    row["strictPass"]=not row["failures"];dump(folder/"report.json",row);return row
def main(stage,out,allow):
    out.mkdir(parents=True,exist_ok=False);server=http.server.ThreadingHTTPServer(("127.0.0.1",0),functools.partial(Handler,directory=str(stage.resolve())));threading.Thread(target=server.serve_forever,daemon=True).start();url=f"http://127.0.0.1:{server.server_port}/test/native-projected-cat-world.html";report={"fullWorld":False,"performanceMeasured":False,"physicalDeviceVerified":False,"releaseGatePass":False,"scope":"33 selected, 27 excluded; original cat, sofa, idle table/bag context, same shared player, two bounded source hand passes; no cat dreams/mugs/Wii or full map claim","cases":[],"failures":[]}
    try:
        with sync_playwright() as pw:
            browser=pw.chromium.launch(channel="chrome",headless=False)
            try:
                ctx,p,_=prepared(browser,url,"desktop",False,False)
                if p.evaluate("typeof window.__MULTI_ERROR==='string'"):
                    reason=p.evaluate("window.__MULTI_ERROR");report["hardwareHold"]=reason;p.screenshot(path=str(out/"hardware-hold.png"));software=True;need(allow and HOLD.search(reason),reason)
                else:software=False;report["witness"]=state(p)["witness"]
                ctx.close();report["correctnessOnly"]=software
                for v in VIEWS:
                    for reduced in [False,True]:
                        row=run_case(browser,url,out,v,reduced,software);report["cases"].append({"view":v,"reduced":reduced,"strictPass":row["strictPass"],"behaviorPass":row.get("behaviorPass",False),"frames":len(row["frames"]),"failures":row["failures"],"targetGuard":row.get("sourceTargetGuardWitness")});dump(out/"summary.json",report)
            finally:browser.close()
    except Exception as ex:report["failures"].append(repr(ex))
    finally:server.shutdown();server.server_close()
    report["correctnessPass"]=not report["failures"] and len(report["cases"])==4 and all(q["strictPass"] for q in report["cases"]);dump(out/"summary.json",report);return 0 if report["correctnessPass"] else 1
if __name__=="__main__":
    p=argparse.ArgumentParser(description=__doc__);p.add_argument("stage",type=pathlib.Path);p.add_argument("out",type=pathlib.Path);p.add_argument("--allow-software-correctness",action="store_true");a=p.parse_args();raise SystemExit(main(a.stage,a.out,a.allow_software_correctness))
