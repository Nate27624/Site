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
def wait(p,js,steps=240):
    expr="()=>{if(window.__MULTI_ERROR)throw Error(window.__MULTI_ERROR);const e=__MULTI.evidence(),s=e.rooms['player-room'].state,g=e.backend.projectedTargets;return "+js+"}"
    for _ in range(steps):
        if p.evaluate(expr):return
        p.evaluate("__MULTI.tick(1)")
    raise AssertionError("Manual source phase not reached: "+js)
def position(e,key):
    x,y=e["targets"][key];v=e["view"];return [v["left"]+x*v["unit"],v["top"]+y*v["unit"]]
def capture(p,folder,name,full=False):
    c=p.evaluate("window.__MULTI.capture()");e=c["evidence"];a,b=image(c["raw"]),image(c["reference"]);d=metrics(a,b)
    p.evaluate("document.querySelector('aside').style.visibility='hidden'")
    try:z=Image.open(io.BytesIO(p.locator("canvas").screenshot(scale="device"))).convert("RGBA")
    finally:p.evaluate("document.querySelector('aside').style.visibility=''")
    # Real RAF can advance between raw and actual compositor capture. Retain
    # observed actual screenshot separately, never relabel as same-state proof.
    screen=metrics(z,b);sx,sy,ox,oy=e["view"]["projection"];box=(max(0,int(290*sx+ox)),max(0,int(300*sy+oy)),min(a.width,int(705*sx+ox+1)),min(a.height,int(525*sy+oy+1)))
    for im,suf in [(a,"native"),(b,"original"),(z,"compositor")]:im.crop(box).save(folder/(name+"-"+suf+".png"))
    ImageChops.difference(a.crop(box),b.crop(box)).convert("RGB").save(folder/(name+"-diff.png"))
    if full:a.save(folder/(name+"-full-native.png"));b.save(folder/(name+"-full-original.png"))
    v=e["rooms"]["player-room"];s=v["state"];cmds=v["slots"]["effect:cat"]["commands"];order=[q.get("key",q.get("shape")) for q in cmds];keys=[q["key"] for q in cmds if q.get("kind")=="projected-authored-target"];g=e["backend"]["projectedTargets"]
    need(s["riders"]<=1 and s.get("locatorPasses",0)<=1,"Duplicate primary body or locator")
    if s.get("locatorPasses",0):need(s["ordinary"] and not s["depthActive"] and s["riders"]==1,"Original locator only ordinary/no static mask")
    if s.get("petPose") and s["petPose"]["kind"]=="petting" and s.get("hand") and s["hand"]["reach"]>0:
        need(keys==["cat-pet-arm","cat-pet-glove-heart"] and s["riders"]==1,"Two projected authored passes/one primary body")
        i,j,k,l=order.index(keys[0]),order.index(keys[1]),order.index("cat"),order.index("playerCompact");need(l<i<j and (i<k<j if s["petPose"]["side"]=="right" else k<l<i),"Original left/right cat source order")
    sip=s.get("sipPose");table=v["slots"]["effect:coffee-table"]["commands"]
    mugkeys=[q["key"] for q in table if q.get("kind")=="projected-authored-target"]
    if sip and sip["contact"]>.99:
        need(len(mugkeys)==2 and not keys and s["riders"]==1 and sip["holding"],"Original sip body/held cup and two exclusive local passes")
        need(any(q.get("key")=="table-clean-"+sip["name"] for q in table),"Original held-cup table")
    need(g["catalogTargets"]==4 and g["targetCount"]<=2 and g["residentPixels"]<=20000 and g["lastUploadBytes"]<=80000 and g["cpuReadbacks"]==0 and not g["blocked"],"Global bounded local targets")
    after=state(p);same=e["runtime"]["revision"]==after["runtime"]["revision"]
    row={"name":name,"raw":d,"contextRoi":metrics(a.crop(box),b.crop(box)),"compositorObservation":screen,"compositorSameSourceRevision":same,"sourceClock":v["clock"],"source":{"sipPose":sip,"tableOrder":[q.get("key",q.get("kind")) for q in table],"mugProjected":mugkeys,"queueWitness":e["runtime"]["inputQueueWitness"],"pose":s.get("petPose"),"hand":s.get("hand"),"ordinary":s["ordinary"],"primaryRiders":s["riders"],"locatorPasses":s.get("locatorPasses",0),"slotOrder":order,"projectedCommands":keys,"owner":g},"runtime":{k:e["runtime"][k] for k in ["revision","hitActions","queuedInput","rejectedInput"]}}
    need(same,"Manual source revision must remain exact");dump(folder/(name+"-evidence.json"),row);return row
def prepared(browser,url,view,reduced,software):
    w,h,dpr=VIEWS[view];ctx=browser.new_context(viewport={"width":w,"height":h},device_scale_factor=dpr,reduced_motion="reduce" if reduced else "no-preference");p=ctx.new_page();errs=[];p.on("pageerror",lambda e:errs.append(str(e)));p.goto(url+"?combinedLoungeFixture=1"+("&softwareCorrectness=1" if software else ""),wait_until="domcontentloaded");p.wait_for_function("window.__MULTI_READY===true||typeof window.__MULTI_ERROR==='string'",timeout=90000);return ctx,p,errs
