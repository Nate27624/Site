"""One bounded actual combined original library browser correctness case.

Original source replay only in a detached diagnostic reference; this is
not a physical performance or full-world release test.
"""
import argparse,base64,functools,http.server,io,json,pathlib,re,threading
from PIL import Image,ImageChops
from playwright.sync_api import sync_playwright
HOLD=re.compile(r"HOLD: (?:no live WebGL2 context|GPU identity unavailable|software or virtual renderer:|unrecognized GPU:)")
class Handler(http.server.SimpleHTTPRequestHandler):
    protocol_version="HTTP/1.1"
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
def wait(p,condition,timeout=30000):p.wait_for_function("()=>{if(window.__MULTI_ERROR)throw Error(window.__MULTI_ERROR);const e=window.__MULTI.evidence(),s=e.rooms['player-room'].state,l=e.rooms.library.state;return "+condition+"}",timeout=timeout)
def position(e,key):
    x,y=e["targets"][key];v=e["view"];return [v["left"]+x*v["unit"],v["top"]+y*v["unit"]]
def capture(p,folder,name,full=False):
    c=p.evaluate("window.__MULTI.capture()");e=c["evidence"];a,b=image(c["raw"]),image(c["reference"]);d=metrics(a,b)
    p.evaluate("document.querySelector('aside').style.visibility='hidden'")
    try:z=Image.open(io.BytesIO(p.locator("canvas").screenshot(scale="device",timeout=15000))).convert("RGBA")
    finally:p.evaluate("document.querySelector('aside').style.visibility=''")
    screen=metrics(z,b);sx,sy,ox,oy=e["view"]["projection"];box=(max(0,int(510*sx+ox)),max(0,int(182*sy+oy)),min(a.width,int(678*sx+ox+1)),min(a.height,int(377*sy+oy+1)))
    for im,suf in [(a,"native"),(b,"original"),(z,"compositor")]:im.crop(box).save(folder/(name+"-"+suf+".png"))
    ImageChops.difference(a.crop(box),b.crop(box)).convert("RGB").save(folder/(name+"-diff.png"))
    if full:a.save(folder/(name+"-full-native.png"));b.save(folder/(name+"-full-original.png"))
    pl=e["rooms"]["player-room"];s=pl["state"];lib=e["rooms"]["library"];l=lib["state"];r=e["libraryReplay"]
    need(r["originalStateMatches"] and r["sourceRevision"]==pl["clock"]["revision"]==lib["clock"]["revision"]==e["runtime"]["revision"] and r["foregroundPaths"]==2,"Exact independent direct authored state / same revision")
    need(s["riders"]<=1 and s.get("locatorPasses",0)<=1,"Duplicate player body")
    scopes={}
    for id in ["observatory-library","library-east","open-journal"]:
        commands=lib["slots"]["effect:"+id]["commands"];depth=0;peak=0;root=None
        for q in commands:
            if q.get("kind")=="clip-push":
                depth+=1;peak=max(peak,depth)
                if depth==1 and root is None:root=q["scope"]
            elif q.get("kind")=="clip-pop":depth-=1
            need(depth>=0,"Unbalanced original clip")
        need(depth==0,"Unclosed library stencil")
        if id!="open-journal":need(root and len(root["paths"])==2 and all(p["rule"]=="evenodd" for p in root["paths"]),"Original lectern and journal foreground exclusion missing")
        scopes[id]={"commands":len(commands),"maxDepth":peak,"foregroundPaths":len(root.get("paths",[])) if root else 0}
    after=state(p);same=e["runtime"]["revision"]==after["runtime"]["revision"]
    row={"name":name,"raw":d,"libraryContextRoi":metrics(a.crop(box),b.crop(box)),"compositorObservation":screen,"compositorSameSourceRevision":same,"sourceClock":pl["clock"],"source":{"library":l,"scope":scopes,"referenceReplay":r,"ordinary":s["ordinary"],"player":s["player"],"playerBand":s["band"],"depthIds":s["depthIds"],"riders":s["riders"],"locatorPasses":s.get("locatorPasses",0)},"backend":e["backend"],"runtime":{k:e["runtime"][k] for k in ["revision","hitActions","queuedInput","rejectedInput"]}}
    dump(folder/(name+"-evidence.json"),row);return row
def prepared(browser,url,software):
    ctx=browser.new_context(viewport={"width":960,"height":640},device_scale_factor=1,reduced_motion="no-preference");p=ctx.new_page();errs=[];p.on("pageerror",lambda e:errs.append(str(e)));p.goto(url+"?libraryFixture=1"+("&softwareCorrectness=1" if software else ""),wait_until="domcontentloaded");p.wait_for_function("window.__MULTI_READY===true||typeof window.__MULTI_ERROR==='string'",timeout=90000);return ctx,p,errs
EVENTS="""()=>{window.__libraryEvents=[];for(const type of ['pointerdown','pointerup','click'])document.addEventListener(type,e=>window.__libraryEvents.push({type:e.type,isTrusted:e.isTrusted,pointerId:e.pointerId,pointerType:e.pointerType,button:e.button,isPrimary:e.isPrimary,timeStamp:e.timeStamp,clientX:e.clientX,clientY:e.clientY}),true);}"""
def click(p,key,count):
    p.evaluate("window.__libraryEvents=[]");p.mouse.click(*position(state(p),key));wait(p,"e.runtime.hitActions==="+str(count)+" && e.runtime.queuedInput===0")
    ev=p.evaluate("window.__libraryEvents");need([e["type"] for e in ev]==["pointerdown","pointerup","click"] and all(e["isTrusted"] for e in ev) and len({e["pointerId"] for e in ev})==1,"Actual trusted original library transaction")
    return ev
