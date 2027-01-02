"""Actual full-scene original workshop source visual and trusted click gate."""
import pathlib,http.server,threading,functools,json,sys,traceback,base64
from playwright.sync_api import sync_playwright
P=pathlib.Path;BASE="e948d16eb96b1e65dc2a00a2a2e248c1eb6e2569";CAND="2ec8f721c3b31094abdf5d9ec0855fe5263f3dff"
root,out=P(sys.argv[1]),P(sys.argv[2]);out.mkdir();report={"scope":"actual browser software full scene, not hardware FPS","proofs":[],"behavior":[],"pass":False}
def save():(out/"report.json").write_text(json.dumps(report,indent=2))
class Quiet(http.server.SimpleHTTPRequestHandler):
 def log_message(self,*a):pass
srv=http.server.ThreadingHTTPServer(("127.0.0.1",0),functools.partial(Quiet,directory=str(root)));threading.Thread(target=srv.serve_forever,daemon=True).start();origin=f"http://127.0.0.1:{srv.server_port}"
def prof(p):return p.evaluate("__nativeWorldProfile()")
def open_arm(b,arm,v,dpr,proof=False,off=False,reduced=False):
 c=b.new_context(viewport=v,device_scale_factor=dpr,reduced_motion="reduce" if reduced else "no-preference");p=c.new_page();err=[]
 p.on("requestfailed",lambda req:err.append({"url":req.url,"failure":req.failure}));p.on("pageerror",lambda e:err.append({"error":str(e)}))
 if proof:p.add_init_script("window.__coalesceProofMode=true;window.__workshopNoOverlay="+("true" if off else "false")+";localStorage.setItem('personalrealm.workshop-print.v1',JSON.stringify({index:0,start:1798849990000}));")
 p.goto(f"{origin}/{arm}/test/g7-coalesce.html?profile=1&softwareCorrectness=1",wait_until="domcontentloaded")
 p.wait_for_function("window.__NATIVE_READY===true||window.__NATIVE_ERROR",timeout=90000)
 assert p.evaluate("window.__NATIVE_READY===true"),(arm,p.evaluate("window.__NATIVE_ERROR??null"),err)
 q=prof(p);assert q["sourceSeal"]["buildCommit"]==(BASE if arm=="base" else CAND) and q["device"]["gpuWitness"]["correctnessOnly"]
 return c,p
def world(p,pt):
 v=prof(p)["viewport"];sx,sy,ox,oy=v["projection"];return ((ox+sx*pt[0])*v["cssWidth"]/v["backingWidth"],(oy+sy*pt[1])*v["cssHeight"]/v["backingHeight"])
def frames(p,n):
 f=prof(p)["sourceCounters"]["frames"];p.wait_for_function("n=>__nativeWorldProfile().sourceCounters.frames>=n",arg=f+n,timeout=90000,polling=250)
def click(p,id,pt):
 before=p.evaluate("id=>__workshopWitness[id].serial",id);p.mouse.click(*world(p,pt));p.wait_for_function("v=>__workshopWitness[v.id].serial>v.before",arg={"id":id,"before":before},timeout=30000)
 return {"id":id,"before":before,"after":p.evaluate("id=>__workshopWitness[id].serial",id)}
