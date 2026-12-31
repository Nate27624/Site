"""Exact original shared projected mug source behavior: real trusted browser input,
deterministic native frame scheduler for short source phases, no timing qualification."""
import argparse,base64,functools,http.server,io,json,math,pathlib,re,threading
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
    r,g,bl,alpha=ImageChops.difference(a,b).split();rgb=ImageChops.lighter(ImageChops.lighter(r,g),bl);h=rgb.histogram();ah=alpha.histogram()
    return {"peak":max(i for i,n in enumerate(h) if n),"over5":sum(h[6:]),"changed":sum(h[1:]),"alphaPeak":max(i for i,n in enumerate(ah) if n),"alphaChanged":sum(ah[1:]),"strict":sum(h[6:])==0 and sum(ah[1:])==0}
def state(p):return p.evaluate("window.__MULTI.evidence()")
def source(e):return e["rooms"]["player-room"]["state"]
def advance(p,js,limit=180):
    # Exactly one original scheduler is injected with a deterministic clock.
    # Trusted DOM events are still real; this is not a mocked interaction.
    p.evaluate("()=>{for(let i=0;i<="+str(limit)+";i++){if(window.__MULTI_ERROR)throw Error(window.__MULTI_ERROR);const e=window.__MULTI.evidence(),s=e.rooms['player-room'].state,g=e.backend.projectedTargets;if("+js+")return true;window.__MULTI.tick(1);}throw Error('Deterministic source phase not reached');}")
def position(e,key):
    x,y=e["targets"][key];v=e["view"];return [v["left"]+x*v["unit"],v["top"]+y*v["unit"]]
def placement(p,map):
    name=p["name"];l,t,w,h=map["boxes"]["coffee-table"];sw,sh=map["mediaMasks"]["coffee-table"]["size"];rear=map["mugs"][name]["rear"]
    lo=max(0,math.floor((p["left"]-l-1)*sw/w));hi=min(sw-1,math.ceil((p["left"]+36-l)*sw/w))
    edge=min(rear[lo:hi+1]);clear=t+edge*h/sh-35-p["top"]
    need(abs(clear-p["clearance"])<1e-8 and clear>=2.25-1e-8,"Original sip body rear-alpha clearance")
    contactError=None
    if p["contact"]>.999999:
        x,y,W,H,a=p["cup"];side=1 if name=="left" else -1;rimX=-side*W*.13;rimY=-H*.4
        contactError=math.hypot(x+rimX*math.cos(a)-rimY*math.sin(a)-(15.4+side*2.4),y+rimX*math.sin(a)+rimY*math.cos(a)-17.6)
        need(contactError<1e-7,"Original cup rim / player mouth contact")
    return {"rearClearance":clear,"horizontalDistance":p["distance"],"rimContactError":contactError}
