"""Matched normal-equivalent hover receipt/guarded submit checks.
Native event profile is CPU timing, not actual physical display presentation.
"""
import functools,hashlib,http.server,json,pathlib,sys,threading,traceback,time
from playwright.sync_api import sync_playwright
P=pathlib.Path
BASE="9ce96dcdcde5836d88d95d021e5dc19822e32a3a"
NEW="3c80f6f1fd3aa07bc488cc7742953ebc88725ae4"
TREES={BASE:"9c0a26e5519e74f06f6eae9714b92220907e218e"}
def need(ok,msg):
    if not ok:raise AssertionError(msg)
class Handler(http.server.SimpleHTTPRequestHandler):
    def log_message(self,*a):pass
def verify(path,commit):
    prov=json.loads((path/"provenance.json").read_text())
    need(prov["normalBuildCommit"]==commit and (commit not in TREES or prov["normalBuildTree"]==TREES[commit]),"Exact candidate provenance")
    inv={f.relative_to(path/"world").as_posix():hashlib.sha256(f.read_bytes()).hexdigest() for f in (path/"world").rglob("*") if f.is_file()}
    need(inv==prov["world"]["files"],"Exact staged source")
def main(root,out):
    out.mkdir();verify(root/"base",BASE);verify(root/"patch",NEW)
    result={"base":BASE,"patch":NEW,"physicalVerified":False,"passed":False,"arms":[]}
    def save():(out/"report.json").write_text(json.dumps(result,indent=2)+"\n")
    srv=http.server.ThreadingHTTPServer(("127.0.0.1",0),functools.partial(Handler,directory=str(root)));threading.Thread(target=srv.serve_forever,daemon=True).start()
    origin=f"http://127.0.0.1:{srv.server_port}"
    try:
      with sync_playwright() as pw:
        browser=pw.chromium.launch(headless=True,args=["--use-angle=swiftshader","--enable-unsafe-swiftshader"])
        try:
          for mode in ("hover",):
            for i,arm in enumerate(("base","patch","patch","base")):
              ctx=browser.new_context(viewport={"width":1280,"height":800},device_scale_factor=1)
              page=ctx.new_page();errs=[];page.on("pageerror",lambda e:errs.append(str(e)))
              row={"arm":arm,"order":i,"mode":mode,"passed":False};result["arms"].append(row)
              try:
                page.goto(origin+"/"+arm+"/world/test/g7-http-actual.html?softwareCorrectness=1&profile=1",wait_until="domcontentloaded")
                page.wait_for_function("window.__NATIVE_READY===true||window.__NATIVE_ERROR",timeout=90000)
                need(page.evaluate("window.__NATIVE_READY===true"),"Native boot failed")
                seal=page.evaluate("__nativeWorldProfile().sourceSeal");need(seal["buildCommit"]==(BASE if arm=="base" else NEW) and seal["buildTree"]==json.loads((root/arm/"provenance.json").read_text())["normalBuildTree"],"Wrong actual source seal")
                trigger=page.locator("#daily-deep-dive .trigger");box=trigger.bounding_box();need(box and box["width"]>0,"Original trigger missing")
                page.mouse.move(1000,650)
                page.evaluate("""()=>{const h=document.querySelector('#daily-deep-dive'),t=h.shadowRoot.querySelector('.trigger'),m=h.shadowRoot.querySelector('dialog');window.__dwellEvents={};for(const event of ['pointerenter','pointermove','pointerleave','keydown'])t.addEventListener(event,e=>{if(e.isTrusted&&window.__dwellEvents[event]==null)window.__dwellEvents[event]={time:performance.now(),stamp:e.timeStamp,key:e.key??null};},{capture:true});new MutationObserver(()=>{if(m.open&&window.__dwellEvents.open==null)window.__dwellEvents.open=performance.now();}).observe(m,{attributes:true,attributeFilter:['open']});}""")
                if mode=="hover":page.mouse.move(box["x"]+box["width"]/2,box["y"]+box["height"]/2)
                else:trigger.focus();page.keyboard.press("Enter")
                page.wait_for_function("""()=>{const r=__nativeWorldProfile();return r.authority.status==='ready'&&document.querySelector('#daily-deep-dive').shadowRoot.querySelector('dialog').open&&r.eventProfile.samples.some(s=>s.kind==='dailyDive'&&s.action==='open'&&s.outcome==='submitted');}""",timeout=30000,polling=150)
                profiler=page.evaluate("__nativeWorldProfile()");samples=[s for s in profiler["eventProfile"]["samples"] if s["kind"]=="dailyDive" and s["action"]=="open" and s["outcome"]=="submitted"]
                need(len(samples)==1,"Expected exact one original opening")
                ev=page.evaluate("__dwellEvents");s=samples[0]
                need(s["receiptAt"] is not None and s["submitAt"]>=s["receiptAt"] and s["acceptedRevision"]<=s["submitRevision"],"Exact event freshness")
                row.update(event=s,dom=ev,receiptToGuardedSubmitMs=s["submitAt"]-s["receiptAt"]);save()
                # The first fixture inferred dwell from a late DOM observer,
                # and red on both original and patch without saving the witness.
                # Use the original source's own monotonic begin/accept clocks,
                # plus an actual trusted pointer witness and native hover mode.
                need(s["mode"]=="hover" and s["eventAt"] is not None and (ev.get("pointerenter") or ev.get("pointermove")),"Missing trusted original hover")
                need(s["acceptedAt"] is not None and s["beginAt"] is not None and s["acceptedAt"]-s["beginAt"]>=124,"Original source accepted before intentional hover deadline")
                row["sourceDwellMs"]=s["acceptedAt"]-s["beginAt"];save()
                page.wait_for_function("""()=>{const m=document.querySelector('#daily-deep-dive').shadowRoot.querySelector('dialog');return m.open&&m.classList.contains('settled');}""",timeout=30000,polling=150)
                # Use an original choice and check the actual guide, then close
                # with a trusted Escape. No external link is followed.
                page.locator("#daily-deep-dive .game").first.hover()
                page.wait_for_function("""()=>{const h=document.querySelector('#daily-deep-dive'),m=h.shadowRoot.querySelector('dialog'),g=m.querySelector('.dive-guide');return m.open&&g&&!g.hidden;}""",timeout=15000,polling=150)
                row.update(event=s,dom=ev,receiptToGuardedSubmitMs=s["submitAt"]-s["receiptAt"],profileGap=profiler["profiler"]["callbackGapMs"])
                page.keyboard.press("Escape")
                page.wait_for_function("""()=>{const r=__nativeWorldProfile(),m=document.querySelector('#daily-deep-dive').shadowRoot.querySelector('dialog');return !m.open&&!r.authority.inputLocked&&r.authority.status==='ready';}""",timeout=30000,polling=150)
                page.mouse.move(1000,650)
                page.wait_for_function("()=>document.documentElement.classList.contains('realm-mouse')&&__nativeWorldProfile().authority.status==='ready'",timeout=15000)
                need(not errs and not page.evaluate("window.__NATIVE_ERROR??null"),"Actual browser error")
                row["passed"]=True
              except Exception as e:row["error"]=str(e);row["trace"]=traceback.format_exc()
              finally:row["pageErrors"]=errs;save();ctx.close()
        finally:browser.close()
    finally:srv.shutdown();srv.server_close()
    import statistics
    result["summary"]={mode:{arm:statistics.mean(r["receiptToGuardedSubmitMs"] for r in result["arms"] if r["passed"] and r["mode"]==mode and r["arm"]==arm) for arm in ("base","patch") if any(r["passed"] and r["mode"]==mode and r["arm"]==arm for r in result["arms"])} for mode in ("hover",)}
    result["passed"]=len(result["arms"])==4 and all(r["passed"] for r in result["arms"])
    save();print(json.dumps({"passed":result["passed"],"summary":result["summary"],"arms":[{"mode":r["mode"],"arm":r["arm"],"passed":r["passed"],"latency":r.get("receiptToGuardedSubmitMs"),"error":r.get("error")} for r in result["arms"]]},indent=2))
    if not result["passed"]:raise SystemExit(1)
if __name__=="__main__":main(P(sys.argv[1]),P(sys.argv[2]))
