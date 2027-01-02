"""Final76 exact cap and profile independent software-hosted A/B. No physical FPS claim."""
import functools,http.server,json,pathlib,sys,threading,traceback,statistics,math
from playwright.sync_api import sync_playwright
from PIL import Image,ImageChops,ImageFilter,ImageStat
P=pathlib.Path
BASE="79bb40f99ae398ecef44d3d13371a2df817c7c40"
PATCH="cb32a668030b67c8d506b1e27d89f0acac59473d"
TREES={BASE:"6f4e38c8525f8d779d0dfcc3e197aa184c666451",PATCH:"c9bae76c4427ff45a4cc9dad65eaf794335890d1"}
class Quiet(http.server.SimpleHTTPRequestHandler):
 protocol_version="HTTP/1.1"
http.server.ThreadingHTTPServer.request_queue_size=128
class Quiet(http.server.SimpleHTTPRequestHandler):
 protocol_version="HTTP/1.1"
 def log_message(self,*a):pass
OBSERVE=r"""()=>{
 const proto=WebGL2RenderingContext.prototype,states=new WeakMap(),outstanding=new Set();
 const probe=window.__timerApi={extensionRequests:0,extensionAvailable:null,created:0,deleted:0,begun:0,ended:0,availableChecks:0,resultReads:0,disjointReads:0,nested:0,invalidEnd:0,prematureResult:0,finishCalls:0,flushCalls:0,readPixelsCalls:0,peakOutstanding:0,losses:0,restores:0,forceDisjoint:false,injectedDisjoint:0};let active=null;
 const wrap=(name,fn)=>{const orig=proto[name];proto[name]=function(...args){return fn.call(this,orig,args)};};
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
 def boot(b,arm,v,dpr,profile=False,proof=False,measure=False,reduced=False,passes=False):
  need(not(profile and measure),"external and native timer modes cannot overlap")
  c=b.new_context(viewport=v,device_scale_factor=dpr,reduced_motion="reduce" if reduced else "no-preference")
  p=c.new_page();errors=[];urls=[];p.on("request",lambda req:urls.append(req.url));p.on("pageerror",lambda e:errors.append(str(e)));p.on("requestfailed",lambda req:errors.append({"url":req.url,"failure":req.failure}))
  p.add_init_script("("+OBSERVE+")()")
  p.add_init_script("""window.__trusted=[];document.addEventListener('click',e=>window.__trusted.push(e.isTrusted),true);localStorage.setItem("personalrealm.workshop-print.v1",JSON.stringify({index:0,start:1798849990000}));""")
  if proof:p.add_init_script("window.__coalesceProofMode=true")
  if measure:p.add_init_script("window.__pixelBudgetMeasure=true")
  p.goto(f"{origin}/{arm}/test/g7-coalesce.html?softwareCorrectness=1"+("&profile=1" if profile else "")+("&gpuPasses=1" if passes else ""),wait_until="domcontentloaded")
  p.wait_for_function("window.__NATIVE_READY===true||window.__NATIVE_ERROR",timeout=150000)
  need(p.evaluate("window.__NATIVE_READY===true"),(arm,p.evaluate("window.__NATIVE_ERROR??null"),errors))
  commit=BASE if arm=="base" else PATCH;need(p.evaluate("__full64ProofSeal")=={"buildCommit":commit,"buildTree":TREES[commit]},"exact source/tree seal")
  need(p.evaluate("typeof window.__nativeWorldProfile")==("function" if profile else "undefined"),"profile selection")
  if profile and arm=="patch":
   co=prof(p);need(co["tabCohortError"] is None and co["tabCohort"]["channelAvailable"] and co["tabCohort"]["buildKey"]==PATCH+"-"+TREES[PATCH]+"-"+co["sourceSeal"]["artManifestSHA256"] and len(co["tabCohort"]["buildKey"])<=240,co.get("tabCohortError"))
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
     for arm,profile in [("base",False),("patch",False),("patch",True)]:
      c,p,errors=boot(b,arm,v,dpr,profile=profile,proof=True)
      try:
       p.wait_for_function("()=>window.__coalesceProofReceipt&&!window.__coalesceProofReceipt.pending",timeout=150000)
       row=p.evaluate("__coalesceProofReceipt");need(row["revision"]==30,row);need(p.evaluate("Object.hasOwn(__ownerRuntimeSnapshot(),'ownerCpu')")== (arm=="patch" and profile),"owner profiler opt-in ownership");key=arm+("-profile" if profile else "-no-profile")
       (out/f"{label}-{key}-state.json").write_text(row.pop("stateJSON"));rows[key]=row
       if not profile:no_timer(api(p),readback=True)
       else:
        v0=api(p);need(v0["nested"]==v0["invalidEnd"]==v0["prematureResult"]==v0["finishCalls"]==v0["flushCalls"]==0 and v0["readPixelsCalls"]==1,v0)
       if not profile:
        for scale in ("css","device"):p.screenshot(path=str(out/f"{label}-{arm}-{scale}.png"),scale=scale,timeout=150000)
       clean(p,errors)
      finally:c.close()
     a,z,t=[rows[k] for k in ("base-no-profile","patch-no-profile","patch-profile")]
     sameState=a["revision"]==z["revision"]==t["revision"] and a["stateSHA"]==z["stateSHA"]==t["stateSHA"]
     profileExact=z["pixelSHA"]==t["pixelSHA"] and z["viewport"]==t["viewport"] and z["frameSHA"]==t["frameSHA"] and z["commandSHA"]==t["commandSHA"]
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
    # Real trusted nonprofile study/workshop clicks, then resize; no UI host or query.
    for reduced in (False,True):
     c,p,errors=boot(b,"patch",{"width":1536,"height":791},2.5,reduced=reduced)
     try:
      p.wait_for_function("()=>window.__studyWitness&&window.__workshopWitness",timeout=150000)
      init=p.evaluate("__studyWitness")
      if reduced:
       for xy in [(948,286),(904.85,582.56),(962.95,597.16)]:click(p,xy)
       p.wait_for_timeout(1500);need(p.evaluate("__studyWitness.serial===0&&__workshopWitness['lab-displays'].serial===0&&__workshopWitness['lab-scope'].serial===0"),"reduced motion must not activate")
      else:
       for n in range(1,5):
        click(p,(948,286));p.wait_for_function("n=>__studyWitness.serial===n",arg=n,timeout=90000)
        need(p.evaluate("__studyWitness.pose.down")==bool(n%2),"shelf direction")
        if n==1:p.wait_for_function("()=>__studyWitness.age>1.35&&__studyWitness.pose.angles[7]<-.42",timeout=90000)
       p.wait_for_function("()=>__studyWitness.age>1.35&&__studyWitness.pose.fixed",timeout=90000)
       need(p.evaluate("__studyWitness.signature")==init["signature"],"shelf exact resting signature")
       for id,xy in [("lab-displays",(904.85,582.56)),("lab-scope",(962.95,597.16))]:
        click(p,xy);p.wait_for_function("id=>__workshopWitness[id].serial===1",arg=id,timeout=90000)
       p.set_viewport_size({"width":1280,"height":800})
       p.wait_for_function("()=>window.__full64Frame?.css[0]===1280&&__studyWitness.serial===4&&__workshopWitness['lab-displays'].serial===1&&__workshopWitness['lab-scope'].serial===1",timeout=150000)
      need(all(p.evaluate("__trusted")) and len(p.evaluate("__trusted"))>=(3 if reduced else 6),"trusted clicks");v0=api(p);no_timer(v0);clean(p,errors)
      report["behavior"].append({"reduced":reduced,"trustedClicks":len(p.evaluate("__trusted")),"study":p.evaluate("__studyWitness"),"workshop":p.evaluate("__workshopWitness"),"timerApi":v0,"resize":not reduced});save()
     finally:c.close()
    # Exact new owner CPU attribution and native input timing in actual
    # ordinary profiled world, without UI/modal or test readback.
    c,p,errors=boot(b,"patch",{"width":1280,"height":800},1,profile=True)
    try:
     a=prof(p)["profiler"]["inputDelivery"]["categories"]["native-scene"]
     p.mouse.move(*pt(p,(620,530)));p.mouse.move(*pt(p,(640,550)));p.mouse.click(*pt(p,(761,595)))
     p.wait_for_function("()=>__nativeWorldProfile().actions.hitActions>=1",timeout=90000)
     p.wait_for_function("()=>__nativeWorldProfile().ownerCpu.phases.submit.scene.count>=3",timeout=180000)
     q=prof(p);native=q["profiler"]["inputDelivery"]["categories"]["native-scene"]
     need(native["accepted"]>a["accepted"] and all(native["byEventType"][k]["accepted"]>=1 for k in ("pointerdown","pointerup","click")),native)
     old=native["ignoredUntrusted"];p.evaluate("document.querySelector('canvas').dispatchEvent(new PointerEvent('pointermove',{bubbles:true,clientX:10,clientY:10,pointerId:1,isPrimary:true}))")
     q=prof(p);native=q["profiler"]["inputDelivery"]["categories"]["native-scene"];need(native["ignoredUntrusted"]==old+1,native)
     cpu=q["ownerCpu"];need(cpu["ownerCount"]>=8 and cpu["sampleEvery"]==16 and cpu["historyPerOwnerPhase"]==128 and cpu["rejected"]==0,cpu)
     for name in ("advance","snapshot","validation"):need(len(cpu["phases"][name])==cpu["ownerCount"] and all(0<x["count"]<=128 and 0<=x["p50"]<=x["p95"]<=x["worst"] for x in cpu["phases"][name].values()),cpu)
     need(cpu["phases"]["compose"]["scene"]["count"]>=3 and cpu["phases"]["submit"]["scene"]["count"]>=3,cpu)
     if q["gpuElapsed"]["supported"]:p.wait_for_function("()=>{const g=__nativeWorldProfile().gpuElapsed;return g.accepted.frame>=2&&g.accepted.portal>=2}",timeout=180000,polling=250)
     q=prof(p);verify_timer(q["gpuElapsed"],api(p));clean(p,errors)
     report["ownerAndNativeInput"]={"cohort":q["tabCohort"],"cohortError":q["tabCohortError"],"ownerCpu":cpu,"native":native,"gpuElapsed":q["gpuElapsed"],"timerApi":api(p)};save()
    finally:c.close()
    # Real keyboard navigation (not scripted DOM focus or pointer input).
    c,p,errors=boot(b,"patch",{"width":1280,"height":800},1,profile=True)
    try:
     for label in ("Toggle TV power","Load Wii disc and play bowling"):need(p.get_by_role("button",name=label).count()==1,label)
     def tab_to(label):
      for _ in range(30):
       if p.evaluate("document.activeElement?.getAttribute('aria-label')")==label:return
       p.keyboard.press("Tab")
      raise AssertionError("Keyboard target not reachable: "+label)
     tab_to("Toggle TV power");tv=p.get_by_role("button",name="Toggle TV power");pressed=tv.get_attribute("aria-pressed");need(pressed in ("true","false"),pressed)
     old=p.evaluate("window.__keyboardWitness.media.actions");p.keyboard.press("Enter");p.wait_for_function("n=>__keyboardWitness.media.actions>n",arg=old,timeout=90000)
     p.wait_for_function("v=>document.querySelector('button[aria-label=\"Toggle TV power\"]').getAttribute('aria-pressed')!==v",arg=pressed,timeout=90000);need(p.evaluate("localStorage.getItem('personalRealm.loungeTvPower')") in ("on","off"),"trusted TV Enter")
     old=p.evaluate("__keyboardWitness.media.actions");p.keyboard.press("Space");p.wait_for_function("n=>__keyboardWitness.media.actions>n",arg=old,timeout=90000);p.wait_for_function("v=>document.querySelector('button[aria-label=\"Toggle TV power\"]').getAttribute('aria-pressed')===v",arg=pressed,timeout=90000)
     # Synthetic DOM clicks are not user input and cannot activate an owner.
     old=p.evaluate("__keyboardWitness.media.actions");p.evaluate("document.activeElement.click()");actual_frames(p,2);need(p.evaluate("__keyboardWitness.media.actions")==old,"untrusted TV click rejected")
     tab_to("Load Wii disc and play bowling");p.keyboard.press("Enter");p.wait_for_function("()=>window.__keyboardWitness?.wii!=null",timeout=90000)
     need(p.evaluate("__keyboardWitness.wii") is not None and p.evaluate("__trusted").count(True)>=3 and p.evaluate("__trusted").count(False)==1,"trusted Wii keyboard dispatch")
     clean(p,errors);report["keyboard"]={"tvPressedRestored":pressed,"media":p.evaluate("__keyboardWitness"),"trusted":p.evaluate("__trusted"),"pass":True};save()
    finally:c.close()
    # Explicit pass timing mode only; default timing/no-profile tested above.
    for enabled in (False,True):
     c,p,errors=boot(b,"patch",{"width":1280,"height":800},1,profile=enabled,passes=True)
     try:
      actual_frames(p,8)
      if not enabled:
       no_timer(api(p));report["passesDisabled"]={"api":api(p),"pass":True}
      else:
       g=prof(p)["gpuElapsed"];need(g["schema"]=="realm-native-gpu-elapsed-v2" and g["passTiming"] is True,g)
       if g["supported"]:
        p.wait_for_function("()=>{const g=__nativeWorldProfile().gpuElapsed;return Object.values(g.passGpuElapsedMs).filter(x=>x.count>0).length>=3&&g.accepted.frame>=1&&g.accepted.portal>=1}",timeout=240000,polling=250)
       g=prof(p)["gpuElapsed"];v0=api(p);need(v0["nested"]==v0["invalidEnd"]==v0["prematureResult"]==v0["finishCalls"]==v0["flushCalls"]==v0["readPixelsCalls"]==0 and v0["peakOutstanding"]<=8,v0)
       need(g["pending"]<=g["maxPending"]<=8 and g["peakPending"]<=g["maxPending"],g)
       for name,d in g["passGpuElapsedMs"].items():
        need(name in g["accepted"] and d["count"]<=g["historyPerLane"] and (not d["count"] or 0<=d["p50"]<=d["p95"]<=d["p99"]<=d["worst"]),d)
       report["passesEnabled"]={"gpu":g,"api":v0,"pass":True}
      clean(p,errors);save()
     finally:c.close()
    report["pass"]=len(report["proofs"])==4 and all(r["pass"] for r in report["proofs"]) and len(report["behavior"])==2 and "ownerAndNativeInput" in report and report.get("keyboard",{}).get("pass") and report.get("passesEnabled",{}).get("pass") and report.get("passesDisabled",{}).get("pass")
   elif lane=="performance":
    for arm in ("base","patch","patch","base"):
     c,p,errors=boot(b,arm,{"width":1536,"height":791},2.5,measure=True)
     try:
      actual_frames(p,6);p.evaluate("__pixelGpuProbe.complete.length=0")
      for xy in [(550,475),(650,530),(740,590),(620,505),(550,475),(650,530)]:p.mouse.move(*pt(p,xy));actual_frames(p,8)
      frames=p.evaluate("__full64Frame");times=p.evaluate("__pixelGpuProbe.complete.slice()");disjoint=p.evaluate("__pixelGpuProbe.disjoint");v0=api(p)
      need(v0["nested"]==v0["invalidEnd"]==v0["prematureResult"]==v0["finishCalls"]==v0["flushCalls"]==v0["readPixelsCalls"]==0,v0)
      need(v0["peakOutstanding"]<=4 and len(times)>=6,(v0,times));clean(p,errors)
      report["timing"].append({"arm":arm,"n":len(times),"p50":statistics.median(times),"p95":sorted(times)[int(.95*(len(times)-1))],"disjoint":disjoint,"viewport":frames["viewport"],"timerApi":v0});save()
     finally:c.close()
    med={a:statistics.median([r["p50"] for r in report["timing"] if r["arm"]==a]) for a in ("base","patch")}
    report["gpuMedian"]=med;report["gpuGain"]=(med["base"]-med["patch"])/med["base"];report["pass"]=report["gpuGain"]>=.1
   elif lane=="profile":
    c,p,errors=boot(b,"patch",{"width":1536,"height":791},2.5,profile=True)
    try:
     start=prof(p);need("gpuElapsed" in start,"Missing profile")
     if start["gpuElapsed"]["supported"]:p.wait_for_function("()=>{const g=__nativeWorldProfile().gpuElapsed;return g.accepted.frame>=2&&g.accepted.portal>=2}",timeout=180000,polling=250)
     pre=prof(p)["gpuElapsed"];verify_timer(pre,api(p));report["timing"]={"initial":pre,"apiInitial":api(p)};save()
     if pre["supported"]:
      old=p.wait_for_function("()=>{const g=__nativeWorldProfile().gpuElapsed;if(!g.pending)return false;__timerApi.forceDisjoint=true;return g;}",timeout=90000,polling=150).json_value()
      p.wait_for_function("n=>__nativeWorldProfile().gpuElapsed.disjointEvents>n",arg=old["disjointEvents"],timeout=90000,polling=150)
      post=prof(p)["gpuElapsed"];need(post["discarded"]["disjoint"]>old["discarded"]["disjoint"],{"before":old,"after":post})
      p.wait_for_function("n=>__nativeWorldProfile().gpuElapsed.accepted.frame>n",arg=post["accepted"]["frame"],timeout=180000,polling=250)
      report["timing"]["injectedDisjoint"]={"before":old,"after":post,"continued":prof(p)["gpuElapsed"]};save()
     # No UI dialog/host interactions in this generation test.
     before=prof(p);hasLoss=p.evaluate("""()=>{const gl=document.querySelector('canvas').getContext('webgl2'),e=gl.getExtension('WEBGL_lose_context');window.__timerLoss=e;return !!e}""")
     need(hasLoss,"No actual context-loss test extension");p.evaluate("__timerLoss.loseContext()")
     p.wait_for_function("()=>__timerApi.losses===1",timeout=90000)
     loss=prof(p);report["timing"]["contextLost"]=loss["gpuElapsed"];save()
     if pre["supported"]:need(loss["gpuElapsed"]["status"]=="context-lost" and loss["gpuElapsed"]["pending"]==0 and not loss["gpuElapsed"]["active"],loss["gpuElapsed"])
     p.evaluate("__timerLoss.restoreContext()")
     p.wait_for_function("n=>{try{const r=__nativeWorldProfile();return __timerApi.restores===1&&r.authority.status==='ready'&&r.sourceCounters.recoveryCount>n&&!r.authority.inputLocked}catch(e){return false}}",arg=before["sourceCounters"]["recoveryCount"],timeout=180000,polling=250)
     r=prof(p)
     if r["gpuElapsed"]["supported"]:p.wait_for_function("()=>{const g=__nativeWorldProfile().gpuElapsed;return g.accepted.frame>=2&&g.accepted.portal>=2}",timeout=180000,polling=250)
     recovered=prof(p)["gpuElapsed"];verify_timer(recovered,api(p));report["timing"]["recovered"]=recovered;report["timing"]["apiFinal"]=api(p);clean(p,errors);report["pass"]=True
    finally:c.close()
   else:raise ValueError(lane)
   b.close()
  save();print("FINAL",json.dumps(report),flush=True);need(report["pass"],"Combined exact final76 "+lane+" gate")
 except BaseException as e:report["failure"]=str(e);report["trace"]=traceback.format_exc();save();raise
 finally:srv.shutdown();srv.server_close()
if __name__=="__main__":main(P(sys.argv[1]),P(sys.argv[2]),sys.argv[3])