def capture(p,folder,name,map,full=False):
    c=p.evaluate("window.__MULTI.capture()");e=c["evidence"];a,b=image(c["raw"]),image(c["reference"]);d=metrics(a,b)
    p.evaluate("document.querySelector('aside').style.visibility='hidden'")
    try:z=Image.open(io.BytesIO(p.locator("canvas").screenshot(scale="device"))).convert("RGBA")
    finally:p.evaluate("document.querySelector('aside').style.visibility=''")
    screen=metrics(z,b);sx,sy,ox,oy=e["view"]["projection"];box=(max(0,int(380*sx+ox)),max(0,int(330*sy+oy)),min(a.width,int(625*sx+ox+1)),min(a.height,int(525*sy+oy+1)))
    for im,suf in [(a,"native"),(b,"original"),(z,"compositor")]:im.crop(box).save(folder/(name+"-"+suf+".png"))
    ImageChops.difference(a.crop(box),b.crop(box)).convert("RGB").save(folder/(name+"-diff.png"))
    if full:a.save(folder/(name+"-full-native.png"));b.save(folder/(name+"-full-original.png"))
    v=e["rooms"]["player-room"];s=v["state"];cmds=v["slots"]["effect:coffee-table"]["commands"];order=[q.get("key",q.get("shape")) for q in cmds];keys=[q["key"] for q in cmds if q.get("kind")=="projected-authored-target"];g=e["backend"]["projectedTargets"];sip=s.get("sipPose")
    need(s["riders"]<=1 and s.get("locatorPasses",0)<=1,"Duplicate primary body or locator")
    if s.get("locatorPasses",0):need(s["ordinary"] and not s["depthActive"] and s["riders"]==1,"Original locator only ordinary/no conflicting mask")
    geometry=None
    if sip:
        need(s["riders"]==1 and not s["ordinary"] and not s.get("petPose") and not s.get("deskPose"),"One original sip rider")
        geometry=placement(sip,map)
        expected=["playerCompact","table-clean-"+sip["name"] if sip["holding"] else "coffee-table"]
        if sip["reach"]:expected+=["mug-sip-arm"]+(["cup-"+sip["name"]] if sip["holding"] else [])+["mug-sip-glove"]
        need(order==expected,"Original rider behind table, source arm/cup/glove front")
        need(keys==(["mug-sip-arm","mug-sip-glove"] if sip["reach"] else []),"Two exact projected original source passes")
        need(all(q["state"]==sip for q in cmds if q.get("kind")=="projected-authored-target"),"Same shared source pose")
    else:need(order==["coffee-table"] and not keys,"Original complete/restored table, no held sip passes")
    need(g["targetCount"]<=2 and g["residentPixels"]<=20000 and g["lastUploadBytes"]<=80000 and not g["blocked"] and g["cpuReadbacks"]==0,"Actual bounded projected target contract")
    after=state(p);same=e["runtime"]["revision"]==after["runtime"]["revision"]
    need(same,"Deterministic capture must retain exact original source revision")
    row={"name":name,"raw":d,"contextRoi":metrics(a.crop(box),b.crop(box)),"compositorObservation":screen,"compositorSameSourceRevision":same,"sourceClock":v["clock"],"source":{"pose":sip,"ordinary":s["ordinary"],"primaryRiders":s["riders"],"locatorPasses":s.get("locatorPasses",0),"depthIds":s.get("depthIds"),"visiblePlayer":s.get("visiblePlayer"),"slotOrder":order,"projectedCommands":keys,"placement":geometry,"owner":g},"runtime":{k:e["runtime"][k] for k in ["revision","hitActions","queuedInput","rejectedInput"]}}
    dump(folder/(name+"-evidence.json"),row);return row
def prepared(browser,url,view,reduced,software):
    w,h,dpr=VIEWS[view];ctx=browser.new_context(viewport={"width":w,"height":h},device_scale_factor=dpr,reduced_motion="reduce" if reduced else "no-preference");p=ctx.new_page();errs=[];p.on("pageerror",lambda e:errs.append(str(e)));p.goto(url+"?mugFixture=1"+("&softwareCorrectness=1" if software else ""),wait_until="domcontentloaded");p.wait_for_function("window.__MULTI_READY===true||typeof window.__MULTI_ERROR==='string'",timeout=90000);return ctx,p,errs
EVENTS="""()=>{window.__mugEvents=[];for(const type of ['pointerdown','pointerup','click'])document.addEventListener(type,e=>window.__mugEvents.push({type:e.type,isTrusted:e.isTrusted,pointerId:e.pointerId,pointerType:e.pointerType,button:e.button,isPrimary:e.isPrimary,timeStamp:e.timeStamp,clientX:e.clientX,clientY:e.clientY}),true);}"""
def click(p,key,count):
    e=state(p);pos=position(e,key)
    p.mouse.move(*pos);advance(p,"e.runtime.queuedInput===0&&s.ordinary")
    before=state(p);p.evaluate("window.__mugEvents=[]");p.mouse.click(*pos)
    advance(p,"e.runtime.hitActions==="+str(count)+" && e.runtime.queuedInput===0 && !!s.sipPose && s.sipPose.name==="+json.dumps(key.removeprefix("mug-")))
    ev=p.evaluate("window.__mugEvents")
    need([e["type"] for e in ev]==["pointerdown","pointerup","click"] and all(e["isTrusted"] and e["pointerType"]=="mouse" and e["button"]==0 for e in ev) and len({e["pointerId"] for e in ev})==1 and ev[0]["isPrimary"] and ev[1]["isPrimary"],"Actual trusted source pointer transaction")
    need(all(abs(ev[0][k]-v)<.1 for k,v in zip(("clientX","clientY"),pos)),"Actual original pointer-down source anchor")
    return {"target":key,"events":ev,"worldTarget":e["targets"][key],"beforePoint":source(before).get("visiblePlayer"),"acceptedPose":source(state(p))["sipPose"],"hitActions":count}