EVENTS="""()=>{window.__catEvents=[];for(const type of ['pointerdown','pointerup','click'])document.addEventListener(type,e=>window.__catEvents.push({type:e.type,isTrusted:e.isTrusted,pointerId:e.pointerId,pointerType:e.pointerType,button:e.button,isPrimary:e.isPrimary,timeStamp:e.timeStamp,clientX:e.clientX,clientY:e.clientY}),true);}"""
def click(p,key,count):
    p.evaluate("window.__catEvents=[]");p.mouse.click(*position(state(p),key));wait(p,"e.runtime.hitActions==="+str(count)+" && e.runtime.queuedInput===0");ev=p.evaluate("window.__catEvents");need([e["type"] for e in ev]==["pointerdown","pointerup","click"] and all(e["isTrusted"] for e in ev) and len({e["pointerId"] for e in ev})==1,"Actual trusted source pointer transaction");return ev
def modal_state(p):
    return p.evaluate("""()=>{const e=__MULTI.evidence(),s=e.rooms['player-room'].state,m=e.rooms['mailbox-ui'].state.mailbox,h=document.querySelector('#daily-deep-dive'),d=h.shadowRoot.querySelector('dialog'),mb=[...document.querySelectorAll('body > div')].map(x=>x.shadowRoot?.querySelector('dialog[aria-labelledby=title]')).find(Boolean);return {overlay:s.overlay,menuOpen:s.menuOpen,player:s.player,riders:s.riders,locatorPasses:s.locatorPasses,mailbox:m.open,mailDom:mb?.open??false,dive:d.open,cursor:h.hasAttribute('data-native-avatar-presented'),errors:window.__MULTI_ERROR??null}}""")
def modal_wait(p,kind):
    for _ in range(180):
        m=modal_state(p)
        if kind=="mailbox":ok=m["overlay"]=="mailbox" and m["mailbox"] and m["mailDom"] and not m["dive"] and not m["cursor"]
        elif kind=="dailyDive":ok=m["overlay"]=="dailyDive" and m["dive"] and not m["mailbox"] and not m["cursor"] and m["riders"]==0
        else:ok=m["overlay"] is None and not m["mailbox"] and not m["mailDom"] and not m["dive"]
        if ok:return m
        if m["errors"]:raise AssertionError(m["errors"])
        p.evaluate("__MULTI.tick(1)");p.wait_for_timeout(20)
    raise AssertionError("Actual modal transition did not settle "+repr(modal_state(p)))
