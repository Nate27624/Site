"""Actual hosted WebGL source/context and trusted table/mug/seat interactions."""
import functools,http.server,json,pathlib,sys,threading,traceback,base64
from playwright.sync_api import sync_playwright
from PIL import Image
P=pathlib.Path
BASE="0f1f84d8085e003bd2b261ea6f8508c5ff3c9e30"
CAND="feb40cfc6226f05e564211dea6f50890e1597785"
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
  assert q["sourceSeal"]["projectorPlateSHA256"]=="ca844363f5dfe1be20cffaa954d8cc2b76eec086cd3857675b16f020048c6873" and q["sourceSeal"]["projectorChartSHA256"]=="9c9cb64eba22754782876a6304658e666bd66bd963bf8e3c421957f41ca9851b"
  assert sum(u.endswith("/test/projector-variant/house-3.webp") for u in urls)==1 and sum(u.endswith("/test/projector-variant/projector-chart-source.png") for u in urls)==1 and not any(u.endswith(("/test/house-3.webp","/test/beam-variant/house-3.webp")) for u in urls),urls
  if arm=="patch":
   assert q["sourceSeal"]["sakuraPlateSHA256"]=="aef1f7d3c17f9ee72d7b25748dde2f808e661f6b25db85d38a9d4c7109dcef05"
   assert sum(u.endswith("/test/sakura-variant/sakura-body-source.png") for u in urls)==1 and sum(u.endswith("/test/sakura-variant/sakura-water-source.png") for u in urls)==1
   assert sum(u.endswith("/test/sakura-variant/base-consolidated-0.webp") for u in urls)==1 and not any(u.endswith("/test/base-consolidated-0.webp") for u in urls),urls
  else:assert sum(u.endswith("/test/base-consolidated-0.webp") for u in urls)==1
  selected=q["sourceCounters"]["assetRegistry"]["startupFetchBatch"]["selectedRackSource"];assert selected["selectedPath"]=="test/gear-variant/table-consolidated-2.webp" and selected["selectedSHA256"]==q["sourceSeal"]["composedTableSHA256"]
  assert sum(u.endswith("/test/gear-variant/table-consolidated-2.webp") for u in urls)==1 and not any(u.endswith(("/test/table-consolidated-2.webp","/test/study-workshop-variant/table-consolidated-2.webp","/test/rack-variant/table-consolidated-2.webp","/test/study-variant/table-consolidated-2.webp","/test/workshop-variant/table-consolidated-2.webp","/test/table-light-variant/table-consolidated-2.webp")) for u in urls),urls
  assert sum(u.endswith("/test/dial-variant/house-consolidated-1.webp") for u in urls)==1 and sum(u.endswith("/test/dial-variant/dial-parts.webp") for u in urls)==1 and sum(u.endswith("/test/cabinet-cels/cabinet-cels.webp") for u in urls)==1 and sum(u.endswith("/test/gear-variant/gear-cels.webp") for u in urls)==1 and not any(u.endswith("/test/house-consolidated-1.webp") for u in urls)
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
  result={"label":label,"state":q["state"],"beam":q["beam"],"gear":q["gear"],"cabinet":q["cabinet"],"dial":q["dial"],"overlap":q["overlap"],"outside":q["outside"],"replay":q["replay"],"candidateChanged":candidateChanged,"referenceChanged":refChanged,"union":union,"mean":mean,"p95":p95,"max":max(diffs) if diffs else 0}
  # Predeclared local perceptual source gate for low-alpha analytic
  # geometry and tiny stencil stars; zero unrelated pixels, exact replay.
  result["pass"]=q["outside"]==0 and q["replay"]==0 and (candidateChanged>0 and refChanged>0 and mean<=4 and p95<=16)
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
     wait(p,"window.__sakuraWitness&&window.__projectorWitness&&window.__beamWitness");assert p.evaluate("__sakuraWitness.serial")==0
     initial=prof(p)["sourceCounters"]["sakuraRaster"];assert initial["sakura-body"]["uploads"]==1 and initial["sakura-body"]["allocatedPixels"]==73499 and initial["sakura-body"]["mipPixels"]==18323 and initial["sakura-flow"]["allocatedPixels"]==1740,initial
     probe_request(p,"reduced" if reduced else "idle");p.mouse.move(*world(p,(650,570)));result["probes"].append(probe(p,"reduced" if reduced else "idle",result["viewport"]+"-initial"));save()
     if reduced:
      click(p,(1279,627));click(p,(739,284));click(p,(754,240));click(p,(1125.359375,587.4434375));click(p,(1178,447));p.wait_for_timeout(200);assert p.evaluate("__sakuraWitness.serial")==0 and p.evaluate("__projectorWitness.serial")==0 and p.evaluate("__beamWitness.serial")==0 and p.evaluate("__gearWitness.serial===0&&!__gearWitness.active&&__cabinetWitness.serial.every(x=>x===0)")
      assert prof(p)["sourceCounters"]["sakuraRaster"]["sakura-flow"]["uploads"]==initial["sakura-flow"]["uploads"]
     else:
      click(p,(1125.359375,587.4434375));wait(p,"__gearWitness.serial===1&&__gearWitness.active")
      click(p,(1178,447));wait(p,"__cabinetWitness.serial[0]===1&&__cabinetWitness.active[0]")
      result["actions"].append({"sakura":action(p,(1279,627))});wait(p,"__sakuraWitness.serial===1")
      p.mouse.move(*world(p,(650,570)));probe_request(p,"active");row=probe(p,"active",result["viewport"]);result["probes"].append(row);assert row["state"]["serial"]==1 and row["state"]["pose"]["age"]<2.6 and row["gear"]["serial"]==1 and row["cabinet"]["serial"][0]==1 and row["dial"] is not None
      assert prof(p)["sourceCounters"]["sakuraRaster"]["sakura-body"]["uploads"]==1
      result["actions"].append({"beam":action(p,(754,240))});wait(p,"__beamWitness.serial===1")
      result["actions"].append({"projector":action(p,(739,284))});wait(p,"__projectorWitness.serial===1")
      result["actions"].append({"coffee":action(p,(504,472))});wait(p,"__coffeeWitness.serial===1")
      p.set_viewport_size({"width":1000,"height":650});wait(p,"__nativeWorldProfile().viewport.cssWidth===1000&&!__nativeWorldProfile().authority.inputLocked")
      probe_request(p,"idle");p.mouse.move(*world(p,(650,570)));result["probes"].append(probe(p,"idle",result["viewport"]+"-resized"));save()
     result["sakura"]=prof(p)["sourceCounters"]["sakuraRaster"];assert prof(p)["sourceCounters"]["starDialRaster"]["uploads"]==prof(p)["sourceCounters"]["gearCels"]["uploads"]==prof(p)["sourceCounters"]["cabinetCels"]["uploads"]==1;assert result["sakura"]["sakura-body"]["uploads"]<=2 and result["sakura"]["sakura-flow"]["allocatedPixels"]==1740
     if reduced:assert result["sakura"]["sakura-body"]["uploads"]==result["sakura"]["sakura-flow"]["uploads"]==1
     else:assert result["sakura"]["sakura-flow"]["uploads"]>initial["sakura-flow"]["uploads"]
     serial=p.evaluate("__projectorWitness.serial")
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
     result["retained"]={"study":prof(p)["sourceCounters"]["studyBooksRaster"],"workshop":prof(p)["sourceCounters"]["workshopDisplayScope"],"rack":p.evaluate("__rackWitness"),"projectorSerial":p.evaluate("__projectorWitness.serial"),"beamSerial":p.evaluate("__beamWitness.serial"),"coffeeSerial":p.evaluate("__coffeeWitness.serial")}
     assert result["retained"]["projectorSerial"]==serial and result["retained"]["beamSerial"]==int(not reduced) and result["retained"]["coffeeSerial"]==int(not reduced)
     assert not any(u.endswith(("/test/house-3.webp","/test/beam-variant/house-3.webp","/test/table-consolidated-2.webp","/test/rack-variant/table-consolidated-2.webp","/test/study-variant/table-consolidated-2.webp","/test/workshop-variant/table-consolidated-2.webp","/test/table-light-variant/table-consolidated-2.webp")) for u in p._test_urls),p._test_urls
     result["trusted"]=p.evaluate("__trusted")
     assert len(result["trusted"])>=3 and all(x["trust"] for x in result["trusted"]) and not errors
     result["pass"]=all(q["pass"] for q in result["probes"]);save()
    except BaseException:
     result["debug"]={"state":p.evaluate("window.__sakuraWitness"),"beam":p.evaluate("window.__beamWitness"),"trusted":p.evaluate("window.__trusted"),"errors":errors,"profile":prof(p)["actions"]};save();raise
    finally:c.close()
   for mode,target in [("tamper","world.json"),("404","base-consolidated-0.webp"),("tamper","base-consolidated-0.webp"),("404","sakura-body-source.png"),("tamper","sakura-body-source.png")]:
    c=b.new_context(viewport={"width":1280,"height":800},device_scale_factor=1);p=c.new_page()
    try:
     def intercept(route):
      if mode=="404":route.fulfill(status=404,body="missing");return
      resp=route.fetch();raw=bytearray(resp.body());raw[len(raw)//2]^=1;route.fulfill(response=resp,body=bytes(raw))
     p.route("**/test/"+("study-workshop-variant/" if target=="world.json" else "sakura-variant/")+target,intercept)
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
