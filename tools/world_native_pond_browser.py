"""Actual native pond source-clock browser correctness, no software timing claim."""
import argparse,base64,functools,http.server,io,json,pathlib,re,threading,traceback
from PIL import Image,ImageChops
from playwright.sync_api import sync_playwright
HOLD=re.compile(r"HOLD: (?:no live WebGL2 context|GPU identity unavailable|software or virtual renderer:|unrecognized GPU:)")
class Handler(http.server.SimpleHTTPRequestHandler):
    protocol_version="HTTP/1.1"
    extensions_map={**http.server.SimpleHTTPRequestHandler.extensions_map,".js":"text/javascript"}
    def log_message(self,*args):pass
class Server(http.server.ThreadingHTTPServer):daemon_threads=True;request_queue_size=64
def need(ok,msg):
    if not ok:raise AssertionError(msg)
def dump(path,x):path.write_text(json.dumps(x,indent=2))
def image(data):return Image.open(io.BytesIO(base64.b64decode(data.split(",",1)[1]))).convert("RGBA")
def metrics(a,b):
    need(a.size==b.size,"Actual source/compositor size mismatch")
    r,g,bl,alpha=ImageChops.difference(a,b).split();rgb=ImageChops.lighter(ImageChops.lighter(r,g),bl);h=rgb.histogram();ah=alpha.histogram()
    return {"peak":max(i for i,n in enumerate(h) if n),"over5":sum(h[6:]),"changed":sum(h[1:]),"alphaPeak":max(i for i,n in enumerate(ah) if n),"alphaChanged":sum(ah[1:]),"strict":sum(h[6:])==0 and sum(ah[1:])==0}
def state(p):return p.evaluate("window.__MULTI.evidence()")
def step(p,n):
    p.evaluate(f"window.__MULTI.tick({n})");e=state(p);need(not p.evaluate("window.__MULTI_ERROR??null"),"Native runtime error");return e
def position(e,key):
    x,y=e["targets"][key];v=e["view"];return [v["left"]+x*v["unit"],v["top"]+y*v["unit"]]
def pond_state(e):return e["rooms"]["pond"]["state"]["pond"]
def phases(e):return [q["nativeTileTop"] for q in e["rooms"]["pond"]["slots"]["hook:waterfall"]["commands"]]
def record(p,folder,name):
    c=p.evaluate("window.__MULTI.capture()");e=c["evidence"];a,b=image(c["raw"]),image(c["reference"]);d=metrics(a,b);sx,sy,ox,oy=e["view"]["projection"]
    roi=(max(0,int(25*sx+ox)),max(0,int(475*sy+oy)),min(a.width,int(465*sx+ox+1)),min(a.height,int(818*sy+oy+1)))
    p.evaluate("document.querySelector('aside').style.visibility='hidden'")
    try:compositor=Image.open(io.BytesIO(p.locator("canvas").screenshot(scale="device"))).convert("RGBA")
    finally:p.evaluate("document.querySelector('aside').style.visibility=''")
    for im,suf in [(a,"native"),(b,"original"),(compositor,"compositor")]:im.crop(roi).save(folder/(name+"-"+suf+".png"))
    ImageChops.difference(a.crop(roi),b.crop(roi)).convert("RGB").save(folder/(name+"-diff.png"))
    q=e["rooms"]["pond"];slots=q["slots"];g=e["backend"]["nativeSpriteShadows"];need(g["targetCount"]==2 and g["cpuPixelUploads"]==g["cpuReadbacks"]==0 and g["residentBytes"]==262144,"Exact bounded GPU source shadow targets")
    need(len([v for v in slots["effect:pond-surface"]["commands"] if v.get("kind")=="native-sprite-shadow-group"])==2 and slots["effect:pond-surface"]["commands"][-2]["key"]=="lilies","Original ordered source fish/shadows/lilies")
    after=state(p);same=e["runtime"]["revision"]==after["runtime"]["revision"]
    result={"name":name,"raw":d,"contextRoi":metrics(a.crop(roi),b.crop(roi)),"compositorObservation":metrics(compositor,b),"compositorSameSourceRevision":same,"compositorIncludesOriginalDomUI":True,"pond":q["state"],"waterfallPhases":phases(e),"flightCommands":len(slots["effect:pond-flight"]["commands"]),"shadow":g,"backend":{k:e["backend"][k] for k in ["uploads","allocatedPixels","pages","lastRuns"]},"runtime":{k:e["runtime"][k] for k in ["revision","hitActions","queuedInput","rejectedInput"]}}
    dump(folder/(name+"-evidence.json"),result);return result
EVENTS="""()=>{window.__pondEvents=[];for(const type of ['pointerdown','pointerup','click'])document.addEventListener(type,e=>window.__pondEvents.push({type:e.type,isTrusted:e.isTrusted,pointerId:e.pointerId,pointerType:e.pointerType,button:e.button,isPrimary:e.isPrimary,timeStamp:e.timeStamp,clientX:e.clientX,clientY:e.clientY}),true);}"""
def click(p,key):
    p.evaluate("window.__pondEvents=[]");x,y=position(state(p),key);p.mouse.move(x,y);p.mouse.click(x,y)
    for _ in range(3):
        if not state(p)["runtime"]["queuedInput"]:break
        step(p,1)
    e=state(p);need(e["runtime"]["queuedInput"]==0,"Trusted source queue not drained");ev=p.evaluate("window.__pondEvents");need([x["type"] for x in ev]==["pointerdown","pointerup","click"] and all(x["isTrusted"] for x in ev) and len({x["pointerId"] for x in ev})==1,"Actual trusted pond gesture")
    return e,ev
