"""Single actual browser puppy RGBA qualification; strict hardware first.
Loopback software diagnostic only after hardware HOLD. No deployment."""
import argparse,base64,functools,http.server,json,pathlib,threading,time,traceback
from playwright.sync_api import sync_playwright
class Handler(http.server.SimpleHTTPRequestHandler):
    protocol_version="HTTP/1.1"
    extensions_map={**http.server.SimpleHTTPRequestHandler.extensions_map,".js":"text/javascript"}
    def log_message(self,*a):pass
class Server(http.server.ThreadingHTTPServer):daemon_threads=True
PROBE="""(()=>{const c={fetch:0,decode:0,raf:0,contexts:0,uploads:0,draws:0,readbacks:0,events:[]};function wrap(o,k,n){let f=o[k];o[k]=function(...a){c[n]++;return f.apply(this,a)}}wrap(window,'fetch','fetch');wrap(window,'createImageBitmap','decode');wrap(window,'requestAnimationFrame','raf');wrap(HTMLCanvasElement.prototype,'getContext','contexts');for(let [k,n] of [['texImage2D','uploads'],['texStorage2D','uploads'],['texSubImage2D','uploads'],['drawArrays','draws'],['drawArraysInstanced','draws'],['readPixels','readbacks']])wrap(WebGL2RenderingContext.prototype,k,n);for(const type of ['pointerdown','pointerup','click','visibilitychange'])document.addEventListener(type,e=>{c.events.push({type,isTrusted:e.isTrusted,hidden:document.hidden,pointerId:e.pointerId??null});if(c.events.length>200)c.events.shift();},{capture:true,passive:true});window.__PROBE=()=>JSON.parse(JSON.stringify(c));})()"""
def require(ok,msg):
    if not ok:raise AssertionError(msg)
