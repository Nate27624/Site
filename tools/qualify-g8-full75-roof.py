"""Exact original contextual actual browser qualification; no hardware FPS claims."""
import functools,http.server,json,pathlib,sys,threading,traceback,base64
from playwright.sync_api import sync_playwright
P=pathlib.Path
BASE="2327fdf01e336b028f2dceecae7e32dcfa6dc147"
CAND="79bb40f99ae398ecef44d3d13371a2df817c7c40"
class Server(http.server.ThreadingHTTPServer):request_queue_size=128
class Quiet(http.server.SimpleHTTPRequestHandler):
 protocol_version="HTTP/1.1"
 def log_message(self,*a):pass
def main(root,out):
 out.mkdir();report={"scope":"Hosted SwiftShader original observatory roof and rail contextual qualification","idle":[],"active":[],"reduced":[],"pass":False}
 def save():(out/"report.json").write_text(json.dumps(report,indent=2))
 srv=Server(("127.0.0.1",0),functools.partial(Quiet,directory=str(root)));threading.Thread(target=srv.serve_forever,daemon=True).start();origin=f"http://127.0.0.1:{srv.server_port}"
 def prof(p):return p.evaluate("__nativeWorldProfile()")
 def open_arm(b,arm,v,dpr,controlled=False,reduced=False):
  c=b.new_context(viewport=v,device_scale_factor=dpr,reduced_motion="reduce" if reduced else "no-preference");p=c.new_page();errors=[];req=[]
  p.on("requestfailed",lambda r:errors.append({"url":r.url,"failure":r.failure}));p.on("pageerror",lambda e:errors.append(str(e)));p.on("request",lambda r:req.append(r.url))
  p.add_init_script(("window.__dialControlled=true;" if controlled else "window.__dialControlled=false;")+'localStorage.setItem("personalrealm.workshop-print.v1",JSON.stringify({index:0,start:1798849990000}));window.__trusted=[];document.addEventListener("click",e=>window.__trusted.push(e.isTrusted),true);')
  p.goto(f"{origin}/{arm}/test/g8-dial.html?profile=1&softwareCorrectness=1",wait_until="domcontentloaded");p.wait_for_function("window.__NATIVE_READY===true||window.__NATIVE_ERROR",timeout=90000)
  assert p.evaluate("window.__NATIVE_READY===true"),(arm,p.evaluate("window.__NATIVE_ERROR??null"),errors)
  profile=prof(p);assert profile["sourceSeal"]["buildCommit"]==(BASE if arm=="base" else CAND) and profile["tabCohort"] is not None and profile["tabCohortError"] is None,profile.get("tabCohortError")
  assert sum(x.endswith("/test/projector-variant/house-3.webp") for x in req)==1 and sum(x.endswith("/test/projector-variant/projector-chart-source.png") for x in req)==1 and not any(x.endswith(("/test/house-3.webp","/test/beam-variant/house-3.webp")) for x in req),req
  assert sum(x.endswith("/test/gear-variant/table-consolidated-2.webp") for x in req)==1 and sum(x.endswith("/test/gear-variant/gear-cels.webp") for x in req)==1 and sum(x.endswith("/test/cabinet-cels/cabinet-cels.webp") for x in req)==1 and not any(x.endswith(("/test/table-consolidated-2.webp","/test/study-workshop-variant/table-consolidated-2.webp")) for x in req),req
  if True:
   assert sum(x.endswith("/test/dial-variant/house-consolidated-1.webp") for x in req)==1 and sum(x.endswith("/test/dial-variant/dial-parts.webp") for x in req)==1 and not any(x.endswith("/test/house-consolidated-1.webp") for x in req),req
  assert sum(x.endswith("/test/roof-variant/dome-rail-endpoints.webp") for x in req)==int(arm=="patch"),req
  assert sum(x.endswith("/test/west-isle-variant/base-0.webp") for x in req)==1 and not any(x.endswith("/test/base-0.webp") for x in req),req
  assert sum(x.endswith("/test/sakura-variant/base-consolidated-0.webp") for x in req)==1 and sum(x.endswith("/test/workshop-ivy/ivy-cels.webp") for x in req)==1 and not any(x.endswith("/test/base-consolidated-0.webp") for x in req),req
  assert profile["sourceCounters"]["sakuraRaster"]["sakura-body"]["uploads"]==1 and profile["sourceCounters"]["sakuraRaster"]["sakura-body"]["allocatedPixels"]==73499
  return c,p,errors
 def wait(p,expr,timeout=90000):p.wait_for_function("()=>("+expr+")||window.__NATIVE_ERROR",timeout=timeout);assert not p.evaluate("window.__NATIVE_ERROR??null"),p.evaluate("window.__NATIVE_ERROR??null")
 def world(p,point):
  v=prof(p)["viewport"];sx,sy,ox,oy=v["projection"];return (ox+sx*point[0])*v["cssWidth"]/v["backingWidth"],(oy+sy*point[1])*v["cssHeight"]/v["backingHeight"]
 def click(p,point):p.mouse.move(*world(p,point));p.mouse.click(*world(p,point))
 def action(p,point):
  old=prof(p)["actions"]["hitActions"];click(p,point);p.wait_for_function("n=>__nativeWorldProfile().actions.hitActions>n",arg=old,timeout=30000)
 def projector_result(p,label):
  wait(p,"window.__tableProbeReceipt?.label==="+json.dumps(label));q=p.evaluate("__tableProbeReceipt");raw,bg,ref,legacy=(base64.b64decode(q[k]) for k in ("candidate","background","reference","legacyReference"))
  assert len(raw)==len(bg)==len(ref);diffs=[];candidateChanged=0;refChanged=0
  for i in range(0,len(raw),4):
   a=raw[i:i+3]!=bg[i:i+3];z=ref[i:i+3]!=bg[i:i+3];candidateChanged+=a;refChanged+=z
   if a or z:diffs.extend(abs(raw[i+k]-ref[i+k]) for k in range(3))
  mean=sum(diffs)/len(diffs) if diffs else 0;p95=sorted(diffs)[int(.95*(len(diffs)-1))] if diffs else 0
  prior=[];oracleDelta=0
  for i in range(0,len(raw),4):
   if raw[i:i+3]!=bg[i:i+3] or legacy[i:i+3]!=bg[i:i+3]:prior.extend(abs(raw[i+k]-legacy[i+k]) for k in range(3))
   oracleDelta+=int(ref[i:i+3]!=legacy[i:i+3])
  oldMean=sum(prior)/len(prior) if prior else 0;oldP95=sorted(prior)[int(.95*(len(prior)-1))] if prior else 0
  return {"state":q["state"],"beam":q["beam"],"outside":q["outside"],"referenceOutside":q["referenceOutside"],"replay":q["replay"],"mean":mean,"p95":p95,"peak":max(diffs) if diffs else 0,"legacyCanvas":{"mean":oldMean,"p95":oldP95,"peak":max(prior) if prior else 0,"referenceOrderChangedPixels":oracleDelta,"pass":oldMean<=4 and oldP95<=16},"pass":q["outside"]==q["referenceOutside"]==q["replay"]==0 and candidateChanged>0 and refChanged>0 and mean<=4 and p95<=16}
 def concurrent(p,nonce,label):
  p.evaluate("x=>{window.__dialProbeRequest=x.nonce;window.__tableProbeReceipt=null;window.__tableProbeRequest=x.label}",{"nonce":nonce,"label":label});p.mouse.move(*world(p,(506+nonce%3,330)))
  wait(p,f"window.__dialProbeResult?.nonce==={nonce}");d=p.evaluate("__dialProbeResult");q=projector_result(p,label);p.evaluate("window.__dialProbeRequest=null")
  assert d["state"]["time"]==q["state"]["time"],(d,q)
  return d,q
 def probe(p,nonce):p.evaluate("n=>window.__dialProbeRequest=n",nonce);p.mouse.move(*world(p,(506+nonce%3,330)));wait(p,f"window.__dialProbeResult?.nonce==={nonce}");q=p.evaluate("__dialProbeResult");p.evaluate("window.__dialProbeRequest=null");return q
 def roofprobe(p,n):
  p.evaluate("n=>window.__roofProbeRequest=n",n);p.mouse.move(*world(p,(506+n%3,330)));wait(p,f"window.__roofProbeResult?.nonce==={n}");return p.evaluate("__roofProbeResult")
 try:
  with sync_playwright() as pw:
   b=pw.chromium.launch(headless=True,args=["--use-angle=swiftshader","--enable-unsafe-swiftshader"])
   for label,v,dpr in [("physical",{"width":1536,"height":791},2.5),("desktop",{"width":1280,"height":800},1),("compact",{"width":800,"height":600},1),("narrow",{"width":430,"height":740},1)]:
    c,p,errors=open_arm(b,"patch",v,dpr);row={"label":label,"samples":[]};report["active"].append(row)
    try:
     for i in (1,2):
      q=roofprobe(p,i);row["samples"].append(q);save();assert q["pass"],q
      p.wait_for_timeout(250)
     assert row["samples"][0]["state"]["t"]!=row["samples"][1]["state"]["t"]
     action(p,(754,240));wait(p,"__beamWitness.serial===1");action(p,(739,284));wait(p,"__projectorWitness.serial===1&&__projectorWitness.pose.age>=.2&&__projectorWitness.pose.age<2.6")
     d,pr=concurrent(p,3,"active");row["dial"]=d;row["projector"]=pr;save();assert d["pass"] and pr["pass"],(d,pr)
     wait(p,"__roofWitness.t>=3.4");q=roofprobe(p,4);row["withProjector"]=q;save();assert q["pass"] and q["projector"]["serial"]==q["beam"]["serial"]==1,q
     action(p,(52,140));wait(p,"__westWitness.serial===1");q=roofprobe(p,41);row["withWest"]=q;save();assert q["pass"] and q["west"]["serial"]==1,q
     if label=="desktop":
      wait(p,"__roofWitness.t>=3.9");hi=roofprobe(p,5);row["highDomePhase"]=hi;save();assert hi["pass"],hi
     r=prof(p)["sourceCounters"]["observatoryRoofMotion"];assert r["uploads"]==1 and r["allocatedPixels"]==853*858 and r["samples"]>2 and not errors,(r,errors)
     row["counters"]=r
     if label=="physical":
      click(p,(1279,627));wait(p,"__sakuraWitness.serial===1",30000)
      click(p,(1125.359375,587.4434375));wait(p,"__gearWitness.serial===1&&__gearWitness.active",30000)
      click(p,(1082.5,597.484375));wait(p,"__ivyWitness.serial===1&&__gearWitness.active",30000)
      click(p,(1178,447));wait(p,"__cabinetWitness.serial[0]===1&&__cabinetWitness.active[0]",30000)
      q=roofprobe(p,7);row["gearCabinet"]=q;save();assert q["pass"] and q["gear"]["active"] and q["cabinet"]["indices"][0]>0 and q["ivy"]["serial"]==1 and q["sakura"]["serial"]==1,q
      click(p,(1178,462));wait(p,"__cabinetWitness.serial[1]===1",30000)
      action(p,(504,472));wait(p,"__coffeeWitness.serial===1")
      action(p,(948,286));wait(p,"__studyWitness.serial===1")
      action(p,(904.85,582.56));wait(p,"__workshopWitness['lab-displays'].serial===1")
      action(p,(962.95,597.16));wait(p,"__workshopWitness['lab-scope'].serial===1")
      action(p,(473,34));action(p,(1250,393))
      q=roofprobe(p,8);row["dishVault"]=q;save();assert q["pass"],q
      p.set_viewport_size({"width":1000,"height":650});wait(p,"__nativeWorldProfile().viewport.cssWidth===1000&&!__nativeWorldProfile().authority.inputLocked")
      q=roofprobe(p,9);row["resized"]=q;save();assert q["pass"],q
      assert all(p.evaluate("__trusted")) and not errors,errors
     row["pass"]=True;save()
    except BaseException:
     row["error"]=p.evaluate("window.__NATIVE_ERROR??null");row["errors"]=errors;save();raise
    finally:c.close()
    c,p,errors=open_arm(b,"patch",v,dpr,reduced=True)
    try:
     assert p.evaluate("__ivyWitness.reduced&&__sakuraWitness.reduced")
     q=roofprobe(p,101);assert q["pass"] and q["state"]["mix"]==1 and q["state"]["t"]==0,q
     a=prof(p)["sourceCounters"]["observatoryRoofMotion"];p.wait_for_timeout(300);q2=roofprobe(p,102);z=prof(p)["sourceCounters"]["observatoryRoofMotion"]
     assert q2["pass"] and q2["state"]["mix"]==1 and q2["state"]["t"]==0 and q2["state"]["rail"]==q["state"]["rail"] and a["uploads"]==z["uploads"]==1 and not errors,(q2,a,z,errors)
     report["reduced"].append({"label":label,"source":q,"second":q2,"counters":z});save()
    finally:c.close()
   c,p,errors=open_arm(b,"patch",{"width":800,"height":600},1)
   try:
    old=prof(p)["sourceCounters"]["recoveryCount"];p.evaluate("()=>{const g=document.querySelector('canvas').getContext('webgl2'),e=g.getExtension('WEBGL_lose_context');if(!e)throw Error('No genuine context extension');window.__loss=e;e.loseContext();}")
    p.wait_for_function("__nativeWorldProfile().authority.status!=='ready'",timeout=30000);p.wait_for_timeout(350);p.evaluate("window.__loss.restoreContext()")
    p.wait_for_function(f"__nativeWorldProfile().sourceCounters.recoveryCount>{old}&&__nativeWorldProfile().authority.status==='ready'",timeout=90000)
    q=roofprobe(p,201);assert q["pass"],q
    rev=prof(p)["actions"]["portalOpeningActions"];p.mouse.click(*world(p,(405.675,278.495)));p.wait_for_function("x=>__nativeWorldProfile().actions.portalOpeningActions>x",arg=rev,timeout=30000)
    r=prof(p)["sourceCounters"];assert r["observatoryRoofMotion"]["uploads"]==1 and r["sakuraRaster"]["sakura-body"]["uploads"]==1 and r["sakuraRaster"]["sakura-body"]["allocatedPixels"]==73499 and r["privatePortalThreshold"]["uploads"]==2 and not errors and all(p.evaluate("__trusted")),errors
    report["recovery"]={"count":r["recoveryCount"],"source":q,"portalThreshold":r["privatePortalThreshold"],"roof":r["observatoryRoofMotion"],"pass":True};save()
   finally:c.close()
   c=b.new_context(viewport={"width":800,"height":600});p=c.new_page()
   try:
    p.route("**/test/roof-variant/dome-rail-endpoints.webp",lambda route:route.fulfill(status=200,content_type="application/octet-stream",body=b"tampered immutable source"))
    p.goto(f"{origin}/patch/test/g8-dial.html?profile=1&softwareCorrectness=1",wait_until="domcontentloaded");p.wait_for_function("window.__NATIVE_ERROR||window.__NATIVE_READY===true",timeout=90000)
    q=p.evaluate("({error:window.__NATIVE_ERROR??null,ready:window.__NATIVE_READY??false})");assert not q["ready"] and q["error"],q;report["fault"]={**q,"pass":True};save()
   finally:c.close()
   b.close()
  report["pass"]=len(report["active"])==len(report["reduced"])==4 and all(x["pass"] for x in report["active"]) and report["recovery"]["pass"] and report["fault"]["pass"];save();print("ROOF_RESULT",json.dumps(report),flush=True);assert report["pass"]
 except BaseException as e:report["failure"]=str(e);report["trace"]=traceback.format_exc();save();print("ROOF_RESULT",json.dumps(report),flush=True);raise
 finally:srv.shutdown();srv.server_close()
if __name__=="__main__":main(P(sys.argv[1]),P(sys.argv[2]))