def run_case(browser,url,out,view,reduced,software):
    folder=out/(view+("-reduced" if reduced else "-normal"));folder.mkdir();ctx,p,errs=prepared(browser,url,view,reduced,software)
    row={"view":view,"reduced":reduced,"frames":[],"inputs":[],"modals":[],"failures":[]}
    def save():dump(folder/"report.json",row)
    def record(name):row["frames"].append(capture(p,folder,name));save()
    def activate(key,count):
        row["inputs"].append({"target":key,"events":click(p,key,count)})
    def phase(expression,group,prior=None):
        wait(p,expression)
        g=state(p)["backend"]["projectedTargets"];need(g["targetCount"]==2 and all(k.startswith(group+"-") for k in g["activeKeys"]),"Exact exclusive projected group "+group)
        if prior is not None:need(g["releases"]>=prior+2,"Old projected group released before new group")
        return g["releases"]
    try:
        e=state(p);need(e["ready"] and len(e["runtime"]["trace"])==37 and e["backend"]["projectedTargets"]["targetCount"]==0,"Exact combined 37/23 source scope")
        need(p.locator("canvas").count()==1 and p.locator("#daily-deep-dive").count()==1,"One visible GPU canvas / one original UI island")
        p.evaluate(EVENTS)
        activate("cat-left",1);r=phase("s.petPose?.kind==='petting'&&s.petPose.side==='left'&&s.hand?.reach>.99&&g.targetCount===2","cat");record("cat-left")
        activate("mug-left",2);r=phase("!s.petPose&&s.sipPose?.name==='left'&&s.sipPose.contact>.99&&g.targetCount===2","mug",r);record("mug-left")
        activate("cat-right",3);r=phase("!s.sipPose&&s.petPose?.kind==='petting'&&s.petPose.side==='right'&&s.hand?.reach>.99&&g.targetCount===2","cat",r);record("cat-right")
        activate("mug-right",4);r=phase("!s.petPose&&s.sipPose?.name==='right'&&s.sipPose.contact>.99&&g.targetCount===2","mug",r);record("mug-right")
        activate("mailbox",5);row["modals"].append({"mailboxOpen":modal_wait(p,"mailbox")});p.screenshot(path=str(folder/"mailbox-modal.png"))
        need(state(p)["backend"]["projectedTargets"]["targetCount"]==0,"Projected mug released during mailbox")
        p.keyboard.press("Escape");row["modals"].append({"mailboxClosed":modal_wait(p,None)})
        activate("mug-left",6);phase("s.sipPose?.name==='left'&&s.sipPose.contact>.99&&g.targetCount===2","mug")
        trigger=p.locator("#daily-deep-dive").locator(".trigger");b=trigger.bounding_box();need(b and b["width"]>0,"Original waterfall trigger")
        p.mouse.move(b["x"]+b["width"]/2,b["y"]+b["height"]/2);row["modals"].append({"diveOpen":modal_wait(p,"dailyDive")});p.screenshot(path=str(folder/"daily-dive-modal.png"))
        need(state(p)["backend"]["projectedTargets"]["targetCount"]==0,"Projected mug released during Daily Dive")
        p.mouse.move(*position(state(p),"cat-leave"));p.keyboard.press("Escape");row["modals"].append({"diveClosed":modal_wait(p,None)})
        activate("mug-right",7);phase("s.sipPose?.name==='right'&&s.sipPose.contact>.99&&g.targetCount===2","mug")
        wait(p,"!s.sipPose&&g.targetCount===0");record("natural-departure")
        # A real screenshot may enqueue another pointer event. Record the
        # actual type+serial before bounded drain, never guess or replay a click.
        pre=state(p)["runtime"];row["beforeFinalDrain"]=pre["inputQueueWitness"]
        pending=pre["inputQueueWitness"]["pending"]
        if pending:
            for _ in range(4):
                p.evaluate("__MULTI.tick(1)");q=state(p)["runtime"]
                row.setdefault("finalDrain",[]).append(q["inputQueueWitness"])
                need(q["hitActions"]==7,"Unexpected source action while draining")
                if not q["queuedInput"]:break
            observed={x["serial"]:x for w in row["finalDrain"] for x in w["lastDrained"]}
            need(all(x["serial"] in observed and observed[x["serial"]]["type"]==x["type"] and observed[x["serial"]]["hitActionsBefore"]==observed[x["serial"]]["hitActionsAfter"] for x in pending),"Exact pending trusted event drain witness")
        e=state(p);need(e["runtime"]["hitActions"]==7 and e["runtime"]["queuedInput"]==0 and e["backend"]["projectedTargets"]["targetCount"]==0 and e["backend"]["projectedTargets"]["cpuReadbacks"]==0,"Exact seven source actions; no queued input or retained local targets")
        need(not errs,"Browser errors "+repr(errs));row["behaviorPass"]=True
        row["pixelPass"]=all(f["raw"]["strict"] and f["contextRoi"]["strict"] and f["compositorSameSourceRevision"] and f["compositorObservation"]["strict"] for f in row["frames"]);row["pass"]=row["pixelPass"]
    except Exception as ex:row["failures"].append(str(ex));row["pass"]=False
    finally:row["browserErrors"]=errs;row["finalEvidence"]=state(p) if p.evaluate("typeof window.__MULTI==='object'") else None;save();ctx.close()
    return row
def main():
    q=argparse.ArgumentParser();q.add_argument("root",type=pathlib.Path);q.add_argument("out",type=pathlib.Path);q.add_argument("--allow-software-correctness",action="store_true");a=q.parse_args();a.out.mkdir()
    server=http.server.ThreadingHTTPServer(("127.0.0.1",0),functools.partial(Handler,directory=str(a.root)));threading.Thread(target=server.serve_forever,daemon=True).start()
    url=f"http://127.0.0.1:{server.server_port}/test/native-combined-cat-ui-mug.html";report={"fullWorld":False,"releaseGatePass":False,"physicalDeviceVerified":False,"performanceMeasured":False,"priorStrictPixelHold":True,"cases":[]}
    try:
      with sync_playwright() as pw:
        browser=pw.chromium.launch(headless=True);ctx,p,errors=prepared(browser,url,"desktop",False,False);report["strictPreflightError"]=p.evaluate("window.__MULTI_ERROR??null");software=not p.evaluate("window.__MULTI_READY===true");ctx.close()
        need(not software or (a.allow_software_correctness and HOLD.search(report["strictPreflightError"] or "")),"Strict hardware preflight HOLD")
        report["softwareCorrectnessOnly"]=software
        for name,reduced in [("desktop",False),("mobile",False),("mobile",True)]:report["cases"].append(run_case(browser,url,a.out,name,reduced,software));dump(a.out/"summary.json",report)
        browser.close()
    except Exception as ex:report["error"]=str(ex)
    finally:server.shutdown();server.server_close();report["behaviorPass"]=len(report["cases"])==3 and all(r.get("behaviorPass") for r in report["cases"]);report["strictPass"]=report["behaviorPass"] and all(r.get("pixelPass") for r in report["cases"]);dump(a.out/"summary.json",report)
    return 0 if report["strictPass"] else 1
if __name__=="__main__":raise SystemExit(main())
