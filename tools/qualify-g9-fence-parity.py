"""Final76 exact cap and profile independent software-hosted A/B. No physical FPS claim."""
import functools,http.server,json,pathlib,sys,threading,traceback,statistics,math
from playwright.sync_api import sync_playwright
from PIL import Image,ImageChops,ImageFilter,ImageStat
P=pathlib.Path
BASE="7906be3f5bf07f394fe7525b568d51b862a7c9a5"
PATCH="fa615fafda6103f7c44225454cb6eca4ac04869a"
TREES={BASE:"f4028b878d53c599bdfb0d4b95688f9b26604ef8",PATCH:"995077f3069e5f6144bfd561f46de09fd99e0f74"}
class Quiet(http.server.SimpleHTTPRequestHandler):
 protocol_version="HTTP/1.1"
http.server.ThreadingHTTPServer.request_queue_size=128
class Quiet(http.server.SimpleHTTPRequestHandler):
 protocol_version="HTTP/1.1"
 def log_message(self,*a):pass
OBSERVE=r"""()=>{
 const proto=WebGL2RenderingContext.prototype,states=new WeakMap(),outstanding=new Set();
 const probe=window.__timerApi={extensionRequests:0,extensionAvailable:null,created:0,deleted:0,begun:0,ended:0,availableChecks:0,resultReads:0,disjointReads:0,nested:0,invalidEnd:0,prematureResult:0,finishCalls:0,flushCalls:0,readPixelsCalls:0,peakOutstanding:0,losses:0,restores:0,forceDisjoint:false,injectedDisjoint:0,fences:0,waits:0,deletedFences:0,badWaits:0,hiddenWaits:0};let active=null;
 const wrap=(name,fn)=>{const orig=proto[name];proto[name]=function(...args){return fn.call(this,orig,args)};};
 wrap('fenceSync',function(orig,args){probe.fences++;return orig.apply(this,args);});
 wrap('clientWaitSync',function(orig,args){probe.waits++;if(args[1]!==0||args[2]!==0)probe.badWaits++;if(document.hidden)probe.hiddenWaits++;return orig.apply(this,args);});
 wrap('deleteSync',function(orig,args){probe.deletedFences++;return orig.apply(this,args);});
 wrap('getExtension',function(orig,args){const v=orig.apply(this,args);if(args[0]==='EXT_disjoint_timer_query_webgl2'){probe.extensionRequests++;probe.extensionAvailable=!!v;}return v;});
 wrap('createQuery',function(orig,args){const q=orig.apply(this,args);if(q){probe.created++;states.set(q,{available:false,ended:false});outstanding.add(q);probe.peakOutstanding=Math.max(probe.peakOutstanding,outstanding.size)}return q;});
 wrap('beginQuery',function(orig,args){if(args[0]===0x88bf){probe.begun++;if(active)probe.nested++;active=args[1];}return orig.apply(this,args);});
 wrap('endQuery',function(orig,args){if(args[0]===0x88bf){probe.ended++;if(!active)probe.invalidEnd++;else if(states.has(active))states.get(active).ended=true;active=null;}return orig.apply(this,args);});
 wrap('getQueryParameter',function(orig,args){const q=args[0],kind=args[1],s=states.get(q);if(kind===this.QUERY_RESULT_AVAILABLE){const v=orig.apply(this,args);probe.availableChecks++;if(s)s.available=v===true;return v;}if(kind===this.QUERY_RESULT){probe.resultReads++;if(!s?.available||!s.ended)probe.prematureResult++;}return orig.apply(this,args);});
 wrap('getParameter',function(orig,args){const v=orig.apply(this,args);if(args[0]===0x8fbb){probe.disjointReads++;if(probe.forceDisjoint){probe.forceDisjoint=false;probe.injectedDisjoint++;return true;}}return v;});
 wrap('deleteQuery',function(orig,args){probe.deleted++;outstanding.delete(args[0]);return orig.apply(this,args);});
 wrap('finish',function(orig,args){probe.finishCalls++;return orig.apply(this,args);});
 wrap('flush',function(orig,args){probe.flushCalls++;return orig.apply(this,args);});
 wrap('readPixels',function(orig,args){probe.readPixelsCalls++;return orig.apply(this,args);});
 document.addEventListener('webglcontextlost',()=>{probe.losses++;active=null;outstanding.clear();},{capture:true});
 document.addEventListener('webglcontextrestored',()=>{probe.restores++;},{capture:true});
 window.__timerApiRead=()=>({...probe,outstanding:outstanding.size,hasActive:!!active});
}"""