def run_case(browser,url,out,view,reduced,software,map):
    folder=out/(view+("-reduced" if reduced else "-normal"));folder.mkdir();ctx,p,errs=prepared(browser,url,view,reduced,software);row={"view":view,"reduced":reduced,"frames":[],"input":[],"failures":[],"checkpoint":"startup","deterministicClock":True}
    def record(name,full=False):
        f=capture(p,folder,name,map,full);row["frames"].append(f);dump(folder/"report.json",row);return f
    try:
        need(not p.evaluate("typeof window.__MULTI_ERROR==='string'"),p.evaluate("window.__MULTI_ERROR??''"));e=state(p);need(e["deterministicClock"] and len(e["runtime"]["trace"])==33 and e["backend"]["projectedTargets"]["targetCount"]==0,"Exact isolated 33-slot source and zero projected targets at start")
        need(e["targets"]["mug-left"]==[463.5,449.5] and e["targets"]["mug-right"]==[550.5,449.5],"Exact original mug hit points")
        row["targets"]=e["targets"];p.evaluate(EVENTS);record("initial",full=not reduced);count=0
        for side in ["left","right"]:
            key="mug-"+side
            row["checkpoint"]=side+" trusted original mug click";count+=1;row["input"].append(click(p,key,count))
            if not reduced:
                advance(p,"s.sipPose?.reach===0&&!s.sipPose.holding");f=record(side+"-approach");need(f["source"]["pose"]["reach"]<.2 and not f["source"]["pose"]["holding"],"Original approach before cup pickup")
                row["checkpoint"]=side+" holding cup";advance(p,"s.sipPose?.holding&&s.sipPose.reach>.99&&s.sipPose.contact<.25");f=record(side+"-lift");need(f["source"]["pose"]["holding"],"Original cup pickup")
            row["checkpoint"]=side+" rim contact";advance(p,"s.sipPose?.holding&&s.sipPose.contact>.999999&&g.targetCount===2");f=record(side+"-sip");need(f["source"]["placement"]["rimContactError"] is not None,"Exact source rim contact")
            if not reduced:
                row["checkpoint"]=side+" lower cup";advance(p,"s.sipPose?.holding&&s.sipPose.contact<.01&&Math.abs(s.sipPose.cup[4])<.35");f=record(side+"-lower");need(f["source"]["pose"]["holding"] and f["source"]["pose"]["contact"]<.01,"Original lowering phase")
                row["checkpoint"]=side+" return cup";advance(p,"s.sipPose&&!s.sipPose.holding&&s.sipPose.reach>0&&s.sipPose.reach<.99");f=record(side+"-release");need(not f["source"]["pose"]["holding"],"Original table restored before hand retract")
            last=f["source"]["pose"]["point"];active=state(p)["backend"]["projectedTargets"];need(active["uploads"]>0,"Actual projected source hand uploads")
            row["checkpoint"]=side+" natural complete";advance(p,"s.ordinary&&s.riders===1&&s.sipPose===null&&g.targetCount===0&&g.residentPixels===0");f=record(side+"-complete")
            need(math.dist(last,f["source"]["visiblePlayer"])<1e-7,"Original completed sip retains final player point")
            need(state(p)["backend"]["projectedTargets"]["releases"]>=active["releases"]+2,"Actual hand target release on natural completion")
            row["checkpoint"]=side+" second trusted mug click / pointer leave";count+=1;row["input"].append(click(p,key,count));advance(p,"s.sipPose?.reach>0&&g.targetCount===2")
            active=state(p)["backend"]["projectedTargets"];p.mouse.move(*position(state(p),"mug-leave"));advance(p,"s.ordinary&&s.riders===1&&s.sipPose===null&&g.targetCount===0&&g.residentPixels===0&&e.runtime.queuedInput===0")
            f=record(side+"-cancel");need(state(p)["backend"]["projectedTargets"]["releases"]>=active["releases"]+2,"Actual hand target release on pointer departure")
        row["checkpoint"]="final";row["final"]=state(p);need(row["final"]["runtime"]["hitActions"]==4 and row["final"]["runtime"]["queuedInput"]==0 and row["final"]["runtime"]["rejectedInput"]==0 and not errs,"Exact trusted action count/no browser error")
        row["behaviorPass"]=True
        if not all(f["raw"]["strict"] and f["compositorSameSourceRevision"] and f["compositorObservation"]["strict"] for f in row["frames"]):row["failures"].append("Strict raw/full source RGB<=5 alpha0 hold; exact same-revision compositor")
        g=row["final"]["backend"]["projectedTargets"];row["sourceTargetGuardWitness"]={k:g[k] for k in ["uploads","uploadedBytes","reused","releases","maxFramePaintMs","maxFrameUploadCallMs","maxFrameCpuMs","maxRollingPaintMs","maxPrepareMs","proposedCpuExceededFrames"]};row["sourceTargetGuardWitness"]["physicalTimingQualified"]=False
    except Exception as ex:
        row["failures"].append(row["checkpoint"]+": "+repr(ex));p.screenshot(path=str(folder/"failure.png"))
        try:dump(folder/"failure-state.json",state(p))
        except Exception as inner:row["failures"].append(repr(inner))
    finally:ctx.close()
    row["strictPass"]=not row["failures"];dump(folder/"report.json",row);return row
