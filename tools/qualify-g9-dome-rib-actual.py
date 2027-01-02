"""Actual source-context active dome plus unchanged exact ambient and original route behavior."""
import functools,http.server,json,pathlib,sys,threading,traceback
from playwright.sync_api import sync_playwright
P=pathlib.Path;BASE="27640ac3cdb54f716be814176faacb468944d128";CAND="20f4a00ee0ee727ba4dc073c92d5f80260c074ce"
class Server(http.server.ThreadingHTTPServer):request_queue_size=128
class Quiet(http.server.SimpleHTTPRequestHandler):
 protocol_version="HTTP/1.1"
 def log_message(self,*a):pass
def main(root,out):
 out.mkdir();report={"scope":"Actual hosted software original active dome source; no physical FPS claim","ambient":[],"active":[],"reduced":[],"pass":False}
 def save():(out/"report.json").write_text(json.dumps(report,indent=2))
 srv=Server(("127.0.0.1",0),functools.partial(Quiet,directory=str(root)));threading.Thread(target=srv.serve_forever,daemon=True).start();origin=f"http://127.0.0.1:{srv.server_port}"
 def prof(p):return p.evaluate("__nativeWorldProfile()")
 def wait(p,expr,timeout=90000):
  p.wait_for_function("()=>("+expr+")||window.__NATIVE_ERROR",timeout=timeout);assert not p.evaluate("window.__NATIVE_ERROR??null"),p.evaluate("window.__NATIVE_ERROR??null")
 def world(p,point):
  v=prof(p)["viewport"];sx,sy,ox,oy=v["projection"];return (ox+sx*point[0])*v["cssWidth"]/v["backingWidth"],(oy+sy*point[1])*v["cssHeight"]/v["backingHeight"]
 def click(p,point):p.mouse.move(*world(p,point));p.mouse.click(*world(p,point))
 def open_arm(b,arm,v,dpr,controlled=False,reduced=False):
  c=b.new_context(viewport=v,device_scale_factor=dpr,reduced_motion="reduce" if reduced else "no-preference");p=c.new_page();errors=[];urls=[];p.on("request",lambda r:urls.append(r.url));p.on("pageerror",lambda e:errors.append(str(e)))
  p.add_init_script(("window.__dialControlled=true;" if controlled else "window.__dialControlled=false;")+'localStorage.setItem("personalrealm.workshop-print.v1",JSON.stringify({index:0,start:1798849990000}));window.__trusted=[];document.addEventListener("click",e=>window.__trusted.push(e.isTrusted),true);')
  p.goto(f"{origin}/{arm}/test/g8-dial.html?profile=1&softwareCorrectness=1",wait_until="domcontentloaded");wait(p,"window.__NATIVE_READY===true")
  q=prof(p);assert q["sourceSeal"]["buildCommit"]==(BASE if arm=="base" else CAND)
  assert sum(u.endswith("/test/roof-variant/dome-rail-endpoints.webp") for u in urls)==1
  assert sum(u.endswith("/test/roof-variant/dome-ribs-projected.bin.gz") for u in urls)==int(arm=="patch")
  if arm=="patch":assert q["sourceSeal"]["observatoryRoofRibSHA256"]=="5a0f546f6ef5527b0526f2ccdb56447a4106b6c4e4be26fe9b210cf9704fd110"
  return c,p,errors
 def probe(p,n,kind="roof"):
  p.evaluate("(q)=>{if(q.kind==='roof')window.__roofProbeRequest=q.n;else window.__ribProbeRequest=q.n}",{"kind":kind,"n":n});p.mouse.move(*world(p,(506+n%3,330)));wait(p,f"window.__{kind}ProbeResult?.nonce==={n}")
  return p.evaluate(f"__{kind}ProbeResult")
 def counter(p):return prof(p)["sourceCounters"]["observatoryRoofMotion"]
 def activate(p,n):
  click(p,(700,100));wait(p,f"__roofWitness.serial==={n}&&__roofWitness.active===true",30000)
 def check_rib(p,n):
  q=probe(p,n,"rib");assert q["pass"],q;assert q["state"]["active"] and q["state"]["pose"]["age"]<=2
  return q
 try:
  with sync_playwright() as pw:
   b=pw.chromium.launch(headless=True,args=["--use-angle=swiftshader","--enable-unsafe-swiftshader"])
   for label,v,dpr in [("physical",{"width":1536,"height":791},2.5),("desktop",{"width":1280,"height":800},1),("compact",{"width":800,"height":600},1),("narrow",{"width":430,"height":740},1)]:
    receipts={}
    for arm in ("base","patch"):
     c,p,errors=open_arm(b,arm,v,dpr,controlled=True)
     try:wait(p,"window.__ribIdleReceipt&&!window.__ribIdleReceipt.pending");receipts[arm]=p.evaluate("__ribIdleReceipt");assert not errors,errors
     finally:c.close()
    same={k:receipts["base"][k]==receipts["patch"][k] for k in ("rev","viewport","projection","pixelSHA","frameSHA","commandSHA")};report["ambient"].append({"label":label,"same":same});save();assert all(same.values()),same
    c,p,errors=open_arm(b,"patch",v,dpr);row={"label":label,"probes":[]};report["active"].append(row);save()
    try:
     q=probe(p,1);assert q["pass"] and q["peak"]<=2,q;row["idleBefore"]=q
     a=counter(p)["ribs"];assert a["activeUploads"]==0 and a["allocatedPixels"]==0
     # Genuine concurrently active projector/beam and dome routes in original order.
     click(p,(754,240));wait(p,"__beamWitness.serial===1");click(p,(739,284));wait(p,"__projectorWitness.serial===1")
     activate(p,1);q=check_rib(p,11);row["probes"].append(q);save();assert q["projector"]["serial"]==q["beam"]["serial"]==1
     wait(p,"__roofWitness.active&&__roofWitness.age>=.45");q=check_rib(p,12);row["probes"].append(q);save()
     activate(p,2);q=check_rib(p,13);row["probes"].append(q);save();assert q["state"]["serial"]==2 and q["state"]["pose"]["age"]<1
     wait(p,"__roofWitness.serial===2&&!__roofWitness.active")
     z=counter(p)["ribs"];assert z["activeUploads"]>0 and z["allocatedPixels"]==0 and z["activeBytes"]==z["activeUploads"]*159744,z
     p.wait_for_timeout(200);q=probe(p,2);assert q["pass"] and q["peak"]<=2 and counter(p)["ribs"]["activeUploads"]==z["activeUploads"],q
     row["idleAfter"]=q;row["counters"]=z;row["pass"]=True;assert all(p.evaluate("__trusted")) and not errors,errors;save()
    except BaseException:
     row["errors"]=errors;row["state"]=p.evaluate("window.__roofWitness??null");save();raise
    finally:c.close()
    c,p,errors=open_arm(b,"patch",v,dpr,reduced=True)
    try:
     click(p,(700,100));p.wait_for_timeout(150);q=probe(p,3);r=counter(p)["ribs"];assert q["pass"] and q["peak"]<=2 and q["state"]["reduced"] and q["state"].get("serial",0)==0 and not q["state"].get("active") and r["activeUploads"]==r["allocatedPixels"]==0,q
     report["reduced"].append({"label":label,"source":q,"counters":r});save();assert all(p.evaluate("__trusted")) and not errors
    finally:c.close()
   c,p,errors=open_arm(b,"patch",{"width":800,"height":600},1)
   try:
    activate(p,1);q=check_rib(p,21);old=prof(p)["sourceCounters"]["recoveryCount"]
    p.evaluate("()=>{const gl=document.querySelector('canvas').getContext('webgl2'),e=gl.getExtension('WEBGL_lose_context');if(!e)throw Error('No actual context');window.__ribLoss=e;e.loseContext();}")
    p.wait_for_function("__nativeWorldProfile().authority.status!=='ready'",timeout=30000);p.wait_for_timeout(350);p.evaluate("__ribLoss.restoreContext()");wait(p,f"__nativeWorldProfile().sourceCounters.recoveryCount>{old}&&__nativeWorldProfile().authority.status==='ready'")
    if not p.evaluate("__roofWitness.active===true"):activate(p,2)
    z=check_rib(p,22);report["recovery"]={"before":q,"after":z,"count":prof(p)["sourceCounters"]["recoveryCount"],"counters":counter(p)};save()
    assert not errors
   finally:c.close()
   c=b.new_context(viewport={"width":800,"height":600});p=c.new_page()
   try:
    p.route("**/test/roof-variant/dome-ribs-projected.bin.gz",lambda r:r.fulfill(status=200,body=b"tampered source"))
    p.goto(f"{origin}/patch/test/g8-dial.html?profile=1&softwareCorrectness=1");p.wait_for_function("window.__NATIVE_ERROR||window.__NATIVE_READY===true",timeout=90000);q=p.evaluate("({error:window.__NATIVE_ERROR??null,ready:window.__NATIVE_READY??false})");assert q["error"] and not q["ready"],q;report["fault"]=q;save()
   finally:c.close()
   b.close()
  report["pass"]=len(report["ambient"])==len(report["active"])==len(report["reduced"])==4 and all(q["pass"] for q in report["active"]) and "recovery" in report and "fault" in report;save();print("RIB_RESULT",json.dumps(report),flush=True);assert report["pass"]
 except BaseException as e:report["failure"]=str(e);report["trace"]=traceback.format_exc();save();print("RIB_RESULT",json.dumps(report),flush=True);raise
 finally:srv.shutdown();srv.server_close()
if __name__=="__main__":main(P(sys.argv[1]),P(sys.argv[2]))
