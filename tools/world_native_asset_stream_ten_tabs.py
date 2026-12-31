"""Real headed native CDP ten-tab streamed texture lifecycle correctness only, no FPS or physical RAM claim."""
import argparse,base64,hashlib,http.server,json,queue,subprocess,tempfile,threading,time,traceback
from pathlib import Path
from urllib.parse import urlsplit
NODE_BRIDGE_PATH=Path(__file__).with_name("world_native_asset_stream_ten_cdp_bridge.mjs")
NODE_BRIDGE_SHA="a7fe97e6e04460d2f7c9748d80439c48d5bb6a0652f00d23e098f9a5a551abf9"
sha=lambda b:hashlib.sha256(b).hexdigest()
def require(ok,message):
    if not ok:raise AssertionError(message)
LIFECYCLE_PROBE_JS="""(()=>{
 const live=new WeakSet();const n={fetch:0,decode:0,contexts:0,textureAllocations:0,textureUploads:0,draws:0,openBitmaps:0,peakOpenBitmaps:0,resolvedBitmaps:0,closedBitmaps:0,hidden:{fetch:0,decode:0,contexts:0,textureAllocations:0,textureUploads:0,draws:0},urls:[]};
 const mark=k=>{n[k]++;if(document.hidden)n.hidden[k]++;};
 const oldFetch=window.fetch;window.fetch=function(input,...args){mark("fetch");n.urls.push(new URL(typeof input==="string"?input:input.url??input,location.href).pathname);return oldFetch.call(this,input,...args)};
 const oldDecode=window.createImageBitmap;window.createImageBitmap=function(...args){mark("decode");return oldDecode.apply(this,args).then(im=>{live.add(im);n.resolvedBitmaps++;n.openBitmaps++;n.peakOpenBitmaps=Math.max(n.peakOpenBitmaps,n.openBitmaps);return im})};
 const oldClose=ImageBitmap.prototype.close;ImageBitmap.prototype.close=function(...args){if(live.has(this)){live.delete(this);n.openBitmaps--;n.closedBitmaps++;}return oldClose.apply(this,args)};
 const oldContext=HTMLCanvasElement.prototype.getContext;HTMLCanvasElement.prototype.getContext=function(...args){mark("contexts");return oldContext.apply(this,args)};
 for(const [name,k] of [["texImage2D","textureAllocations"],["texSubImage2D","textureUploads"],["drawArrays","draws"],["drawArraysInstanced","draws"]]){
  const proto=WebGL2RenderingContext.prototype,fn=proto[name];proto[name]=function(...args){mark(k);return fn.apply(this,args)};
 }
 Object.defineProperty(window,"__LIFECYCLE_PROBE",{value:()=>JSON.parse(JSON.stringify(n))});
})()"""
READ_JS="""()=>({url:location.href,hidden:document.hidden,visibility:document.visibilityState,probe:window.__LIFECYCLE_PROBE?.()??null,
    life:window.__MULTI_LIFECYCLE?.()??null,error:window.__MULTI_ERROR??null,ready:window.__MULTI_READY===true,
    canvas:document.querySelector("canvas")?{width:document.querySelector("canvas").width,height:document.querySelector("canvas").height}:null,
    status:document.querySelector("#status")?.textContent??null})"""
class Gate:
    def __init__(self):self.armed=False;self.entered=threading.Event();self.release=threading.Event();self.lock=threading.Lock();self.requests=[];self.responses=[]
    def intercept(self,p):
        if p!="/test/world.json":return
        with self.lock:
            self.requests.append(p)
            if not self.armed:return
            self.armed=False
        self.entered.set();self.release.wait(30)
