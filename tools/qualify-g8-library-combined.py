"""Controlled exact final visual frame and real trusted G7 interactions.
CPU performance measurements run with real clocks and no proof readbacks."""
import functools,http.server,json,pathlib,sys,threading,traceback,statistics,base64
from playwright.sync_api import sync_playwright
P=pathlib.Path
BASE="ed1584592d1cae3f326f337363ba60c897354d55"
CAND="9bf8b0593b394ffc8b1135ed8bae7bcffff9e03b"
class Quiet(http.server.SimpleHTTPRequestHandler):
 def log_message(self,*a):pass
def main(root,out):
 out.mkdir();report={"scope":"hosted software exact final revision and real-clock CPU witness, not hardware FPS","proofs":[],"ab":[],"behavior":[],"pass":False}
 def save():(out/"report.json").write_text(json.dumps(report,indent=2))
 srv=http.server.ThreadingHTTPServer(("127.0.0.1",0),functools.partial(Quiet,directory=str(root)));threading.Thread(target=srv.serve_forever,daemon=True).start()
 origin=f"http://127.0.0.1:{srv.server_port}"
 def prof(p):return p.evaluate("__nativeWorldProfile()")
 def open_arm(b,arm,viewport,dpr,proof=False):
  c=b.new_context(viewport=viewport,device_scale_factor=dpr);p=c.new_page();errors=[]
  p.on("requestfailed",lambda req:errors.append({"url":req.url,"failure":req.failure}));p.on("pageerror",lambda e:errors.append({"pageError":str(e)}))
  if proof:p.add_init_script("""window.__coalesceProofMode=true;localStorage.setItem("personalrealm.workshop-print.v1",JSON.stringify({index:0,start:1798849990000}));""")
  p.goto(f"{origin}/{arm}/test/g7-coalesce.html?profile=1&softwareCorrectness=1",wait_until="domcontentloaded")
  p.wait_for_function("window.__NATIVE_READY===true||window.__NATIVE_ERROR",timeout=90000)
  assert p.evaluate("window.__NATIVE_READY===true"),(arm,p.evaluate("window.__NATIVE_ERROR??null"),errors)
  q=prof(p);assert q["sourceSeal"]["buildCommit"]==(BASE if arm=="base" else CAND) and q["device"]["gpuWitness"]["correctnessOnly"]
  return c,p
 def world(p,point):
  v=prof(p)["viewport"];sx,sy,ox,oy=v["projection"]
  return (ox+sx*point[0])*v["cssWidth"]/v["backingWidth"],(oy+sy*point[1])*v["cssHeight"]/v["backingHeight"]
 def click(p,point):p.mouse.click(*world(p,point))
 def frames(p,n):
  f=prof(p)["sourceCounters"]["frames"]
  p.wait_for_function("(n)=>__nativeWorldProfile().sourceCounters.frames>=n",arg=f+n,timeout=90000,polling=250)
 def action(p,point,portal=False):
  old=prof(p)["actions"];key="portalOpeningActions" if portal else "hitActions";click(p,point)
  p.wait_for_function("x=>__nativeWorldProfile().actions[x.key]>x.old",arg={"key":key,"old":old[key]},timeout=25000,polling=100)
  return {"point":point,"before":old[key],"after":prof(p)["actions"][key]}
 try:
  with sync_playwright() as pw:
   b=pw.chromium.launch(headless=True,args=["--use-angle=swiftshader","--enable-unsafe-swiftshader"])
   for label,v,dpr in [("desktop",{"width":1280,"height":800},1),("physical-viewport",{"width":1536,"height":791},2.5)]:
    values={}
    for arm in ("base","patch"):
     c,p=open_arm(b,arm,v,dpr,proof=True)
     try:
      p.wait_for_function("()=>window.__coalesceProofReceipt&&!window.__coalesceProofReceipt.pending",timeout=90000)
      q=p.evaluate("__coalesceProofReceipt");assert q["revision"]==30
      (out/f"{label}-{arm}-frame.json").write_text(q.pop("frameJSON"))
      (out/f"{label}-{arm}-commands.json").write_text(q.pop("commandJSON"))
      (out/f"{label}-{arm}-cat.rgba").write_bytes(base64.b64decode(q.pop("cropBase64")))
      (out/f"{label}-{arm}-source.rgba").write_bytes(base64.b64decode(q.pop("sourceBase64")))
      (out/f"{label}-{arm}-rack.rgba").write_bytes(base64.b64decode(q.pop("rackBase64")));assert len(q["rackCommands"])==(12 if arm=="patch" else 0)
      values[arm]=q
     finally:c.close()
    same={k:values["base"][k]==values["patch"][k] for k in ("revision","viewport","frameSHA","commandSHA","pixelSHA","cropRect","rackRect")}
    a=(out/f"{label}-base-cat.rgba").read_bytes();z=(out/f"{label}-patch-cat.rgba").read_bytes();src=(out/f"{label}-base-source.rgba").read_bytes();assert len(a)==len(z)==len(src)>0
    assert src==(out/f"{label}-patch-source.rgba").read_bytes()
    changed=0;outside=0;d=[]
    for i in range(0,len(a),4):
     alpha=src[i+3]/255
     if alpha:
      changed+=int(a[i:i+4]!=z[i:i+4])
      d.extend(abs(z[i+k]-round(src[i+k]*alpha+a[i+k]*(1-alpha))) for k in range(3))
     elif a[i:i+4]!=z[i:i+4]:outside+=1
    assert d and changed>0
    same["originalSourceOverlay"]=outside==0 and sum(d)/len(d)<=5 and sorted(d)[int(.95*(len(d)-1))]<=16
    rackA=(out/f"{label}-base-rack.rgba").read_bytes();rackZ=(out/f"{label}-patch-rack.rgba").read_bytes();assert len(rackA)==len(rackZ)>0
    same["rackVisible"]=rackA!=rackZ and all(c["kind"]=="shape" and c["shape"]=="radial" for c in values["patch"]["rackCommands"])
    report["proofs"].append({"label":label,"same":same,"arms":values,"changed":changed,"outside":outside,"mean":sum(d)/len(d),"p95":sorted(d)[int(.95*(len(d)-1))]});save()
   # Real-clock independent ABBA, each with enough actual GPU submissions
   # to expose repeated catch-up steps. No deterministic clock or readback.
   for arm in ("base","patch","patch","base"):
    c,p=open_arm(b,arm,{"width":1536,"height":791},2.5)
    try:
     frames(p,6);before=prof(p);frames(p,24);after=prof(p)
     steps=after["scheduler"]["simulated"]-before["scheduler"]["simulated"];subs=after["sourceCounters"]["frames"]-before["sourceCounters"]["frames"]
     row={"arm":arm,"steps":steps,"submissions":subs,"profile":{k:after["profiler"][k] for k in ("callbackWorkMs","simulationPhaseCpuMs","renderAttemptCpuMs","callbackGapMs")}}
     if "visualCapture" in after:
      a,z=before["visualCapture"],after["visualCapture"];row["captures"]=z["captures"]-a["captures"];row["skipped"]=z["skippedUndrawn"]-a["skippedUndrawn"]
      assert not z["pending"] and row["skipped"]>0 and row["captures"]+row["skipped"]==steps,(row,a,z)
     else:row["captures"]=steps
     assert after["sourceCounters"]["assetRegistry"]["startupFetchBatch"]["maxInFlight"]==4
     assert after["sourceCounters"]["privatePortalOpening"]["resident"] and after["sourceCounters"]["privatePortalOpening"]["uploads"]==0
     x=before["sourceCounters"]["printerRaster"];y=after["sourceCounters"]["printerRaster"];row["printer"]={k:y[k]-x[k] for k in ("uploads","bytes","samples")};assert row["printer"]["uploads"]>0 and row["printer"]["bytes"]<=row["printer"]["uploads"]*65*86*4
     if arm=="patch":
      x=before["sourceCounters"]["catDreamRaster"];y=after["sourceCounters"]["catDreamRaster"];row["dream"]={k:y[k]-x[k] for k in ("uploads","bytes","samples")};assert row["dream"]["uploads"]>0 and row["dream"]["bytes"]<=row["dream"]["uploads"]*70*80*4
     report["ab"].append(row);save()
    finally:c.close()
   # Keep real trusted input, existing console/TV/portal and Daily Dive
   # behavior separate from deterministic timing proof. No scripted click().
   c,p=open_arm(b,"patch",{"width":1536,"height":791},2.5)
   try:
    for xy in [(550,475),(650,530),(740,590),(620,505)]:p.mouse.move(*world(p,xy))
    frames(p,3)
    report["behavior"].append({"cat":action(p,(458,380))})
    p.wait_for_function("()=>window.__dreamWitness?.petting===true",timeout=45000)
    q=prof(p);assert q["sourceCounters"]["catDreamRaster"]["uploads"]>0
    x,y=world(p,(423,333));r,yb=world(p,(514,406));p.screenshot(path=str(out/"pet.png"),clip={"x":x,"y":y,"width":r-x,"height":yb-y})
    p.mouse.move(*world(p,(620,540)));p.wait_for_function("()=>window.__dreamWitness?.petting===false",timeout=45000)
    report["behavior"].append({"printer":action(p,(1013,625))})
    p.wait_for_function("()=>!document.querySelector('#printer-status').hidden",timeout=25000)
    assert p.locator("#printer-status").evaluate("e=>e.value").find("%")>=0
    p.mouse.click(*world(p,(1013,625)));p.wait_for_function("()=>document.querySelector('#printer-status').hidden",timeout=25000)
    frames(p,3);before=p.evaluate("__rackWitness");report["behavior"].append({"rack":action(p,(761,595))})
    p.wait_for_function("(n)=>window.__rackWitness?.serial>n",arg=before["serial"],timeout=25000)
    after=p.evaluate("__rackWitness");assert after["pose"]["age"]<2.6
    p.set_viewport_size({"width":1280,"height":800});p.wait_for_function("()=>__nativeWorldProfile().viewport.cssWidth===1280&&!__nativeWorldProfile().authority.inputLocked",timeout=90000);frames(p,3)
    assert not p.evaluate("window.__NATIVE_ERROR??null") and p.evaluate("__rackWitness.serial")==after["serial"]
    report["behavior"].append({"portal":action(p,(405.675,278.495),True)})
    report["behavior"].append({"tv":action(p,(266,411))})
    assert p.evaluate("localStorage.getItem('personalRealm.loungeTvPower')")== "off"
    report["behavior"].append({"wii":action(p,(259,458))})
    assert p.evaluate("localStorage.getItem('personalRealm.loungeTvPower')")== "off"
    frames(p,4)
    box=p.locator("#daily-deep-dive .trigger").bounding_box();assert box;p.mouse.move(box["x"]+box["width"]/2,box["y"]+box["height"]/2)
    p.wait_for_function("()=>document.querySelector('#daily-deep-dive').shadowRoot.querySelector('dialog').open",timeout=30000)
    p.keyboard.press("Escape");p.wait_for_function("()=>!document.querySelector('#daily-deep-dive').shadowRoot.querySelector('dialog').open&&!__nativeWorldProfile().authority.inputLocked",timeout=30000)
    report["behavior"].append({"dailyDive":True})
    p.mouse.move(*world(p,(650,570)));frames(p,3)
    report["behavior"].append({"beanbag":action(p,(321,466))})
    frames(p,3);assert not p.evaluate("window.__NATIVE_ERROR??null")
    q=prof(p);assert q["authority"]["status"]=="ready" and not q["visualCapture"]["pending"]
    save()
   finally:c.close()
   b.close()
  report["pass"]=all(all(x["same"].values()) for x in report["proofs"]) and len(report["proofs"])==2 and len(report["ab"])==4 and len(report["behavior"])==8
  save();print(json.dumps(report,indent=2));assert report["pass"],"Exact final-state/command/GPU proof or actual behavior failed"
 except BaseException as e:report["failure"]=str(e);report["trace"]=traceback.format_exc();save();raise
 finally:srv.shutdown();srv.server_close()
if __name__=="__main__":main(P(sys.argv[1]),P(sys.argv[2]))
