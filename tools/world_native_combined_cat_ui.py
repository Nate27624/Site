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
    w,h,dpr=VIEWS[view];ctx=browser.new_context(viewport={"width":w,"height":h},device_scale_factor=dpr,reduced_motion="reduce" if reduced else "no-preference");p=ctx.new_page();errs=[];p.on("pageerror",lambda e:errs.append(str(e)));p.goto(url+"?combinedFixture=1"+("&softwareCorrectness=1" if software else ""),wait_until="domcontentloaded");p.wait_for_function("window.__MULTI_READY===true||typeof window.__MULTI_ERROR==='string'",timeout=90000);return ctx,p,errs
EVENTS="""()=>{window.__catEvents=[];for(const type of ['pointerdown','pointerup','click'])document.addEventListener(type,e=>window.__catEvents.push({type:e.type,isTrusted:e.isTrusted,pointerId:e.pointerId,pointerType:e.pointerType,button:e.button,isPrimary:e.isPrimary,timeStamp:e.timeStamp,clientX:e.clientX,clientY:e.clientY}),true);}"""
def click(p,key,count):
    p.evaluate("window.__catEvents=[]");p.mouse.click(*position(state(p),key));wait(p,"e.runtime.hitActions==="+str(count)+" && e.runtime.queuedInput===0");ev=p.evaluate("window.__catEvents");need([e["type"] for e in ev]==["pointerdown","pointerup","click"] and all(e["isTrusted"] for e in ev) and len({e["pointerId"] for e in ev})==1,"Actual trusted source pointer transaction");return ev
def modal_state(p):
    return p.evaluate("""()=>{const e=__MULTI.evidence(),s=e.rooms['player-room'].state,m=e.rooms['mailbox-ui'].state.mailbox,h=document.querySelector('#daily-deep-dive'),d=h.shadowRoot.querySelector('dialog'),mb=[...document.querySelectorAll('body > div')].map(x=>x.shadowRoot?.querySelector('dialog[aria-labelledby=title]')).find(Boolean);return {overlay:s.overlay,menuOpen:s.menuOpen,player:s.player,riders:s.riders,locatorPasses:s.locatorPasses,mailbox:m.open,mailDom:mb?.open??false,dive:d.open,cursor:h.hasAttribute('data-native-avatar-presented'),errors:window.__MULTI_ERROR??null}}""")
def modal_wait(p,kind):
    p.wait_for_function("""kind=>{const e=__MULTI.evidence(),s=e.rooms['player-room'].state,m=e.rooms['mailbox-ui'].state.mailbox,h=document.querySelector('#daily-deep-dive'),d=h.shadowRoot.querySelector('dialog'),mb=[...document.querySelectorAll('body > div')].map(x=>x.shadowRoot?.querySelector('dialog[aria-labelledby=title]')).find(Boolean);if(window.__MULTI_ERROR)throw Error(window.__MULTI_ERROR);return kind==='mailbox'?s.overlay==='mailbox'&&m.open&&mb?.open&&!d.open&&!h.hasAttribute('data-native-avatar-presented'):kind==='dailyDive'?s.overlay==='dailyDive'&&d.open&&!m.open&&!h.hasAttribute('data-native-avatar-presented')&&s.riders===0:s.overlay===null&&!m.open&&!d.open}""",arg=kind,timeout=15000)
    return modal_state(p)