class Handler(http.server.SimpleHTTPRequestHandler):
    # Keep loopback HTTP/1.1 connections reusable, without caching or changing
    # actual source requests/bytes. Static handler provides Content-Length.
    protocol_version="HTTP/1.1"
    extensions_map={**http.server.SimpleHTTPRequestHandler.extensions_map,".js":"text/javascript"}
    def __init__(self,*a,root,gate,**k):self.gate=gate;self.status=None;self.content_length=None;super().__init__(*a,directory=str(root),**k)
    def log_message(self,*a):pass
    def send_response(self,code,message=None):
        self.status=code;self.content_length=None;super().send_response(code,message)
    def send_header(self,keyword,value):
        if keyword.lower()=="content-length":self.content_length=int(value)
        super().send_header(keyword,value)
    def end_headers(self):
        self.send_header("Cache-Control","no-store")
        # A persistent HTTP/1.1 response must be length framed (or close).
        # The exact static source responses require real Content-Length.
        if self.status in (200,206):require(isinstance(self.content_length,int) and self.content_length>=0,"Missing static HTTP Content-Length")
        elif self.content_length is None and self.status not in (204,304):self.send_header("Connection","close")
        with self.gate.lock:self.gate.responses.append({"path":self.path,"status":self.status,"contentLength":self.content_length,"clientPort":self.client_address[1],"requestProtocol":self.request_version,"responseProtocol":self.protocol_version,"willClose":self.close_connection})
        super().end_headers()
    def do_GET(self):
        self.gate.intercept(urlsplit(self.path).path)
        try:super().do_GET()
        except (ConnectionAbortedError,ConnectionResetError,BrokenPipeError):
            # Deliberately cancelled map stream can cause a broken pipe.
            with self.gate.lock:self.gate.responses.append({"path":self.path,"clientPort":self.client_address[1],"aborted":True})
            self.close_connection=True
class Server(http.server.ThreadingHTTPServer):daemon_threads=True;request_queue_size=128
class NativeChrome:
    def __init__(self,tmp,origin,report):
        self.tmp=Path(tmp);self.origin=origin;self.report=report
        self.proc=None;self.context=None
    def __enter__(self):
        p=self.tmp/"native-multi-lifecycle-cdp-bridge.mjs"
        bridge=NODE_BRIDGE_PATH.read_bytes()
        require(sha(bridge)==NODE_BRIDGE_SHA,"Exact native CDP bridge source hash mismatch")
        p.write_bytes(bridge)
        self.proc=subprocess.Popen(["node",str(p),self.origin],stdin=subprocess.PIPE,stdout=subprocess.PIPE,
            text=True,encoding="utf-8",bufsize=1)
        self.responses=queue.Queue()
        def listen():
            try:
                for line in self.proc.stdout:self.responses.put(json.loads(line))
            except Exception as exc:self.responses.put({"ok":False,"error":f"CDP bridge output: {exc}"})
            finally:self.responses.put({"ok":False,"error":"CDP bridge exited"})
        threading.Thread(target=listen,daemon=True).start()
        try:
            boot=self.responses.get(timeout=45)
            require(boot.get("boot") is True,f"Native Chrome launch failed: {boot}")
            self.report["nativeLaunchArgs"]=boot["args"]
            self.context=NativeContext(self)
            return self
        except Exception:
            self.close();raise
    def _events(self,events):
        for e in events:
            kind=e.get("kind")
            if kind=="pageError":self.report["pageErrors"].append({"url":e.get("url",""),"error":e.get("error","")})
            elif kind=="foreign":self.report["foreignRequests"].append(e["url"])
            elif kind in ("response","failed"):self.report["network"].append({k:v for k,v in e.items() if k!="kind"})
            elif kind=="bridgeError":self.report["errors"].append(e["error"])
    def send(self,method,params=None,session_id=None):
        require(self.proc and self.proc.poll() is None,"Native CDP bridge is not running")
        req={"method":method,"params":params or {}}
        if session_id:req["sessionId"]=session_id
        self.proc.stdin.write(json.dumps(req)+"\n");self.proc.stdin.flush()
        try:r=self.responses.get(timeout=45)
        except queue.Empty:raise RuntimeError(f"Native CDP bridge timeout {method}")
        self._events(r.get("events",[]))
        require(r.get("ok") is True,f"Native CDP {method}: {r.get('error',r)}")
        return r.get("result")
    def new_browser_cdp_session(self):return self
    def close(self):
        if self.proc is None:return
        if self.proc.poll() is None:
            try:self.send("bridge.shutdown")
            except Exception:pass
            try:self.proc.wait(timeout=8)
            except subprocess.TimeoutExpired:self.proc.kill();self.proc.wait(timeout=8)
        self.proc=None
    def __exit__(self,*exc):self.close()

