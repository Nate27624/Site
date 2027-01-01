"""Trusted original G5 cat/near sofa reproduction, real host CPU throttle.
No synthetic exceptions, changed clock, or ordinary hardware-gate weakening."""
import argparse,functools,hashlib,http.server,json,pathlib,threading,time,traceback
from playwright.sync_api import sync_playwright
def need(v,m):
    if not v:raise AssertionError(m)
def sha(b):return hashlib.sha256(b).hexdigest()
class Handler(http.server.SimpleHTTPRequestHandler):
    protocol_version="HTTP/1.1"
    def log_message(self,*args):pass
def run(stage,out):
    out.mkdir();p=json.loads((stage/"provenance.json").read_text());raw=(stage/"stage.sha256").read_bytes()
    need(p["sourceCommit"]=="7fa43a2ebb6924b3ff357df92d234a3cacb09049" and p["stageSHA256"]==sha(raw) and p["stagePaths"]==99,"Exact private normal G5 source")
    rows={}
    for l in raw.decode().splitlines():
      h,n=l.split("  ",1);f=stage/n;need(f.is_file() and sha(f.read_bytes())==h,"Exact private stage hash "+n);rows[n]=h
    need(len(rows)==99 and set(rows)=={x.relative_to(stage).as_posix() for x in (stage/"stage").rglob("*") if x.is_file()},"Exact private G5 stage inventory")
    report={"passed":False,"source":p,"physicalVerified":False,"softwareCorrectness":True,"userExactErrorUnknown":True,"runs":[]}
    def save():(out/"report.json").write_text(json.dumps(report,indent=2))
    save();srv=http.server.ThreadingHTTPServer(("127.0.0.1",0),functools.partial(Handler,directory=str(stage/"stage")));threading.Thread(target=srv.serve_forever,daemon=True).start();origin="http://127.0.0.1:"+str(srv.server_port)
    try:
      with sync_playwright() as pw:
        browser=pw.chromium.launch(headless=False,args=["--use-angle=swiftshader","--enable-unsafe-swiftshader","--window-size=1920,1100"],ignore_default_args=["--disable-background-timer-throttling","--disable-backgrounding-occluded-windows","--disable-renderer-backgrounding"])
        for i,rate in enumerate([1,4,8]):
          ctx=browser.new_context(viewport={"width":1920,"height":989},device_scale_factor=2,reduced_motion="no-preference")
          page=ctx.new_page();errors=[];foreign=[]
          page.on("pageerror",lambda e:errors.append(str(e)))
          page.on("request",lambda r:foreign.append(r.url) if not r.url.startswith(origin) and not r.url.startswith("data:") and not r.url.startswith("blob:") else None)
          page.goto(origin+"/test/p0.html?profile=1",wait_until="domcontentloaded");page.wait_for_function("window.__NATIVE_READY===true || typeof window.__NATIVE_ERROR==='string'",timeout=90000)
          need(page.evaluate("window.__NATIVE_READY===true"),"Original G5 private admission/start "+str(page.evaluate("window.__NATIVE_ERROR")))
          def snap():return page.evaluate("window.__P0.snapshot()")
          def brief():
            q=snap();r=q["runtime"];a=q["backend"]
            return {"status":r["status"],"revision":r["revision"],"submitted":r["submitted"],"hitActions":r["hitActions"],"failure":r["failure"],"pet":q["player"].get("petPose") if q.get("player") else None,"typed":a.get("typedGestures"),"lastFailure":q["lastFailure"],"lastDraw":q["lastDraw"]}
          q=snap();need(q["witness"]["correctnessOnly"] and "swiftshader" in q["witness"]["renderer"].lower() and q["runtime"]["status"]=="ready" and q["backend"]["uploads"]==55,"Exact private G5 ready")
          session=ctx.new_cdp_session(page);session.send("Emulation.setCPUThrottlingRate",{"rate":rate})
          targets=page.evaluate("window.__P0.targets()")
          row={"cpuThrottle":rate,"viewport":q["view"],"ready":brief(),"targets":targets,"actions":[],"failed":False};report["runs"].append(row);save()
          def action(key,click=False):
            v=snap()["view"];x,y=targets[key];page.mouse.move(v["left"]+x*v["unit"],v["top"]+y*v["unit"])
            if click:page.mouse.down();page.mouse.up()
            row["actions"].append({"target":key,"clicked":click,"state":brief()});save()
          def wait_state(kind=None,seconds=3):
            started=time.monotonic()
            while time.monotonic()-started<seconds:
              page.wait_for_timeout(100);r=brief()
              if r["status"]=="failed" or (kind and r["pet"] and r["pet"]["kind"]==kind):return r
            return brief()
          for target,alternate in [("sofaLeft","catRight"),("catRight","sofaLeft"),("sofaRight","catLeft"),("catLeft","sofaRight")]:
            action(target,True);q=wait_state("landing",1)
            if q["status"]=="failed":break
            row["actions"].append({"phase":target+" landing","state":q});save()
            # First approach differs from direct cat click, then repeat and
            # interrupt a landing with genuine second seat click.
            if target=="catRight":
              action(alternate,True)
            q=wait_state("petting",8)
            row["actions"].append({"phase":target+" settled","state":q});save()
            if q["status"]=="failed":break
            need(q["pet"] and q["pet"]["kind"]=="petting","G5 trusted sofa/cat target did not produce a real petting state: "+target)
            q=wait_state(None,2.5);row["actions"].append({"phase":target+" sustained paint","state":q});save()
            if q["status"]=="failed":break
            action("leave");q=wait_state(None,1.5);row["actions"].append({"phase":target+" leave","state":q});save()
            if q["status"]=="failed":break
            action("far");q=wait_state(None,.5)
            if q["status"]=="failed":break
          q=brief();row.update({"final":q,"errors":errors,"foreign":foreign,"failed":q["status"]=="failed"});save()
          if row["failed"]:
            page.screenshot(path=str(out/("rate-"+str(rate)+"-error.png")))
            f=q["lastFailure"];msg=(f or {}).get("error",{}).get("message","")
            same=f is not None and ("CPU local paint budget exceeded" in msg or "upload/total CPU budget exceeded" in msg or "total gesture write CPU budget exceeded" in msg)
            row["typedBudgetFailure"]=same;save()
            print(json.dumps({"rate":rate,"failure":q["failure"],"actualBackendError":msg,"typedBudgetFailure":same,"draw":q["lastDraw"],"lastBackend":(f or {}).get("backend",{}).get("typedGestures")}),flush=True)
            need(same,"Different actual G5 failure; preserved exact evidence")
            report["passed"]=True;report["rootReproduced"]="actual typed CPU/performance budget fatal in original G5 source";save();ctx.close();break
          print(json.dumps({"rate":rate,"failure":q["failure"],"submitted":q["submitted"],"hitActions":q["hitActions"],"typed":q["typed"]}),flush=True);ctx.close()
        browser.close();need(report["passed"],"No typed CPU/paint fatal reproduced in actual G5 software cohorts")
    except BaseException:
      report["error"]=traceback.format_exc();save();raise
    finally:srv.shutdown()
if __name__=="__main__":
    p=argparse.ArgumentParser();p.add_argument("--stage",type=pathlib.Path,required=True);p.add_argument("--out",type=pathlib.Path,required=True);a=p.parse_args();run(a.stage,a.out)