def run_case(browser,url,out,view,reduced,software):
    folder=out/view;folder.mkdir();ctx,p,errs=prepared(browser,url,view,reduced,software)
    row={"view":view,"reduced":reduced,"frames":[],"inputs":[],"modals":[],"failures":[]}
    def save():dump(folder/"report.json",row)
    def record(name,full=False):row["frames"].append(capture(p,folder,name,full));save()
    try:
        e=state(p);need(e['ready'] and len(e["runtime"]["trace"])==37 and e["backend"]["projectedTargets"]["targetCount"]==0,"Exact combined 37/23 source scope")
        need(p.locator("canvas").count()==1 and p.locator("#daily-deep-dive").count()==1,"One GPU canvas / one source UI island")
        p.evaluate(EVENTS);record("initial",True)
        for side,count in [('left',1),('right',3)]:
            p.mouse.move(*position(state(p),"cat-"+side));wait(p,"s.ordinary&&s.riders===1&&s.locatorPasses===1&&!s.depthActive")
            row["inputs"].append({"target":"cat-"+side,"events":click(p,"cat-"+side,count)})
            wait(p,"s.petPose?.kind==='petting'&&s.petPose.side==='"+side+"'&&s.hand?.reach>.99&&g.targetCount===2")
            record("cat-"+side)
            # Leave original cat through actual ordinary world point; routes retain
            # one actor authority, and no projected hand survives exit.
            p.mouse.move(*position(state(p),"cat-leave"));wait(p,"s.ordinary&&s.riders===1&&g.targetCount===0")
            need(not modal_state(p)["overlay"],"Modal before actual route")
            if side=="left":
                p.mouse.move(*position(state(p),"mailbox"));row["inputs"].append({"target":"mailbox","events":click(p,"mailbox",2)})
                row["modals"].append({"mailboxOpen":modal_wait(p,"mailbox")});p.screenshot(path=str(folder/"mailbox-modal.png"))
                p.keyboard.press("Escape");row["modals"].append({"mailboxClosed":modal_wait(p,None)})
            else:
                trigger=p.locator("#daily-deep-dive").locator(".trigger");b=trigger.bounding_box();need(b and b["width"]>0,"Original waterfall trigger")
                p.mouse.move(b["x"]+b["width"]/2,b["y"]+b["height"]/2);row["modals"].append({"diveOpen":modal_wait(p,"dailyDive")});p.screenshot(path=str(folder/"daily-dive-modal.png"))
                p.keyboard.press("Escape");row["modals"].append({"diveClosed":modal_wait(p,None)})
            p.mouse.move(*position(state(p),"cat-leave"));wait(p,"s.ordinary&&s.riders===1&&g.targetCount===0")
            save()
        e=state(p);need(e["runtime"]["hitActions"]==3 and e["backend"]["projectedTargets"]["targetCount"]==0 and e["backend"]["projectedTargets"]["cpuReadbacks"]==0,"Exact actions/released local targets")
        need(not errs,"Browser errors "+repr(errs));row["behaviorPass"]=True
        row["pixelPass"]=all(f["raw"]["strict"] and f["contextRoi"]["strict"] for f in row["frames"]);row["pass"]=row["pixelPass"]
    except Exception as ex:row["failures"].append(str(ex));row["pass"]=False
    finally:row["browserErrors"]=errs;save();ctx.close()
    return row
def main():
    q=argparse.ArgumentParser();q.add_argument("root",type=pathlib.Path);q.add_argument("out",type=pathlib.Path);q.add_argument("--allow-software-correctness",action="store_true");a=q.parse_args();a.out.mkdir()
    server=http.server.ThreadingHTTPServer(("127.0.0.1",0),functools.partial(Handler,directory=str(a.root)));threading.Thread(target=server.serve_forever,daemon=True).start()
    url=f"http://127.0.0.1:{server.server_port}/test/native-combined-cat-ui.html";report={"fullWorld":False,"releaseGatePass":False,"physicalDeviceVerified":False,"performanceMeasured":False,"priorStrictPixelHold":True,"cases":[]}
    try:
      with sync_playwright() as pw:
        browser=pw.chromium.launch(headless=True);ctx,p,errors=prepared(browser,url,"desktop",False,False);report["strictPreflightError"]=p.evaluate("window.__MULTI_ERROR??null");software=not p.evaluate("window.__MULTI_READY===true");ctx.close()
        need(not software or (a.allow_software_correctness and HOLD.search(report["strictPreflightError"] or "")),"Strict hardware preflight HOLD")
        report["softwareCorrectnessOnly"]=software
        for name,reduced in [("desktop",False),("mobile",True)]:report["cases"].append(run_case(browser,url,a.out,name,reduced,software));dump(a.out/"summary.json",report)
        browser.close()
    except Exception as ex:report["error"]=str(ex)
    finally:server.shutdown();server.server_close();report["behaviorPass"]=len(report["cases"])==2 and all(r.get("behaviorPass") for r in report["cases"]);report["strictPass"]=report["behaviorPass"] and all(r.get("pixelPass") for r in report["cases"]);dump(a.out/"summary.json",report)
    return 0 if report["strictPass"] else 1
if __name__=="__main__":raise SystemExit(main())