class NativeContext:
    def __init__(self,browser):self.browser=browser;self.pages=[]
    def new_page(self):
        if not self.pages:
            # Reuse the real single about:blank initial Chrome document so
            # this test creates exactly ten native page targets, not eleven.
            targets=self.browser.send("Target.getTargets")["targetInfos"]
            blank=[t for t in targets if t.get("type")=="page" and t.get("url")=="about:blank"]
            require(len(blank)==1,f"Expected one native initial about:blank target, got {blank}")
            target=blank[0]["targetId"]
        else:
            target=self.browser.send("Target.createTarget",{"url":"about:blank","background":True,"newWindow":False})["targetId"]
        sid=self.browser.send("bridge.attach",{"targetId":target})["sessionId"]
        page=NativePage(self.browser,target,sid)
        # Read-only event capture registered before any application navigation.
        # Does not dispatch/stop/prevent events or alter visibility/focus.
        page.send("Page.addScriptToEvaluateOnNewDocument",{"source":LIFECYCLE_PROBE_JS})
        self.pages.append(page);return page
    def actual_page_ids(self):
        return {t["targetId"] for t in self.browser.send("Target.getTargets")["targetInfos"] if t.get("type")=="page"}
    def close(self):pass # Native browser shutdown owns tab lifetime.

class NativePage:
    def __init__(self,browser,target,sid):self.browser=browser;self.target_id=target;self.sid=sid;self.mouse=self
    def send(self,method,params=None):return self.browser.send(method,params,self.sid)
    def evaluate(self,expression):
        expression=expression.strip()
        if expression.startswith(("()=>","async()=>")):expression=f"({expression})()"
        r=self.send("Runtime.evaluate",{"expression":expression,"returnByValue":True,"awaitPromise":True})
        require(not r.get("exceptionDetails"),f"Native Runtime.evaluate: {r.get('exceptionDetails')}")
        return r["result"].get("value")
    @property
    def url(self):return self.evaluate("location.href")
    def bring_to_front(self):self.browser.send("Target.activateTarget",{"targetId":self.target_id})
    def wait_for_timeout(self,ms):time.sleep(ms/1000)
    def goto(self,url,wait_until="domcontentloaded"):
        r=self.send("Page.navigate",{"url":url});require(not r.get("errorText"),f"Native navigation: {r}")
        end=time.monotonic()+30
        while time.monotonic()<end:
            try:
                ready=self.evaluate("(()=>({url:location.href,ready:document.readyState}))()")
                if ready and ready["url"]==url and ready["ready"] in ("interactive","complete"):return
            except Exception:pass
            time.sleep(.075)
        raise RuntimeError("Actual native Page.navigate did not reach DOMContentLoaded")
    def move(self,x,y):self.send("Input.dispatchMouseEvent",{"type":"mouseMoved","x":x,"y":y})
    def locator(self,selector):return NativeLocator(self,selector)
    def screenshot(self,path):
        require(self.evaluate("!document.hidden"),"Do not capture parked screenshots")
        b=self.send("Page.captureScreenshot",{"format":"png","fromSurface":True})["data"]
        Path(path).write_bytes(base64.b64decode(b,validate=True))

