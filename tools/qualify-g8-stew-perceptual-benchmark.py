"""Matched exact parent/candidate CPU submission proxy and actual lifecycle.
No physical display FPS claim. Only passive timing records during benchmark."""
import pathlib,sys,json,threading,http.server,functools,time,math,statistics,traceback,io
from playwright.sync_api import sync_playwright
from PIL import Image,ImageChops
P=pathlib.Path;root=P(sys.argv[1]);out=P(sys.argv[2]);out.mkdir(exist_ok=True)
seals={"parent":{"commit":"cb32a668030b67c8d506b1e27d89f0acac59473d","tree":"c9bae76c4427ff45a4cc9dad65eaf794335890d1"},"candidate":{"commit":"271fe875f1c60c5a2a3ee742eded4dfaadbf69c7","tree":"bec12da8d24ee2f82aedfd47f6ee5610da5faf5c"}}
report={"scope":"Matched hosted SwiftShader CPU callback/submit proxy, true browser trusted input and lifecycle; not physical FPS","seals":seals,"rows":[],"lifecycle":[]}
def save():(out/"report.json").write_text(json.dumps(report,indent=2,default=str))
def need(q,m):
 if not q:raise AssertionError(m)
class H(http.server.SimpleHTTPRequestHandler):
 def log_message(self,*a):pass
srv=http.server.ThreadingHTTPServer(("127.0.0.1",0),functools.partial(H,directory=str(root)));threading.Thread(target=srv.serve_forever,daemon=True).start()
def url(arm,witness=False):return f"http://127.0.0.1:{srv.server_port}/{arm}/patch/test/g7-coalesce"+("-witness" if witness else "")+".html?softwareCorrectness=1&profile=1"
def boot(b,arm,w,h,red=False,witness=False):
 c=b.new_context(viewport={"width":w,"height":h},device_scale_factor=1,reduced_motion="reduce" if red else "no-preference");p=c.new_page();err=[];p.on("pageerror",lambda e:err.append(str(e)))
 p.goto(url(arm,witness),wait_until="domcontentloaded");p.wait_for_function("window.__NATIVE_READY===true||window.__NATIVE_ERROR",timeout=90000)
 need(p.evaluate("window.__NATIVE_READY===true"),p.evaluate("window.__NATIVE_ERROR"))
 a=p.evaluate("__nativeWorldProfile()");need(a["sourceSeal"]["buildCommit"]==seals[arm]["commit"] and a["sourceSeal"]["buildTree"]==seals[arm]["tree"] and a["device"]["gpuWitness"]["correctnessOnly"],"exact arm")
 need(a["authority"]["status"]=="ready" and not a["authority"]["blocked"] and not a["authority"]["inputLocked"],"actual normal authority")
 return c,p,err
def profile(p):return p.evaluate("__nativeWorldProfile()")
def pos(p,x,y):
 v=profile(p)["viewport"];sx,sy,ox,oy=v["projection"];return ((ox+x*sx)*v["cssWidth"]/v["backingWidth"],(oy+y*sy)*v["cssHeight"]/v["backingHeight"])
def distribution(values):
 v=sorted(x for x in values if isinstance(x,(int,float)) and math.isfinite(x));need(v,"no phase samples")
 return {"n":len(v),"mean":statistics.mean(v),"p50":v[math.ceil(.5*len(v))-1],"p95":v[math.ceil(.95*len(v))-1],"p99":v[math.ceil(.99*len(v))-1],"worst":v[-1]}
def metrics(samples,elapsed):
 return {"callbacks":len(samples),"successfulDraws":sum(x["drew"] for x in samples),"seconds":elapsed,"submissionProxyHz":sum(x["drew"] for x in samples)/elapsed,"work":distribution([x.get("work") for x in samples]),"renderAttempt":distribution([x.get("renderAttemptWork") for x in samples if x["attempted"]]),"gap":distribution([x.get("gap") for x in samples]),"simulation":distribution([x.get("simulationWork") for x in samples])}
def phase(p,active):
 # Predetermine CSS coordinates outside measured interval.
 route=[(309,247),(293,236),(323,247),(355,244),(324,246),(287,235),(248,218),(309,247)]
 pts=[pos(p,*q) for q in route]
 before=profile(p);p.evaluate("window.__STEW_BENCH=[]");start=time.monotonic()
 if active:
  actions=0;moves=0
  for i in range(32):
   deadline=start+i*.2;time.sleep(max(0,deadline-time.monotonic()))
   p.mouse.move(*pts[i%8]);moves+=1
   if i%8 in (0,3,6):p.mouse.click(*pts[i%8]);actions+=1
  time.sleep(max(0,start+6.7-time.monotonic()))
 else:
  actions=moves=0;time.sleep(6.7)
 elapsed=time.monotonic()-start;samples=p.evaluate("()=>{const a=window.__STEW_BENCH;window.__STEW_BENCH=null;return a}");after=profile(p)
 m=metrics(samples,elapsed);m.update({"moves":moves,"clicks":actions,"acceptedActions":after["actions"]["hitActions"]-before["actions"]["hitActions"],"sourceUploadDelta":None})
 if "kitchenStew" in after["sourceCounters"]:
  a=after["sourceCounters"]["kitchenStew"];b=before["sourceCounters"]["kitchenStew"];m["sourceUploadDelta"]={"uploads":a["uploads"]-b["uploads"],"bytes":a["uploadedBytes"]-b["uploadedBytes"],"staticUploads":a["staticUploads"],"readbacks":a["pixelReadbacks"]}
 need(m["successfulDraws"]>12 and m["callbacks"]>=m["successfulDraws"],"insufficient actual draws")
 return m,samples