def run_case(browser,url,out,software):
    folder=out/"desktop-normal";folder.mkdir();ctx,p,errs=prepared(browser,url,software)
    row={"view":"desktop","reduced":False,"frames":[],"inputs":[],"failures":[]}
    def save():dump(folder/"report.json",row)
    def record(name,full=False):row["frames"].append(capture(p,folder,name,full));save();return row["frames"][-1]
    try:
        e=state(p);need(e['ready'] and len(e["runtime"]["trace"])==40 and e["backend"]["projectedTargets"]["targetCount"]==0,"Exact combined 40/20 source scope")
        need(p.locator("canvas").count()==1 and p.locator("#daily-deep-dive").count()==1,"One visible GPU canvas / source UI island")
        uploads={k:e["backend"][k] for k in ["uploads","uploadedPixels","allocatedPixels","pages"]}
        need(uploads=={"uploads":46,"uploadedPixels":14987749,"allocatedPixels":18412633,"pages":2},"Exact immutable packed source inventory")
        p.evaluate(EVENTS);wait(p,"l.journalActive&&l.journalAge>1.65")
        p.mouse.move(*position(state(p),"library-rear"));wait(p,"s.ordinary&&s.riders===1&&s.depthIds.includes('lectern')&&l.journalActive")
        f=record("idle-journal-rear",True);need(f["source"]["library"]["journalActive"] and "lectern" in f["source"]["depthIds"],"Original idle journal and rear avatar depth")
        row["inputs"].append({"target":"journal","events":click(p,"journal",1)});wait(p,"l.target==='open-journal'&&l.journalAge>.15&&l.journalAge<1.4&&l.journalActive")
        f=record("journal-turn");need(f["source"]["library"]["events"]==1 and f["source"]["library"]["journalAge"]<1.65,"Original journal page turn state")
        row["inputs"].append({"target":"west","events":click(p,"west",2)});wait(p,"l.shelfState.every(x=>x.down)&&l.shelfState.some(x=>x.rows.some(r=>r.angles.some(a=>a>.05)))")
        f=record("both-shelves-cascade");need(f["source"]["library"]["events"]==2 and all(x["down"] for x in f["source"]["library"]["shelfState"]),"Both original bays tip")
        need(all(f["source"]["scope"][id]["foregroundPaths"]==2 for id in ["observatory-library","library-east"]),"Both moving shelves preserve book foreground")
        row["inputs"].append({"target":"east","events":click(p,"east",3)});wait(p,"l.target==='library-east'&&l.shelfState.every(x=>!x.down)&&l.shelfState.some(x=>x.rows.some(r=>r.angles.some(a=>Math.abs(a)>.01)))")
        f=record("cascade-reversal");need(f["source"]["library"]["events"]==3 and not any(x["down"] for x in f["source"]["library"]["shelfState"]),"Reversal preserves original source state")
        p.mouse.move(*position(state(p),"library-front"));wait(p,"s.ordinary&&s.riders===1&&!s.depthIds.includes('lectern')&&l.pointer[1]>339")
        f=record("front-player");need("lectern" not in f["source"]["depthIds"] and f["source"]["riders"]==1,"Original front player depth")
        e=state(p);need(e["runtime"]["hitActions"]==3 and e["rooms"]["library"]["state"]["events"]==3 and e["runtime"]["queuedInput"]==0,"Exact three source actions")
        need({k:e["backend"][k] for k in uploads}==uploads and e["backend"]["projectedTargets"]["cpuReadbacks"]==0 and e["backend"]["projectedTargets"]["targetCount"]==0,"No immutable reupload or actor targets")
        need(not errs,"Browser errors "+repr(errs));row["behaviorPass"]=True
        row["pixelPass"]=all(f["raw"]["strict"] and f["libraryContextRoi"]["strict"] for f in row["frames"]);row["pass"]=row["pixelPass"]
    except Exception as ex:row["failures"].append(str(ex));row["pass"]=False
    finally:row["browserErrors"]=errs;save();ctx.close()
    return row
def main():
    q=argparse.ArgumentParser();q.add_argument("root",type=pathlib.Path);q.add_argument("out",type=pathlib.Path);q.add_argument("--allow-software-correctness",action="store_true");a=q.parse_args();a.out.mkdir()
    server=http.server.ThreadingHTTPServer(("127.0.0.1",0),functools.partial(Handler,directory=str(a.root)));threading.Thread(target=server.serve_forever,daemon=True).start()
    url=f"http://127.0.0.1:{server.server_port}/test/native-combined-library.html";report={"fullWorld":False,"releaseGatePass":False,"physicalDeviceVerified":False,"performanceMeasured":False,"priorStrictPixelHold":True,"cases":[]}
    try:
      with sync_playwright() as pw:
        browser=pw.chromium.launch(headless=True);ctx,p,errors=prepared(browser,url,False);report["strictPreflightError"]=p.evaluate("window.__MULTI_ERROR??null");software=not p.evaluate("window.__MULTI_READY===true");ctx.close()
        need(not software or (a.allow_software_correctness and HOLD.search(report["strictPreflightError"] or "")),"Strict hardware preflight HOLD")
        report["softwareCorrectnessOnly"]=software
        report["cases"].append(run_case(browser,url,a.out,software));dump(a.out/"summary.json",report);browser.close()
    except Exception as ex:report["error"]=str(ex)
    finally:server.shutdown();server.server_close();report["behaviorPass"]=len(report["cases"])==1 and all(r.get("behaviorPass") for r in report["cases"]);report["strictPass"]=report["behaviorPass"] and all(r.get("pixelPass") for r in report["cases"]);dump(a.out/"summary.json",report)
    return 0 if report["strictPass"] else 1
if __name__=="__main__":raise SystemExit(main())