def png(path,value):path.write_bytes(base64.b64decode(value.split(",",1)[1]))
def main(stage,out):
    out.mkdir(parents=True,exist_ok=True)
    server=Server(("127.0.0.1",0),functools.partial(Handler,directory=str(stage)));threading.Thread(target=server.serve_forever,daemon=True).start()
    origin=f"http://127.0.0.1:{server.server_port}";url=origin+"/test/native-puppy-rgba-diagnostic.html?puppyDiagnostic=1"
    report={"passed":False,"source":"50094a979a9cc7a928be78e374946059470a5ecc","performanceMeasured":False,"physicalDeviceVerified":False,"fullWorld":False,"releaseGatePass":False,"labDepthHeld":True,"pageErrors":[],"foreignRequests":[],"captures":[]}
    def save():(out/"report.json").write_text(json.dumps(report,indent=2))
    def page_for(browser,reduced=False,soft=False):
        ctx=browser.new_context(viewport={"width":960,"height":640},device_scale_factor=1,reduced_motion="reduce" if reduced else "no-preference")
        page=ctx.new_page();page.add_init_script(PROBE);page.bring_to_front()
        page.on("pageerror",lambda e:report["pageErrors"].append(str(e)))
        page.on("request",lambda r:report["foreignRequests"].append(r.url) if r.url.startswith(("http:","https:")) and not r.url.startswith(origin+"/") else None)
        page.goto(url+("&softwareCorrectness=1" if soft else ""),wait_until="domcontentloaded")
        page.wait_for_function("window.__NATIVE_ERROR||window.__NATIVE_READY",timeout=60000)
        return ctx,page
    def ev(page):return page.evaluate("__PUPPY.evidence()")
    def capture(page,name):
        c=page.evaluate("__PUPPY.capture()")
        for k in ("raw","reference","gpuLocal"):png(out/(name+"-"+k+".png"),c.pop(k))
        c["name"]=name;c["trustedEvents"]=page.evaluate("__PROBE().events");report["captures"].append(c);save()
        local=c["local"];e=c["evidence"];b=e["backend"]
        require(local["alphaPeak"]==0 and local["over5"]==0 and local["opaqueCount"]>0 and local["opaqueOver5"]==0,"Original actual local alpha/RGBA mismatch "+name)
        
        require(e["fullSequenceFrozen"] and e["fullCommandCount"]>50 and e["fullDrawChecks"]>0 and not e["fullDrawErrors"],"Full authoritative frozen draw required")
        require(b["uploads"]==56 and b["allocatedPixels"]==17777160 and b["pages"]==2 and b["heldPuppyRGBA"]["depthUploads"]==0,"Exact immutable allocation and R8 hold")
        require(b["sharedActorTransaction"]["maxPuppyBytes"]<=12288 and b["sharedActorTransaction"]["maxProjectedBytes"]<=80000 and b["persistentScreens"]["guards"]==2*b["sharedActorTransaction"]["dirtyBatches"],"Single shared dirty guard and caps")
        require(c["hitWorld"] is not None,"Current original opaque hit witness")
        c["context"]=page.evaluate("__PUPPY.context()");require(c["context"]["revision"]==c["revision"],"Context must use saved exact local frame");save()
        require(c["context"].get("over5",0)==0,"Opaque contextual original puppy sample mismatch "+name)
        if c["context"]["status"]!="compared":report["contextualHeld"]=True;save()
        return c
    def css(e,p):v=e["view"];return v["left"]+p[0]*v["unit"],v["top"]+p[1]*v["unit"]
    try:
      with sync_playwright() as pw:
        strict=pw.chromium.launch(headless=False,args=["--no-first-run"])
        ctx,page=page_for(strict)
        state=page.evaluate("()=>({ready:!!window.__NATIVE_READY,error:window.__NATIVE_ERROR??null,probe:__PROBE()})")
        report["strictPreflight"]=state;save()
        use_soft=not state["ready"]
        if use_soft:
            require(state["error"]=="Error: HOLD: no live WebGL2 context" and state["probe"]["contexts"]==1 and not state["ready"] and all(state["probe"][k]==0 for k in ["fetch","decode","raf","uploads","draws","readbacks"]),"Strict hardware HOLD was not early/clean")
            ctx.close();strict.close()
            browser=pw.chromium.launch(headless=False,args=["--use-angle=swiftshader","--enable-unsafe-swiftshader","--no-first-run"])
            ctx,page=page_for(browser,soft=True)
            require(page.evaluate("window.__NATIVE_READY===true"),page.evaluate("window.__NATIVE_ERROR"))
        else:browser=strict
        report["softwareCorrectness"]=use_soft;save()
        for reduced in (False,True):
            if reduced:
                ctx.close();ctx,page=page_for(browser,reduced=True,soft=use_soft)
                require(page.evaluate("window.__NATIVE_READY===true"),page.evaluate("window.__NATIVE_ERROR"))
            name="reduced" if reduced else "normal"
            initial=capture(page,name+"-rest");a=initial["evidence"]["runtime"]["hitActions"];serial=initial["evidence"]["sourceState"]["source"]["serial"]
            point=css(initial["evidence"],initial["hitWorld"]);page.mouse.move(*point);page.mouse.down();page.mouse.up()
            page.wait_for_function("(a)=>__PUPPY.evidence().runtime.hitActions===a+1",arg=a,timeout=10000)
            if not reduced:page.wait_for_function("(s)=>__PUPPY.evidence().sourceState.source.serial===s+1&&__PUPPY.evidence().sourceState.source.pose.hop>0.02",arg=serial,timeout=10000)
            after=capture(page,name+"-clicked")
            expected_serial=serial if reduced else serial+1
            require(after["evidence"]["sourceState"]["source"]["serial"]==expected_serial,"Original reduced/click serial")
            if not reduced:
                page.wait_for_function("__PUPPY.evidence().sourceState.source.pose.age>=0.92",timeout=15000)
                idle=capture(page,"normal-rest-again");a=idle["evidence"]["runtime"]["hitActions"];m=idle["evidence"]["runtime"]["independentMonitorActions"]
                page.mouse.move(*css(idle["evidence"],idle["hitWorld"]));page.mouse.down();mon=page.evaluate("__PUPPY.monitor");require(mon is not None,"Original monitor hit")
                page.mouse.move(*css(idle["evidence"],mon),steps=3);page.mouse.up()
                page.wait_for_function("(m)=>__PUPPY.evidence().runtime.independentMonitorActions===m+1",arg=m,timeout=10000)
                drag=capture(page,"normal-drag-monitor");require(drag["evidence"]["runtime"]["hitActions"]==a,"Dog down must consume generic route")
                before=ev(page);other=ctx.new_page();other.goto("about:blank");other.bring_to_front()
                page.wait_for_function("document.hidden",timeout=10000);hidden0=ev(page);time.sleep(.3);hidden1=ev(page)
                require(hidden0["backend"]["frames"]==hidden1["backend"]["frames"] and hidden0["puppyTransfers"]==hidden1["puppyTransfers"] and hidden1["hiddenTransfers"]==hidden1["hiddenDraws"]==0,"Actual hidden work")
                require(hidden1["runtime"]["assetRegistry"]["retainedBitmaps"]==2,"Retained verified source lease")
                page.bring_to_front();page.wait_for_function("!document.hidden",timeout=10000);returned=capture(page,"normal-return")
                require(returned["evidence"]["runtime"]["bootCount"]==before["runtime"]["bootCount"] and returned["evidence"]["runtime"]["assetRegistry"]["retainedBitmaps"]==2 and returned["evidence"]["puppyTransfers"]>hidden1["puppyTransfers"],"Warm same registry and dirty puppy refresh")
                report["visibility"]={"before":before,"hidden0":hidden0,"hidden1":hidden1,"returned":returned["evidence"]};other.close();save()
            probe=page.evaluate("__PROBE()")
            require(any(e["type"]=="pointerdown" and e["isTrusted"] for e in probe["events"]) and any(e["type"]=="click" and e["isTrusted"] for e in probe["events"]),"Trusted physical input fixture events")
            report[name+"-events"]=probe["events"];save()
            page.evaluate("document.querySelector('aside').style.visibility='hidden'");page.screenshot(path=str(out/(name+"-compositor.png")))
        ctx.close();browser.close()
        require(not report["pageErrors"] and not report["foreignRequests"],"Unexpected browser errors or nonlocal requests")
        report["componentPassed"]=True;report["passed"]=not report.get("contextualHeld",False);save()
        require(report["passed"],"Local/interaction component passed but unresolved contextual support remains HOLD")
    except Exception as exc:
      report["failure"]=str(exc);report["traceback"]=traceback.format_exc();raise
    finally:save();server.shutdown()
if __name__=="__main__":
 p=argparse.ArgumentParser();p.add_argument("stage",type=pathlib.Path);p.add_argument("out",type=pathlib.Path);a=p.parse_args();main(a.stage.resolve(),a.out.resolve())
