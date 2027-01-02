"""Actual Windows/Linux software WebGL correctness, not physical FPS."""
import functools,http.server,json,pathlib,sys,threading,traceback,base64,hashlib,math
from playwright.sync_api import sync_playwright
from PIL import Image
P=pathlib.Path
BASE="84336e8d06983dce2da38550f44fa1951ebb53d1"
CAND="cfcb112286ee8435ff3f0f6d91c8cd9a873601cb"
class Quiet(http.server.SimpleHTTPRequestHandler):
 protocol_version="HTTP/1.1"
 def log_message(self,*a):pass
class Server(http.server.ThreadingHTTPServer):
 request_queue_size=128
 daemon_threads=True
 allow_reuse_address=True
AUDIO_WITNESS="""()=>{
 const w=window.__audioWitness={contexts:[],resumes:[],starts:[],ends:0,stops:0,click:false,clicks:[]};
 document.addEventListener("click",e=>{if(e.isTrusted){w.click=true;w.clicks.push({active:navigator.userActivation.isActive,sticky:navigator.userActivation.hasBeenActive,eventTime:e.timeStamp,received:performance.now(),target:e.target.id});setTimeout(()=>w.click=false,0)}},true);
 document.addEventListener("click",()=>w.click=false,false);
 const Native=window.AudioContext;if(!Native)throw Error("Actual browser Web Audio unavailable");
 const resume=Native.prototype.resume;Native.prototype.resume=function(...a){w.resumes.push({trusted:w.click,active:navigator.userActivation.isActive,sticky:navigator.userActivation.hasBeenActive,time:performance.now()});return resume.apply(this,a)};
 window.AudioContext=new Proxy(Native,{construct(target,args){const c=Reflect.construct(target,args,target);w.contexts.push({trusted:w.click,active:navigator.userActivation.isActive,sticky:navigator.userActivation.hasBeenActive,time:performance.now()});return c}});
 const start=AudioBufferSourceNode.prototype.start,stop=AudioBufferSourceNode.prototype.stop;
 AudioBufferSourceNode.prototype.start=function(...a){w.starts.push({time:performance.now(),contextTime:this.context.currentTime,state:this.context.state});this.addEventListener("ended",()=>w.ends++);return start.apply(this,a)};
 AudioBufferSourceNode.prototype.stop=function(...a){w.stops++;return stop.apply(this,a)};
}"""
def point_for(mask,box,center):
 x0,y0,x1,y1=box;points=[]
 for y in range(y0,y1+1):
  for x in range(x0,x1+1):
   ix,iy=x-199,y-377
   if 1<=ix<120 and 1<=iy<115 and min(mask[(iy+dy)*121+ix+dx] for dx in (-1,0,1) for dy in (-1,0,1))>0:
    points.append((math.hypot(x-center[0],y-center[1]),x+.5,y+.5))
 assert points,box
 return list(min(points)[1:])
