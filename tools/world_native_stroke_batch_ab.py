"""One bounded actual ordered native stroke submission A/B; no timing claim; software correctness only."""
import argparse,base64,functools,http.server,json,pathlib,threading,traceback
from PIL import Image,ImageChops
from playwright.sync_api import sync_playwright
class Handler(http.server.SimpleHTTPRequestHandler):
    protocol_version="HTTP/1.1"
    extensions_map={**http.server.SimpleHTTPRequestHandler.extensions_map,".js":"text/javascript"}
    def log_message(self,*args):pass
class Server(http.server.ThreadingHTTPServer):daemon_threads=True;request_queue_size=64
def need(ok,msg):
    if not ok:raise AssertionError(msg)
def dump(path,x):path.write_text(json.dumps(x,indent=2))
def witness(e):
    r=e["runtime"];b=e["backend"]
    return {"revision":r["revision"],"hitActions":r["hitActions"],"queuedInput":r["queuedInput"],"rejectedInput":r["rejectedInput"],"frames":b["frames"],"calls":b["calls"],"lastRuns":b["lastRuns"],"uploads":b["uploads"],"uploadedPixels":b["uploadedPixels"],"allocatedPixels":b["allocatedPixels"],"pages":b["pages"]}
def save_png(path,data):path.write_bytes(base64.b64decode(data.split(",",1)[1]))
def metrics(a,b):
    a,b=(Image.open(p).convert("RGBA") for p in [a,b]);need(a.size==b.size,"Size mismatch")
    r,g,bl,al=ImageChops.difference(a,b).split();rgb=ImageChops.lighter(ImageChops.lighter(r,g),bl);h=rgb.histogram();ah=al.histogram()
    return {"peak":max(i for i,n in enumerate(h) if n),"over5":sum(h[6:]),"changed":sum(h[1:]),"alphaChanged":sum(ah[1:]),"pixelCount":a.width*a.height}
