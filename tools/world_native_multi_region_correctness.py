"""Actual browser correctness-only c75 scoped multiregion native witness."""
import argparse, base64, io, json, threading, re
from functools import partial
from http.server import SimpleHTTPRequestHandler, ThreadingHTTPServer
from pathlib import Path
from PIL import Image, ImageChops
from playwright.sync_api import sync_playwright
VIEWS={"desktop":(1920,1080,1),"mobile":(390,844,2)}
HOLD=re.compile(r"HOLD: (?:no live WebGL2 context|GPU identity unavailable|software or virtual renderer:|unrecognized GPU:)")
class Handler(SimpleHTTPRequestHandler):
    extensions_map={**SimpleHTTPRequestHandler.extensions_map,".js":"text/javascript",".json":"application/json",".bin":"application/octet-stream"}
    def log_message(self,*args):pass
def dump(path,x):path.write_text(json.dumps(x,indent=2))
def image(data):return Image.open(io.BytesIO(base64.b64decode(data.split(",",1)[1]))).convert("RGBA")
def metrics(a,b):
    assert a.size==b.size
    d=ImageChops.difference(a,b);r,g,bl,alpha=d.split();rgb=ImageChops.lighter(ImageChops.lighter(r,g),bl);h=rgb.histogram();ah=alpha.histogram()
    return {"rgbPeak":max(i for i,n in enumerate(h) if n),"rgbChanged":sum(h[1:]),"rgbOver2":sum(h[3:]),"rgbOver5":sum(h[6:]),"rgbOver10":sum(h[11:]),
            "over5Bounds":rgb.point(lambda v:255 if v>5 else 0).getbbox(),"alphaPeak":max(i for i,n in enumerate(ah) if n),"alphaChanged":sum(ah[1:]),"strictPass":sum(h[6:])==0 and sum(ah[1:])==0}
def state(p):return p.evaluate("window.__MULTI.evidence()")
def tick(p,n=1):return p.evaluate("(n)=>window.__MULTI.tick(n)",n)
EVENT_CAPTURE="""() => {
  window.__MULTI_DOM_EVENTS=[];
  const record=e=>window.__MULTI_DOM_EVENTS.push({type:e.type,constructor:e.constructor.name,target:e.target.tagName,targetId:e.target.id||null,isTrusted:e.isTrusted,isPrimary:e.isPrimary??null,pointerId:e.pointerId??null,pointerType:e.pointerType??null,button:e.button,buttons:e.buttons,detail:e.detail,clientX:e.clientX,clientY:e.clientY});
  for(const t of ["pointermove","pointerdown","pointerup","pointercancel","pointerleave","click","auxclick"])document.addEventListener(t,record,true);
}"""
def brief(e):
    return {"runtime":{k:e["runtime"][k] for k in ["status","failure","revision","hitActions","rejectedInput","queuedInput","scheduler","trace"]},"rooms":{k:v["state"] for k,v in e["rooms"].items()},"backend":e["backend"]}
def click(p,key,folder):
    before=state(p);x,y=before["targets"][key];v=before["view"];screen=[v["left"]+x*v["unit"],v["top"]+y*v["unit"]]
    p.evaluate("window.__MULTI_DOM_EVENTS=[]")
    p.mouse.click(*screen)
    queued=state(p);events=p.evaluate("window.__MULTI_DOM_EVENTS")
    tick(p);after=state(p)
    evidence={"target":key,"world":[x,y],"screen":screen,"events":events,"before":brief(before),"queued":brief(queued),"afterClickTick":brief(after)}
    dump(folder/(key+"-input.json"),evidence)
    return evidence
def require(ok,label,evidence=None):
    if not ok:raise AssertionError(label+(f": {json.dumps(evidence)}" if evidence is not None else ""))
def tiny_probe(browser,out):
    p=browser.new_page(viewport={"width":320,"height":240})
    try:
        p.set_content("<style>html,body{margin:0}canvas{display:block;width:100vw;height:100vh}</style><canvas></canvas>")
        p.evaluate(EVENT_CAPTURE);p.mouse.click(150,100)
        events=p.evaluate("window.__MULTI_DOM_EVENTS")
        primary=[e for e in events if e["type"] in ("pointerdown","pointerup","click")]
        require([e["type"] for e in primary]==["pointerdown","pointerup","click"] and all(e["isTrusted"] for e in primary),"actual Chrome trusted primary event chain",events)
        data={"userAgent":p.evaluate("navigator.userAgent"),"allEvents":events,"primary":primary,"currentGlobalIsPrimaryGateWouldAccept":all(e["isPrimary"] is not False for e in primary),"samePointerId":primary[0]["pointerId"]==primary[1]["pointerId"]==primary[2]["pointerId"]}
        dump(out/"actual-chrome-pointer-semantics.json",data);return data
    finally:p.close()
