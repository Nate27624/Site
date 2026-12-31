"""Actual headed native CDP integrated UI hidden/return correctness; no FPS claim."""
import argparse,base64,hashlib,http.server,json,queue,re,subprocess,tempfile,threading,time,traceback
from pathlib import Path
def require(ok,message):
    if not ok:raise AssertionError(message)
NODE_BRIDGE_PATH=Path(__file__).with_name("world_native_ui_lifecycle_cdp_bridge.mjs")
NODE_BRIDGE_SHA="e1fcd9caf2700ac68de2c074ffca3e7bc6c6a329e8537fe7bd700fb41851ffe9"
ART_SHA='2662c414a513a902d4f039a6708715f03e03b0d529cc1c98e5c50bca37e64630'
GLYPH_SHA='6a76ce7f3eb0621ff5360c94af88c9aa3f3e4ceae7a63502fe7edb0ace33615d'
ART_SET='cd6860a127699339ea8403bb7f581f788c771d1ea637ba52d0b64db6ee008cd0'
URLS=['https://krillion.io/','https://worldle.teuteuf.fr/','https://globle-game.com/','https://ninjigalaxy.github.io/mario-heardle/']
ICON_PATHS={'assets/fonts/dynapuff-latin.woff2','assets/game-icons/krillion.png','assets/game-icons/worldle.png','assets/game-icons/globle.svg','assets/game-icons/mario-heardle.svg'}
def need(v,msg):
 if not v:raise AssertionError(msg)
def sha(b):return hashlib.sha256(b).hexdigest()
def stage_proof(root,expected_source):
 provenance=json.loads((root/'provenance.json').read_text())
 need(provenance['sourceCommit']==expected_source and re.fullmatch('[0-9a-f]{40}',expected_source),'source commit mismatch')
 for k in ('artifactInputs','fullWorld','performanceMeasured','physicalDeviceVerified','releaseGatePass'):need(provenance[k] is False,'unexpected stage claim '+k)
 stage=root/'stage';raw=(root/'stage.sha256').read_bytes()
 need(provenance['stageSHA256']==sha(raw),'stage hash mismatch')
 manifest={}
 for line in raw.decode().splitlines():
  h,p=line.split('  ',1);need(p.startswith('stage/') and p not in manifest and re.fullmatch('[0-9a-f]{64}',h),'stage path/hash')
  manifest[p]=h
 actual={}
 for p in stage.rglob('*'):
  need(not p.is_symlink(),'linked staged path')
  if p.is_file():actual[p.relative_to(root).as_posix()]=sha(p.read_bytes())
 need(actual==manifest and len(actual)==99 and provenance['stagePaths']==99,'exact 99-path stage inventory')
 lock=(stage/'frozen-art-manifest.json').read_bytes();need(sha(lock)==ART_SHA,'canonical art lock')
 rows=json.loads(lock)['files'];art={r['destination']:r['sha256'] for r in rows}
 need(len(rows)==len(art)==83 and sum(r['bytes'] for r in rows)==10575045 and ICON_PATHS<=set(art),'canonical art inventory')
 canonical=''.join(h+'  stage/'+p+'\n' for p,h in sorted(art.items(),key=lambda x:tuple(x[0].split('/')))).encode()
 need(sha(canonical)==ART_SET and all(actual.get('stage/'+p)==h for p,h in art.items()),'canonical art bytes')
 glyphb=(stage/'test/mail-glyphs/manifest.json').read_bytes();need(sha(glyphb)==GLYPH_SHA,'mail glyph manifest')
 glyph=json.loads(glyphb)['glyphs'];need(len(glyph)==12 and sum(v['bytes'] for v in glyph.values())==10849,'mail glyph inventory')
 for name,row in glyph.items():
  p=stage/'test/mail-glyphs'/f'{name}.png';need(re.fullmatch('mail-glyph-[a-z-]+',name) and p.stat().st_size==row['bytes'] and sha(p.read_bytes())==row['sha256'] and row['alphaRoundtripPeak']==row['premulRoundtripPeak']==0,'immutable authored glyph '+name)
 required={'stage/'+p for p in art}|{'stage/frozen-art-manifest.json','stage/test/native-combined-cat-ui-entry.js','stage/test/native-combined-cat-ui.html','stage/test/mail-glyphs/manifest.json'}|{'stage/test/mail-glyphs/'+n+'.png' for n in glyph}
 need(set(actual)==required,'unexpected staged runtime/art')
 return provenance