def main(root,out):
 out.mkdir();report={"scope":"actual software WebGL, exact normal source plus test-only proof, no hardware FPS","proofs":[],"behavior":[],"regression":[],"pass":False}
 def save():(out/"report.json").write_text(json.dumps(report,indent=2))
 mask=(root/"patch/test/media-console-hit.bin").read_bytes();assert hashlib.sha256(mask).hexdigest()=="fbe2d0bd2305cad065eedc9f6cbfb2b4d35ed1ec48d814b5b4b3f41d592ce7e2" and len(mask)==121*116
 left=point_for(mask,(207,409,225,452),(220,431));right=point_for(mask,(295,395,311,436),(303,416));overlap=point_for(mask,(228,410,236,439),(232,425))
 srv=Server(("127.0.0.1",0),functools.partial(Quiet,directory=str(root)));threading.Thread(target=srv.serve_forever,daemon=True).start()
 origin=f"http://127.0.0.1:{srv.server_port}"
 def prof(p):return p.evaluate("__nativeWorldProfile()")
 def open_arm(b,arm,viewport,dpr,reduced=False,proof=True,off=False):
  c=b.new_context(viewport=viewport,device_scale_factor=dpr,reduced_motion="reduce" if reduced else "no-preference");p=c.new_page();errors=[];urls=[]
  p.on("request",lambda req:urls.append(req.url.split('?')[0]))
  p.on("requestfailed",lambda req:errors.append({"url":req.url,"failure":req.failure}));p.on("pageerror",lambda e:errors.append({"pageError":str(e)}))
  p.add_init_script("("+AUDIO_WITNESS+")()")
  p.add_init_script(("window.__coalesceProofMode=true;" if proof else "window.__coalesceProofMode=false;")+("window.__workshopNoOverlay=true;" if off else "window.__workshopNoOverlay=false;")+"""window.__shoreProofEnabled=true;window.__shoreInputRoutes=[];window.__trusted=[];document.addEventListener('click',e=>window.__trusted.push({trust:e.isTrusted,target:e.target.id,x:e.clientX,y:e.clientY}),true);localStorage.setItem("personalrealm.workshop-print.v1",JSON.stringify({index:0,start:1798849990000}));""")
  p.goto(f"{origin}/{arm}/test/g7-coalesce.html?profile=1&softwareCorrectness=1",wait_until="domcontentloaded")
  p.wait_for_function("window.__NATIVE_READY===true||window.__NATIVE_ERROR",timeout=90000)
  assert p.evaluate("window.__NATIVE_READY===true"),(arm,p.evaluate("window.__NATIVE_ERROR??null"),errors)
  q=prof(p);assert q["sourceSeal"]["buildCommit"]==(BASE if arm=="base" else CAND) and q["device"]["gpuWitness"]["correctnessOnly"]
  if arm=="patch":
   assert q["sourceSeal"]["composedTableSHA256"]=="2b8de19c588235db6b7c07c5fb0048938c26fbd21630926723efa9af71736450" and q["sourceSeal"]["worldMapSHA256"]=="3385a2965a16fd751eefeb93563ba3eff0c2399fe4e7dfbb145d3e1418efae73"
   sel=q["sourceCounters"]["assetRegistry"]["startupFetchBatch"]["selectedRackSource"]
   assert sel["selectedBytes"]==584448 and sel["selectedSHA256"]=="2b8de19c588235db6b7c07c5fb0048938c26fbd21630926723efa9af71736450" and sel["skippedIntermediateBytes"]==594260
   assert any(u.endswith("/test/study-workshop-variant/table-consolidated-2.webp") for u in urls) and not any(u.endswith(("/test/table-consolidated-2.webp","/test/rack-variant/table-consolidated-2.webp","/test/study-variant/table-consolidated-2.webp","/test/workshop-variant/table-consolidated-2.webp")) for u in urls),urls
  return c,p,errors
 def world(p,point):
  v=prof(p)["viewport"];sx,sy,ox,oy=v["projection"]
  return (ox+sx*point[0])*v["cssWidth"]/v["backingWidth"],(oy+sy*point[1])*v["cssHeight"]/v["backingHeight"]
 def click(p,point):
  xy=world(p,point);p.mouse.move(*xy);p.wait_for_timeout(150)
  print("ACTUAL_CLICK",point,xy,p.evaluate("xy=>{const e=document.elementFromPoint(...xy);return {tag:e?.tagName,id:e?.id,cls:e?.className}}",list(xy)),flush=True)
  p.mouse.click(*xy)
 def wait(p,expr,timeout=90000):p.wait_for_function(f"()=>({expr})||window.__NATIVE_ERROR",timeout=timeout);assert not p.evaluate("window.__NATIVE_ERROR??null"),p.evaluate("window.__NATIVE_ERROR??null")
 def frames(p,n):
  f=prof(p)["sourceCounters"]["frames"];p.wait_for_function("(n)=>__nativeWorldProfile().sourceCounters.frames>=n||window.__NATIVE_ERROR",arg=f+n,timeout=90000);assert not p.evaluate("window.__NATIVE_ERROR??null")
 def action(p,point,portal=False):
  key="portalOpeningActions" if portal else "hitActions";old=prof(p)["actions"][key];click(p,point)
  p.wait_for_function("x=>__nativeWorldProfile().actions[x.key]>x.old||window.__NATIVE_ERROR",arg={"key":key,"old":old},timeout=30000)
  assert not p.evaluate("window.__NATIVE_ERROR??null"),p.evaluate("window.__NATIVE_ERROR??null")
  return {"point":point,"before":old,"after":prof(p)["actions"][key]}

 try:
  with sync_playwright() as pw:
   b=pw.chromium.launch(headless=True,args=["--use-angle=swiftshader","--enable-unsafe-swiftshader"])
   for label,v,dpr in [("desktop",{"width":1280,"height":800},1),("physical",{"width":1536,"height":791},2.5)]:
    rows={}
    for name,arm,off in [("base","base",False),("patch","patch",False),("off","patch",True)]:
     c,p,errors=open_arm(b,arm,v,dpr,proof=True,off=off)
     try:
      wait(p,"window.__coalesceProofReceipt&&!window.__coalesceProofReceipt.pending",120000)
      r=p.evaluate("__coalesceProofReceipt");assert r["revision"]==30;r["data"]=base64.b64decode(r.pop("crop"));r["studyData"]=base64.b64decode(r.pop("studyCrop"))
      for ref in r["references"]:ref["data"]=base64.b64decode(ref.pop("effect"));ref["p"]=base64.b64decode(ref.pop("post"))
      rows[name]=r;(out/f"{label}-{name}-workshop.rgba").write_bytes(r["data"]);(out/f"{label}-{name}-study.rgba").write_bytes(r["studyData"])
     finally:c.close()
    a,z,off=(rows[k] for k in ("base","patch","off"))
    same={k:a[k]==z[k]==off[k] for k in ("frameSHA","commandSHA","pixelSHA","rect","studyRect","viewport","revision")}
    assert z["pose"]==off["pose"] and z["studyPose"]==off["studyPose"] and len(z["references"])==2 and z["studyData"]==off["studyData"]
    sd=[abs(x-y) for i,(x,y) in enumerate(zip(a["studyData"],z["studyData"])) if i%4!=3];assert sd and len(a["studyData"])==len(z["studyData"])
    sm=sum(sd)/len(sd);sp=sorted(sd)[int(.95*(len(sd)-1))];same["studyOriginal"]=sm<=3 and sp<=12
    expected=list(off["data"]);support=set()
    for ref in z["references"]:
     for i in range(0,len(expected),4):
      E=ref["data"][i:i+4];P0=ref["p"][i:i+4];ea=E[3]/255;pa=P0[3]/255
      if ea:support.add(i)
      for k in range(3):expected[i+k]=round(P0[k]*pa*ea+E[k]*ea*(1-pa)+expected[i+k]*(1-ea))
    errs=[];outside=0;visible=0
    for i in range(0,len(expected),4):
     delta=max(abs(expected[i+k]-z["data"][i+k]) for k in range(4))
     if i in support:errs.extend(abs(expected[i+k]-z["data"][i+k]) for k in range(3));visible+=int(z["data"][i:i+4]!=off["data"][i:i+4])
     elif delta>3:outside+=1
    assert errs and visible
    wm=sum(errs)/len(errs);wp=sorted(errs)[int(.95*(len(errs)-1))]
    same["workshopLiteral"]=wm<=5 and wp<=16 and outside<=6
    report["proofs"].append({"label":label,"same":same,"studyMean":sm,"studyP95":sp,"workshopMean":wm,"workshopP95":wp,"workshopOutsideGt3":outside,"visible":visible});save()
   # New actual source interactions, normal and reduced, preserve original gates.
   for reduced in [False,True]:
    c,p,errors=open_arm(b,"patch",{"width":1280,"height":800},1,reduced,proof=False)
    result={"reduced":reduced,"pass":False};report["behavior"].append(result)
    try:
     wait(p,"window.__studyWitness&&window.__workshopWitness&&window.__shoreWitness")
     stats=prof(p)["sourceCounters"]["studyBooksRaster"];initial=p.evaluate("__studyWitness");p.wait_for_timeout(200)
     assert prof(p)["sourceCounters"]["studyBooksRaster"]["uploads"]==stats["uploads"]
     if reduced:
      for pt in ([948,286],[904.85,582.56],[962.95,597.16]):click(p,pt)
      p.wait_for_timeout(800);assert p.evaluate("__studyWitness.serial")==0 and p.evaluate("__workshopWitness['lab-displays'].serial")==0 and p.evaluate("__workshopWitness['lab-scope'].serial")==0
      assert prof(p)["sourceCounters"]["studyBooksRaster"]["uploads"]==stats["uploads"]
     else:
      for i in range(1,5):
       action(p,[948,286]);wait(p,f"__studyWitness.serial==={i}")
       assert p.evaluate("__studyWitness.pose.down")==bool(i%2)
       if i==1:wait(p,"__studyWitness.age>1.35&&__studyWitness.pose.down&&__studyWitness.pose.angles[7]<-.42")
      wait(p,"__studyWitness.age>1.35&&__studyWitness.pose.fixed")
      assert p.evaluate("__studyWitness.signature")==initial["signature"]
      active=prof(p)["sourceCounters"]["studyBooksRaster"];assert active["allocatedPixels"]==7475 and active["uploads"]>stats["uploads"]
      frames(p,3);assert prof(p)["sourceCounters"]["studyBooksRaster"]["uploads"]==active["uploads"]
      for id,pt in [("lab-displays",[904.85,582.56]),("lab-scope",[962.95,597.16])]:
       action(p,pt);wait(p,"__workshopWitness["+json.dumps(id)+"].serial===1")
      w=prof(p)["sourceCounters"]["workshopDisplayScope"];assert w["displayPixelUploads"]==0 and w["scopeUploads"]>0 and w["scopeUploadBytes"]==w["scopeUploads"]*5704 and w["staticUploads"]==2
      p.set_viewport_size({"width":800,"height":500});wait(p,"__nativeWorldProfile().viewport.cssWidth===800&&!__nativeWorldProfile().authority.inputLocked");frames(p,3)
      assert p.evaluate("__studyWitness.serial")==4 and p.evaluate("__workshopWitness['lab-displays'].serial")==1
     # Existing shoreline interaction owners remain complete after table change.
     click(p,(435,594));wait(p,"__shoreWitness.frog.state==='water'&&!__shoreWitness.frog.active")
     end=prof(p)["sourceCounters"]["shoreRaster"];click(p,(435,594));p.wait_for_timeout(250)
     assert prof(p)["sourceCounters"]["shoreRaster"]["uploads"]==end["uploads"]
     click(p,(128,499));wait(p,"__shoreWitness.turtle.state==='posed'&&!__shoreWitness.turtle.active")
     click(p,(128,499));wait(p,"__shoreWitness.turtle.state==='bank'&&!__shoreWitness.turtle.active")
     result.update({"study":prof(p)["sourceCounters"]["studyBooksRaster"],"workshop":prof(p)["sourceCounters"]["workshopDisplayScope"],"shore":prof(p)["sourceCounters"]["shoreRaster"],"pass":True});save()
    finally:c.close()
   # Strict independent first-speaker transient-activation proof on this exact
   # build, at native CSS density with no earlier heavy interactions.
   c,p,errors=open_arm(b,"patch",{"width":1280,"height":800},1,proof=False)
   try:
    assert len(p.evaluate("__audioWitness.contexts"))==0
    action(p,left);wait(p,"__audioWitness.starts.length===21",30000)
    w=p.evaluate("__audioWitness")
    assert len(w["contexts"])==1 and w["contexts"][0]["trusted"] and w["contexts"][0]["active"] and any(x["trusted"] and x["active"] for x in w["resumes"]) and all(x["state"]=="running" for x in w["starts"]),w
    p.wait_for_function("()=>__audioWitness.ends===21",timeout=30000)
    assert not errors
    report["strictSpeakerActivation"]=w;save()
   finally:c.close()
   # Separate real-clock combined regression run on physical viewport.
   c,p,errors=open_arm(b,"patch",{"width":1536,"height":791},2.5,proof=False)
   reg=report["regression"]
   def record(key,value=True):reg.append({key:value});save()
   try:
    assert p.evaluate("__speakerWitness.speakerHeld===false")
    for xy in [(550,475),(650,530),(740,590),(620,505)]:p.mouse.move(*world(p,xy))
    frames(p,3)
    record("cat",action(p,(458,380)));wait(p,"window.__dreamWitness?.petting===true",45000)
    assert prof(p)["sourceCounters"]["catDreamRaster"]["uploads"]>0
    p.mouse.move(*world(p,(620,540)));wait(p,"window.__dreamWitness?.petting===false",45000);record("catDepart")
    record("printer",action(p,(1013,625)));wait(p,"!document.querySelector('#printer-status').hidden",25000)
    assert "%" in p.locator("#printer-status").evaluate("e=>e.value")
    p.mouse.click(*world(p,(1013,625)));wait(p,"document.querySelector('#printer-status').hidden",25000);record("printerClose")
    frames(p,2);before=p.evaluate("__rackWitness");record("rack",action(p,(761,595)))
    p.wait_for_function("n=>window.__rackWitness?.serial>n",arg=before["serial"],timeout=30000)
    after=p.evaluate("__rackWitness");assert after["pose"]["age"]<2.6
    p.set_viewport_size({"width":1280,"height":800});wait(p,"__nativeWorldProfile().viewport.cssWidth===1280&&!__nativeWorldProfile().authority.inputLocked",90000);frames(p,3)
    assert p.evaluate("__rackWitness.serial")==after["serial"];record("rackResize")
    record("portal",action(p,(405.675,278.495),True))
    record("shelf",action(p,(568,229)));wait(p,"__libraryWitness.target==='observatory-library'",25000);frames(p,3)
    a=p.evaluate("__libraryWitness")
    record("libraryReverse",action(p,(568,229)));p.wait_for_function("n=>__libraryWitness.events>n",arg=a["events"],timeout=25000);frames(p,3)
    record("journal",action(p,(590,290)));wait(p,"__libraryWitness.target==='open-journal'&&__libraryWitness.journalActive",25000);frames(p,3)
    # Actual speaker graph, trusted native click, original masked location.
    assert len(p.evaluate("__audioWitness.contexts"))==0
    record("speaker",action(p,left));wait(p,"__audioWitness.starts.length>0",30000)
    w=p.evaluate("__audioWitness");n=len(w["starts"]);ctx=w["contexts"][0];clickReceipt=w["clicks"][-1]
    assert n==21 and len(w["contexts"])==1 and ctx["trusted"] and ctx["sticky"] and clickReceipt["sticky"] and any(x["trusted"] and x["sticky"] for x in w["resumes"]) and all(x["state"]=="running" for x in w["starts"]),w
    # An extremely slow software host can deliver a trusted click after
    # transient activation expires. Do not call that active; require
    # same-dispatch construction and actual successful playback, and the
    # independent exact-build strict transient proof above.
    assert 0<=ctx["time"]-clickReceipt["received"]<1000 and (ctx["active"] if clickReceipt["active"] else not ctx["active"]),w
    report["lateSpeakerActivation"]={"capture":clickReceipt,"context":ctx,"transientAtCapture":clickReceipt["active"]};save()
    p.wait_for_function("n=>__audioWitness.ends>=n",arg=n,timeout=30000)
    power=p.evaluate("localStorage.getItem('personalRealm.loungeTvPower')")
    record("speakerOverlap",action(p,overlap));p.wait_for_function("n=>__audioWitness.starts.length>=2*n",arg=n,timeout=30000)
    assert p.evaluate("localStorage.getItem('personalRealm.loungeTvPower')")==power
    p.wait_for_function("n=>__audioWitness.ends>=2*n",arg=n,timeout=30000)
    record("speakerRight",action(p,right));p.wait_for_function("n=>__audioWitness.starts.length>=3*n",arg=n,timeout=30000)
    assert len(p.evaluate("__audioWitness.contexts"))==1 and len(p.evaluate("__audioWitness.starts"))==3*n
    record("tv",action(p,(266,411)));assert p.evaluate("localStorage.getItem('personalRealm.loungeTvPower')")=="off"
    record("wii",action(p,(259,458)));assert p.evaluate("localStorage.getItem('personalRealm.loungeTvPower')")=="off";frames(p,3)
    # Real nonzero outside-to-trigger motion, then a held hover followed by
    # Escape; verify it cannot auto-reopen under the same cursor.
    p.mouse.move(*world(p,(650,570)));p.wait_for_timeout(150)
    box=p.locator("#daily-deep-dive .trigger").bounding_box();assert box;x=box["x"]+box["width"]/2;y=box["y"]+box["height"]/2
    p.mouse.move(x-3,y);p.mouse.move(x+3,y);wait(p,"document.querySelector('#daily-deep-dive').shadowRoot.querySelector('dialog').open",30000)
    p.wait_for_timeout(600);p.keyboard.press("Escape");wait(p,"!document.querySelector('#daily-deep-dive').shadowRoot.querySelector('dialog').open&&!__nativeWorldProfile().authority.inputLocked",30000)
    p.wait_for_timeout(550);frames(p,2);assert not p.evaluate("document.querySelector('#daily-deep-dive').shadowRoot.querySelector('dialog').open");record("dailyDive")
    record("portalAfterEscape",action(p,(405.675,278.495),True))
    p.mouse.move(*world(p,(650,570)));frames(p,3)
    record("beanbag",action(p,(321,466)));frames(p,3)
    q=prof(p);assert q["authority"]["status"]=="ready" and not q["visualCapture"]["pending"] and q["sourceCounters"]["assetRegistry"]["startupFetchBatch"]["maxInFlight"]==4 and q["sourceCounters"]["privatePortalOpening"]["resident"] and q["sourceCounters"]["privatePortalOpening"]["uploads"]==0 and not errors
    save()
   except BaseException:
    report["regressionDebug"]={"last":reg[-1] if reg else None,"errors":errors,"profile":prof(p),"library":p.evaluate("__libraryWitness"),"speaker":p.evaluate("__audioWitness")};save();raise
   finally:c.close()

   for mode,target in [("tamper","world.json"),("404","table-consolidated-2.webp"),("tamper","table-consolidated-2.webp")]:
    c=b.new_context(viewport={"width":1280,"height":800},device_scale_factor=1);p=c.new_page()
    try:
     def intercept(route):
      if mode=="404":route.fulfill(status=404,body="missing");return
      resp=route.fetch();raw=bytearray(resp.body());raw[len(raw)//2]^=1;route.fulfill(response=resp,body=bytes(raw))
     p.route("**/test/study-workshop-variant/"+target,intercept)
     p.goto(f"{origin}/patch/test/g7-coalesce.html?profile=1&softwareCorrectness=1",wait_until="domcontentloaded")
     p.wait_for_function("window.__NATIVE_READY===true||window.__NATIVE_ERROR",timeout=90000)
     err=p.evaluate("window.__NATIVE_ERROR??null");assert err and not p.evaluate("window.__NATIVE_READY===true"),err
     assert ("404" in err if mode=="404" else ("Wrong asset hash" in err or "Unpinned" in err)),err
     report.setdefault("faults",[]).append({"mode":mode,"target":target,"error":err});save()
    finally:c.close()
   b.close()
  report["pass"]=len(report["proofs"])==2 and all(all(r["same"].values()) for r in report["proofs"]) and len(report["behavior"])==2 and all(r["pass"] for r in report["behavior"]) and "strictSpeakerActivation" in report and "lateSpeakerActivation" in report and len(report["regression"])==18 and len(report["faults"])==3
  save();print(json.dumps(report));assert report["pass"],"64 exact composed source/visual/interaction/fault gate"
 except BaseException as e:report["failure"]=str(e);report["trace"]=traceback.format_exc();save();print(json.dumps(report));raise
 finally:srv.shutdown();srv.server_close()
if __name__=="__main__":main(P(sys.argv[1]),P(sys.argv[2]))
