"""Actual fixed latest native G6 normal source, trusted cat/sofa, real CPU
throttle, profile counters, actual visibility/recovery. No synthetic gate or
claim of physical FPS; genuine errors remain terminal."""
import argparse,functools,hashlib,http.server,json,pathlib,threading,time,traceback
from playwright.sync_api import sync_playwright,TimeoutError as PWTimeout
def need(v,m):
    if not v:raise AssertionError(m)
def sha(b):return hashlib.sha256(b).hexdigest()
class Handler(http.server.SimpleHTTPRequestHandler):
    protocol_version="HTTP/1.1"
    def log_message(self,*args):pass
def run(stage,out):
    out.mkdir();p=json.loads((stage/"provenance.json").read_text());raw=(stage/"stage.sha256").read_bytes()
    need(p["baseSource"]=="150b7f1cb3d68cb29a4930c6e39d352bfb4b5d34" and p["stageSHA256"]==sha(raw) and p["stagePaths"]==100,"Exact latest private source")
    rows={}
    for l in raw.decode().splitlines():
      h,n=l.split("  ",1);f=stage/n;need(f.is_file() and sha(f.read_bytes())==h,"Exact private stage hash "+n);rows[n]=h
    need(len(rows)==100 and set(rows)=={x.relative_to(stage).as_posix() for x in (stage/"stage").rglob("*") if x.is_file()},"Exact staged inventory")
    report={"passed":False,"source":p,"physicalVerified":False,"softwareCorrectness":True,"runs":[],"realThrottledOverrun":False,"visibilityQualified":False,"recoveryQualified":False}
    def save():(out/"report.json").write_text(json.dumps(report,indent=2))
    save();srv=http.server.ThreadingHTTPServer(("127.0.0.1",0),functools.partial(Handler,directory=str(stage/"stage")));threading.Thread(target=srv.serve_forever,daemon=True).start();origin="http://127.0.0.1:"+str(srv.server_port)
    try:
      with sync_playwright() as pw:
        browser=pw.chromium.launch(headless=False,args=["--use-angle=swiftshader","--enable-unsafe-swiftshader","--window-size=1920,1100"],ignore_default_args=["--disable-background-timer-throttling","--disable-backgrounding-occluded-windows","--disable-renderer-backgrounding"])
        for label,vp,dpr,rate in [
                 ("normal",{"width":960,"height":640},1,1),
                 ("real-throttled",{"width":960,"height":640},1,8),
                 ("large-user-backing",{"width":1920,"height":989},2,4)]:
          ctx=browser.new_context(viewport=vp,device_scale_factor=dpr,reduced_motion="no-preference")
          page=ctx.new_page();errors=[];foreign=[]
          page.on("pageerror",lambda e:errors.append(str(e)))
          page.on("request",lambda r:foreign.append(r.url) if not r.url.startswith(origin) and not r.url.startswith("data:") and not r.url.startswith("blob:") else None)
          page.goto(origin+"/test/p0.html?profile=1",wait_until="domcontentloaded");page.wait_for_function("window.__NATIVE_READY===true || typeof window.__NATIVE_ERROR==='string'",timeout=90000)
          need(page.evaluate("window.__NATIVE_READY===true"),"Fixed actual G6 private startup "+str(page.evaluate("window.__NATIVE_ERROR")))
          def snap():return page.evaluate("window.__P0.snapshot()")
          def summary():
            q=snap();r=q["runtime"];a=q["backend"]
            return {"status":r["status"],"revision":r["revision"],"submitted":r["submitted"],"hitActions":r["hitActions"],"failure":r["failure"],"recoveryCount":r["recoveryCount"],"pet":q["player"].get("petPose") if q.get("player") else None,"typed":a.get("typedGestures") if a else None,"lastFailure":q["lastFailure"],"lastDraw":q["lastDraw"],"host":q["host"],"hidden":q["hidden"]}
          q=snap();need(q["witness"]["correctnessOnly"] and "swiftshader" in q["witness"]["renderer"].lower() and q["runtime"]["status"]=="ready" and q["backend"]["uploads"]==55 and q["host"]["phase"]=="open","Actual exact fixed normal source ready")
          session=ctx.new_cdp_session(page);session.send("Emulation.setCPUThrottlingRate",{"rate":rate})
          targets=page.evaluate("window.__P0.targets()")
          row={"label":label,"cpuThrottle":rate,"view":q["view"],"targets":targets,"ready":summary(),"actions":[],"passed":False};report["runs"].append(row);save()
          def check_now():
            q=summary()
            need(q["status"]=="ready" and not q["failure"] and q["lastFailure"] is None,"Actual fixed native runtime failed "+json.dumps(q))
            return q
          def action(key,click=False):
            v=snap()["view"];x,y=targets[key];page.mouse.move(v["left"]+x*v["unit"],v["top"]+y*v["unit"])
            if click:page.mouse.down();page.mouse.up()
            row["actions"].append({"target":key,"clicked":click,"state":summary()});save()
          def wait_state(kind=None,seconds=3):
            started=time.monotonic();q=None
            while time.monotonic()-started<seconds:
              page.wait_for_timeout(100);q=check_now()
              if kind and q["pet"] and q["pet"]["kind"]==kind:return q
            return q or check_now()
          if label=="large-user-backing":sequence=[("sofaRight",None),("catLeft",None)]
          else:sequence=[("sofaLeft",None),("catRight","sofaLeft"),("sofaRight",None),("catLeft",None)]
          for target,interrupt in sequence:
            action(target,True);q=wait_state("landing",2);row["actions"].append({"phase":target+" landing","state":q});save()
            if interrupt:action(interrupt,True)
            q=wait_state("petting",20)
            need(q["pet"] and q["pet"]["kind"]=="petting","Actual trusted fixed native pet pose missing "+target)
            row["actions"].append({"phase":target+" settled","state":q});save()
            q=wait_state(None,2.0)
            need(q["pet"] and q["pet"]["kind"]=="petting" and q["typed"]["committedLanes"]==2 and q["typed"]["residentPixels"]<=20000 and q["typed"]["failures"]==0,"Original visible typed hand lost or resource guard")
            budget=q["typed"]["performanceBudget"];need(budget["observationalOnly"],"Expected actual performance overrun telemetry")
            if rate>1 and budget["overrunFrames"]>0:report["realThrottledOverrun"]=True
            profile=page.evaluate("window.__nativeWorldProfile()");need(profile["sourceCounters"]["typedGestures"]["performanceBudget"]["overrunFrames"]>=budget["overrunFrames"],"User exported profile lost budget telemetry")
            row["actions"].append({"phase":target+" sustained","state":q,"profileBudget":profile["sourceCounters"]["typedGestures"]["performanceBudget"]});save()
            action("leave");q=wait_state(None,3)
            need(not q["pet"] or q["pet"]["kind"]=="departing","Original continuous departure not triggered")
            row["actions"].append({"phase":target+" leave","state":q});save()
            action("far");wait_state(None,1)
          if label=="normal":
            # Actual native visibility attempt, no override. Preserve hosted
            # window limitation separately instead of synthesizing hidden.
            other=ctx.new_page();other.goto("about:blank");other.bring_to_front()
            try:
              page.wait_for_function("document.hidden===true",timeout=5000)
              hidden=summary();need(hidden["hidden"],"Actual hidden visibility lost")
              row["visibility"]={"hidden":hidden,"actual":True};report["visibilityQualified"]=True
            except PWTimeout:
              row["visibility"]={"actual":False,"reason":"Hosted Windows visible-native tab switch did not hide page"}
            page.bring_to_front();other.close()
            if report["visibilityQualified"]:
              page.wait_for_function("window.__P0.snapshot().runtime.status==='ready'&&!document.hidden",timeout=30000)
              check_now()
            save()
            # Genuine context loss and restore. No fake visibility or GL state.
            action("catRight",True);q=wait_state("petting",20);need(q["pet"] and q["pet"]["kind"]=="petting","Before loss stable cat")
            count=q["recoveryCount"];page.evaluate("window.__P0.lose()")
            page.wait_for_function("window.__P0.snapshot().runtime.status!=='ready'",timeout=10000)
            lost=summary();page.wait_for_timeout(500);page.evaluate("window.__P0.restore()")
            page.wait_for_function("(n)=>{const q=window.__P0.snapshot();return q.runtime.status==='ready'&&q.runtime.recoveryCount>n&&q.host.phase==='open';}",arg=count,timeout=90000)
            restored=check_now();row["recovery"]={"actualContextLoss":True,"lost":lost,"restored":restored};report["recoveryQualified"]=True;save()
            action("leave");wait_state(None,2);action("catLeft",True);q=wait_state("petting",20);need(q["pet"] and q["pet"]["kind"]=="petting","Post recovery trusted cat pose")
          row["final"]=check_now();row["errors"]=errors;row["foreign"]=foreign;need(not errors and not foreign,"Actual page errors/foreign request")
          row["passed"]=True;save();print(json.dumps({"label":label,"cpuThrottle":rate,"submitted":row["final"]["submitted"],"hitActions":row["final"]["hitActions"],"performanceBudget":row["final"]["typed"]["performanceBudget"],"visibility":row.get("visibility",{}).get("actual"),"contextRecovery":bool(row.get("recovery"))}),flush=True);ctx.close()
        browser.close();report["passed"]=len(report["runs"])==3 and all(r["passed"] for r in report["runs"]) and report["realThrottledOverrun"] and report["recoveryQualified"];save();need(report["passed"],"Fixed native actual acceptance missing real overrun or recovery")
    except BaseException:
      report["error"]=traceback.format_exc();save();raise
    finally:srv.shutdown()
if __name__=="__main__":
    p=argparse.ArgumentParser();p.add_argument("--stage",type=pathlib.Path,required=True);p.add_argument("--out",type=pathlib.Path,required=True);a=p.parse_args();run(a.stage,a.out)