LIFECYCLE_PROBE_JS="""(()=>{
 const counters={fetch:0,decode:0,contexts:0,offscreenContexts:0,textureAllocations:0,textureUploads:0,draws:0,hidden:{fetch:0,decode:0,contexts:0,offscreenContexts:0,textureAllocations:0,textureUploads:0,draws:0},events:[]};
 const mark=k=>{counters[k]++;if(document.hidden)counters.hidden[k]++;};
 const oldFetch=window.fetch;window.fetch=function(...args){mark("fetch");return oldFetch.apply(this,args)};
 const oldDecode=window.createImageBitmap;window.createImageBitmap=function(...args){mark("decode");return oldDecode.apply(this,args)};
 const oldContext=HTMLCanvasElement.prototype.getContext;HTMLCanvasElement.prototype.getContext=function(...args){mark("contexts");return oldContext.apply(this,args)};
 if(typeof OffscreenCanvas!=="undefined"){const oldOff=OffscreenCanvas.prototype.getContext;OffscreenCanvas.prototype.getContext=function(...args){mark("offscreenContexts");return oldOff.apply(this,args)};}
 for(const [name,k] of [["texImage2D","textureAllocations"],["texStorage2D","textureAllocations"],["texSubImage2D","textureUploads"],["drawArrays","draws"],["drawArraysInstanced","draws"]]){
  const p=WebGL2RenderingContext.prototype,fn=p[name];p[name]=function(...args){mark(k);return fn.apply(this,args)};
 }
 for(const name of ["pointerdown","pointerup","click","keydown","visibilitychange"])document.addEventListener(name,e=>{
  counters.events.push({type:name,trusted:e.isTrusted,hidden:document.hidden,key:e.key??null,targetTag:e.target?.tagName??null,pointerId:e.pointerId??null});if(counters.events.length>256)counters.events.shift();
 },{capture:true,passive:true});
 Object.defineProperty(window,"__LIFECYCLE_PROBE",{value:()=>JSON.parse(JSON.stringify(counters))});
})()"""
READ_JS="""()=>{const canvas=document.querySelector("canvas"),out={url:location.href,hidden:document.hidden,visibility:document.visibilityState,ready:window.__MULTI_READY===true,error:window.__MULTI_ERROR??null,probe:window.__LIFECYCLE_PROBE?.()??null,canvas:canvas?{width:canvas.width,height:canvas.height,cursor:getComputedStyle(canvas).cursor}:null,life:null};
 if(!out.ready)return out;
 const e=window.__MULTI.evidence(),p=e.rooms["player-room"],m=e.rooms["mailbox-ui"],s=p.state??p,mail=m.state??m,host=document.querySelector("#daily-deep-dive"),root=host.shadowRoot,d=root.querySelector("dialog"),trigger=root.querySelector(".trigger"),guide=d.querySelector(".dive-guide");
 const slots=p.slots??s.slots,emittedRiders=Object.values(slots).flatMap(v=>v.commands??[]).flatMap(v=>v.kind==="avatar-depth"?v.commands:[v]).filter(v=>v.key==="playerCompact").length,declared=p.riders??s.riders;
 if(declared!==undefined&&declared+(s.locatorPasses??0)!==emittedRiders)throw Error("Shared avatar emitted count mismatch");
 const mb=[...document.querySelectorAll("body > div")].map(h=>h.shadowRoot?.querySelector("dialog[aria-labelledby=title]")).find(Boolean);
 const rb=trigger.getBoundingClientRect();
 out.life={runtime:e.runtime,backend:e.backend,view:e.view,witness:e.witness,targets:e.targets,fullWorld:e.fullWorld,performanceMeasured:e.performanceMeasured,releaseGatePass:e.releaseGatePass,oracleEnabled:e.oracleEnabled,
 player:{overlay:s.overlay,menuOpen:s.menuOpen,player:s.player,visiblePlayer:s.visiblePlayer,riders:declared,locatorPasses:s.locatorPasses??0,petPose:s.petPose,hand:s.hand,ordinary:s.ordinary,avatarPresented:p.avatarPresented??s.avatarPresented},
 mailbox:{open:mail.mailbox.open,domOpen:mb?.open??null,cursor:mb?getComputedStyle(mb).cursor:null},
 ui:{nativeCursorWitness:host.hasAttribute("data-native-avatar-presented"),realmMouse:document.documentElement.classList.contains("realm-mouse"),triggerCursor:getComputedStyle(trigger).cursor,diveOpen:d.open,guideVisible:!!guide&&d.open&&!guide.hidden&&guide.getClientRects().length>0,triggerBounds:{x:rb.left,y:rb.top,w:rb.width,h:rb.height},canvases:document.querySelectorAll("canvas").length,uiHosts:document.querySelectorAll("#daily-deep-dive").length,legacy:!!document.querySelector("#layered-stage")}};
 return out;
}"""
class Quiet(http.server.SimpleHTTPRequestHandler):
    protocol_version="HTTP/1.1"
    extensions_map={**http.server.SimpleHTTPRequestHandler.extensions_map,".js":"text/javascript"}
    def log_message(self,*a):pass
    def end_headers(self):self.send_header("Cache-Control","no-store");super().end_headers()
    def translate_path(self,path):
        if path.split("?")[0].startswith("/Site/"):return super().translate_path(path.removeprefix("/Site"))
        return super().translate_path("/__not_a_fixture_route__")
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
def until(page,predicate,label,report,timeout=60):
    end=time.monotonic()+timeout;recent=None
    while time.monotonic()<end:
        try:
            recent=read(page)
            if predicate(recent):return recent
        except Exception as e:recent={"readError":str(e)}
        time.sleep(.075)
    report["failureSnapshot"]=recent
    raise RuntimeError(f"{label}: last={json.dumps(recent)[:6000]}")