class NativeLocator:
    def __init__(self,page,selector):self.page=page;self.selector=selector
    def bounding_box(self):
        return self.page.evaluate(f"""(()=>{{const e=document.querySelector({json.dumps(self.selector)});
          if(!e)return null;const b=e.getBoundingClientRect();
          return {{x:b.x,y:b.y,width:b.width,height:b.height,disabled:!!e.disabled}};}})()""")
    def click(self,timeout=8000):
        end=time.monotonic()+timeout/1000
        while time.monotonic()<end:
            b=self.bounding_box()
            if b and b["width"]>0 and b["height"]>0 and not b["disabled"]:
                x=b["x"]+b["width"]/2;y=b["y"]+b["height"]/2
                require(self.page.evaluate("!document.hidden"),"Refusing real input to hidden tab")
                self.page.move(x,y)
                for typ in ("mousePressed","mouseReleased"):
                    self.page.send("Input.dispatchMouseEvent",{"type":typ,"x":x,"y":y,"button":"left","clickCount":1})
                return
            time.sleep(.075)
        raise RuntimeError(f"Actual native click target not enabled: {self.selector}")


def read(page):return page.evaluate(READ_JS)
def until(page,predicate,label,timeout=45):
    end=time.monotonic()+timeout;recent=None
    while time.monotonic()<end:
        try:
            recent=read(page)
            if predicate(recent):return recent
        except Exception as e:recent={"readError":str(e)}
        time.sleep(.075)
    raise RuntimeError(f"{label}: last={json.dumps(recent)[:6000]}")
def activate(page,pages):
    page.bring_to_front();s=until(page,lambda x:not x["hidden"] and x["visibility"]=="visible","Real visible")
    for other in pages:
        if other is not page:until(other,lambda x:x["hidden"] and x["visibility"]=="hidden","Other real hidden")
    return s
def ready(page,software,report,expected_fetches=44):
    try:s=until(page,lambda x:x["ready"] or x["error"],"Actual native first submission",80)
    except Exception:
        try:report["failureSnapshot"]=read(page)
        except Exception as e:report["failureSnapshot"]={"readError":str(e)}
        raise
    report["lastReadyAttempt"]=s
    if not(s["ready"] and not s["error"] and s["life"]):report["failureSnapshot"]=s
    require(s["ready"] and not s["error"] and s["life"],"Native diagnostic not ready")
    require(s["probe"]["fetch"]==expected_fetches,"Exact expected native source requests differ")
    l=s["life"];w=l["witness"];r=l["runtime"];b=l["backend"]
    require(w["correctnessOnly"]==software and w["physicalCandidate"]!=software,"Wrong hardware/explicit diagnostic witness")
    require(r["status"]=="ready" and r["submitted"]>=1 and r["scheduler"]["submitted"]>=1 and b["frames"]>=1,"Readiness before submission")
    require(b["uploads"]==28 and b["allocatedPixels"]==14664993 and b["pages"]==1 and b["uploadedPixels"]==11787221 and b["textureReady"] and b["transactionUploaded"]==28,"Exact immutable streamed atlas residency differs")
    a=l["startup"]["assets"];m=a["bootMetrics"];p=s["probe"]
    require(l["startup"]["decodeStrategy"]==m["strategy"]=="stream" and a["verified"]==41 and a["decoded"]==28 and a["uploaded"] and m["liveDecodedPixels"]==0 and m["peakDecodedPixels"]==2476280,"Exact sequential source transaction/nominal peak differs")
    require(p["openBitmaps"]==0 and p["peakOpenBitmaps"]==1 and p["resolvedBitmaps"]==p["closedBitmaps"]==28,"Actual one-open-bitmap ownership differs")
    require(l["startup"]["durationMs"]>=0,"Missing actual startup-to-first-submission wall proxy")
    require(l["fullWorld"] is False and l["performanceMeasured"] is False and l["releaseGatePass"] is False,"Unexpected release/performance claim")
    require(all(v==0 for v in s["probe"]["hidden"].values()),"Unexpected hidden startup/draw/texture activity")
    return s