def snap(p):return p.evaluate("window.__STEW_LATEST")
def current(p):return snap(p)["state"]["stew"]
def shot(p,label):
 p.screenshot(path=str(out/(label+".png")))
def lifecycle(b,red,row):
 c,p,err=boot(b,"candidate",1280,720,red,True)
 try:
  init=profile(p);row["initialAuthority"]=init["authority"];serial=current(p)["serial"]
  p.mouse.click(*pos(p,309,247));p.wait_for_function("n=>window.__STEW_LATEST.state.stew.serial===n+1",arg=serial,timeout=12000)
  row["active"]=current(p);need(row["active"]["age"]<2,"trusted original active stew")
  crossings=[]
  for x,y in [(286,236),(305,242),(328,247),(345,244)]:
   p.mouse.move(*pos(p,x,y));p.wait_for_function("""xy=>{const p=window.__STEW_LATEST.player?.player;return p&&Math.hypot(p[0]-xy[0],p[1]-xy[1])<4}""",arg=[x,y],timeout=12000)
   v=snap(p);crossings.append({"world":[x,y],"player":v["player"]["player"],"band":v["player"]["band"],"stew":v["state"]["stew"]})
  row["crossings"]=crossings;shot(p,f"candidate-crossing-{red}")
  p.mouse.click(*pos(p,355,244));p.wait_for_function("window.__STEW_LATEST.state.lastTarget==='kitchen-fridge'",timeout=12000);row["fridge"]=snap(p)["state"]
  p.mouse.click(*pos(p,248,218));p.wait_for_function("window.__STEW_LATEST.state.lastTarget==='kitchen-pan-0'",timeout=12000);row["pan"]=snap(p)["state"]
  epoch=profile(p)["authority"]["committedEpoch"];p.set_viewport_size({"width":800,"height":500});p.wait_for_function("n=>{const a=__nativeWorldProfile();return a.viewport.cssWidth===800&&a.authority.committedEpoch>n&&!a.authority.inputLocked&&!a.authority.blocked}",arg=epoch,timeout=90000)
  row["resize"]=profile(p)["authority"];shot(p,f"candidate-resize-{red}")
  old=profile(p)["sourceCounters"]["recoveryCount"]
  p.evaluate("""()=>{const c=document.querySelector('canvas');window.__STEW_LOSE=c.getContext('webgl2').getExtension('WEBGL_lose_context');if(!window.__STEW_LOSE)throw Error('WEBGL loss unavailable');window.__STEW_LOSS_OBSERVED=false;c.addEventListener('webglcontextlost',()=>window.__STEW_LOSS_OBSERVED=true,{once:true});window.__STEW_LOSE.loseContext();}""")
  p.wait_for_function("window.__STEW_LOSS_OBSERVED&&__nativeWorldProfile().authority.inputLocked",timeout=15000);row["contextLost"]=True
  p.evaluate("window.__STEW_LOSE.restoreContext()");p.wait_for_function("n=>{const a=__nativeWorldProfile();return a.sourceCounters.recoveryCount>n&&a.authority.status==='ready'&&!a.authority.inputLocked&&!a.authority.blocked}",arg=old,timeout=90000)
  row["recovery"]=profile(p)["authority"];row["recoveryCount"]=profile(p)["sourceCounters"]["recoveryCount"];row["restoredSource"]=profile(p)["sourceCounters"]["kitchenStew"]
  serial=current(p)["serial"];p.mouse.click(*pos(p,309,247));p.wait_for_function("n=>window.__STEW_LATEST.state.stew.serial===n+1",arg=serial,timeout=12000);row["recoveredAction"]=current(p);shot(p,f"candidate-recovered-{red}")
  need(not err,"page error "+str(err));need(not p.evaluate("window.__NATIVE_ERROR??null"),"terminal error");row["pass"]=True
 finally:c.close()
try:
 with sync_playwright() as pw:
  b=pw.chromium.launch(headless=True,args=["--no-sandbox","--use-angle=swiftshader","--enable-unsafe-swiftshader"])
  for w,h in [(1280,720),(800,500)]:
   for index,arm in enumerate(["parent","candidate","candidate","parent"]):
    c=None;r={"viewport":[w,h,1],"arm":arm,"index":index,"pass":False};report["rows"].append(r)
    try:
     c,p,err=boot(b,arm,w,h);time.sleep(1.5);shot(p,f"{w}-{arm}-{index}-rest")
     for name,active in (("idle",False),("active",True)):
      m,samples=phase(p,active);r[name]=m;(out/f"{w}-{arm}-{index}-{name}-raw.json").write_text(json.dumps(samples));save()
     shot(p,f"{w}-{arm}-{index}-active");need(not err,"page errors "+str(err));r["pass"]=True
    except Exception as e:r["error"]=str(e);print(traceback.format_exc(),flush=True)
    finally:
     if c:c.close()
     print("BENCH",json.dumps(r),flush=True);save()
  for red in (False,True):
   r={"reduced":red,"pass":False};report["lifecycle"].append(r)
   try:lifecycle(b,red,r)
   except Exception as e:r["error"]=str(e);print(traceback.format_exc(),flush=True)
   finally:print("LIFECYCLE",json.dumps(r),flush=True);save()
  b.close()
finally:srv.shutdown();save()
report["pass"]=len(report["rows"])==8 and all(r["pass"] for r in report["rows"]) and len(report["lifecycle"])==2 and all(r["pass"] for r in report["lifecycle"]);save()
if not report["pass"]:raise SystemExit(1)
