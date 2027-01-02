"""Actual exact source opt-in GPU pass timer verification, not physical FPS."""
import functools,http.server,json,pathlib,sys,threading,traceback,math
from playwright.sync_api import sync_playwright
P=pathlib.Path
BASE="79bb40f99ae398ecef44d3d13371a2df817c7c40"
CAND="7906be3f5bf07f394fe7525b568d51b862a7c9a5"
TREE="f4028b878d53c599bdfb0d4b95688f9b26604ef8"
class Quiet(http.server.SimpleHTTPRequestHandler):
 protocol_version="HTTP/1.1"
 def log_message(self,*a):pass
class Server(http.server.ThreadingHTTPServer):
 request_queue_size=128
 daemon_threads=True
 allow_reuse_address=True
WITNESS="""(()=>{
 const p=WebGL2RenderingContext.prototype,w=window.__gpuWitness={extension:0,create:0,begin:0,end:0,query:0,result:0,del:0,active:0,maxActive:0,finish:0,readback:0,foreignCheck:0};
 const methods={getExtension:"extension",createQuery:"create",beginQuery:"begin",endQuery:"end",getQuery:"query",getQueryParameter:"result",deleteQuery:"del",finish:"finish",readPixels:"readback"};
 for(const [name,key] of Object.entries(methods)){const old=p[name];if(typeof old!=="function")throw Error("actual GL method unavailable "+name);
  p[name]=function(...args){if(name!=="getExtension"||args[0]==="EXT_disjoint_timer_query_webgl2"){w[key]++;if(name==="beginQuery"){w.active++;w.maxActive=Math.max(w.maxActive,w.active);}else if(name==="endQuery")w.active--;}return Reflect.apply(old,this,args);};
 }
})()"""
def main(root,out):
 out.mkdir();report={"scope":"Actual hosted SwiftShader EXT_disjoint_timer_query_webgl2; optional elapsed command intervals, not physical FPS, presentation or active utilization","pass":False,"controlled":[],"phases":[],"guards":[]}
 def save():
  (out/"report.json").write_text(json.dumps(report,indent=2));print("GPU_PASS_CHECKPOINT",json.dumps(report),flush=True)
 srv=Server(("127.0.0.1",0),functools.partial(Quiet,directory=str(root)));threading.Thread(target=srv.serve_forever,daemon=True).start();origin=f"http://127.0.0.1:{srv.server_port}"
 def prof(p):return p.evaluate("__nativeWorldProfile()")
 def wait(p,expr,timeout=90000):
  p.wait_for_function(f"()=>({expr})||window.__NATIVE_ERROR",timeout=timeout);assert not p.evaluate("window.__NATIVE_ERROR??null"),p.evaluate("window.__NATIVE_ERROR??null")
 def arm(b,key,mode,proof=False,size=None,dpr=1):
  c=b.new_context(viewport=size or {"width":1536,"height":791},device_scale_factor=dpr);p=c.new_page();errors=[];p.on("pageerror",lambda e:errors.append(str(e)));p.add_init_script(WITNESS)
  p.add_init_script(("window.__coalesceProofMode=true;" if proof else "window.__coalesceProofMode=false;")+"""localStorage.setItem("personalrealm.workshop-print.v1",JSON.stringify({index:0,start:1798850000000}));""")
  p.goto(f"{origin}/{key}/test/g7-coalesce.html?{mode}&softwareCorrectness=1",wait_until="domcontentloaded");wait(p,"window.__NATIVE_READY===true");assert p.evaluate("__ownerBuild.commit")== (BASE if key=="base" else CAND)
  return c,p,errors
 def frames(p,n):
  f=p.evaluate("__full64Frame?.submission??0");wait(p,f"window.__full64Frame?.submission>={f+n}",120000)
 def world(p,pt):
  v=prof(p)["viewport"];sx,sy,ox,oy=v["projection"];return ((ox+sx*pt[0])*v["cssWidth"]/v["backingWidth"],(oy+sy*pt[1])*v["cssHeight"]/v["backingHeight"])
 def open_daily(p):
  e=p.locator("#daily-deep-dive .trigger").bounding_box();assert e
  x=e["x"]+e["width"]/2;y=e["y"]+e["height"]/2
  p.mouse.move(700,350);p.mouse.move(x-3,y);p.mouse.move(x+3,y)
  wait(p,"document.querySelector('#daily-deep-dive').shadowRoot.querySelector('dialog').open",30000)
 def short(c,p,expected):
  # Real trusted button and clipboard; the profile export performs its ordinary bounded census.
  c.grant_permissions(["clipboard-read","clipboard-write"],origin=origin)
  button=p.get_by_role("button",name="Copy compact native world performance profile JSON")
  button.click(timeout=30000)
  p.wait_for_function("()=>{const b=document.querySelector('button[aria-label=\"Copy compact native world performance profile JSON\"]');return b&&b.textContent==='Copied short report'}",timeout=30000)
  raw=p.evaluate("navigator.clipboard.readText()")
  assert len(raw.encode("utf-8"))<=12000,(len(raw),raw[:250]);j=json.loads(raw);assert j["schema"]=="realm-native-profile-compact-v1" and j["sourceSeal"]["buildCommit"]==CAND
  g=j["gpuElapsed"]
  if expected:
   rows=g["topPassesByP50"]
   assert g["passTiming"] is True and "overlap" in g["passScope"] and "non-additive" in g["passScope"] and len(rows)==5 and all(r["count"]>0 and r["p95"]>=r["p50"] for r in rows) and all(rows[i]["p50"]>=rows[i+1]["p50"] for i in range(len(rows)-1)),g
  else:assert "topPassesByP50" not in g and "passTiming" not in g and "passScope" not in g,g
  z=j["tabCohort"]["lastCensus"];assert z and z["responsiveTabs"]==1 and z["observedVisibleTabs"]==1 and z["observedHiddenTabs"]==0 and z["observedParkedReadyZeroWorkTabs"]==0 and z["tenTabParkEvidence"] is False,z
  return {"bytes":len(raw.encode("utf-8")),"gpu":g,"startup":j["registryBoot"],"cohort":j["tabCohort"]}
 def snapshot(p,phase,before=None):
  q,w=p.evaluate("()=>[__nativeWorldProfile(),{...__gpuWitness}]");g=q["gpuElapsed"];assert g["supported"] and g["status"]=="ready" and g["schema"]=="realm-native-gpu-elapsed-v2" and g["passTiming"] is True
  assert g["peakPending"]<=g["maxPending"]==8 and not g["active"] and w["active"]==0 and w["maxActive"]==1 and w["begin"]==w["end"] and w["finish"]==w["readback"]==0,(g,w)
  assert sum(g["started"].values())==w["begin"] and sum(g["started"].values())<=g["sampleOpportunities"],(g,w)
  assert g["wholeFrameGpuElapsedMs"]["count"]>0 and g["portalPreparationGpuElapsedMs"]["count"]>0
  for name,dist in g["passGpuElapsedMs"].items():
   assert dist["count"]==min(g["accepted"][name],g["historyPerLane"])
   assert (dist["count"]>0 and dist["p50"] is not None and dist["p50"]>=0) or (dist["count"]==0 and dist["p50"] is None)
  if before is not None:
   delta={k:v-before["accepted"].get(k,0) for k,v in g["accepted"].items()}
   for name in ("frame","portal","actor","printer","catDream","projector","sakura","beam","dial","constellation","shore","study","workshop","shadows","world","sky"):
    assert delta[name]>=2,(name,delta)
  else:delta=None
  return {"phase":phase,"viewport":q["viewport"],"timer":g,"observedGL":w,"acceptedDuring":delta,"scope":"Fresh browser context; ring can include warm boot samples before controlled phase; acceptedDuring is exact delta."}
 try:
  with sync_playwright() as pw:
   b=pw.chromium.launch(headless=True,args=["--use-angle=swiftshader","--enable-unsafe-swiftshader"])
   # The exact published-form hardware bundle must not admit a SwiftShader test flag.
   c=b.new_context(viewport={"width":800,"height":500});p=c.new_page();p.goto(f"{origin}/patch/test/native-packed-sky-regression-normal.html?profile=1&softwareCorrectness=1",wait_until="domcontentloaded");p.wait_for_function("window.__NATIVE_ERROR||window.__NATIVE_READY===true",timeout=90000);assert p.evaluate("window.__NATIVE_READY!==true&&!!window.__NATIVE_ERROR"),p.evaluate("window.__NATIVE_ERROR??null");report["normalHardwareReject"]=True;c.close()
   # Fixed original source state and actual pixels identical for profile off, legacy and pass mode.
   fixed=[]
   for key,mode in [("patch","profile=1"),("patch","profile=0&gpuPasses=1"),("patch","profile=1"),("patch","profile=1&gpuPasses=1")]:
    c,p,errors=arm(b,key,mode,proof=True,size={"width":1280,"height":800});wait(p,"window.__coalesceProofReceipt&&!__coalesceProofReceipt.pending");r=p.evaluate("__coalesceProofReceipt");w=p.evaluate("__gpuWitness")
    if mode.startswith("profile=0"):
     assert w["extension"]==w["create"]==w["begin"]==w["query"]==w["result"]==w["del"]==0,w
     assert p.evaluate("typeof __nativeWorldProfile")== "undefined"
    else:
     g=prof(p)["gpuElapsed"];assert g["schema"]==("realm-native-gpu-elapsed-v2" if "gpuPasses=1" in mode else "realm-native-gpu-elapsed-v1")
    fixed.append(r);report["controlled"].append({"arm":key,"mode":mode,"frameSHA":r["frameSHA"],"commandSHA":r["commandSHA"],"pixelSHA":r["pixelSHA"],"gl":w});assert not errors,errors;c.close()
   assert all(r["frameSHA"]==fixed[0]["frameSHA"] and r["commandSHA"]==fixed[0]["commandSHA"] and r["pixelSHA"]==fixed[0]["pixelSHA"] for r in fixed),report["controlled"]
   save()
   c,p,errors=arm(b,"patch","profile=1",size={"width":800,"height":500});frames(p,12);report["legacyShort"]=short(c,p,False);assert not errors,errors;c.close();save()
   for phase in ["idle","movement","daily"]:
    c,p,errors=arm(b,"patch","profile=1&gpuPasses=1",dpr=2.5);frames(p,12)
    if phase=="daily":open_daily(p)
    before=prof(p)["gpuElapsed"];n=0
    if phase=="movement":
     # Keep trusted movement throughout the sampled interval. Traverse furniture and rooms.
     path=[[620,540],[458,380],[520,400],[900,360],[1040,310],[730,430],[500,470],[450,430],[1040,590],[900,560],[450,490]]
     for i in range(64):
      p.mouse.move(*world(p,path[i%len(path)]));frames(p,4)
    else:frames(p,256)
    if phase=="daily":
     assert p.evaluate("document.querySelector('#daily-deep-dive').shadowRoot.querySelector('dialog').open")
    res=snapshot(p,phase,before);report["phases"].append(res);print("GPU_PASS_PHASE",json.dumps(res),flush=True)
    if phase=="daily":p.keyboard.press("Escape");wait(p,"!document.querySelector('#daily-deep-dive').shadowRoot.querySelector('dialog').open")
    res["compact"]=short(c,p,True);assert not errors,errors;save();c.close()
   # Genuine foreign query retained by its owner; sampled passes skip it rather than nesting.
   c,p,errors=arm(b,"patch","profile=1&gpuPasses=1",size={"width":800,"height":500});frames(p,8)
   prior=prof(p)["gpuElapsed"]["skipped"]["foreignQuery"]
   p.evaluate("()=>{const g=document.querySelector('canvas').getContext('webgl2'),ext=g.getExtension('EXT_disjoint_timer_query_webgl2');if(g.getQuery(ext.TIME_ELAPSED_EXT,g.CURRENT_QUERY)!==null)throw Error('begin foreign only outside current sample');const q=g.createQuery();g.beginQuery(ext.TIME_ELAPSED_EXT,q);window.__foreign={g,ext,q}}")
   frames(p,10);assert p.evaluate("__foreign.g.getQuery(__foreign.ext.TIME_ELAPSED_EXT,__foreign.g.CURRENT_QUERY)===__foreign.q")
   p.evaluate("()=>{const {g,ext,q}=__foreign;g.endQuery(ext.TIME_ELAPSED_EXT);g.deleteQuery(q);}")
   after=prof(p)["gpuElapsed"];assert after["skipped"]["foreignQuery"]>prior and not after["active"];report["guards"].append({"foreignQueryPreserved":True,"skipDelta":after["skipped"]["foreignQuery"]-prior})
   p.evaluate("()=>{const g=document.querySelector('canvas').getContext('webgl2');window.__loss=g.getExtension('WEBGL_lose_context');__loss.loseContext()}")
   wait(p,"__nativeWorldProfile().authority.inputLocked");p.wait_for_timeout(350);p.evaluate("__loss.restoreContext()");wait(p,"window.__NATIVE_READY===true&&__nativeWorldProfile().sourceCounters.recoveryCount===1&&!__nativeWorldProfile().authority.inputLocked")
   frames(p,16);g=prof(p)["gpuElapsed"];assert g["supported"] and g["passTiming"] and g["status"]=="ready" and g["started"]["frame"]>=1
   report["guards"].append({"genuineRecovery":True,"timer":g});assert not errors,errors;c.close();b.close()
  report["pass"]=True
 except Exception as e:
  report["error"]=str(e);traceback.print_exc();raise
 finally:save();srv.shutdown()
if __name__=="__main__":main(P(sys.argv[1]),P(sys.argv[2]))