def activate(page,pages,report):
    page.bring_to_front();s=until(page,lambda x:not x["hidden"] and x["visibility"]=="visible","Actual foreground",report)
    for other in pages:
        if other is not page:until(other,lambda x:x["hidden"] and x["visibility"]=="hidden","Actual other tab hidden",report)
    return s
def ready(page,software,report):
    s=until(page,lambda x:x["ready"] or x["error"],"Actual UI native first submission",report,100);report["lastReadyAttempt"]=s
    require(s["ready"] and not s["error"] and s["life"],"Integrated native UI not ready")
    e=s["life"];b=e["backend"];r=e["runtime"];u=e["ui"]
    require(e["witness"]["correctnessOnly"]==software and e["witness"]["physicalCandidate"]!=software,"Wrong hardware/explicit software witness")
    require(e["fullWorld"] is False and e["performanceMeasured"] is False and e["releaseGatePass"] is False,"Unexpected full-world/performance/release claim")
    require(r["status"]=="ready" and r["submitted"]>=1 and b["frames"]>=1,"UI readiness before GPU submission")
    require(b["uploads"]>0 and 0<b["allocatedPixels"]<=18000000 and b["pages"]>=1 and b["projectedTargets"]["targetCount"]==0 and not e["oracleEnabled"],"Exact bounded native atlas residency/no oracle or readback")
    require(u["canvases"]==1 and u["uiHosts"]==1 and not u["legacy"],"Duplicate render/UI ownership")
    return s
def zero(s):
    require(s["hidden"] and s["visibility"]=="hidden" and not s["ready"] and not s["error"] and s["life"] is None,"Hidden initial document started")
    require(s["canvas"] and s["canvas"]["width"]==300 and s["canvas"]["height"]==150,"Hidden initial backing changed")
    require(all(s["probe"][k]==0 for k in ("fetch","decode","contexts","offscreenContexts","textureAllocations","textureUploads","draws")),"Initial hidden native/diagnostic activity")
def same(a,b,label):
    for k in ("fetch","decode","contexts"):
        require(a["probe"][k]==b["probe"][k],f"{label}: {k} changed")
    if label=="Parked":
        for k in ("textureAllocations","textureUploads","offscreenContexts"):require(a["probe"][k]==b["probe"][k],f"{label}: {k} changed")
    for k in ("uploads","uploadedPixels","allocatedPixels","pages"):
        require(a["life"]["backend"][k]==b["life"]["backend"][k],f"{label}: atlas {k} changed")
    for k in ("bootCount","recoveryCount"):
        require(a["life"]["runtime"][k]==b["life"]["runtime"][k],f"{label}: {k} changed")
    require((a["canvas"]["width"],a["canvas"]["height"])==(b["canvas"]["width"],b["canvas"]["height"]),f"{label}: backing changed")