def zero(s):
    require(s["hidden"] and s["visibility"]=="hidden" and s["life"] is not None and s["life"].get("runtime") is None and not s["ready"] and not s["error"],"Background document did not stay uninitialized")
    require(s["canvas"]=={"width":300,"height":150},"Background backing changed before first visible")
    require(all(s["probe"][k]==0 for k in ("fetch","decode","contexts","textureAllocations","textureUploads","draws","openBitmaps","peakOpenBitmaps","resolvedBitmaps","closedBitmaps")),"Initially hidden activity")
def same(s,t,label):
    for k in ("fetch","decode","contexts","textureAllocations","textureUploads","openBitmaps","peakOpenBitmaps","resolvedBitmaps","closedBitmaps"):
        require(s["probe"][k]==t["probe"][k],f"{label}: unexpected {k}")
    for k in ("uploads","uploadedPixels","allocatedPixels","pages","textureReady","transactionUploaded"):
        require(s["life"]["backend"][k]==t["life"]["backend"][k],f"{label}: atlas {k} changed")
    for k in ("bootCount","recoveryCount"):
        require(s["life"]["runtime"][k]==t["life"]["runtime"][k],f"{label}: {k} changed")
    require(s["canvas"]==t["canvas"],f"{label}: backing changed")
    require(s["life"]["startup"]==t["life"]["startup"],f"{label}: committed source metrics changed")
def park(page):
    s=until(page,lambda x:x["hidden"] and x["life"] and x["life"]["runtime"] and not x["life"]["runtime"]["scheduler"]["pending"],"Actually parked")
    time.sleep(.25);t=read(page);same(s,t,"Parked")
    for k in ("revision","updateCount","submitted"):
        require(s["life"]["runtime"][k]==t["life"]["runtime"][k],f"Parked {k} changed")
    require(s["probe"]["draws"]==t["probe"]["draws"] and s["probe"]["hidden"]==t["probe"]["hidden"],"Parked GPU activity")
    return t
