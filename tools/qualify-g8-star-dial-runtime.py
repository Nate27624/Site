"""Exact original contextual actual browser qualification; no hardware FPS claims."""
import functools,http.server,json,pathlib,sys,threading,traceback
from playwright.sync_api import sync_playwright
P=pathlib.Path
BASE="466dbca5fa75712e19d58f926530d4d497404332"
CAND="c09d225e6412b6b1554c8d220f9e060afb8334c8"
class Server(http.server.ThreadingHTTPServer):request_queue_size=128
class Quiet(http.server.SimpleHTTPRequestHandler):
 protocol_version="HTTP/1.1"
 def log_message(self,*a):pass
def main(root,out):
 out.mkdir();report={"scope":"Hosted SwiftShader actual original dial contextual qualification","idle":[],"active":[],"reduced":[],"pass":False}
 def save():(out/"report.json").write_text(json.dumps(report,indent=2))
 srv=Server(("127.0.0.1",0),functools.partial(Quiet,directory=str(root)));threading.Thread(target=srv.serve_forever,daemon=True).start();origin=f"http://127.0.0.1:{srv.server_port}"
 def prof(p):return p.evaluate("__nativeWorldProfile()")
 def open_arm(b,arm,v,dpr,controlled=False,reduced=False):
  c=b.new_context(viewport=v,device_scale_factor=dpr,reduced_motion="reduce" if reduced else "no-preference");p=c.new_page();errors=[];req=[]
  p.on("requestfailed",lambda r:errors.append({"url":r.url,"failure":r.failure}));p.on("pageerror",lambda e:errors.append(str(e)));p.on("request",lambda r:req.append(r.url))
  p.add_init_script(("window.__dialControlled=true;" if controlled else "window.__dialControlled=false;")+'localStorage.setItem("personalrealm.workshop-print.v1",JSON.stringify({index:0,start:1798849990000}));window.__trusted=[];document.addEventListener("click",e=>window.__trusted.push(e.isTrusted),true);')
  p.goto(f"{origin}/{arm}/test/g8-dial.html?profile=1&softwareCorrectness=1",wait_until="domcontentloaded");p.wait_for_function("window.__NATIVE_READY===true||window.__NATIVE_ERROR",timeout=90000)
  assert p.evaluate("window.__NATIVE_READY===true"),(arm,p.evaluate("window.__NATIVE_ERROR??null"),errors)
  assert prof(p)["sourceSeal"]["buildCommit"]==(BASE if arm=="base" else CAND)
  if arm=="patch":
   assert sum(x.endswith("/test/dial-variant/house-consolidated-1.webp") for x in req)==1 and sum(x.endswith("/test/dial-variant/dial-parts.webp") for x in req)==1 and not any(x.endswith("/test/house-consolidated-1.webp") for x in req),req
  return c,p,errors
 def wait(p,expr,timeout=90000):p.wait_for_function("()=>("+expr+")||window.__NATIVE_ERROR",timeout=timeout);assert not p.evaluate("window.__NATIVE_ERROR??null"),p.evaluate("window.__NATIVE_ERROR??null")
 def world(p,point):
  v=prof(p)["viewport"];sx,sy,ox,oy=v["projection"];return (ox+sx*point[0])*v["cssWidth"]/v["backingWidth"],(oy+sy*point[1])*v["cssHeight"]/v["backingHeight"]
 def probe(p,nonce):p.evaluate("n=>window.__dialProbeRequest=n",nonce);p.mouse.move(*world(p,(506+nonce%3,330)));wait(p,f"window.__dialProbeResult?.nonce==={nonce}");q=p.evaluate("__dialProbeResult");p.evaluate("window.__dialProbeRequest=null");return q
 try:
  with sync_playwright() as pw:
   b=pw.chromium.launch(headless=True,args=["--use-angle=swiftshader","--enable-unsafe-swiftshader"])
   for label,v,dpr in [("physical",{"width":1536,"height":791},2.5),("desktop",{"width":1280,"height":800},1),("compact",{"width":800,"height":600},1),("narrow",{"width":430,"height":740},1)]:
    sides={}
    for arm in ("base","patch"):
     c,p,errors=open_arm(b,arm,v,dpr,controlled=True)
     try:wait(p,"window.__dialIdleReceipt&&!window.__dialIdleReceipt.pending");sides[arm]=p.evaluate("__dialIdleReceipt");assert not errors,errors
     finally:c.close()
    same={k:sides["base"][k]==sides["patch"][k] for k in ["revision","view","projection","rect","frameSHA","commandSHA","outsideSHA"]}
    report["idle"].append({"label":label,"same":same,"receipts":sides});save();assert all(same.values()),same
    c,p,errors=open_arm(b,"patch",v,dpr);row={"label":label,"samples":[]};report["active"].append(row)
    try:
     for i in range(3):
      q=probe(p,i+1);row["samples"].append(q);save();assert q["pass"],q
      p.wait_for_timeout(250)
     assert len({x["t"] for x in row["samples"]})==3
     q=prof(p)["sourceCounters"]["starDialRaster"];assert q["uploads"]==1 and q["atlasPixels"]==512*256 and q["targetPixels"]==238*112 and q["waveTilePixels"]==112*34 and q["wavePixels"]==q["waveUploads"]*112*34 and q["passes"]==q["prepares"]*3 and not errors,(q,errors)
     row["counters"]=q;row["pass"]=True;save()
    except BaseException:
     row["error"]=p.evaluate("window.__NATIVE_ERROR??null");row["errors"]=errors;save();raise
    finally:c.close()
    c,p,errors=open_arm(b,"patch",v,dpr,reduced=True)
    try:
     a=prof(p)["sourceCounters"]["starDialRaster"];q=probe(p,101);assert q["pass"] and q["t"]==0,q
     z=prof(p)["sourceCounters"]["starDialRaster"];assert a["waveUploads"]==z["waveUploads"]==1 and not errors,(a,z,errors)
     report["reduced"].append({"label":label,"source":q,"counters":z});save()
    finally:c.close()
   c,p,errors=open_arm(b,"patch",{"width":800,"height":600},1)
   try:
    old=prof(p)["sourceCounters"]["recoveryCount"];p.evaluate("()=>{const g=document.querySelector('canvas').getContext('webgl2'),e=g.getExtension('WEBGL_lose_context');if(!e)throw Error('No genuine context extension');window.__loss=e;e.loseContext();}")
    p.wait_for_function("__nativeWorldProfile().authority.status!=='ready'",timeout=30000);p.wait_for_timeout(350);p.evaluate("window.__loss.restoreContext()")
    p.wait_for_function(f"__nativeWorldProfile().sourceCounters.recoveryCount>{old}&&__nativeWorldProfile().authority.status==='ready'",timeout=90000)
    q=probe(p,201);assert q["pass"],q
    rev=prof(p)["actions"]["portalOpeningActions"];p.mouse.click(*world(p,(405.675,278.495)));p.wait_for_function("x=>__nativeWorldProfile().actions.portalOpeningActions>x",arg=rev,timeout=30000)
    r=prof(p)["sourceCounters"];assert r["starDialRaster"]["uploads"]==1 and r["privatePortalThreshold"]["uploads"]==2 and not errors and all(p.evaluate("__trusted")),errors
    report["recovery"]={"count":r["recoveryCount"],"source":q,"portalThreshold":r["privatePortalThreshold"],"dial":r["starDialRaster"],"pass":True};save()
   finally:c.close()
   c=b.new_context(viewport={"width":800,"height":600});p=c.new_page()
   try:
    p.route("**/test/dial-variant/dial-parts.webp",lambda route:route.fulfill(status=200,content_type="image/webp",body=b"tampered immutable dial source"))
    p.goto(f"{origin}/patch/test/g8-dial.html?profile=1&softwareCorrectness=1",wait_until="domcontentloaded");p.wait_for_function("window.__NATIVE_ERROR||window.__NATIVE_READY===true",timeout=90000)
    q=p.evaluate("({error:window.__NATIVE_ERROR??null,ready:window.__NATIVE_READY??false})");assert not q["ready"] and q["error"],q;report["fault"]={**q,"pass":True};save()
   finally:c.close()
   b.close()
  report["pass"]=len(report["idle"])==len(report["active"])==len(report["reduced"])==4 and all(x["pass"] for x in report["active"]) and report["recovery"]["pass"] and report["fault"]["pass"];save();print("DIAL_RESULT",json.dumps(report),flush=True);assert report["pass"]
 except BaseException as e:report["failure"]=str(e);report["trace"]=traceback.format_exc();save();print("DIAL_RESULT",json.dumps(report),flush=True);raise
 finally:srv.shutdown();srv.server_close()
if __name__=="__main__":main(P(sys.argv[1]),P(sys.argv[2]))
