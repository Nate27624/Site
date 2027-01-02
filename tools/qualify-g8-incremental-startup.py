"""Matched hosted startup: separate unhooked ready time and nominal allocation ledger; injected transaction failures."""
import functools,http.server,threading,json,pathlib,sys,time,statistics
from playwright.sync_api import sync_playwright
P=pathlib.Path;out=P(sys.argv[2]);out.mkdir()
class Handler(http.server.SimpleHTTPRequestHandler):
 protocol_version="HTTP/1.1"
 def log_message(self,*args):pass
server=http.server.ThreadingHTTPServer(("127.0.0.1",0),functools.partial(Handler,directory=str(P(sys.argv[1]).resolve())));threading.Thread(target=server.serve_forever,daemon=True).start()
url=f"http://127.0.0.1:{server.server_port}";rows=[]
with sync_playwright() as pw:
 b=pw.chromium.launch(channel="chrome",args=["--use-gl=angle","--use-angle=swiftshader","--enable-unsafe-swiftshader"])
 def boot(arm,dim,ledger):
  w,h,dpr=dim;p=b.new_page(viewport={"width":w,"height":h},device_scale_factor=dpr);errors=[]
  p.on("pageerror",lambda e:errors.append(str(e)))
  endpoint="memory.html?softwareCorrectness=1&profile=1" if ledger else "normal.html?softwareCorrectness=1&profile=0"
  t=time.perf_counter();p.goto(f"{url}/{arm}/test/{endpoint}",wait_until="domcontentloaded",timeout=120000)
  p.wait_for_function("window.__NATIVE_READY===true||window.__NATIVE_ERROR",timeout=120000)
  assert p.evaluate("window.__NATIVE_READY===true"),p.evaluate("window.__NATIVE_ERROR")
  dt=(time.perf_counter()-t)*1000;row={"arm":arm,"dim":dim,"readyMs":dt,"pageReadyMs":p.evaluate("performance.now()")}
  if ledger:
   q=p.evaluate("({ledger:window.__memoryLedger(),profile:window.__nativeWorldProfile()})")
   row["nominalPeak"]=q["ledger"]["peakBytes"];row["totals"]=q["ledger"]["totals"];r=q["profile"]["sourceCounters"]["assetRegistry"]
   assert q["profile"]["sourceSeal"]["buildCommit"]==("a243fa2a52652c7f24bb9e457c1e0076ef24b420" if arm=="patch" else "27640ac3cdb54f716be814176faacb468944d128")
   assert not q["ledger"]["unknown"] and r["retainedBitmaps"]==6
   if arm=="patch":assert r["bootRetirement"]["sources"]==12 and r["bootRetirement"]["pixels"]==10080055,r
   else:assert "bootRetirement" not in r
   row["registry"]=r;row["projection"]=q["profile"]["sourceCounters"]["privateBootProjection"]
  else:
   assert p.evaluate("typeof window.__memoryLedger==='undefined'&&typeof window.__nativeWorldProfile==='undefined'")
  assert not errors,errors;p.close();print("BOOT",json.dumps({k:v for k,v in row.items() if k!="registry"}),flush=True);return row
 for dim in [(1280,800,1),(1536,791,2.5),(430,740,1)]:
  for ledger in [False,True]:
   arms={"base":[],"patch":[]}
   for arm in ["base","patch","patch","base"]:arms[arm].append(boot(arm,dim,ledger))
   rows.append({"dim":dim,"ledger":ledger,"arms":arms});(out/"startup.json").write_text(json.dumps(rows,indent=2))
   if ledger:
    peak={k:statistics.median(v["nominalPeak"] for v in rr) for k,rr in arms.items()}
    assert peak["base"]-peak["patch"]>=15_000_000,peak
    assert arms["base"][0]["totals"]==arms["patch"][0]["totals"],arms
    print("PEAK",dim,peak,flush=True)
   else:
    ready={k:statistics.median(v["pageReadyMs"] for v in rr) for k,rr in arms.items()}
    assert ready["patch"]<=ready["base"]*1.15,ready
    print("UNHOOKED_READY",dim,ready,flush=True)
 # Inject failures after actual page0 allocation, before/at deferred page1.
 # Hooks run in test harness only; no product bypass or stale readiness.
 faultScript="""mode=>{const glp=WebGL2RenderingContext.prototype,create=glp.createTexture,tex=glp.texImage2D,sub=glp.texSubImage2D,hiddenGet=Object.getOwnPropertyDescriptor(Document.prototype,'hidden').get;let page0=false,flag=false;window.__fault={mode,triggered:false};Object.defineProperty(document,'hidden',{configurable:true,get(){return flag||hiddenGet.call(document);}});glp.createTexture=function(...a){if(mode==='allocation'&&page0&&!window.__fault.triggered){window.__fault.triggered=true;return null;}return Reflect.apply(create,this,a);};glp.texImage2D=function(...a){if(a.length>=9&&a[3]===3695&&a[4]===3340)page0=true;if(page0&&a.length>=9&&a[3]===1910&&a[4]===2846&&!window.__fault.triggered&&mode==='context'){window.__fault.triggered=true;this.getExtension('WEBGL_lose_context').loseContext();}return Reflect.apply(tex,this,a);};glp.texSubImage2D=function(...a){const r=Reflect.apply(sub,this,a);if(page0&&!window.__fault.triggered&&mode==='hidden'){window.__fault.triggered=true;flag=true;}return r;};}"""
 for mode in ["allocation","context","hidden"]:
  p=b.new_page(viewport={"width":1280,"height":800});p.add_init_script(script="("+faultScript+")("+json.dumps(mode)+");")
  p.goto(f"{url}/patch/test/memory.html?softwareCorrectness=1&profile=1",wait_until="domcontentloaded",timeout=120000)
  p.wait_for_function("window.__fault.triggered===true",timeout=120000)
  # In a hide path entry may stay gated rather than report terminal; never accept a frame.
  p.wait_for_timeout(750)
  fault=p.evaluate("({triggered:__fault.triggered,mode:__fault.mode,ready:window.__NATIVE_READY===true,error:window.__NATIVE_ERROR??null,ledger:window.__memoryLedger()})")
  assert fault["triggered"] and not fault["ready"],fault
  if mode!="hidden":assert fault["error"],fault
  assert not fault["ledger"]["totals"].get("texture",0),fault
  (out/f"fault-{mode}.json").write_text(json.dumps(fault,indent=2));print("FAULT",mode,fault["error"],fault["ledger"]["totals"],flush=True);p.close()
 b.close()
server.shutdown()