def capture(p,folder,name):
    c=p.evaluate("window.__MULTI.capture()");a,b=image(c["raw"]),image(c["reference"])
    a.save(folder/(name+"-native.png"));b.save(folder/(name+"-original-scoped.png"))
    d=metrics(a,b);ImageChops.difference(a,b).convert("RGB").save(folder/(name+"-diff.png"))
    # Hide only the transparent diagnostic text overlay, never any actor.
    p.evaluate("document.querySelector('aside').style.visibility='hidden'")
    try:
        z=Image.open(io.BytesIO(p.locator("canvas").screenshot(scale="device"))).convert("RGBA")
        z.save(folder/(name+"-compositor.png"))
    finally:p.evaluate("document.querySelector('aside').style.visibility=''")
    # The logical backing may be density capped; actual compositor has its
    # CSS/device pixel dimensions. Never resize silently; report comparison
    # when dimensions identical, otherwise retain the full actual screenshot.
    screen=metrics(z,b) if z.size==b.size else {"dimensionsDiffer":True,"screen":z.size,"originalBacking":b.size}
    dump(folder/(name+"-evidence.json"),c["evidence"])
    return {"raw":d,"compositor":screen}
def prepared(browser,url,view,reduced,software):
    w,h,dpr=VIEWS[view];ctx=browser.new_context(viewport={"width":w,"height":h},device_scale_factor=dpr,reduced_motion="reduce" if reduced else "no-preference")
    p=ctx.new_page();errors=[];p.on("pageerror",lambda e:errors.append(str(e)))
    p.goto(url+"?fixture=1"+("&softwareCorrectness=1" if software else ""),wait_until="domcontentloaded")
    p.wait_for_function("window.__MULTI_READY===true||typeof window.__MULTI_ERROR==='string'",timeout=90000)
    return ctx,p,errors
def run_case(browser,url,out,view,reduced,software):
    folder=out/(view+("-reduced" if reduced else "-normal"));folder.mkdir()
    ctx,p,errors=prepared(browser,url,view,reduced,software)
    result={"view":view,"reduced":reduced,"frames":{},"failures":[],"performanceMeasured":False,"checkpoint":"startup"}
    try:
        if p.evaluate("typeof window.__MULTI_ERROR==='string'"):raise RuntimeError(p.evaluate("window.__MULTI_ERROR"))
        e=state(p);require(e["ready"] and not e["fullWorld"] and not e["runtime"]["fullWorld"],"scoped native ready",brief(e));p.evaluate(EVENT_CAPTURE)
        require(len(e["runtime"]["trace"])==30 and len([r for r in e["runtime"]["trace"] if r["key"].startswith("plate:")])==9,"exact 30-slot / 9-plate source order",brief(e))
        p.screenshot(path=str(folder/"scope-visible.png"))
        result["checkpoint"]="initial capture";result["frames"]["initial"]=capture(p,folder,"initial")
        def move(key,n=30):
            e=state(p);x,y=e["targets"][key];v=e["view"];p.mouse.move(v["left"]+x*v["unit"],v["top"]+y*v["unit"]);tick(p,n);return state(p)
        result["checkpoint"]="rolling actual source pose";e=move("rolling");q=e["rooms"]["player-room"]["state"];require(q["ordinary"] and q["drive"]["extension"]>.9 and q["riders"]==1,"one rolling player body",q);result["frames"]["rolling"]=capture(p,folder,"rolling")
        result["checkpoint"]="authored fade actual source pose";e=move("faded");q=e["rooms"]["player-room"]["state"];require(q["depthActive"] and q["drive"]["extension"]>.9 and q["riders"]==1,"one actual depth-group rolling player",q);result["frames"]["faded"]=capture(p,folder,"faded")
        result["checkpoint"]="pan action";click(p,"kitchen-pan-0",folder);tick(p,12);e=state(p);k=e["rooms"]["kitchen"]["state"];require(k["kitchen"]["serial"]==1 and k["lastTarget"]=="kitchen-pan-0","pan activation serial/owner",k)
        if reduced:require(k["kitchen"]["angles"][0]==0,"reduced pan source angle",k["kitchen"])
        else:require(abs(k["kitchen"]["angles"][0])>.001,"normal pan source motion",k["kitchen"])
        result["frames"]["pan"]=capture(p,folder,"pan")
        result["checkpoint"]="fridge action";click(p,"kitchen-fridge",folder);tick(p,40);e=state(p);k=e["rooms"]["kitchen"]["state"];require(k["kitchen"]["serial"]==2 and k["kitchen"]["cell"]>0,"fridge activation/open cell",k["kitchen"]);result["frames"]["fridge"]=capture(p,folder,"fridge")
        result["checkpoint"]="stool action";click(p,"stool-0",folder);tick(p,32);e=state(p);q=e["rooms"]["player-room"]["state"];require(q["petPose"] and q["petPose"]["seatKind"]=="stool" and q["petPose"]["seated"] and q["riders"]==1,"stool avatar landing/seated pose",q);result["frames"]["stool"]=capture(p,folder,"stool")
        result["checkpoint"]="desk action";click(p,"desk",folder);angles=[];kinds=set()
        for i in range(125):
            tick(p);q=state(p)["rooms"]["player-room"]["state"];angles.append(q["deskAngle"]);require(q["riders"]<=1,"single shared rider",q)
            if q["deskPose"]:kinds.add(q["deskPose"]["kind"])
            if i==40:result["frames"]["swivel"]=capture(p,folder,"swivel")
        q=state(p)["rooms"]["player-room"]["state"];require(q["deskPose"] and q["deskPose"]["kind"]=="settled" and q["deskPose"]["seated"],"desk settled with rider",q)
        if not reduced:require(max(angles)>6 and "swivel" in kinds,"original full chair swivel",{"peak":max(angles),"phases":list(kinds)})
        result["deskSwivel"]={"peak":max(angles),"phases":sorted(kinds)};result["frames"]["desk"]=capture(p,folder,"desk")
        result["checkpoint"]="orrery action/departure";click(p,"orrery",folder);tick(p,45);e=state(p);o=e["rooms"]["exterior-orrery"]["state"];q=e["rooms"]["player-room"]["state"];require(o["orrerySerial"]==(0 if reduced else 1) and q["petPose"] is None and q["deskPose"] is None,"orrery activation and shared desk/stool departure",{"orrery":o,"player":q});require(e["runtime"]["hitActions"]==(4 if reduced else 5),"trusted action total",e["runtime"]["hitActions"]);result["frames"]["orrery"]=capture(p,folder,"orrery")
        # The independent CDP lifecycle driver measures actual document hidden; Playwright's browser contexts cannot prove it.
        result["visibility"]={"separateActualCdpDriverRequired":True,"qualifiedHere":False}
        result["checkpoint"]="outside scope hold";orig=state(p);v=orig["view"];p.mouse.move(v["left"]+1200*v["unit"],v["top"]+720*v["unit"]);tick(p);after=state(p)
        require(after["rooms"]["player-room"]["state"]["player"]==orig["rooms"]["player-room"]["state"]["player"],"outside scope preserves visible avatar",brief(after));require(after["rooms"]["player-room"]["state"]["unsupportedPointer"]>orig["rooms"]["player-room"]["state"]["unsupportedPointer"],"outside pointer explicitly rejected by scope",brief(after))
        result["final"]=after;result["checkpoint"]="strict pixel review"
        if errors:result["failures"].extend(errors)
        if any(not f["raw"]["strictPass"] or ("strictPass" in f["compositor"] and not f["compositor"]["strictPass"]) for f in result["frames"].values()):result["failures"].append("Strict incremental projected RGB<=5 / alpha=0")
    except Exception as e:
        result["failures"].append(f"{result['checkpoint']}: {type(e).__name__}: {e!s}");p.screenshot(path=str(folder/"failure.png"))
        try:dump(folder/"failure-state.json",{"checkpoint":result["checkpoint"],"state":state(p),"events":p.evaluate("window.__MULTI_DOM_EVENTS??[]"),"errors":errors})
        except Exception as err:result["failures"].append("Failure evidence unavailable: "+repr(err))
    finally:ctx.close()
    result["strictPass"]=not result["failures"] and len(result["frames"])==9
    dump(folder/"report.json",result);return result