def park(page,report):
    s=until(page,lambda x:x["hidden"] and x["life"] and not x["life"]["runtime"]["scheduler"]["pending"] and not x["life"]["ui"]["nativeCursorWitness"],"Actual parked render/UI cursor",report)
    time.sleep(.35);t=read(page);same(s,t,"Parked")
    for k in ("revision","updateCount","submitted"):require(s["life"]["runtime"][k]==t["life"]["runtime"][k],f"Parked {k} changed")
    require(s["probe"]["draws"]==t["probe"]["draws"] and s["probe"]["hidden"]==t["probe"]["hidden"],"Hidden native submission/activity")
    require(not t["life"]["ui"]["nativeCursorWitness"],"Hidden native cursor witness remained active")
    require(t["life"]["backend"]["projectedTargets"]["targetCount"]==0 and t["life"]["backend"]["projectedTargets"]["residentPixels"]==0,"Parked projected source textures retained")
    require(t["life"]["ui"]["canvases"]==1 and t["life"]["ui"]["uiHosts"]==1,"Hidden duplicate render/UI ownership")
    return t
def returned(page,before,report):
    s=until(page,lambda x:not x["hidden"] and x["life"] and x["life"]["runtime"]["submitted"]>before["life"]["runtime"]["submitted"],"Actual returned native submission",report)
    same(before,s,"Warm return");require(all(v==0 for v in s["probe"]["hidden"].values()),"Any hidden GPU or boot activity")
    return s
def point(s,key):
    p=s["life"]["targets"][key];v=s["life"]["view"];return v["left"]+p[0]*v["unit"],v["top"]+p[1]*v["unit"]
def click(page,x,y):
    require(not read(page)["hidden"],"Refusing input to hidden tab")
    page.move(x,y)
    for typ in ("mousePressed","mouseReleased"):page.send("Input.dispatchMouseEvent",{"type":typ,"x":x,"y":y,"button":"left","clickCount":1})
def key(page,name,code,vk):
    require(not read(page)["hidden"],"Refusing key to hidden tab")
    for typ in ("rawKeyDown","keyUp"):page.send("Input.dispatchKeyEvent",{"type":typ,"key":name,"code":code,"windowsVirtualKeyCode":vk,"nativeVirtualKeyCode":vk})
def native_pointer(page,name,report):
    x,y=point(read(page),name);page.move(x,y)
    def at_point(s):
        if not s["life"]:return False
        r=s["life"];p=r["player"]["player"];v=r["view"]
        return bool(p and abs(v["left"]+p[0]*v["unit"]-x)<1.2 and abs(v["top"]+p[1]*v["unit"]-y)<1.2 and r["player"]["avatarPresented"] and r["player"]["riders"]==1 and r["ui"]["nativeCursorWitness"])
    s=until(page,at_point,"Actual one native presented pointer at fresh world coordinate",report)
    require(s["canvas"]["cursor"]=="none" and not s["life"]["player"]["overlay"],"Presented native pointer duplicated source cursor")
    return s
