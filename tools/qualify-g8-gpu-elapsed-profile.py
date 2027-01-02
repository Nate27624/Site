"""Profile-only actual WebGL2 GPU timer qualification.
Correctness readback is test-only in controlled proof. Timing trials use real
clocks, no readback/finish/forced flush, and no physical GPU/presentation claim."""
import functools,http.server,json,pathlib,sys,threading,traceback,statistics
from playwright.sync_api import sync_playwright
P=pathlib.Path
BASE="84336e8d06983dce2da38550f44fa1951ebb53d1"
PATCH="d24a33e1c31292988dbcd41a7b89a7939380c0a2"
TREES={BASE:"dd4e1d96c033b7fd7a2c6a0584b1a3024f914ac8",PATCH:"43d5a23654a022129ed884313dad374202c1447d"}
class Quiet(http.server.SimpleHTTPRequestHandler):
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
def need(ok,msg):
 if not ok:raise AssertionError(msg)
def main(root,out):
 out.mkdir();report={"scope":"Exact full61 hosted WebGL2 GPU command interval timers; no GPU utilization, display presentation, scanout, physical FPS or actual user hardware claim","proofs":[],"behavior":[],"timing":None,"pass":False}
 def save():(out/"report.json").write_text(json.dumps(report,indent=2)+"\n")
 srv=http.server.ThreadingHTTPServer(("127.0.0.1",0),functools.partial(Quiet,directory=str(root)));threading.Thread(target=srv.serve_forever,daemon=True).start()
 origin=f"http://127.0.0.1:{srv.server_port}"
 def api(p):return p.evaluate("__timerApiRead()")
 def prof(p):return p.evaluate("__nativeWorldProfile()")
 def boot(b,arm,viewport,dpr,profile=False,proof=False):
  c=b.new_context(viewport=viewport,device_scale_factor=dpr);p=c.new_page();errors=[];p.on("pageerror",lambda e:errors.append(str(e)))
  p.add_init_script("("+OBSERVE+")()")
  if proof:p.add_init_script('window.__coalesceProofMode=true;localStorage.setItem("personalrealm.workshop-print.v1",JSON.stringify({index:0,start:1798849990000}));')
  p.goto(f"{origin}/{arm}/test/g7-coalesce.html?softwareCorrectness=1"+("&profile=1" if profile else ""),wait_until="domcontentloaded")
  p.wait_for_function("window.__NATIVE_READY===true||window.__NATIVE_ERROR",timeout=120000)
  need(p.evaluate("window.__NATIVE_READY===true"),p.evaluate("window.__NATIVE_ERROR??null"))
  seal=p.evaluate("__gpuElapsedProofSeal");commit=BASE if arm=="base" else PATCH
  need(seal=={"buildCommit":commit,"buildTree":TREES[commit]},seal)
  need(p.evaluate("typeof window.__nativeWorldProfile") == ("function" if profile else "undefined"),"Wrong explicit profiling selection")
  return c,p,errors
 def assert_no_timer(v,readback=False):
  need(v["extensionRequests"]==v["created"]==v["begun"]==v["ended"]==v["availableChecks"]==v["resultReads"]==v["disjointReads"]==0,v)
  need(v["finishCalls"]==v["flushCalls"]==0,v)
  need(v["readPixelsCalls"]==(1 if readback else 0),v)
 def movement(p):
  t=p.locator("#daily-deep-dive .trigger");box=t.bounding_box();need(box,"Missing trigger")
  p.mouse.move(1000,650)
  p.mouse.click(box["x"]+box["width"]/2,box["y"]+box["height"]/2)
  p.wait_for_function("()=>document.querySelector('#daily-deep-dive').shadowRoot.querySelector('dialog').open",timeout=45000)
  p.keyboard.press("Escape")
  p.wait_for_function("()=>!document.querySelector('#daily-deep-dive').shadowRoot.querySelector('dialog').open",timeout=45000)
  p.mouse.move(1000,650)
  p.wait_for_function("()=>document.documentElement.classList.contains('realm-mouse')",timeout=45000)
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
   for label,v,dpr in [("desktop",{"width":1280,"height":800},1),("physical-viewport",{"width":1536,"height":791},2.5)]:
    records={}
    for arm,profile in [("base",False),("patch",False),("patch",True)]:
     c,p,errors=boot(b,arm,v,dpr,profile,proof=True)
     try:
      p.wait_for_function("()=>window.__coalesceProofReceipt&&!window.__coalesceProofReceipt.pending",timeout=120000)
      q=p.evaluate("__coalesceProofReceipt");need(q["revision"]==30,"Wrong controlled frame")
      witness=api(p)
      if not profile:assert_no_timer(witness,readback=True)
      else:need(witness["nested"]==witness["invalidEnd"]==witness["prematureResult"]==witness["finishCalls"]==witness["flushCalls"]==0,witness)
      need(not errors and not p.evaluate("window.__NATIVE_ERROR??null"),errors)
      records[arm+("-profile" if profile else "-no-profile")]={k:q[k] for k in ("revision","viewport","frameSHA","commandSHA","pixelSHA","cropRect","cropBase64")}
     finally:c.close()
    ref=records["base-no-profile"];same={arm:{k:r[k]==ref[k] for k in ref} for arm,r in records.items()}
    report["proofs"].append({"viewport":label,"same":same});save();need(all(all(x.values()) for x in same.values()),same)
   # Real nonprofile actual source behavior; no deterministic clock/readback.
   for arm in ("base","patch"):
    c,p,errors=boot(b,arm,{"width":1280,"height":800},1,False,False)
    try:
     movement(p);v=api(p);assert_no_timer(v)
     report["behavior"].append({"arm":arm,"timerApi":v,"trustedModalAndReturn":True});save();need(not errors and not p.evaluate("window.__NATIVE_ERROR??null"),errors)
    finally:c.close()
   c,p,errors=boot(b,"patch",{"width":1536,"height":791},2.5,True,False)
   try:
    start=prof(p);need("gpuElapsed" in start,"Missing user-visible optional GPU elapsed export")
    if start["gpuElapsed"]["supported"]:
     p.wait_for_function("()=>{const g=__nativeWorldProfile().gpuElapsed;return g.accepted.frame>=2&&g.accepted.portal>=2}",timeout=150000,polling=250)
    pre=prof(p)["gpuElapsed"];v=api(p);verify_timer(pre,v)
    report["timing"]={"initial":pre,"timerApiInitial":v,"actualExtensionSupported":pre["supported"]};save()
    if pre["supported"]:
     # Explicit test-only disjoint signal injection, not a physical GPU event.
     # Keep real underlying WebGL query objects and assert future good samples.
     old=p.wait_for_function("()=>{const g=__nativeWorldProfile().gpuElapsed;if(!g.pending)return false;__timerApi.forceDisjoint=true;return g;}",timeout=45000,polling=150).json_value()
     p.wait_for_function("n=>__nativeWorldProfile().gpuElapsed.disjointEvents>n",arg=old["disjointEvents"],timeout=45000,polling=150)
     post=prof(p)["gpuElapsed"];need(post["discarded"]["disjoint"]>old["discarded"]["disjoint"],{"before":old,"after":post})
     p.wait_for_function("n=>__nativeWorldProfile().gpuElapsed.accepted.frame>n",arg=post["accepted"]["frame"],timeout=90000,polling=250)
     report["timing"]["injectedDisjoint"]={"before":old,"after":post,"continued":prof(p)["gpuElapsed"]};save()
    # Genuine WebGL context loss/restoration; profile instance is generation
    # scoped, and outstanding pre-loss queries are not read from new context.
    before=prof(p);hasLoss=p.evaluate("""()=>{const gl=document.querySelector('canvas').getContext('webgl2'),e=gl.getExtension('WEBGL_lose_context');window.__timerLoss=e;return !!e}""")
    need(hasLoss,"No actual context-loss test extension")
    p.evaluate("__timerLoss.loseContext()")
    p.wait_for_function("()=>__timerApi.losses===1",timeout=45000)
    loss=prof(p);report["timing"]["contextLost"]=loss["gpuElapsed"];save()
    if pre["supported"]:need(loss["gpuElapsed"]["status"]=="context-lost" and loss["gpuElapsed"]["pending"]==0 and not loss["gpuElapsed"]["active"],loss["gpuElapsed"])
    p.evaluate("__timerLoss.restoreContext()")
    p.wait_for_function("n=>{try{const r=__nativeWorldProfile();return __timerApi.restores===1&&r.authority.status==='ready'&&r.sourceCounters.recoveryCount>n&&!r.authority.inputLocked}catch(e){return false}}",arg=before["sourceCounters"]["recoveryCount"],timeout=150000,polling=250)
    r=prof(p)
    if r["gpuElapsed"]["supported"]:
     p.wait_for_function("()=>{const g=__nativeWorldProfile().gpuElapsed;return g.accepted.frame>=2&&g.accepted.portal>=2}",timeout=150000,polling=250)
    recovered=prof(p)["gpuElapsed"];verify_timer(recovered,api(p));report["timing"]["recovered"]=recovered;report["timing"]["timerApiFinal"]=api(p);save()
    need(not errors and not p.evaluate("window.__NATIVE_ERROR??null"),errors)
   finally:c.close()
   b.close()
  report["pass"]=len(report["proofs"])==2 and len(report["behavior"])==2 and report["timing"] is not None
  save();print(json.dumps(report,indent=2));need(report["pass"],"GPU elapsed qualification failed")
 except BaseException as e:report["failure"]=str(e);report["trace"]=traceback.format_exc();save();print(json.dumps(report,indent=2));raise
 finally:srv.shutdown();srv.server_close()
if __name__=="__main__":main(P(sys.argv[1]),P(sys.argv[2]))
