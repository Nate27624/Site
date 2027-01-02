"""Hosted correctness only. Same frozen idle frame + actual trusted click + original contextual glass witness."""
import functools,http.server,threading,json,pathlib,sys,time
from playwright.sync_api import sync_playwright
P=pathlib.Path
out=P(sys.argv[2]);out.mkdir(parents=True)
class Handler(http.server.SimpleHTTPRequestHandler):
 protocol_version='HTTP/1.1'
 def log_message(self,*args):pass
handler=functools.partial(Handler,directory=str(P(sys.argv[1]).resolve()))
class Server(http.server.ThreadingHTTPServer):request_queue_size=128
server=Server(("127.0.0.1",0),handler);threading.Thread(target=server.serve_forever,daemon=True).start()
url=f"http://127.0.0.1:{server.server_port}"
def new(b,arm,dim,reduced="no-preference",fixed=False):
 w,h,dpr=dim;p=b.new_page(viewport={"width":w,"height":h},device_scale_factor=dpr,reduced_motion=reduced)
 if fixed:p.add_init_script("window.__fixedGlassIdle=true;")
 errors=[];p.on("pageerror",lambda e:errors.append(str(e)));p.on("requestfailed",lambda r:print("REQUEST_FAILED",r.url,r.failure,flush=True))
 p.goto(f"{url}/{arm}/test/g8-glass-actual.html?softwareCorrectness=1&profile=1",timeout=120000)
 p.wait_for_function("window.__NATIVE_READY===true||!!window.__NATIVE_ERROR",timeout=120000)
 assert p.evaluate("window.__NATIVE_READY===true"),p.evaluate("window.__NATIVE_ERROR")
 p.wait_for_function("window.__glassFrame&&window.__glassRuntime",timeout=120000)
 return p,errors
def point(p,x,y):
 f=p.evaluate("window.__glassFrame");sx,sy,ox,oy=f["projection"];w,h=f["viewport"];cw,ch=f["css"];return ((ox+x*sx)*cw/w,(oy+y*sy)*ch/h)
def world_click(p,x,y):
 a,b=point(p,x,y);p.mouse.move(a,b);p.wait_for_timeout(80);p.mouse.click(a,b)
def wait_frame(p):
 p.wait_for_function("window.__glassFrame",timeout=30000)
def counters(p):return p.evaluate("()=>window.__glassRuntime().backend?.glassSource??window.__glassRuntime().backendSnapshot?.glassSource??null")
rows=[]
with sync_playwright() as pw:
 b=pw.chromium.launch(channel="chrome",args=["--use-gl=angle","--use-angle=swiftshader","--enable-unsafe-swiftshader"])
 for dim in [(1280,800,1),(1536,791,2.5),(430,932,3)]:
  receipts=[]
  for arm in ["base","patch"]:
   p,err=new(b,arm,dim,fixed=True);p.wait_for_function("window.__glassIdle&&!window.__glassIdle.pending",timeout=120000)
   rec=p.evaluate("window.__glassIdle");receipts.append(rec);assert not err,err;p.close()
  assert receipts[0]==receipts[1],("exact idle regression",dim,receipts)
  print("IDLE",dim,receipts[1],flush=True)
  # Current true trusted clicks and original authored hit exclusions.
  p,err=new(b,"patch",dim);p.evaluate("""async()=>{window.__glassReference=await createImageBitmap(await (await fetch('greenhouse-glass/foreground-color.png')).blob())}""")
  p.wait_for_function("window.__glassFrame.glass&&window.__glassFrame.glass.serial===0&&window.__glassBackend()",timeout=30000);initial=p.evaluate("window.__glassBackend().glassSource");assert initial["uploads"]==0 and initial["immutableUploads"]==1,initial
  # Actual click blocked by original pendants/reading chair/tomato. Glass
  # no-op on these points; other front routes retain their original authority.
  for x,y in [(1115.12,146.8),(1151.65,154.64),(1165.7,186.0),(1025.2,235.0)]:
   before=p.evaluate("window.__glassFrame.glass.serial");world_click(p,x,y);p.wait_for_timeout(100);assert p.evaluate("window.__glassFrame.glass.serial")==before,("false glass hit",dim,x,y)
  # Three distinct original trusted points; observe real action and
  # contextual source at a nontrivial age from shared actual clock.
  for i,(x,y) in enumerate([(1087.02,146.8),(1047.68,170.32),(1081.4,176.2)]):
   serial=p.evaluate("window.__glassFrame.glass.serial");p.evaluate("i=>{window.__glassProofReq={token:i,min:[.24,.50,.76][i],max:[.55,.85,1.15][i]};window.__glassProof=null;}",i)
   world_click(p,x,y);p.wait_for_function("n=>window.__glassFrame.glass.serial===n",arg=serial+1,timeout=30000)
   p.wait_for_function("i=>window.__glassProof?.token===i&&window.__glassProof.n>0",arg=i,timeout=30000)
   proof=p.evaluate("window.__glassProof");print("CONTEXT",dim,proof,flush=True)
   assert proof["changed"]>0 and proof["outside"]==0 and proof["mean"]<=1.5 and proof["p95"]<=6 and proof["glError"]==0 and not proof["lost"],proof
   p.wait_for_function("!window.__glassFrame.glass.active&&window.__glassFrame.glassCommands===0",timeout=30000)
   rows.append({"dim":dim,"point":[x,y],"proof":proof})
  # Inspect actual backend counters and full context recovery.
  snap=p.evaluate("window.__glassRuntime()");gpu=p.evaluate("window.__glassBackend().glassSource");cost=p.evaluate("window.__glassCosts??[]");assert gpu["uploads"]>0 and gpu["maxBytes"]<=16896 and gpu["immutableUploads"]==1 and gpu["samples"]>0,gpu;print("COUNTERS",json.dumps({"gpu":gpu,"prepareMs":cost}),flush=True);(out/f"snapshot-{dim[0]}.json").write_text(json.dumps({"runtime":snap,"gpu":gpu,"cost":cost}))
  p.evaluate("""()=>{const g=document.querySelector('canvas').getContext('webgl2');window.__glassLose=g.getExtension('WEBGL_lose_context');window.__glassLose.loseContext()}""")
  p.wait_for_function("document.querySelector('canvas').getContext('webgl2').isContextLost()",timeout=30000)
  p.evaluate("window.__glassLose.restoreContext()")
  p.wait_for_function("window.__glassRuntime().recoveryCount===1&&window.__glassRuntime().status==='ready'&&!document.querySelector('canvas').getContext('webgl2').isContextLost()",timeout=120000)
  serial=p.evaluate("window.__glassFrame.glass.serial");world_click(p,1087.02,146.8);p.wait_for_function("n=>window.__glassFrame.glass.serial===n",arg=serial+1,timeout=30000)
  assert not err,err;p.close()
  p,err=new(b,"patch",dim,reduced="reduce");world_click(p,1087.02,146.8);p.wait_for_timeout(500);assert p.evaluate("window.__glassFrame.glass.serial===0&&window.__glassFrame.glassCommands===0&&window.__glassFrame.reduced"),dim;p.close()
 b.close()
print("FINAL",json.dumps(rows),flush=True)
(out/"results.json").write_text(json.dumps(rows));server.shutdown()