def prepared(browser,url,reduced,software):
    w,h,dpr=(390,844,2) if reduced else (1280,720,1)
    c=browser.new_context(viewport={"width":w,"height":h},device_scale_factor=dpr,reduced_motion="reduce" if reduced else "no-preference");p=c.new_page();errs=[];p.on("pageerror",lambda er:errs.append(str(er)));p.goto(url+"?pondFixture=1"+("&softwareCorrectness=1" if software else ""),wait_until="domcontentloaded");p.wait_for_function("window.__MULTI_READY===true||typeof window.__MULTI_ERROR==='string'",timeout=90000);return c,p,errs
def run_case(browser,url,out,reduced,software):
    folder=out/("mobile-reduced" if reduced else "desktop-normal");folder.mkdir();ctx,p,errors=prepared(browser,url,reduced,software);row={"reduced":reduced,"frames":[],"errors":[]}
    def save():dump(folder/"report.json",row)
    def capture(name):row["frames"].append(record(p,folder,name));save()
    try:
        need(p.evaluate("window.__MULTI_READY===true"),p.evaluate("window.__MULTI_ERROR??''"));e=state(p);need(len(e["runtime"]["trace"])==41 and e["backend"]["allocatedPixels"]==18692563 and e["backend"]["pages"]==2,"Exact scoped 41/19 and native atlas plan")
        need(p.locator("canvas").count()==1 and p.locator("#daily-deep-dive").count()==1,"One visible renderer and original UI owner")
        p.evaluate(EVENTS);capture("initial");e,ev=click(p,"pond");row["trustedInput"]=ev;need(e["runtime"]["hitActions"]==1 and pond_state(e)["feeds"]==1,"Actual original pond feed route")
        capture("fed");first=row["frames"][0];fed=row["frames"][1]
        if reduced:
            need(fed["pond"]["pond"]["bites"]==[3,2] and fed["flightCommands"]==0 and fed["waterfallPhases"]==first["waterfallPhases"],"Exact original reduced no-flight quiet feed and still waterfall")
        else:
            need(fed["flightCommands"]>0 and fed["waterfallPhases"]!=first["waterfallPhases"],"Actual original airborne food and changing waterfall phase")
            # Fixed source scheduler advances 3 native 60Hz steps/callback,
            # one actual backing draw per callback; deliberately not a timing test.
            for i in range(60):
                e=step(p,10);s=pond_state(e)
                if sum(s["bites"])>0 and any(f["mode"]=="linger" for f in s["fish"]):break
            need(sum(pond_state(e)["bites"])>0 and any(f["mode"]=="linger" for f in pond_state(e)["fish"]),"Original slow feeding and post-bite linger not observed in bounded 30s source clock")
            capture("bite-linger")
        # Ensure original unsupported shore actions remain held, not mislabeled as pond effects.
        e=state(p);need(e["rooms"]["pond"]["state"]["heldAnimals"]==["effect:frog","effect:frog-flight","effect:frog-splash","effect:turtle"],"Explicit held original shore actors")
        need(not errors,"Actual browser errors "+repr(errors));row["behaviorPass"]=True;row["pixelPass"]=all(f["raw"]["strict"] and f["contextRoi"]["strict"] for f in row["frames"]);row["pass"]=row["pixelPass"]
    except Exception as ex:row["errors"].append(str(ex));row["pass"]=False;(folder/"exception.txt").write_text(traceback.format_exc())
    finally:row["browserErrors"]=errors;save();ctx.close()
    return row
def main():
    q=argparse.ArgumentParser();q.add_argument("root",type=pathlib.Path);q.add_argument("out",type=pathlib.Path);q.add_argument("--allow-software-correctness",action="store_true");a=q.parse_args();a.out.mkdir()
    server=Server(("127.0.0.1",0),functools.partial(Handler,directory=str(a.root)));threading.Thread(target=server.serve_forever,daemon=True).start()
    url=f"http://127.0.0.1:{server.server_port}/test/native-pond-browser.html";report={"fullWorld":False,"releaseGatePass":False,"physicalDeviceVerified":False,"performanceMeasured":False,"manualFixedSourceClock":True,"cases":[]}
    try:
      with sync_playwright() as pw:
        browser=pw.chromium.launch(headless=True);ctx,p,errors=prepared(browser,url,False,False);report["strictPreflightError"]=p.evaluate("window.__MULTI_ERROR??null");software=not p.evaluate("window.__MULTI_READY===true");ctx.close()
        need(not software or (a.allow_software_correctness and HOLD.search(report["strictPreflightError"] or "")),"Strict hardware preflight HOLD")
        report["softwareCorrectnessOnly"]=software
        for reduced in (False,True):report["cases"].append(run_case(browser,url,a.out,reduced,software));dump(a.out/"summary.json",report)
        browser.close()
    except Exception as ex:report["error"]=str(ex)
    finally:server.shutdown();server.server_close();report["behaviorPass"]=len(report["cases"])==2 and all(r.get("behaviorPass") for r in report["cases"]);report["strictPass"]=report["behaviorPass"] and all(r.get("pixelPass") for r in report["cases"]);dump(a.out/"summary.json",report)
    return 0 if report["strictPass"] else 1
if __name__=="__main__":raise SystemExit(main())