try:
 with sync_playwright() as pw:
  b=pw.chromium.launch(headless=True,args=["--use-angle=swiftshader","--enable-unsafe-swiftshader"])
  for label,v,dpr in [("desktop",{"width":1280,"height":800},1),("physical",{"width":1536,"height":791},2.5)]:
   rows={}
   for name,arm,off in [("base","base",False),("patch","patch",False),("off","patch",True)]:
    c,p=open_arm(b,arm,v,dpr,proof=True,off=off)
    try:
     p.wait_for_function("()=>window.__coalesceProofReceipt&&!__coalesceProofReceipt.pending",timeout=120000);r=p.evaluate("__coalesceProofReceipt");assert r["revision"]==30;r["data"]=base64.b64decode(r.pop("crop"))
     for ref in r["references"]:
      ref["data"]=base64.b64decode(ref.pop("effect"));ref["p"]=base64.b64decode(ref.pop("post"))
     rows[name]=r;(out/f"{label}-{name}.rgba").write_bytes(r["data"])
    finally:c.close()
   a,z,off=(rows[k] for k in ("base","patch","off"))
   same={k:a[k]==z[k]==off[k] for k in ("frameSHA","commandSHA","pixelSHA","rect","viewport","revision")}
   assert z["pose"]==off["pose"] and len(z["references"])==2
   expected=list(off["data"]);support=set()
   for ref in z["references"]:
    for i in range(0,len(expected),4):
     E=ref["data"][i:i+4];P=ref["p"][i:i+4];ea=E[3]/255;pa=P[3]/255
     if ea:support.add(i)
     for k in range(3):expected[i+k]=round(P[k]*pa*ea+E[k]*ea*(1-pa)+expected[i+k]*(1-ea))
   errors=[];outside=0;visible=0
   for i in range(0,len(expected),4):
    delta=max(abs(expected[i+k]-z["data"][i+k]) for k in range(4))
    if i in support:errors.extend(abs(expected[i+k]-z["data"][i+k]) for k in range(3));visible+=int(z["data"][i:i+4]!=off["data"][i:i+4])
    elif delta>3:outside+=1
   assert errors and visible
   same["literalSource"]=sum(errors)/len(errors)<=5 and sorted(errors)[int(.95*(len(errors)-1))]<=16 and outside<=6
   report["proofs"].append({"label":label,"same":same,"mean":sum(errors)/len(errors),"p95":sorted(errors)[int(.95*(len(errors)-1))],"outsideGt3":outside,"visible":visible,"pose":z["pose"]});save()
  c,p=open_arm(b,"patch",{"width":1536,"height":791},2.5)
  try:
   frames(p,3)
   report["behavior"].append(click(p,"lab-displays",[904.85,582.56]));report["behavior"].append(click(p,"lab-scope",[962.95,597.16]));frames(p,3)
   q=prof(p)["sourceCounters"]["workshopDisplayScope"];assert q["displayPixelUploads"]==0 and q["scopeUploads"]>0 and q["scopeUploadBytes"]==q["scopeUploads"]*5704 and q["staticUploads"]==2
   p.set_viewport_size({"width":1280,"height":800});p.wait_for_function("()=>__nativeWorldProfile().viewport.cssWidth===1280&&!__nativeWorldProfile().authority.inputLocked",timeout=90000);frames(p,3)
   report["behavior"].append({"resize":True,"resources":prof(p)["sourceCounters"]["workshopDisplayScope"]});assert not p.evaluate("window.__NATIVE_ERROR??null")
  finally:c.close()
  c,p=open_arm(b,"patch",{"width":1280,"height":800},1,reduced=True)
  try:
   p.wait_for_function("()=>window.__workshopWitness",timeout=30000);before=p.evaluate("__workshopWitness");forbidden=p.evaluate("__nativeWorldProfile().sourceCounters.workshopDisplayScope")
   for pt in ([904.85,582.56],[962.95,597.16]):p.mouse.click(*world(p,pt))
   p.wait_for_timeout(800);after=p.evaluate("__workshopWitness")
   assert all(before[k]["serial"]==after[k]["serial"] and before[k]["time"]==after[k]["time"] for k in before),[before,after]
   report["behavior"].append({"reduced":True});save()
  finally:c.close()
  b.close()
 report["pass"]=len(report["proofs"])==2 and all(all(r["same"].values()) for r in report["proofs"]) and len(report["behavior"])==4;save();print(json.dumps(report,indent=2));assert report["pass"]
except BaseException as e:report["failure"]=str(e);report["trace"]=traceback.format_exc();save();raise
finally:srv.shutdown();srv.server_close()