def main(stage,out,allow):
    out.mkdir(parents=True,exist_ok=False);server=ThreadingHTTPServer(("127.0.0.1",0),partial(Handler,directory=str(stage.resolve())));threading.Thread(target=server.serve_forever,daemon=True).start()
    url=f"http://127.0.0.1:{server.server_port}/test/native-multi-region.html";report={"scope":"three interactive original regions; 11 effects and 9 plates; 30 excluded slots","fullWorld":False,"physicalDeviceVerified":False,"performanceMeasured":False,"releaseGatePass":False,"cases":[],"failures":[]}
    try:
        with sync_playwright() as pw:
            browser=pw.chromium.launch(channel="chrome",headless=False)
            try:
                report["actualChromePointerSemantics"]=tiny_probe(browser,out);dump(out/"summary.json",report)
                ctx,p,errors=prepared(browser,url,"desktop",False,False)
                if p.evaluate("typeof window.__MULTI_ERROR==='string'"):
                    reason=p.evaluate("window.__MULTI_ERROR");report["hardwareHold"]=reason;p.screenshot(path=str(out/"hardware-hold.png"));software=True
                    if not HOLD.search(reason) or not allow:raise RuntimeError(reason)
                else:software=False;report["hardwareWitness"]=state(p)["witness"]
                ctx.close();report["correctnessOnly"]=software
                for view in VIEWS:
                    for reduced in (False,True):
                        c=run_case(browser,url,out,view,reduced,software);report["cases"].append({"view":view,"reduced":reduced,"strictPass":c["strictPass"],"failures":c["failures"]});dump(out/"summary.json",report)
            finally:browser.close()
    except Exception as e:report["failures"].append(str(e))
    finally:server.shutdown();server.server_close()
    report["correctnessPass"]=not report["failures"] and len(report["cases"])==4 and all(c["strictPass"] for c in report["cases"]);dump(out/"summary.json",report);return 0 if report["correctnessPass"] else 1
if __name__=="__main__":
    p=argparse.ArgumentParser(description=__doc__);p.add_argument("stage",type=Path);p.add_argument("out",type=Path);p.add_argument("--allow-software-correctness",action="store_true");a=p.parse_args();raise SystemExit(main(a.stage,a.out,a.allow_software_correctness))
