"""Hosted exact full70 monitor contextual, real interactions and matched A/B. No hardware FPS claim."""
import functools,http.server,json,pathlib,sys,threading,traceback,base64,statistics
from PIL import Image,ImageChops
from playwright.sync_api import sync_playwright
P=pathlib.Path;BASE="4a367796e1068f6583742a725f5238a834fa59d4";PATCH="f6b53a4ebbda246286c9a45831dd8f805aa256a9";TREES={BASE:"02210628c12e9d179901b4cc37931862569bf672",PATCH:"6dd04ddeef7eb98f747bad731553734945d5c865"}
class Quiet(http.server.SimpleHTTPRequestHandler):
 protocol_version="HTTP/1.1"
 def log_message(self,*a):pass
class Server(http.server.ThreadingHTTPServer):
 request_queue_size=128;daemon_threads=True
def errors(a,b):
 assert len(a)==len(b) and len(a)%4==0
 d=sorted(abs(x-y) for i,(x,y) in enumerate(zip(a,b)) if i%4!=3)
 return {"mean":sum(d)/len(d),"p95":d[int(.95*(len(d)-1))],"max":max(d),"over12":sum(v>12 for v in d),"channels":len(d)}
def main(root,out,lane):
 out.mkdir();report={"scope":"hosted software browser GPU interval/CPU submission only, not physical FPS","lane":lane,"quality":[],"behavior":[],"timing":[],"pass":False}
 def save(): (out/"report.json").write_text(json.dumps(report,indent=2));print("CHECKPOINT",json.dumps(report),flush=True)
 srv=Server(("127.0.0.1",0),functools.partial(Quiet,directory=str(root)));threading.Thread(target=srv.serve_forever,daemon=True).start()
 origin=f"http://127.0.0.1:{srv.server_port}"
 def prof(p):return p.evaluate("__nativeWorldProfile()")
 def boot(b,arm,v,dpr,proof=None,reduced=False,profile=True):
  c=b.new_context(viewport=v,device_scale_factor=dpr,reduced_motion="reduce" if reduced else "no-preference");p=c.new_page();errs=[]
  p.on("pageerror",lambda e:errs.append(str(e)));p.on("requestfailed",lambda r:errs.append({"url":r.url,"failure":r.failure}))
  p.add_init_script("""if(!sessionStorage.getItem("monitorAuditInit")){localStorage.setItem("personalRealm.loungeTvPower","on");sessionStorage.setItem("monitorAuditInit","1");}localStorage.setItem("personalrealm.workshop-print.v1",JSON.stringify({index:0,start:1798849990000}));window.__trusted=[];document.addEventListener("click",e=>__trusted.push(e.isTrusted),true);""")
  if proof is not None:p.add_init_script("window.__proofAt="+str(proof))
  p.goto(f"{origin}/{arm}/test/g8-monitor-actual.html?softwareCorrectness=1"+("&profile=1" if profile else ""),wait_until="domcontentloaded")
  p.wait_for_function("window.__NATIVE_READY===true||window.__NATIVE_ERROR",timeout=120000)
  assert p.evaluate("window.__NATIVE_READY===true"),(p.evaluate("window.__NATIVE_ERROR??null"),errs)
  k=PATCH if arm=="patch" else BASE;assert p.evaluate("__monitorBuild")=={"commit":k,"tree":TREES[k]}
  return c,p,errs
 def wait(p,expr,timeout=120000):p.wait_for_function("()=>("+expr+")||window.__NATIVE_ERROR",timeout=timeout);assert not p.evaluate("window.__NATIVE_ERROR??null"),p.evaluate("window.__NATIVE_ERROR??null")
 def frames(p,n):
  f=p.evaluate("__monitorWitness.submission");p.wait_for_function("n=>__monitorWitness.submission>=n||window.__NATIVE_ERROR",arg=f+n,timeout=180000);assert not p.evaluate("window.__NATIVE_ERROR??null")
 def wp(p,point):
  v=prof(p)["viewport"];sx,sy,ox,oy=v["projection"];return (ox+sx*point[0])*v["cssWidth"]/v["backingWidth"],(oy+sy*point[1])*v["cssHeight"]/v["backingHeight"]
 def click(p,point):p.mouse.move(*wp(p,(650,520)));p.mouse.move(*wp(p,point));p.wait_for_timeout(100);p.mouse.click(*wp(p,point))
 try:
  with sync_playwright() as pw:
   b=pw.chromium.launch(headless=True,args=["--use-angle=swiftshader","--enable-unsafe-swiftshader"])
   if lane=="quality":
    for label,v,dpr,rev in [("native",{"width":1280,"height":800},1,30),("high-dpr",{"width":1536,"height":791},2.5,60),("compact",{"width":390,"height":844},3,90)]:
     results={}
     for arm in ("base","patch"):
      c,p,errs=boot(b,arm,v,dpr,proof=rev)
      try:
       wait(p,"window.__monitorReceipt&&!window.__monitorReceipt.pending");r=p.evaluate("__monitorReceipt");assert r["revision"]==rev and len(r["rects"])==3
       results[arm]=r;p.screenshot(path=str(out/f"{label}-{arm}.png"),scale="device",timeout=120000)
       q=prof(p)["sourceCounters"]["persistentScreens"];assert not errs
       if arm=="patch":assert q["directCrtData"] and q["crtDirectTransfers"]==q["crtUploads"] and q["crtDirectBytes"]==q["crtBytes"] and q["crtDirectTransfers"]>0,q
      finally:c.close()
     a,z=results["base"],results["patch"]
     exact={k:a[k]==z[k] for k in ("revision","projection","viewport","rects","frameSHA","commandSHA","outsideSHA","fullSHA","pose")}
     metrics=[errors(base64.b64decode(x),base64.b64decode(y)) for x,y in zip(a["crops"],z["crops"])]
     row={"label":label,"exact":exact,"metrics":metrics,"pass":all(exact.values()) and all(m["mean"]==0 and m["p95"]==0 for m in metrics)};report["quality"].append(row);save()
    for reduced in (False,True):
     c,p,errs=boot(b,"patch",{"width":1280,"height":800},1,reduced=reduced)
     try:
      before=prof(p);click(p,(990,330));frames(p,4);a=prof(p);s=a["sourceCounters"]["persistentScreens"]
      if reduced:assert a["actions"]["independentMonitorActions"]==before["actions"]["independentMonitorActions"] and s["monitorPaints"]==0
      else:
       assert a["actions"]["independentMonitorActions"]>before["actions"]["independentMonitorActions"] and p.evaluate("__monitorWitness.monitor[0].pose.activation")>=0
       assert s["monitorPaints"]>before["sourceCounters"]["persistentScreens"]["monitorPaints"] and s["crtDirectTransfers"]==s["crtUploads"] and s["crtDirectBytes"]==s["crtBytes"]
      click(p,(259,458));wait(p,"__monitorWitness.wiiWake===1&&__monitorWitness.power==='on'&&__monitorWitness.wii!==null")
      wait(p,"__monitorWitness.wii.playing&&__monitorWitness.screen.startsWith('bowling:')")
      click(p,(266,410));wait(p,"__monitorWitness.power==='off'&&__monitorWitness.screen.startsWith('off:')")
      assert p.evaluate("localStorage.getItem('personalRealm.loungeTvPower')")=="off"
      if not reduced:
       old=prof(p)["sourceCounters"]["recoveryCount"];p.evaluate("()=>{const g=document.querySelector('canvas').getContext('webgl2');window.__loss=g.getExtension('WEBGL_lose_context');if(!__loss)throw Error('No context loss');__loss.loseContext()}")
       p.wait_for_function("__nativeWorldProfile().authority.status!=='ready'",timeout=30000);p.evaluate("__loss.restoreContext()")
       p.wait_for_function("n=>__nativeWorldProfile().authority.status==='ready'&&__nativeWorldProfile().sourceCounters.recoveryCount>n",arg=old,timeout=120000)
       frames(p,4);r=prof(p)["sourceCounters"]["persistentScreens"];assert r["directCrtData"] and r["crtDirectTransfers"]==r["crtUploads"] and r["crtDirectTransfers"]>0
      assert all(p.evaluate("__trusted")) and not errs
      report["behavior"].append({"reduced":reduced,"monitor":s,"wii":p.evaluate("__monitorWitness"),"pass":True});save()
     finally:c.close()
    report["pass"]=len(report["quality"])==3 and all(r["pass"] for r in report["quality"]) and len(report["behavior"])==2
   elif lane=="performance":
    for arm in ("base","patch","patch","base"):
     c,p,errs=boot(b,arm,{"width":1536,"height":791},2.5)
     try:
      frames(p,16);click(p,(990,330));frames(p,12)
      for pt in ((650,520),(740,590),(550,475),(650,520),(740,590),(550,475)):p.mouse.move(*wp(p,pt));frames(p,12)
      q=prof(p);s=q["sourceCounters"]["persistentScreens"];actor=q["sourceCounters"]["sharedActorTransaction"];gpu=q["gpuElapsed"];cpu=q["ownerCpu"]["phases"]["submit"]["scene"]
      assert q["authority"]["status"]=="ready" and q["actions"]["independentMonitorActions"]>=1 and not errs and cpu["count"]>=5 and gpu["supported"] and gpu["accepted"]["frame"]>=5
      if arm=="patch":assert s["directCrtData"] and s["crtDirectTransfers"]==s["crtUploads"] and s["crtDirectBytes"]==s["crtBytes"] and s["crtDirectTransfers"]>0
      else:assert not s.get("directCrtData",False) and s["crtUploads"]>0 and s.get("crtDirectTransfers",0)==0
      report["timing"].append({"arm":arm,"frames":q["sourceCounters"]["frames"],"screen":s,"actor":actor["cpuTransactionMs"],"cpuSubmit":cpu,"gpuFrame":gpu["wholeFrameGpuElapsedMs"]});save()
     finally:c.close()
    def med(arm,field,k):return statistics.median(x[field][k] for x in report["timing"] if x["arm"]==arm)
    report["ab"]={field:{k:{arm:med(arm,field,k) for arm in ("base","patch")} for k in ("p50","p95")} for field in ("actor","cpuSubmit","gpuFrame")}
    def gain(field,k):a=report["ab"][field][k];return 1-a["patch"]/a["base"]
    report["gains"]={f+"-"+k:gain(f,k) for f in ("actor","cpuSubmit","gpuFrame") for k in ("p50","p95")}
    report["pass"]=gain("actor","p95")>=.10 and (gain("cpuSubmit","p95")>=.10 or gain("gpuFrame","p50")>=.10) and gain("gpuFrame","p50")>=-.05
    save()
   else:raise ValueError(lane)
   b.close()
  save();assert report["pass"],"strict contextual/actual full-frame gate"
 except BaseException as e:report["failure"]=str(e);report["trace"]=traceback.format_exc();save();raise
 finally:srv.shutdown();srv.server_close()
if __name__=="__main__":main(P(sys.argv[1]),P(sys.argv[2]),sys.argv[3])
