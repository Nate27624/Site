"""Qualify exact isolated history correction in actual loopback browsers.
A new document is not reported as persisted-history success.
"""
import functools,hashlib,http.server,json,pathlib,sys,threading,traceback
from playwright.sync_api import sync_playwright, TimeoutError as PlaywrightTimeout
P=pathlib.Path
BASE="607ee5a03b0454346e5adce69d3cf59b968f63d5"
TREE="4eb9d0fb0820eb7d36d478295e0e3e1c5750be8c"
def require(ok,msg):
    if not ok: raise AssertionError(msg)
def inv(root):
    return {f.relative_to(root).as_posix():hashlib.sha256(f.read_bytes()).hexdigest() for f in root.rglob("*") if f.is_file()}
class Handler(http.server.SimpleHTTPRequestHandler):
    def log_message(self,*a): pass
    def do_GET(self):
        if self.path in ("/control-a","/control-b"):
            self.send_response(200);self.send_header("Content-Type","text/html; charset=utf-8");self.end_headers()
            self.wfile.write(b'<!doctype html><title>History control</title><p>History control document</p>')
        else: super().do_GET()
def main(root,out,mode):
    out.mkdir();prov=json.loads((root/"provenance.json").read_text())
    require(prov["normalBuildCommit"]==BASE and prov["normalBuildTree"]==TREE,"Exact artifact provenance")
    require(inv(root/"world")==prov["world"]["files"],"Staged source byte mismatch")
    result={"build":BASE,"mode":mode,"physicalPerformanceVerified":False,"testOnly":True,"cases":{}}
    def save(): (out/"report.json").write_text(json.dumps(result,indent=2)+"\n")
    server=http.server.ThreadingHTTPServer(("127.0.0.1",0),functools.partial(Handler,directory=str(root)))
    threading.Thread(target=server.serve_forever,daemon=True).start();origin=f"http://127.0.0.1:{server.server_port}"
    script="""window.__historyWitness={documentId:crypto.randomUUID(),events:[]};
for(const type of ['pagehide','pageshow','visibilitychange'])window.addEventListener(type,e=>{
  window.__historyWitness.events.push({type,persisted:typeof e.persisted==='boolean'?e.persisted:null,hidden:document.hidden,at:performance.now()});
},true)"""
    try:
      with sync_playwright() as pw:
        browser=pw.chromium.launch(headless=mode!="headful",ignore_default_args=["--disable-back-forward-cache"],args=["--use-angle=swiftshader","--enable-unsafe-swiftshader","--window-size=1360,900","--enable-features=BackForwardCache"])
        try:
          for case in ("control","world"):
            ctx=browser.new_context(viewport={"width":1280,"height":800},device_scale_factor=1)
            page=ctx.new_page();page.add_init_script(script);page.bring_to_front()
            failures=[];not_used=[];errors=[]
            page.on("pageerror",lambda e:errors.append(str(e)))
            cdp=ctx.new_cdp_session(page);cdp.send("Page.enable");cdp.on("Page.backForwardCacheNotUsed",lambda e:not_used.append(e))
            url=origin+("/control-a" if case=="control" else "/world/test/cursor.html?softwareCorrectness=1&profile=1")
            row={"before":None,"after":None,"cacheStatus":None,"outcome":None};result["cases"][case]=row
            def witness(): return page.evaluate("window.__historyWitness")
            def snapshot():
                return page.evaluate("""()=>{let r;try{r=__EXTRA.snapshot()}catch(e){return {error:String(e),ready:window.__NATIVE_READY??null,terminal:window.__NATIVE_ERROR??null}}
return {status:r.runtime.status,failure:r.runtime.failure,ready:window.__NATIVE_READY??null,terminal:window.__NATIVE_ERROR??null,submitted:r.runtime.submitted,revision:r.runtime.revision,witness:r.witness,view:r.view,player:r.rooms['player-room']?.player,host:r.host?.phase};}""")
            def ready():
                page.wait_for_function("window.__NATIVE_READY===true||window.__NATIVE_ERROR",timeout=90000)
                s=snapshot();require(s.get("status")=="ready" and s.get("ready") is True and s["witness"]["correctnessOnly"] is True,"Exact software route not ready: "+str(s))
                seal=page.evaluate("__nativeWorldProfile().sourceSeal");require(seal["buildCommit"]==BASE and seal["buildTree"]==TREE,"Exact source seal");return s
            def move(s,p):
                v=s["view"];page.mouse.move(v["left"]+p[0]*v["unit"],v["top"]+p[1]*v["unit"])
                page.wait_for_function("p=>{try{const s=__EXTRA.snapshot();const a=s.rooms['player-room']?.player;return s.runtime.status==='ready'&&a&&Math.hypot(a[0]-p[0],a[1]-p[1])<4;}catch{return false;}}",arg=p,timeout=6000)
                q=snapshot();require(q["submitted"]>s["submitted"],"No new accepted frame after real input");return q
            try:
                page.goto(url,wait_until="domcontentloaded")
                if case=="world":
                    initial=ready();row["initialMotion"]=move(initial,[560,340]);row["initialProfile"]=page.evaluate("()=>{const p=__nativeWorldProfile();return {tabId:p.tabCohort?.tabId,boot:p.sourceCounters.bootCount,recovery:p.sourceCounters.recoveryCount};}");require(row["initialProfile"]["tabId"],"Profile channel absent")
                page.wait_for_function("window.__historyWitness?.events.some(e=>e.type==='pageshow')")
                before=witness();row["before"]=before
                page.goto(origin+"/control-b",wait_until="load")
                try: page.go_back(wait_until="commit",timeout=15000)
                except PlaywrightTimeout as e: failures.append(str(e))
                page.wait_for_url(url,wait_until="commit",timeout=15000)
                page.wait_for_function("window.__historyWitness?.events.some(e=>e.type==='pageshow')",timeout=15000)
                # Wait for actual persisted event if same document, not an earlier first show.
                same=witness()["documentId"]==before["documentId"]
                if same:
                    page.wait_for_function("window.__historyWitness.events.filter(e=>e.type==='pageshow').length>=2",timeout=10000)
                after=witness();row["after"]=after
                persisted=same and any(e["type"]=="pageshow" and e["persisted"] for e in after["events"][len(before["events"]):])
                require(not same or persisted,"Same document without persisted pageshow")
                row["cacheStatus"]="restored-document" if persisted else "new-document"
                if case=="world":
                    if not persisted:
                        s=ready();row["afterMotion"]=move(s,[660,570]);row["outcome"]="fresh-load-healthy"
                    else:
                        row["restoredRuntime"]=snapshot()
                        page.wait_for_function("""()=>{const p=__nativeWorldProfile(),l=p.tabCohort?.local;return p.authority.status==='ready'&&!p.authority.blocked&&!p.authority.inputLocked&&l?.phase==='draw'&&l.lastReturn?.warm===true&&l.lastReturn?.zeroObservedWork===true}""",timeout=15000)
                        row["afterMotion"]=move(snapshot(),[660,570])
                        row["cycles"]=[]
                        def check_cycle(expected_returns):
                            p=page.evaluate("()=>{const p=__nativeWorldProfile();return {tabId:p.tabCohort?.tabId,local:p.tabCohort?.local,boot:p.sourceCounters.bootCount,recovery:p.sourceCounters.recoveryCount};}")
                            require(p["tabId"]==row["initialProfile"]["tabId"] and p["boot"]==row["initialProfile"]["boot"] and p["recovery"]==row["initialProfile"]["recovery"],"Warm restore must keep same cohort and runtime generation")
                            require(p["local"]["returns"]>=expected_returns and p["local"]["lastReturn"]["warm"] and p["local"]["lastReturn"]["zeroObservedWork"],"No clean zero-work warm return receipt")
                            row["cycles"].append(p)
                        check_cycle(1)
                        prior=witness();page.goto(origin+"/control-b",wait_until="load")
                        try:page.go_back(wait_until="commit",timeout=15000)
                        except PlaywrightTimeout as e:failures.append(str(e))
                        page.wait_for_url(url,wait_until="commit",timeout=15000)
                        page.wait_for_function("n=>window.__historyWitness.events.filter(e=>e.type==='pageshow').length>=n",arg=len([e for e in prior["events"] if e["type"]=="pageshow"])+1,timeout=15000)
                        require(witness()["documentId"]==before["documentId"] and witness()["events"][-1]["persisted"] is True,"Second restore must be same persisted document")
                        page.wait_for_function("()=>{const p=__nativeWorldProfile(),l=p.tabCohort?.local;return p.authority.status==='ready'&&!p.authority.blocked&&!p.authority.inputLocked&&l?.returns>=2&&l.phase==='draw'}",timeout=15000)
                        row["secondMotion"]=move(snapshot(),[560,340]);check_cycle(2)
                        # Actual original interaction owners after two genuine history restores.
                        restored=[]
                        def scene():return page.evaluate("__EXTRA.snapshot()")
                        def wait_scene(expr,arg=None):
                            page.wait_for_function("arg=>{const q=__EXTRA.snapshot(),ps=q.rooms['player-room'];return q.runtime.status==='failed'||q.runtime.status==='renderer-held'||!!window.__NATIVE_ERROR||("+expr+");}",arg=arg,timeout=30000,polling=120)
                            q=scene();require(q["runtime"]["status"]=="ready" and not q["runtime"]["failure"] and not page.evaluate("window.__NATIVE_ERROR??null"),"Runtime failed after restored interaction");return q
                        def click_scene(point):
                            v=scene()["view"];page.mouse.move(v["left"]+point[0]*v["unit"],v["top"]+point[1]*v["unit"])
                            wait_scene("ps?.player&&Math.hypot(ps.player[0]-arg[0],ps.player[1]-arg[1])<4",point)
                            page.mouse.down();page.mouse.up()
                        def move_scene(point):
                            v=scene()["view"];page.mouse.move(v["left"]+point[0]*v["unit"],v["top"]+point[1]*v["unit"])
                            return wait_scene("ps?.player&&Math.hypot(ps.player[0]-arg[0],ps.player[1]-arg[1])<4",point)
                        q=scene();t=q["targets"]
                        click_scene(t["catRight"]);q=wait_scene("ps?.petPose?.kind==='petting'&&q.backend.typedGestures.committedLanes===2")
                        n=q["runtime"]["submitted"];q=wait_scene("q.runtime.submitted>=arg+12&&ps?.petPose?.kind==='petting'&&q.backend.typedGestures.committedLanes===2",n)
                        require(q["backend"]["typedGestures"]["failures"]==0 and q["backend"]["typedGestures"]["residentPixels"]<=20000,"Cat gesture cap or error")
                        move_scene(t["catLeave"]);wait_scene("!ps?.petPose&&ps?.ordinary===true");restored.append("cat-pet-depart")
                        q=scene();n=q["runtime"]["hitActions"];before=q["puppyState"]["source"]["serial"]
                        click_scene([896,631]);q=wait_scene("q.runtime.hitActions===arg.n+1&&q.puppyState?.source?.serial>arg.before&&q.puppyState.source.pose.hop>.04",{"n":n,"before":before})
                        require(q["backend"]["nativePuppy"],"Dynamic dog owner missing");wait_scene("q.puppyState?.source?.pose?.age>=.92");restored.append("dog-hop")
                        q=scene();before=q["runtime"]["portalOpeningActions"];click_scene([405.675,278.495]);wait_scene("q.runtime.portalOpeningActions===arg+1&&q.runtime.portalOpening.pose.acting&&q.runtime.portalOpening.pose.pull>.1",before)
                        wait_scene("!q.runtime.portalOpening.pose.acting&&q.runtime.portalOpening.pose.pull===0");restored.append("portal-opening")
                        p=[335,419];q=scene();v=q["view"];n=q["runtime"]["submitted"];old=q["rooms"]["player-room"]["revision"];x,y=v["left"]+p[0]*v["unit"],v["top"]+p[1]*v["unit"];page.mouse.move(x,y)
                        wait_scene("q.runtime.submitted>arg.n&&ps?.revision>arg.old&&ps.ordinary===true&&ps.riders===1&&ps.avatarPresented&&ps.player&&ps.visiblePlayer&&Math.hypot(ps.player[0]-arg.p[0],ps.player[1]-arg.p[1])<4&&Math.hypot(ps.visiblePlayer[0]-arg.p[0],ps.visiblePlayer[1]-arg.p[1])<4",{"n":n,"old":old,"p":p})
                        require(page.evaluate("p=>getComputedStyle(document.elementFromPoint(p[0],p[1])).cursor",[x,y])=="none","Unexpected system cursor");restored.append("custom-cursor")
                        page.locator("#daily-deep-dive .trigger").click();wait_scene("q.host.arbiter.owner==='dailyDive'");page.keyboard.press("Escape");wait_scene("q.host.arbiter.owner===null&&!q.host.arbiter.blocksScene");move_scene([660,570]);q=scene()
                        require(q["rooms"]["player-room"]["ordinary"] and q["rooms"]["player-room"]["avatarPresented"],"Fresh Daily return");restored.append("daily-open-close")
                        row["postRestoreInteractions"]=restored
                        row["outcome"]="two-restored-warm-responsive-cycles"
                else: row["outcome"]="control-persisted" if persisted else "control-not-restored"
            except Exception as e:
                row["outcome"]="test-error";row["error"]=str(e);row["trace"]=traceback.format_exc()
            finally:
                row["bfcacheNotUsed"]=not_used;row["navigationWarnings"]=failures;row["pageErrors"]=errors;save();ctx.close()
        finally: browser.close()
    finally: server.shutdown();server.server_close()
    print(json.dumps(result,indent=2))
    require(all(r["outcome"]!="test-error" for r in result["cases"].values()),"Audit fixture failed")
    require(result["cases"]["world"]["outcome"] in ("two-restored-warm-responsive-cycles","fresh-load-healthy"),"History behavior failed")
    if mode=="headful":require(result["cases"]["control"]["outcome"]=="control-persisted" and result["cases"]["world"]["outcome"]=="two-restored-warm-responsive-cycles" and len(result["cases"]["world"]["postRestoreInteractions"])==5,"Headful must prove persisted history and original interactions")
if __name__=="__main__": main(P(sys.argv[1]),P(sys.argv[2]),sys.argv[3])