def metrics(a,b,box=None):
 a=Image.open(a).convert("RGB");b=Image.open(b).convert("RGB");assert a.size==b.size
 if box:a=a.crop(box);b=b.crop(box)
 d=ImageChops.difference(a,b);h=d.histogram();hist=[h[i]+h[i+256]+h[i+512] for i in range(256)];count=sum(hist);acc=0;p95=0
 for i,n in enumerate(hist):
  acc+=n
  if acc>=count*.95:p95=i;break
 # Edge strength after excluding the screenshot border; compare displayed
 # sharpness using same pixel grid, not differently sized backing buffers.
 def edge(im):
  v=im.convert("L").filter(ImageFilter.FIND_EDGES);v=v.crop((3,3,v.width-3,v.height-3));return ImageStat.Stat(v).mean[0]
 aa=edge(a);bb=edge(b);return {"mean":sum(i*n for i,n in enumerate(hist))/count,"p95":p95,"max":max(i for i,n in enumerate(hist) if n),"edgeRatio":bb/aa if aa else 1,"size":list(a.size),"exact":hist[0]==count}

def need(ok,msg):
 if not ok:raise AssertionError(msg)
def main(root,out,lane):
 out.mkdir();report={"lane":lane,"scope":"Exact final76 hosted software: same CSS/device grid, actual independent GPU elapsed queries, no physical frame presentation or Windows hardware FPS", "proofs":[],"behavior":[],"timing":[],"pass":False}
 def save():
  (out/"report.json").write_text(json.dumps(report,indent=2)+"\n");print("CHECKPOINT",json.dumps(report),flush=True)
 srv=http.server.ThreadingHTTPServer(("127.0.0.1",0),functools.partial(Quiet,directory=str(root)));threading.Thread(target=srv.serve_forever,daemon=True).start()
 origin=f"http://127.0.0.1:{srv.server_port}"
 def api(p):return p.evaluate("__timerApiRead()")
 def prof(p):return p.evaluate("__nativeWorldProfile()")
 def boot(b,arm,v,dpr,profile=False,proof=False,measure=False,reduced=False,passes=False,fence=False):
  need(not(profile and measure),"external and native timer modes cannot overlap")
  c=b.new_context(viewport=v,device_scale_factor=dpr,reduced_motion="reduce" if reduced else "no-preference")
  p=c.new_page();errors=[];urls=[];p.on("request",lambda req:urls.append(req.url));p.on("pageerror",lambda e:errors.append(str(e)));p.on("requestfailed",lambda req:errors.append({"url":req.url,"failure":req.failure}))
  p.add_init_script("("+OBSERVE+")()")
  p.add_init_script("""window.__trusted=[];document.addEventListener('click',e=>window.__trusted.push(e.isTrusted),true);localStorage.setItem("personalrealm.workshop-print.v1",JSON.stringify({index:0,start:1798849990000}));""")
  if proof:p.add_init_script("window.__coalesceProofMode=true")
  if measure:p.add_init_script("window.__pixelBudgetMeasure=true")
  p.goto(f"{origin}/{arm}/test/g7-coalesce.html?softwareCorrectness=1"+("&profile=1" if profile else "")+("&gpuPasses=1" if passes else "")+("&fenceAdmission=1" if fence else ""),wait_until="domcontentloaded")
  p.wait_for_function("window.__NATIVE_READY===true||window.__NATIVE_ERROR",timeout=150000)
  need(p.evaluate("window.__NATIVE_READY===true"),(arm,p.evaluate("window.__NATIVE_ERROR??null"),errors))
  commit=BASE if arm=="base" else PATCH;need(p.evaluate("__full64ProofSeal")=={"buildCommit":commit,"buildTree":TREES[commit]},"exact source/tree seal")
  need(p.evaluate("typeof window.__nativeWorldProfile")==("function" if profile else "undefined"),"profile selection")
  if profile and arm=="patch":
   co=prof(p);need(co["tabCohortError"] is None and co["tabCohort"]["channelAvailable"] and co["tabCohort"]["buildKey"]==PATCH+"-"+TREES[PATCH]+"-"+co["sourceSeal"]["artManifestSHA256"]+("-fence-admission" if fence else "") and len(co["tabCohort"]["buildKey"])<=240,co.get("tabCohortError"))
  for target in ("west-isle-variant/base-0.webp","roof-variant/dome-rail-endpoints.webp","sakura-variant/base-consolidated-0.webp","workshop-ivy/ivy-cels.webp","gear-variant/table-consolidated-2.webp","dial-variant/house-consolidated-1.webp"):
   need(sum(u.endswith("/test/"+target) for u in urls)==1,(target,urls))
  need(not any(u.endswith(("/test/base-0.webp","/test/base-consolidated-0.webp","/test/house-3.webp","/test/table-consolidated-2.webp","/test/house-consolidated-1.webp")) for u in urls),urls)
  if profile:
   seal=prof(p)["sourceSeal"];need(seal["westIslePlateSHA256"]=="4a9e24d7e288032d15fedd862ce4dba73942bb1423e04a39fbedb8748f824129" and seal["observatoryRoofEndpointSHA256"]=="5c6b26cb08ceb2d69184d1fcb28e117d352eb8907d74ec30d93692d0426a8537" and seal["packedSkyRawSHA256"]=="f93164eb5ae3aafa61bd492afa0527fb92bf7f4fe57f895de54d64567a203ac2",seal)
  return c,p,errors
 def clean(p,errors):need(not errors and not p.evaluate("window.__NATIVE_ERROR??null"),(errors,p.evaluate("window.__NATIVE_ERROR??null")))
 def no_timer(v,readback=False):
  need(v["extensionRequests"]==v["created"]==v["begun"]==v["ended"]==v["availableChecks"]==v["resultReads"]==v["disjointReads"]==0,v)
  need(v["finishCalls"]==v["flushCalls"]==v["nested"]==v["invalidEnd"]==v["prematureResult"]==0,v)
  need(v["readPixelsCalls"]==(1 if readback else 0),v)
 def actual_frames(p,n):
  f=p.evaluate("__full64Frame.submission");p.wait_for_function("n=>__full64Frame.submission>=n",arg=f+n,timeout=120000,polling=250)
 def pt(p,point):
  v=p.evaluate("__full64Frame");sx,sy,ox,oy=v["projection"];cw,ch=v["css"];bw,bh=v["viewport"]
  return ((ox+sx*point[0])*cw/bw,(oy+sy*point[1])*ch/bh)
 def click(p,point):
  xy=pt(p,point);p.mouse.click(*xy)
 def scope_crop(row,box,scale,im):
  sx,sy,ox,oy=row["projection"];cw,ch=row["css"];bw,bh=row["viewport"];iw,ih=im
  x,y,w,h=box;px=lambda a:(ox+sx*a)*iw/bw;py=lambda a:(oy+sy*a)*ih/bh
  return (max(0,math.floor(px(x))-3),max(0,math.floor(py(y))-3),min(iw,math.ceil(px(x+w))+3),min(ih,math.ceil(py(y+h))+3))
 def verify_timer(q,v,require_samples=True):
  need(q["schema"]=="realm-native-gpu-elapsed-v1",q)
  need(q["pending"]<=q["maxPending"] and q["peakPending"]<=q["maxPending"]<=8,q)
  need(v["nested"]==v["invalidEnd"]==v["prematureResult"]==v["finishCalls"]==v["flushCalls"]==v["readPixelsCalls"]==0,v)
  need(v["extensionRequests"]>=1 and v["peakOutstanding"]<=8,v)
  if q["supported"]:
   need(q["status"]=="ready" and q["counterBits"]>0 and v["extensionAvailable"] is True,q)
   if require_samples:
    for lane,field in [("frame","wholeFrameGpuElapsedMs"),("portal","portalPreparationGpuElapsedMs")]:
     d=q[field];need(q["accepted"][lane]>=2 and d["count"]>=2 and 0<=d["p50"]<=d["p95"]<=d["p99"]<=d["worst"],{"lane":lane,"q":q})
    need(v["resultReads"]>=sum(q["accepted"].values()),v)
  else:
   need(q["status"]=="unsupported" and q["reason"] and q["pending"]==0 and q["wholeFrameGpuElapsedMs"]["count"]==q["portalPreparationGpuElapsedMs"]["count"]==0,q)
   need(v["begun"]==v["created"]==v["resultReads"]==0,v)
 try:
  with sync_playwright() as pw:
   b=pw.chromium.launch(headless=True,args=["--use-angle=swiftshader","--enable-unsafe-swiftshader"])
   if lane=="quality":
    for label,v,dpr in [("native-css",{"width":1280,"height":800},1),("high-dpr",{"width":1536,"height":791},2.5),("compact",{"width":390,"height":844},3),("ordinary-compact",{"width":800,"height":500},1)]:
     rows={}
     for arm,profile,fence in [("base",False,False),("patch",False,False),("patch",False,True),("patch",True,True)]:
      c,p,errors=boot(b,arm,v,dpr,profile=profile,proof=True,fence=fence)
      try:
       p.wait_for_function("()=>window.__coalesceProofReceipt&&!window.__coalesceProofReceipt.pending",timeout=150000)
       row=p.evaluate("__coalesceProofReceipt");need(row["revision"]==30,row);need(p.evaluate("Object.hasOwn(__ownerRuntimeSnapshot(),'ownerCpu')")== profile,"owner profiler opt-in ownership");key=arm+("-fence" if fence else "")+("-profile" if profile else "-no-profile");need(p.evaluate("Object.hasOwn(__ownerRuntimeSnapshot().scheduler,'admissionDeferred')")==fence,"exact opt-in scheduler ownership")
       (out/f"{label}-{key}-state.json").write_text(row.pop("stateJSON"));rows[key]=row
       v0=api(p);need(v0["badWaits"]==v0["hiddenWaits"]==0,v0);need((v0["fences"]>0 and v0["waits"]>0) if fence else v0["fences"]==v0["waits"]==v0["deletedFences"]==0,v0)
       if not profile:no_timer(api(p),readback=True)
       else:
        v0=api(p);need(v0["nested"]==v0["invalidEnd"]==v0["prematureResult"]==v0["finishCalls"]==v0["flushCalls"]==0 and v0["readPixelsCalls"]==1,v0)
       if not profile and not fence:
        for scale in ("css","device"):p.screenshot(path=str(out/f"{label}-{arm}-{scale}.png"),scale=scale,timeout=150000)
       clean(p,errors)
      finally:c.close()
     a,z,f0,t=[rows[k] for k in ("base-no-profile","patch-no-profile","patch-fence-no-profile","patch-fence-profile")]
     sameState=a["revision"]==z["revision"]==t["revision"] and a["stateSHA"]==z["stateSHA"]==f0["stateSHA"]==t["stateSHA"]
     profileExact=z["pixelSHA"]==f0["pixelSHA"]==t["pixelSHA"] and z["viewport"]==f0["viewport"]==t["viewport"] and z["frameSHA"]==f0["frameSHA"]==t["frameSHA"] and z["commandSHA"]==f0["commandSHA"]==t["commandSHA"]
     backing=[math.prod(a["viewport"]),math.prod(z["viewport"])]
     scales={k:metrics(out/f"{label}-base-{k}.png",out/f"{label}-patch-{k}.png") for k in ("css","device")}
     crops={}
     for name,box in [("study",[893,251,115,65]),("workshop",[863,542.984375,117,86]),("west",[0,72,95,170]),("roof",[811/1.5-28,76/1.5-53,716/1.5,427/1.5])]:
      crops[name]={}
      for scale in ("css","device"):
       im=Image.open(out/f"{label}-base-{scale}.png").size;reg=scope_crop(a,box,scale,im);need(reg[2]>reg[0] and reg[3]>reg[1],reg)
       crops[name][scale]=metrics(out/f"{label}-base-{scale}.png",out/f"{label}-patch-{scale}.png",reg)
     if label in ("native-css","compact","high-dpr","ordinary-compact"):ok=backing[0]==backing[1] and a["pixelSHA"]==z["pixelSHA"] and a["frameSHA"]==z["frameSHA"] and a["commandSHA"]==z["commandSHA"] and sameState and profileExact and all(x["exact"] for x in scales.values()) and all(x["exact"] for sub in crops.values() for x in sub.values())
     else:
      ok=backing[1]<backing[0] and sameState and profileExact and scales["css"]["mean"]<=2 and scales["css"]["p95"]<=8 and scales["css"]["edgeRatio"]>=.9 and scales["device"]["mean"]<=2.5 and scales["device"]["p95"]<=10 and scales["device"]["edgeRatio"]>=.85
      # Regional local quality: predeclared separate from whole-page mean.
      ok=ok and all(m["css"]["mean"]<=3 and m["css"]["p95"]<=12 and m["css"]["edgeRatio"]>=.9 and m["device"]["mean"]<=4 and m["device"]["p95"]<=16 and m["device"]["edgeRatio"]>=.85 for m in crops.values())
     report["proofs"].append({"label":label,"sameLogicalState":sameState,"nativeProfilerRawExact":profileExact,"backingPixels":backing,"scales":scales,"studyWorkshop":crops,"pass":ok});save()

    need(all(x["pass"] for x in report["proofs"]) and len(report["proofs"])==4,"strict actual parity")
    for reduced in (False,True):
     c,p,errors=boot(b,"patch",{"width":1280,"height":800},1,profile=True,reduced=reduced,fence=True)
     try:
      first=prof(p);n=first["actions"]["hitActions"];click(p,(761,595))
      p.wait_for_function("n=>__nativeWorldProfile().actions.hitActions>n",arg=n,timeout=90000)
      p.set_viewport_size({"width":1000,"height":650})
      p.wait_for_function("()=>__nativeWorldProfile()?.viewport.cssWidth===1000&&__nativeWorldProfile()?.authority.status==='ready'&&!__nativeWorldProfile()?.authority.inputLocked&&!__nativeWorldProfile()?.authority.blocked",timeout=90000)
      q=prof(p);v0=api(p);need(q["frameAdmission"]["failures"]==0 and v0["badWaits"]==v0["hiddenWaits"]==0 and all(p.evaluate("__trusted")),(q["frameAdmission"],v0));clean(p,errors)
      report["behavior"].append({"reduced":reduced,"trustedClicks":len(p.evaluate("__trusted")),"fence":q["frameAdmission"],"scheduler":q["scheduler"],"viewport":q["viewport"]});save()
     finally:c.close()
    # Fresh unhooked profile path uses genuine WebGL context loss/restore; proof source only exposes runtime snapshots.
    c,p,errors=boot(b,"patch",{"width":1280,"height":800},1,profile=True,fence=True)
    try:
     before=prof(p);need(before["frameAdmission"]["created"]>=1 and before["frameAdmission"]["failures"]==0,before["frameAdmission"])
     p.evaluate("()=>{const g=document.querySelector('canvas').getContext('webgl2');window.__traceLoss=g.getExtension('WEBGL_lose_context');window.__traceLoss.loseContext()}")
     p.wait_for_function("document.querySelector('canvas').getContext('webgl2').isContextLost()",timeout=30000)
     p.evaluate("window.__traceLoss.restoreContext()")
     p.wait_for_function("window.__nativeWorldProfile()?.sourceCounters.recoveryCount===1&&window.__nativeWorldProfile()?.authority.status==='ready'&&!document.querySelector('canvas').getContext('webgl2').isContextLost()",timeout=120000)
     recovered=prof(p);need(recovered["frameAdmission"]["created"]>=1 and recovered["frameAdmission"]["failures"]==0,recovered["frameAdmission"])
     n=recovered["actions"]["hitActions"];click(p,(761,595));p.wait_for_function("n=>__nativeWorldProfile().actions.hitActions>n",arg=n,timeout=90000)
     clean(p,errors);report["realRecovery"]={"count":recovered["sourceCounters"]["recoveryCount"],"fence":recovered["frameAdmission"],"click":prof(p)["actions"]};save()
    finally:c.close()
   b.close();report["pass"]=True
 except Exception as e:
  report["failure"]=str(e);report["trace"]=traceback.format_exc()
 finally:save();srv.shutdown()
 if not report["pass"]:raise SystemExit(1)
if __name__=="__main__":main(P(sys.argv[1]),P(sys.argv[2]),"quality")