# Read-only instrumentation records actual GL stencil clear and mark calls.
# No GL state changes, no command replacement, no browser timing assertions.
PROBE="""(()=>{
 const states=new WeakMap(),ids=new WeakMap();let serial=0,marks=[],clears=[],drawCalls=[],instanceCalls=[];
 const p=WebGL2RenderingContext.prototype;
 const state=gl=>{let s=states.get(gl);if(!s){s={scissor:[0,0,0,0],scissorOn:false,mask:255,color:[true,true,true,true],target:0};states.set(gl,s);}return s};
 const wrap=(k,observe)=>{const f=p[k];p[k]=function(...a){const r=f.apply(this,a);observe(this,a,state(this));return r;};};
 wrap('scissor',(g,a,s)=>s.scissor=a.slice());
 wrap('enable',(g,a,s)=>{if(a[0]===g.SCISSOR_TEST)s.scissorOn=true;});
 wrap('disable',(g,a,s)=>{if(a[0]===g.SCISSOR_TEST)s.scissorOn=false;});
 wrap('stencilMask',(g,a,s)=>s.mask=a[0]);
 wrap('colorMask',(g,a,s)=>s.color=a.slice());
 wrap('bindFramebuffer',(g,a,s)=>{const f=a[1];if(f&&!ids.has(f))ids.set(f,++serial);s.target=f?ids.get(f):0;});
 wrap('clear',(g,a,s)=>{if(a[0]&g.STENCIL_BUFFER_BIT)clears.push({target:s.target,mask:s.mask,scissorOn:s.scissorOn,rect:s.scissor.slice()});});
 wrap('drawArrays',(g,a,s)=>{drawCalls.push({target:s.target,mode:a[0],count:a[2],mask:s.mask});if(a[0]===g.TRIANGLES&&a[1]===0&&a[2]===3&&s.color.every(v=>v===false))marks.push({target:s.target,mask:s.mask,scissorOn:s.scissorOn,rect:s.scissor.slice()});});
 wrap('drawArraysInstanced',(g,a,s)=>{instanceCalls.push({target:s.target,mode:a[0],count:a[2],instances:a[3],mask:s.mask});});
 Object.defineProperty(window,'__MARK_PROBE',{value:{reset(){marks=[];clears=[];drawCalls=[];instanceCalls=[];},read(){return {marks:structuredClone(marks),clears:structuredClone(clears),drawCalls:structuredClone(drawCalls),instanceCalls:structuredClone(instanceCalls)}}}});
})()"""
def main(stage,out):
    out.mkdir(parents=True,exist_ok=True)
    server=Server(("127.0.0.1",0),functools.partial(Handler,directory=str(stage)));threading.Thread(target=server.serve_forever,daemon=True).start()
    report={"behaviorPass":False,"rawParityPass":False,"compositorParityPass":False,"strictOriginalVisualQualified":False,"physicalDeviceVerified":False,"performanceMeasured":False,"fullWorld":False,"arms":{},"comparisons":[]}
    def save():dump(out/"report.json",report)
    save()
    with sync_playwright() as pw:
      browser=pw.chromium.launch(headless=True,args=["--use-angle=swiftshader","--enable-unsafe-swiftshader"])
      try:
        url=f"http://127.0.0.1:{server.server_port}/test/native-stroke-batch-ab.html?strokeBatchAB=1&softwareCorrectness=1"
        arms={}
        for name,flag in [("baseline",0),("bounded",1)]:
            page=browser.new_page(viewport={"width":960,"height":640},device_scale_factor=1,reduced_motion="no-preference")
            page.add_init_script(PROBE);errors=[];page.on("pageerror",lambda e:errors.append(str(e)))
            page.goto(url+f"&strokeBatch={flag}",wait_until="domcontentloaded");page.wait_for_function("!!window.__MULTI_READY||window.__MULTI_ERROR",timeout=30000)
            need(page.evaluate("!!window.__MULTI_READY"),page.evaluate("window.__MULTI_ERROR"))
            def state():return page.evaluate("__MULTI.evidence()")
            def step(n=1):
                page.evaluate(f"__MULTI.tick({n})");need(not page.evaluate("window.__MULTI_ERROR??null"),"runtime error")
            def capture(phase):
                stem=name+"-"+phase
                before=state();page.evaluate("__MARK_PROBE.reset()");c=page.evaluate("__MULTI.capture()");e=c["evidence"];p=page.evaluate("__MARK_PROBE.read()")
                if flag:
                    prior=before["backend"]["strokeBatch"];after=e["backend"]["strokeBatch"];need(after["enabled"],"Optional stroke batch disabled");p["strokeDelta"]={k:after[k]-prior[k] for k in ("batches","groups","fallbackGroups","culledGroups","vertexBytes")}
                p["backendCallDelta"]=e["backend"]["calls"]-before["backend"]["calls"]
                dump(out/(stem+"-state.json"),e);dump(out/(stem+"-gl.json"),p);save_png(out/(stem+"-raw.png"),c["raw"])
                row={"phase":phase,**witness(e),"libraryState":e["rooms"]["library"]["state"],"libraryClock":e["rooms"]["library"]["clock"],"markCalls":len(p["marks"]),"markPixels":sum(m["rect"][2]*m["rect"][3] for m in p["marks"]),"clearCalls":len(p["clears"])}
                report["arms"][name]["captures"].append(row);save()
                page.evaluate("document.querySelector('aside').style.visibility='hidden'")
                try:
                    page.screenshot(path=str(out/(stem+"-compositor.png")),timeout=5000,scale="device")
                    row["rawVsCompositor"]=metrics(out/(stem+"-raw.png"),out/(stem+"-compositor.png"))
                except Exception as exc:row["compositorHold"]=str(exc)[:500]
                finally:page.evaluate("document.querySelector('aside').style.visibility=''")
                save();return e,p
            e=state();report["arms"][name]={"initial":witness(e),"captures":[]};save()
            need(e["boundedMark"] is True and e["strokeBatch"]==bool(flag) and e["witness"]["correctnessOnly"] and e["denseAtlas"],"Exact software-only A/B mode")
            if flag:need(e["backend"]["strokeBatch"]["enabled"],"Actual GL stroke batch capability held")
            need(len(e["runtime"]["trace"])==51 and e["backend"]["pages"]==2 and e["backend"]["allocatedPixels"]==17777160 and e["backend"]["uploads"]==54 and e["backend"]["uploadedPixels"]==16476022,"Exact source atlas")
            need(e["rooms"]["library"]["state"]["events"]==0,"Unexpected initial library action")
            p=state();x,y=p["targets"]["journal"];v=p["view"];prior=p["runtime"]["hitActions"]
            page.mouse.click(v["left"]+x*v["unit"],v["top"]+y*v["unit"]);step(3)
            e=state();dump(out/(name+"-journal-action.json"),e);report["arms"][name]["action"]=witness(e);save()
            need(e["runtime"]["hitActions"]==prior+1 and e["runtime"]["queuedInput"]==0 and e["runtime"]["rejectedInput"]==0 and e["rooms"]["library"]["state"]["target"]=="open-journal" and e["rooms"]["library"]["state"]["events"]==1,"Exact trusted journal action")
            need(e["rooms"]["library"]["state"]["journalActive"],"Journal source not active")
            def tree_move(phase,point,expected):
                v=state()["view"];p=state();before=p["runtime"]["hitActions"]
                page.mouse.move(v["left"]+point[0]*v["unit"],v["top"]+point[1]*v["unit"]);step(1)
                p=state();f=p["rooms"]["player-room"]["state"]
                dump(out/(name+"-"+phase+"-move.json"),p)
                report["arms"][name][phase+"Move"]={"point":f["player"],"staticTreeMask":f.get("staticTreeMask"),"depthActive":f["depthActive"],"depthIds":f["depthIds"],"riders":f["riders"],"locatorPasses":f.get("locatorPasses",0),"cursor":p["cursor"],"journalActive":p["rooms"]["library"]["state"]["journalActive"],**witness(p)};save()
                need(f["player"] is not None and max(abs(f["player"][i]-point[i]) for i in range(2))<=2.5 and f["band"]=="tree","Actual trusted tree move failed")
                need(f["staticTreeMask"]==expected and f["ordinary"] and f["depthActive"]==expected and f["riders"]==1 and f.get("locatorPasses",0)==(0 if expected else 1) and p["cursor"]=="none","Actual tree mask/locator decision failed")
                need(set(f["depthIds"])=={"tree-roots","pond-lamp"} and p["rooms"]["library"]["state"]["journalActive"],"Original static depth ids or journal phase changed")
                need(p["runtime"]["hitActions"]==before and p["runtime"]["queuedInput"]==0 and p["runtime"]["rejectedInput"]==0,"Tree move generated or rejected a route")
                groups=p["backend"]["depth"]["groups"]
                result=capture(phase);q=result[0]
                need(q["rooms"]["library"]["state"]["journalActive"],"Journal ended before overlap capture")
                need(q["rooms"]["player-room"]["state"]["staticTreeMask"]==expected and (q["backend"]["depth"]["groups"]>groups)==expected,"Actual depth-group split not exercised as intended")
                return result
            locator=tree_move("active-locator",[128,476],False)
            masked=tree_move("active-masked",[136,480],True)
            e=state();need(not errors and e["backend"]["uploads"]==54 and e["backend"]["pages"]==2 and e["backend"]["allocatedPixels"]==17777160 and e["runtime"]["hitActions"]==1,"Source error/atlas/action changed")
            report["arms"][name]["pageErrors"]=errors;save()
            arms[name]={"active-locator":locator,"active-masked":masked};page.close()
        for phase in ("active-locator","active-masked"):
            old,op=arms["baseline"][phase];new,np=arms["bounded"][phase]
            need(old["runtime"]["revision"]==new["runtime"]["revision"] and old["rooms"]["library"]["clock"]==new["rooms"]["library"]["clock"],"Mismatched source revision/clock")
            need(old["rooms"]["library"]==new["rooms"]["library"] and old["runtime"]["trace"]==new["runtime"]["trace"],"Actor commands or source order changed")
            need(old["rooms"]==new["rooms"],"Shared source state changed")
            delta=np["strokeDelta"];groups,batches=delta["groups"],delta["batches"]
            need(groups>=40 and batches>0 and batches<=4 and delta["fallbackGroups"]==0,"Expected bounded coherent stroke runs")
            need(len(op["marks"])-len(np["marks"])==groups and len(op["clears"])-len(np["clears"])==groups,"Per-path eliminated mark/clear counts mismatch")
            # Remaining scope operations stay in exact original order; only
            # eliminated child-stroke operations may have disappeared.
            def subsequence(a,b):
                j=0
                for x in a:
                    if j<len(b) and x==b[j]:j+=1
                return j==len(b)
            need(subsequence(op["marks"],np["marks"]) and subsequence(op["clears"],np["clears"]),"Remaining stencil state/order altered")
            oldDraws=len(op["drawCalls"])+len(op["instanceCalls"]);newDraws=len(np["drawCalls"])+len(np["instanceCalls"])
            need(oldDraws-newDraws==2*groups-batches and op["backendCallDelta"]-np["backendCallDelta"]==2*groups-batches,"Actual recorded draw reduction inconsistent")
            ra=metrics(out/f"baseline-{phase}-raw.png",out/f"bounded-{phase}-raw.png")
            row={"phase":phase,"sameSourceRevision":old["runtime"]["revision"],"actorStateAndCommandOrderIdentical":True,"oldClearCalls":len(op["clears"]),"newClearCalls":len(np["clears"]),"oldMarkCalls":len(op["marks"]),"newMarkCalls":len(np["marks"]),"oldDrawCalls":oldDraws,"newDrawCalls":newDraws,"drawReduction":oldDraws-newDraws,"strokeGroups":groups,"strokeBatches":batches,"strokeDelta":delta,"oldBackendCalls":op["backendCallDelta"],"newBackendCalls":np["backendCallDelta"],"rawParity":ra}
            p,q=out/f"baseline-{phase}-compositor.png",out/f"bounded-{phase}-compositor.png"
            if p.exists() and q.exists():row["compositorParity"]=metrics(p,q)
            else:row["compositorHold"]="Bounded compositor unavailable in one or both modes"
            report["comparisons"].append(row);save()
            need(ra["peak"]==0 and ra["alphaChanged"]==0,"Actual raw baseline/opt-in pixels differ")
        report["behaviorPass"]=True;report["rawParityPass"]=True
        report["compositorParityPass"]=all("compositorParity" in r and r["compositorParity"]["peak"]==0 and r["compositorParity"]["alphaChanged"]==0 for r in report["comparisons"]);save()
        need(report["compositorParityPass"],"Compositor parity not established")
      except Exception as exc:report["failure"]=str(exc);report["traceback"]=traceback.format_exc()
      finally:save();print(json.dumps({"behaviorPass":report["behaviorPass"],"rawParityPass":report["rawParityPass"],"compositorParityPass":report["compositorParityPass"],"failure":report.get("failure"),"comparisons":report["comparisons"],"moves":{k:{n:v for n,v in a.items() if n.endswith("Move")} for k,a in report["arms"].items()}}));browser.close()
    server.shutdown()
    if not (report["behaviorPass"] and report["rawParityPass"] and report["compositorParityPass"]):raise SystemExit(1)
if __name__=="__main__":
    p=argparse.ArgumentParser();p.add_argument("stage",type=pathlib.Path);p.add_argument("out",type=pathlib.Path);a=p.parse_args();main(a.stage.resolve(),a.out.resolve())
