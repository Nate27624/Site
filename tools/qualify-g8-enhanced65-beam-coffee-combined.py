"""Actual hosted WebGL source/context and trusted table/mug/seat interactions."""
import functools,http.server,json,pathlib,sys,threading,traceback,base64
from playwright.sync_api import sync_playwright
from PIL import Image
P=pathlib.Path
BASE="4e66142e7acb20ad4325d3a9a982ae9539ff5860"
CAND="d77ca1004aa4238ffec88a4cff2146203b99529f"
class Quiet(http.server.SimpleHTTPRequestHandler):
 protocol_version="HTTP/1.1"
 def log_message(self,*a):pass
class LoopbackServer(http.server.ThreadingHTTPServer):
 request_queue_size=32
 daemon_threads=True
def main(root,out):
 out.mkdir();report={"scope":"actual hosted software WebGL only; exact outside support, authored source contextual gate, no physical FPS","proofs":[],"behavior":[],"pass":False}
 def save():(out/"report.json").write_text(json.dumps(report,indent=2))
 srv=LoopbackServer(("127.0.0.1",0),functools.partial(Quiet,directory=str(root)));threading.Thread(target=srv.serve_forever,daemon=True).start()
 origin=f"http://127.0.0.1:{srv.server_port}"
 def prof(p):return p.evaluate("__nativeWorldProfile()")
 def open_arm(b,arm,v,dpr,proof=False,reduced=False):
  c=b.new_context(viewport=v,device_scale_factor=dpr,reduced_motion="reduce" if reduced else "no-preference");p=c.new_page();errors=[];urls=[];p.on("request",lambda req:urls.append(req.url))
  p.on("requestfailed",lambda req:errors.append({"url":req.url,"failure":req.failure}));p.on("pageerror",lambda e:errors.append({"pageError":str(e)}))
  p.add_init_script(("window.__coalesceProofMode=true;" if proof else "window.__coalesceProofMode=false;")+"""window.__trusted=[];document.addEventListener('click',e=>window.__trusted.push({trust:e.isTrusted,x:e.clientX,y:e.clientY,target:e.target.id}),true);localStorage.setItem("personalrealm.workshop-print.v1",JSON.stringify({index:0,start:1798849990000}));""")
  p.goto(f"{origin}/{arm}/test/g7-coalesce.html?profile=1&softwareCorrectness=1",wait_until="domcontentloaded")
  try:wait(p,"window.__NATIVE_READY===true",90000)
  except BaseException as e:raise AssertionError((arm,v,dpr,p.evaluate("window.__NATIVE_ERROR??null"),errors)) from e
  q=prof(p);assert q["sourceSeal"]["buildCommit"]==(BASE if arm=="base" else CAND) and q["device"]["gpuWitness"]["correctnessOnly"]
  if arm=="patch":assert q["sourceSeal"]["coffeeTableLightPlateSHA256"]=="ec6f9428859762dbae427d9f25b25750de8d1fdaadd802b47acb527d92116cce" and q["sourceSeal"]["worldMapSHA256"]=="6fa2cac56ecfff138d78080450cffbe350a1656b089e08f49d810cf72edb766e"
  selected=q["sourceCounters"]["assetRegistry"]["startupFetchBatch"]["selectedRackSource"];assert selected["selectedPath"]=="test/study-workshop-variant/table-consolidated-2.webp" and selected["selectedSHA256"]==q["sourceSeal"]["composedTableSHA256"]
  assert sum(u.endswith("/test/study-workshop-variant/table-consolidated-2.webp") for u in urls)==1 and not any(u.endswith(("/test/table-consolidated-2.webp","/test/rack-variant/table-consolidated-2.webp","/test/study-variant/table-consolidated-2.webp","/test/workshop-variant/table-consolidated-2.webp","/test/table-light-variant/table-consolidated-2.webp")) for u in urls),urls
  assert q["sourceSeal"]["beamPlateSHA256"]=="e1afd64cb00001709b7a9ff307a1b4fb0b26aa63bc3197a7d6896dfc9fad4aed" and q["ownerCpu"] is not None and q["gpuElapsed"] is not None
  assert sum(u.endswith("/test/beam-variant/house-3.webp") for u in urls)==1 and not any(u.endswith("/test/house-3.webp") for u in urls),urls
  p._test_urls=urls
  return c,p,errors
 def wait(p,expr,timeout=90000):
  p.wait_for_function(f"()=>({expr})||window.__NATIVE_ERROR",timeout=timeout);assert not p.evaluate("window.__NATIVE_ERROR??null"),p.evaluate("window.__NATIVE_ERROR??null")
 def world(p,point):
  v=prof(p)["viewport"];sx,sy,ox,oy=v["projection"];return ((ox+sx*point[0])*v["cssWidth"]/v["backingWidth"],(oy+sy*point[1])*v["cssHeight"]/v["backingHeight"])
 def click(p,point):
  xy=world(p,point);p.mouse.move(*xy);p.wait_for_timeout(100);p.mouse.click(*xy)
 def action(p,point):
  old=prof(p)["actions"]["hitActions"];click(p,point);p.wait_for_function("n=>__nativeWorldProfile().actions.hitActions>n||window.__NATIVE_ERROR",arg=old,timeout=30000);assert not p.evaluate("window.__NATIVE_ERROR??null")
  return {"point":point,"before":old,"after":prof(p)["actions"]["hitActions"]}
 def probe_request(p,label):p.evaluate("label=>{window.__tableProbeReceipt=null;window.__tableProbeRequest=label}",label)
 def probe(p,label,tag):
  p.wait_for_function("label=>window.__tableProbeReceipt?.label===label||window.__NATIVE_ERROR",arg=label,timeout=90000);assert not p.evaluate("window.__NATIVE_ERROR??null"),p.evaluate("window.__NATIVE_ERROR??null")
  q=p.evaluate("__tableProbeReceipt");raw,bg,ref=(base64.b64decode(q[k]) for k in ("candidate","background","reference"));l,t,r,b=q["rect"];assert len(raw)==len(bg)==len(ref)==(r-l)*(b-t)*4
  diffs=[];candidateChanged=0;refChanged=0;union=0
  for i in range(0,len(raw),4):
   a=raw[i:i+3]!=bg[i:i+3];z=ref[i:i+3]!=bg[i:i+3];candidateChanged+=a;refChanged+=z
   if a or z:union+=1;diffs.extend(abs(raw[i+k]-ref[i+k]) for k in range(3))
  mean=sum(diffs)/len(diffs) if diffs else 0;p95=sorted(diffs)[int(.95*(len(diffs)-1))] if diffs else 0
  for key,val in (("candidate",raw),("background",bg),("original",ref)):Image.frombytes("RGBA",(r-l,b-t),val).save(out/f"{tag}-{label}-{key}.png")
  result={"label":label,"state":q["state"],"beam":q["beam"],"sipHolding":q["sipHolding"],"outside":q["outside"],"replay":q["replay"],"candidateChanged":candidateChanged,"referenceChanged":refChanged,"union":union,"mean":mean,"p95":p95,"max":max(diffs) if diffs else 0}
  # Predeclared local perceptual source gate for low-alpha analytic
  # geometry and tiny stencil stars; zero unrelated pixels, exact replay.
  result["pass"]=q["outside"]==0 and q["replay"]==0 and (not union if label=="reduced" else candidateChanged>0 and refChanged>0 and mean<=6 and p95<=24)
  return result
 try:
  with sync_playwright() as pw:
   b=pw.chromium.launch(headless=True,args=["--use-angle=swiftshader","--enable-unsafe-swiftshader"])
   for label,v,dpr in [("desktop",{"width":1280,"height":800},1),("physical",{"width":1536,"height":791},2.5),("compact",{"width":800,"height":500},1),("narrow",{"width":390,"height":844},3)]:
    values={}
    for arm in ("base","patch"):
     c,p,errors=open_arm(b,arm,v,dpr,proof=True)
     try:
      wait(p,"window.__coalesceProofReceipt&&!window.__coalesceProofReceipt.pending")
      q=p.evaluate("__coalesceProofReceipt");assert q["revision"]==30
      (out/f"{label}-{arm}-frame.json").write_text(q.pop("frameJSON"));(out/f"{label}-{arm}-commands.json").write_text(q.pop("commandJSON"));l,t,r,bb=q["rect"];Image.frombytes("RGBA",(r-l,bb-t),base64.b64decode(q["crop"])).save(out/f"{label}-{arm}-idle.png")
      values[arm]=q;assert not errors,errors
     finally:c.close()
    one,two=values["base"],values["patch"];same={k:one[k]==two[k] for k in ("revision","viewport","frameSHA","commandSHA","pixelSHA","projection","rect")}
    report["proofs"].append({"label":label,"same":same,"changedInside":one["crop"]!=two["crop"]});save()
   for label,v,dpr,reduced in [("desktop",{"width":1280,"height":800},1,False),("physical",{"width":1536,"height":791},2.5,False),("compact",{"width":800,"height":500},1,False),("desktop",{"width":1280,"height":800},1,True),("compact",{"width":800,"height":500},1,True)]:
    c,p,errors=open_arm(b,"patch",v,dpr,reduced=reduced)
    result={"viewport":label,"reduced":reduced,"probes":[],"actions":[],"pass":False};report["behavior"].append(result)
    try:
     wait(p,"window.__tableWitness!==null");assert p.evaluate("__tableWitness.serial")==0
     initial=prof(p)["sourceCounters"]["tableConstellation"];assert initial["allocatedPixels"]==0 and initial["uploads"]==0,initial
     for label in (["reduced"] if reduced else ["idle"]):probe_request(p,label);p.mouse.move(*world(p,(650,570)));result["probes"].append(probe(p,"reduced" if reduced else "idle",result["viewport"]+"-initial"));save()
     beamBefore=prof(p)["sourceCounters"]["starBeamRaster"]
     if reduced:
      click(p,(754,243));p.wait_for_timeout(150);assert p.evaluate("__beamWitness.serial")==0 and prof(p)["sourceCounters"]["starBeamRaster"]["uploads"]==beamBefore["uploads"]
      click(p,(504,472));p.wait_for_timeout(200);assert p.evaluate("__tableWitness.serial")==0 and p.evaluate("__tableWitness.sourceCommands")==0
     else:
      result["actions"].append({"beam":action(p,(754,243))});wait(p,"__beamWitness.serial===1");assert p.evaluate("__beamWitness.age")<2.6
      probe_request(p,"active");result["actions"].append({"table":action(p,(504,472))});result["probes"].append(probe(p,"active",result["viewport"]));assert result["probes"][-1]["state"]["serial"]==1 and result["probes"][-1]["beam"]["serial"]==1 and result["probes"][-1]["beam"]["age"]<2.6
     serial=p.evaluate("__tableWitness.serial")
     for side,pt in (("left",(463.5,449.5)),("right",(550.5,449.5))):
      if not reduced:probe_request(p,side+"Lifted")
      result["actions"].append({side:action(p,pt)})
      if reduced:wait(p,f"window.__sipWitness?.name==='{side}'&&window.__sipWitness.holding")
      else:
       row=probe(p,side+"Lifted",result["viewport"]);result["probes"].append(row);assert row["sipHolding"] and row["state"]["lifted"]==side and row["state"]["sourceCommands"] in (23,24)
      assert p.evaluate("__tableWitness.serial")==serial,"mug click must not activate the constellation"
      wait(p,"window.__sipWitness===null&&!window.__tableWitness.lifted");save()
     result["actions"].append({"seat":action(p,(321,466))});assert p.evaluate("__tableWitness.serial")==serial
     assert p.evaluate("window.__tablePlayer.petPose?.seatKind")== "beanbag" or wait(p,"window.__tablePlayer.petPose?.seatKind==='beanbag'",25000)==None
     if not reduced:
      p.set_viewport_size({"width":1000,"height":650});wait(p,"__nativeWorldProfile().viewport.cssWidth===1000&&!__nativeWorldProfile().authority.inputLocked")
      probe_request(p,"idle");p.mouse.move(*world(p,(650,570)));result["probes"].append(probe(p,"idle",result["viewport"]+"-resized"));save()
     result["beam"]=prof(p)["sourceCounters"]["starBeamRaster"];assert result["beam"]["allocatedPixels"]==84*137 and result["beam"]["bytes"]==result["beam"]["uploads"]*84*137*4
     assert p.evaluate("__beamWitness.serial")==int(not reduced)
     if reduced:assert result["beam"]["uploads"]==beamBefore["uploads"]
     else:assert result["beam"]["uploads"]>beamBefore["uploads"]
     result["raster"]=prof(p)["sourceCounters"]["tableConstellation"];assert result["raster"]["maxPatchPixels"]<=10500 and result["raster"]["allocatedPixels"]==0,result["raster"]
     if reduced:assert result["raster"]["uploads"]==0,result["raster"]
     else:assert result["raster"]["uploads"]>0,result["raster"]
     # Preserve prior source owners on the same mounted renderer, including real
     # click priority and normal/reduced behavior from the full64 qualification.
     wait(p,"window.__studyWitness&&window.__workshopWitness&&window.__rackWitness")
     p.mouse.move(*world(p,(650,570)));p.wait_for_timeout(200)
     stats=prof(p)["sourceCounters"]["studyBooksRaster"];initial=p.evaluate("__studyWitness")
     if reduced:
      for pt in ([948,286],[904.85,582.56],[962.95,597.16]):click(p,pt)
      p.wait_for_timeout(500);assert p.evaluate("__studyWitness.serial")==0 and p.evaluate("__workshopWitness['lab-displays'].serial")==0 and p.evaluate("__workshopWitness['lab-scope'].serial")==0
      assert prof(p)["sourceCounters"]["studyBooksRaster"]["uploads"]==stats["uploads"]
     else:
      for i in range(1,3):
       action(p,[948,286]);wait(p,f"__studyWitness.serial==={i}")
       assert p.evaluate("__studyWitness.pose.down")==bool(i%2)
       if i==1:wait(p,"__studyWitness.age>1.35&&__studyWitness.pose.down&&__studyWitness.pose.angles[7]<-.42")
      wait(p,"__studyWitness.age>1.35&&__studyWitness.pose.fixed")
      assert p.evaluate("__studyWitness.signature")==initial["signature"]
      active=prof(p)["sourceCounters"]["studyBooksRaster"];assert active["allocatedPixels"]==7475 and active["uploads"]>stats["uploads"]
      p.wait_for_timeout(300);assert prof(p)["sourceCounters"]["studyBooksRaster"]["uploads"]==active["uploads"]
      for id,pt in [("lab-displays",[904.85,582.56]),("lab-scope",[962.95,597.16])]:
       action(p,pt);wait(p,"__workshopWitness["+json.dumps(id)+"].serial===1")
      w=prof(p)["sourceCounters"]["workshopDisplayScope"];assert w["displayPixelUploads"]==0 and w["scopeUploads"]>0 and w["scopeUploadBytes"]==w["scopeUploads"]*5704 and w["staticUploads"]==2
      before=p.evaluate("__rackWitness");action(p,(761,595));p.wait_for_function("n=>window.__rackWitness?.serial>n",arg=before["serial"],timeout=30000)
      after=p.evaluate("__rackWitness");assert after["pose"]["age"]<2.6
     result["retained"]={"study":prof(p)["sourceCounters"]["studyBooksRaster"],"workshop":prof(p)["sourceCounters"]["workshopDisplayScope"],"rack":p.evaluate("__rackWitness"),"tableSerial":p.evaluate("__tableWitness.serial")}
     assert result["retained"]["tableSerial"]==serial
     assert not any(u.endswith("/test/house-3.webp") for u in p._test_urls),p._test_urls
     assert not any(u.endswith(("/test/table-consolidated-2.webp","/test/rack-variant/table-consolidated-2.webp","/test/study-variant/table-consolidated-2.webp","/test/workshop-variant/table-consolidated-2.webp","/test/table-light-variant/table-consolidated-2.webp")) for u in p._test_urls),p._test_urls
     result["trusted"]=p.evaluate("__trusted")
     assert len(result["trusted"])>=4 and all(x["trust"] for x in result["trusted"]) and not errors
     result["pass"]=all(q["pass"] for q in result["probes"]);save()
    except BaseException:
     result["debug"]={"state":p.evaluate("window.__tableWitness"),"sip":p.evaluate("window.__sipWitness"),"trusted":p.evaluate("window.__trusted"),"errors":errors,"profile":prof(p)["actions"]};save();raise
    finally:c.close()
   for mode,target in [("tamper","world.json"),("404","table-consolidated-2.webp"),("tamper","table-consolidated-2.webp"),("404","house-3.webp"),("tamper","house-3.webp")]:
    c=b.new_context(viewport={"width":1280,"height":800},device_scale_factor=1);p=c.new_page()
    try:
     def intercept(route):
      if mode=="404":route.fulfill(status=404,body="missing");return
      resp=route.fetch();raw=bytearray(resp.body());raw[len(raw)//2]^=1;route.fulfill(response=resp,body=bytes(raw))
     p.route("**/test/"+("beam-variant/" if target=="house-3.webp" else "study-workshop-variant/")+target,intercept)
     p.goto(f"{origin}/patch/test/g7-coalesce.html?profile=1&softwareCorrectness=1",wait_until="domcontentloaded")
     p.wait_for_function("window.__NATIVE_READY===true||window.__NATIVE_ERROR",timeout=90000)
     err=p.evaluate("window.__NATIVE_ERROR??null");assert err and not p.evaluate("window.__NATIVE_READY===true"),err
     assert ("404" in err if mode=="404" else ("Wrong asset hash" in err or "Unpinned" in err)),err
     report.setdefault("faults",[]).append({"mode":mode,"target":target,"error":err});save()
    finally:c.close()
   b.close()
  report["pass"]=len(report["proofs"])==4 and all(all(q["same"].values()) and q["changedInside"] for q in report["proofs"]) and len(report["behavior"])==5 and all(q["pass"] for q in report["behavior"]) and len(report.get("faults",[]))==5
  save();print(json.dumps(report));assert report["pass"],"Actual original table light gate"
 except BaseException as e:report["failure"]=str(e);report["trace"]=traceback.format_exc();save();print(json.dumps(report));raise
 finally:srv.shutdown();srv.server_close()
if __name__=="__main__":main(P(sys.argv[1]),P(sys.argv[2]))