def main(stage,out,allow):
    out.mkdir(parents=True,exist_ok=False);map=json.loads((stage/"test/world.json").read_bytes());server=http.server.ThreadingHTTPServer(("127.0.0.1",0),functools.partial(Handler,directory=str(stage.resolve())));threading.Thread(target=server.serve_forever,daemon=True).start();url=f"http://127.0.0.1:{server.server_port}/test/native-projected-mug-world.html";report={"fullWorld":False,"performanceMeasured":False,"physicalDeviceVerified":False,"releaseGatePass":False,"deterministicClock":True,"scope":"33 selected, 27 excluded; original both mugs with same shared player, idle sofa/cat/beanbag context, two bounded original source hand passes; no active cat dreams/Wii/sofa or full map claim","cases":[],"failures":[]}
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
                        row=run_case(browser,url,out,v,reduced,software,map);report["cases"].append({"view":v,"reduced":reduced,"strictPass":row["strictPass"],"behaviorPass":row.get("behaviorPass",False),"frames":len(row["frames"]),"failures":row["failures"],"targetGuard":row.get("sourceTargetGuardWitness")});dump(out/"summary.json",report)
            finally:browser.close()
    except Exception as ex:report["failures"].append(repr(ex))
    finally:server.shutdown();server.server_close()
    report["correctnessPass"]=not report["failures"] and len(report["cases"])==4 and all(q["strictPass"] for q in report["cases"]);dump(out/"summary.json",report);return 0 if report["correctnessPass"] else 1
if __name__=="__main__":
    p=argparse.ArgumentParser(description=__doc__);p.add_argument("stage",type=pathlib.Path);p.add_argument("out",type=pathlib.Path);p.add_argument("--allow-software-correctness",action="store_true");a=p.parse_args();raise SystemExit(main(a.stage,a.out,a.allow_software_correctness))