def mailbox_open(s):return bool(s["life"] and s["life"]["player"]["overlay"]=="mailbox" and s["life"]["mailbox"]["open"] and s["life"]["mailbox"]["domOpen"] and not s["life"]["ui"]["nativeCursorWitness"] and not s["life"]["ui"]["diveOpen"])
def mailbox_closed(s):return bool(s["life"] and s["life"]["player"]["overlay"] is None and not s["life"]["mailbox"]["open"] and not s["life"]["mailbox"]["domOpen"])
def world(root,out,source):
    stage=stage_proof(root,source);out.mkdir(parents=True,exist_ok=True)
    report={"scope":"Actual headed Chrome integrated cat+UI two-tab lifecycle correctness without detached oracle; no full world, physical performance, memory or scanout claim","stage":stage,"physicalDeviceVerified":False,"performanceMeasured":False,"releaseQualified":False,"pageErrors":[],"foreignRequests":[],"network":[],"errors":[]}
    server=Server(("127.0.0.1",0),lambda *a,**k:Quiet(*a,directory=str(root/"stage"),**k))
    threading.Thread(target=server.serve_forever,daemon=True).start();origin=f"http://127.0.0.1:{server.server_port}";route=origin+"/Site/test/native-combined-cat-ui.html"
    def save():(out/"ui-lifecycle-proof.json").write_text(json.dumps(report,indent=2)+"\n",encoding="utf8")
    try:
     with tempfile.TemporaryDirectory() as td,NativeChrome(td,origin,report) as browser:
      ctx=browser.context;first=ctx.new_page();pages=[first]
      first.goto(route+"?combinedLifecycle=1");s=until(first,lambda x:x["ready"] or x["error"],"Normal strict hardware identity",report,100);report["strict"]=s;save()
      software=not s["ready"]
      if software:
        require("HOLD:" in str(s["error"]) and s["probe"]["fetch"]==0 and s["probe"]["decode"]==0,"Normal route failed after art work or nonhardware reason")
        first.goto(route+"?softwareCorrectness=1");s=until(first,lambda x:x["ready"] or x["error"],"Flag alone must HOLD",report,60);report["flagOnly"]=s
        require(not s["ready"] and "HOLD:" in str(s["error"]),"Unqualified software flag bypass");save()
      query="?combinedLifecycle=1"+("&softwareCorrectness=1" if software else "")
      first.goto(route+query+"&tab=0");report["firstReady"]=ready(first,software,report);save()
      info=browser.send("Target.getTargetInfo",{"targetId":first.target_id})["targetInfo"];win=browser.send("Browser.getWindowForTarget",{"targetId":first.target_id})["windowId"]
      second=ctx.new_page();pages.append(second);first.bring_to_front()
      until(second,lambda x:x["hidden"] and x["url"]=="about:blank","Real hidden blank before app navigation",report)
      a=browser.send("Target.getTargetInfo",{"targetId":second.target_id})["targetInfo"]
      require(a.get("browserContextId")==info.get("browserContextId") and browser.send("Browser.getWindowForTarget",{"targetId":second.target_id})["windowId"]==win,"Not same actual browser window/context")
      second.goto(route+query+"&tab=1");s=until(second,lambda x:x["probe"] and x["canvas"],"Hidden entry DOM loaded",report);time.sleep(.25);s=read(second);zero(s)
      report["initialHidden"]=s;save();activate(second,pages,report);report["secondReady"]=ready(second,software,report)
      require(ctx.actual_page_ids()=={p.target_id for p in pages},"Expected exactly two actual native page targets")
      firstPark=park(first,report);activate(first,pages,report);report["ordinaryReturn"]={"parked":firstPark,"returned":returned(first,firstPark,report)};save()
      report["nativePointer"]=native_pointer(first,"rolling",report)
      def cat_active(s):
        if not s["life"]:return False
        p=s["life"]["player"];q=s["life"]["backend"]["projectedTargets"]
        return p.get("petPose") and p["petPose"]["kind"]=="petting" and p["petPose"]["side"]=="left" and p["hand"]["reach"]>.99 and p["riders"]==1 and p["locatorPasses"]==0 and q["targetCount"]==2 and 0<q["residentPixels"]<=20000
      s=read(first);before=s["life"]["runtime"]["hitActions"];x,y=point(s,"cat-left");click(first,x,y)
      pet=until(first,cat_active,"Actual trusted left cat petting resource ownership",report)
      require(pet["life"]["runtime"]["hitActions"]==before+1,"Cat route hit serial")
      report["petActive"]=pet;save();activate(second,pages,report);catPark=park(first,report)
      require(catPark["life"]["backend"]["projectedTargets"]["releases"]>=pet["life"]["backend"]["projectedTargets"]["releases"]+2,"Actual projected resources not released on park")
      report["catParked"]=catPark;save();activate(first,pages,report);catReturn=returned(first,catPark,report)
      catReturn=until(first,cat_active,"Active cat returns with original source state and two projected textures",report)
      require(catReturn["life"]["runtime"]["hitActions"]==before+1 and catReturn["life"]["backend"]["projectedTargets"]["uploads"]>=catPark["life"]["backend"]["projectedTargets"]["uploads"]+2 and catReturn["probe"]["offscreenContexts"]>=catPark["probe"]["offscreenContexts"]+2,"Projected recreation not proven")
      report["catReturned"]=catReturn
      report["projectedReturnDelta"]={"offscreenContexts":catReturn["probe"]["offscreenContexts"]-catPark["probe"]["offscreenContexts"],"textureAllocations":catReturn["probe"]["textureAllocations"]-catPark["probe"]["textureAllocations"],"textureUploads":catReturn["probe"]["textureUploads"]-catPark["probe"]["textureUploads"],"residentTargets":catReturn["life"]["backend"]["projectedTargets"]["targetCount"],"residentPixels":catReturn["life"]["backend"]["projectedTargets"]["residentPixels"],"note":"CDP polling can span multiple actual source frames; exactly two simultaneous authored targets, at least two recreation contexts, exact observed cumulative delta retained"};save()
      x,y=point(catReturn,"cat-leave");first.move(x,y)
      until(first,lambda s:s["life"] and s["life"]["player"]["ordinary"] and s["life"]["backend"]["projectedTargets"]["targetCount"]==0,"Actual cat departure releases targets",report)
      report["catDeparted"]=read(first);save()
      s=read(first);x,y=point(s,"mailbox");before=s["life"]["runtime"]["hitActions"];click(first,x,y)
      opened=until(first,mailbox_open,"Trusted native mailbox source route",report)
      require(opened["life"]["runtime"]["hitActions"]==before+1 and opened["life"]["mailbox"]["cursor"]!="none","Trusted original mailbox click not accepted")
      require(any(q["type"]=="click" and q["trusted"] and q["targetTag"]=="CANVAS" for q in opened["probe"]["events"]),"Actual trusted canvas click witness absent")
      report["mailboxOpen"]=opened;save()
      activate(second,pages,report);mailPark=park(first,report)
      require(mailbox_open(mailPark),"Original mailbox modal lost ownership on hidden park")
      report["mailboxParked"]=mailPark;save()
      activate(first,pages,report);mailReturn=returned(first,mailPark,report)
      require(mailbox_open(mailReturn),"Mailbox modal ownership lost on visible return")
      report["mailboxReturned"]=mailReturn;save()
      key(first,"Escape","Escape",27);closed=until(first,mailbox_closed,"Actual Escape closes original mailbox",report)
      require(not closed["life"]["ui"]["nativeCursorWitness"],"Native cursor hides before fresh world input after mailbox")
      report["mailboxClosed"]=closed;report["pointerResumed"]=native_pointer(first,"kitchen-pan-0",report);save()
      # Source UI park preserves open modal state and hides the native cursor
      # witness; original guide retains sole ownership when visible again.
      s=read(first);b=s["life"]["ui"]["triggerBounds"];v=s["life"]["view"];x=b["x"]+b["w"]/2;y=b["y"]+b["h"]/2
      require(abs(x-(v["left"]+.095*1344*v["unit"]))<1.1 and abs(y-(v["top"]+.893*756*v["unit"]))<1.1,"Original Daily Dive trigger projection differs")
      first.move(v["w"]-5,5);first.move(x,y)
      def dive(s):return bool(s["life"] and s["life"]["player"]["overlay"]=="dailyDive" and s["life"]["player"]["menuOpen"] and s["life"]["ui"]["diveOpen"] and s["life"]["player"]["riders"]==0 and not s["life"]["ui"]["nativeCursorWitness"] and not s["life"]["mailbox"]["domOpen"])
      opened=until(first,dive,"Actual Daily Dive hover owns pointer",report)
      require(opened["life"]["ui"]["guideVisible"],"Original visible guide absent")
      report["diveOpened"]=opened;save();activate(second,pages,report);divePark=park(first,report)
      require(dive(divePark),"Original Daily Dive modal/sole guide ownership lost while hidden")
      report["diveParked"]=divePark;activate(first,pages,report);diveReturn=returned(first,divePark,report)
      require(dive(diveReturn),"Returned Daily Dive lost sole pointer ownership")
      report["diveReturned"]=diveReturn;save()
      key(first,"Escape","Escape",27)
      closed=until(first,lambda s:s["life"] and s["life"]["player"]["overlay"] is None and not s["life"]["ui"]["diveOpen"],"Actual Daily Dive close after warm return",report)
      report["diveClosed"]=closed;report["divePointerResumed"]=native_pointer(first,"rolling",report);save()
      browser.send("bridge.drain")
      require(not report["pageErrors"] and not report["foreignRequests"] and not report["errors"],"Native UI browser/CDP/foreign error")
      require(not [q for q in report["network"] if q.get("url","").startswith(origin+"/Site/") and q.get("status",0)>=400],"Missing exact staged UI asset")
      report["twoLoadedOneParked"]=True;report["softwareCorrectnessOnly"]=software
    except Exception as e:
      report["errors"].append(repr(e));(out/"exception.txt").write_text(traceback.format_exc(),encoding="utf8")
    finally:
      server.shutdown();server.server_close();report["passed"]=bool(report.get("twoLoadedOneParked") and not report["errors"]);save()
    return 0 if report["passed"] else 1
if __name__=="__main__":
    p=argparse.ArgumentParser(description=__doc__);p.add_argument("root",type=Path);p.add_argument("out",type=Path);p.add_argument("--source",required=True);a=p.parse_args();raise SystemExit(world(a.root.resolve(),a.out.resolve(),a.source))