def world(stage,out):
    out.mkdir(parents=True,exist_ok=True);report={"scope":"actual headed Chrome native multi-region streamed lifecycle correctness; no full world, physical FPS or physical RAM claim","physicalDeviceVerified":False,"performanceMeasured":False,"releaseQualified":False,"pageErrors":[],"foreignRequests":[],"network":[],"errors":[],"tabs":[],"returns":[]}
    gate=Gate();server=Server(("127.0.0.1",0),lambda *a,**k:Handler(*a,root=stage,gate=gate,**k))
    threading.Thread(target=server.serve_forever,daemon=True).start();origin=f"http://127.0.0.1:{server.server_port}"
    route=origin+"/test/native-multi-region.html"
    def save():(out/"summary.json").write_text(json.dumps(report,indent=2)+"\n",encoding="utf8")
    try:
     with tempfile.TemporaryDirectory() as td,NativeChrome(td,origin,report) as browser:
      ctx=browser.context;first=ctx.new_page();pages=[first]
      first.goto(route+"?lifecycleDiagnostic=1&bootDiagnostic=1&decodeStrategy=stream")
      strict=until(first,lambda x:x["ready"] or x["error"],"Normal hardware preflight",80);report["strict"]=strict;save()
      software=not strict["ready"]
      if software:
        require(str(strict["error"]).startswith("Error: HOLD:" ) or str(strict["error"]).startswith("HOLD:"),"Normal gate failed for nonhardware reason")
        first.goto(route+"?softwareCorrectness=1&bootDiagnostic=1&decodeStrategy=stream")
        rejected=until(first,lambda x:x["ready"] or x["error"],"Flag alone cannot bypass strict hardware",60);report["unqualifiedFlag"]=rejected
        require(not rejected["ready"] and "HOLD:" in str(rejected["error"]),"Software flag alone bypassed normal gate")
      else:require(strict["life"]["witness"]["physicalCandidate"] is True,"Normal gate did not verify hardware identity")
      query="?lifecycleDiagnostic=1&bootDiagnostic=1&decodeStrategy=stream"+("&softwareCorrectness=1" if software else "")
      first.goto(route+query+"&tab=0");report["first"]=ready(first,software,report);save()
      info=browser.send("Target.getTargetInfo",{"targetId":first.target_id})["targetInfo"];win=browser.send("Browser.getWindowForTarget",{"targetId":first.target_id})["windowId"]
      for i in range(1,10):
        p=ctx.new_page();pages.append(p);first.bring_to_front()
        until(p,lambda x:x["hidden"] and x["url"]=="about:blank","Blank real hidden")
        a=browser.send("Target.getTargetInfo",{"targetId":p.target_id})["targetInfo"]
        require(a.get("browserContextId")==info.get("browserContextId") and browser.send("Browser.getWindowForTarget",{"targetId":p.target_id})["windowId"]==win,"Not same browser window/context")
        p.goto(route+query+f"&tab={i}")
        s=until(p,lambda x:x["life"] is not None,"Hidden entry script loaded");zero(s);report["tabs"].append({"index":i,"hiddenInitial":s});save()
      require(ctx.actual_page_ids()=={p.target_id for p in pages},"Exactly ten real native browser page targets")
      # Hide during the first pre-runtime map request, using a server barrier.
      delayed=pages[1];gate.armed=True;activate(delayed,pages)
      require(gate.entered.wait(20),"No actual delayed map request");report["delayStarted"]=read(delayed);save()
      activate(first,pages);gate.release.set()
      held=until(delayed,lambda x:x["hidden"] and x["probe"]["fetch"]==1,"Hidden during first map fetch");time.sleep(.35);held=read(delayed)
      require(held["probe"]["fetch"]==1 and held["probe"]["urls"]==["/test/world.json"] and held["probe"]["decode"]==0 and held["probe"]["draws"]==0 and held["life"].get("runtime") is None,"Hidden startup continued after aborted map")
      report["delayHeld"]=held;save()
      activate(delayed,pages);report["delayResumed"]=ready(delayed,software,report,expected_fetches=45)
      require(report["delayResumed"]["probe"]["urls"].count("/test/world.json")>=2,"Fresh visible map retry missing");save()
      for i in range(2,10):
        activate(pages[i],pages);report["tabs"][i-1]["warmed"]=ready(pages[i],software,report);save()
      # All ten initialized, nine actually parked. Each ordinary return
      # retains atlas and avoids source decode, fetch and backing rebuild.
      for i in range(10):
        p=pages[i];before=park(p) if read(p)["hidden"] else ready(p,software,report,expected_fetches=45 if i==1 else 44)
        activate(p,pages);after=until(p,lambda x:x["life"] is not None and x["life"]["runtime"]["submitted"]>before["life"]["runtime"]["submitted"],"Actual returned submission")
        same(before,after,"Ordinary return")
        require(all(v==0 for v in after["probe"]["hidden"].values()),"Any hidden native operation")
        report["returns"].append({"index":i,"before":before,"after":after});save()
      for p in pages:
        if read(p)["hidden"]:park(p)
      browser.send("bridge.drain");require(not report["pageErrors"] and not report["foreignRequests"] and not report["errors"],"Browser/foreign/CDP error")
      report["tenLoadedNineParked"]=True;report["softwareCorrectnessOnly"]=software;report["nominalPeakDecodedPixelsPerTab"]=2476280;report["actualPeakSimultaneousBitmapsPerTab"]=1
    except Exception as e:
      report["errors"].append(repr(e));(out/"exception.txt").write_text(traceback.format_exc(),encoding="utf8")
    finally:
      gate.release.set();server.shutdown();server.server_close();report["loopbackResponses"]=gate.responses;report["loopbackConnectionsObserved"]=len({x["clientPort"] for x in gate.responses});report["passed"]=report.get("tenLoadedNineParked",False) and not report["errors"];save()
    return 0 if report["passed"] else 1
if __name__=="__main__":
    p=argparse.ArgumentParser(description=__doc__);p.add_argument("stage",type=Path);p.add_argument("out",type=Path);a=p.parse_args();raise SystemExit(world(a.stage.resolve(),a.out.resolve()))
