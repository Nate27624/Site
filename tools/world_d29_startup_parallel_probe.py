"""Actual Chromium software-equivalent startup probes. Timings are CPU/browser proxy, not physical GPU latency."""
import sys,pathlib,json,functools,http.server,threading,traceback,collections,statistics,math,time,io
from playwright.sync_api import sync_playwright
from PIL import Image,ImageChops
stage=pathlib.Path(sys.argv[1]).resolve();out=pathlib.Path(sys.argv[2]).resolve();out.mkdir(exist_ok=True)
server_requests=collections.Counter();lock=threading.Lock();fault_delay=False
class Handler(http.server.SimpleHTTPRequestHandler):
 def log_message(self,*a):pass
 def do_GET(self):
  path=self.path.split("?")[0]
  with lock:server_requests[path]+=1
  if fault_delay and (path.startswith("/assets/") or path.startswith("/test/")) and not path.endswith((".html",".js","world.json","manifest.json")):time.sleep(.15)
  try:return super().do_GET()
  except (BrokenPipeError,ConnectionAbortedError,ConnectionResetError):return
 def end_headers(self):self.send_header("Cache-Control","public, max-age=3600");super().end_headers()
server=http.server.ThreadingHTTPServer(("127.0.0.1",0),functools.partial(Handler,directory=str(stage)));threading.Thread(target=server.serve_forever,daemon=True).start()
root=f"http://127.0.0.1:{server.server_port}"
probe=root+"/test/startup-probe.html?profile=1";parallel=root+"/test/startup-parallel-probe.html?profile=1";normal=root+"/test/native-packed-sky-regression-normal.html?profile=1"
INIT="""(()=>{
performance.setResourceTimingBufferSize(4096);
const trace={fetches:[],decodes:[],hashes:[],gl:[],trusted:[],hookErrors:[]};const responseRows=new WeakMap();let live=true;
const now=()=>performance.now(),path=x=>{try{return new URL(typeof x==='string'?x:x instanceof Request?x.url:x.href,location.href).pathname}catch{return '?';}};
const notify=(row)=>{row.end=now();};
const oldFetch=window.fetch;window.fetch=function(...args){if(!live)return Reflect.apply(oldFetch,this,args);const row={path:path(args[0]),start:now()};trace.fetches.push(row);const result=Reflect.apply(oldFetch,this,args);return result.then(r=>{notify(row);row.status=r.status;responseRows.set(r,row);return r},e=>{notify(row);row.error=String(e);throw e});};
const oldBuffer=Response.prototype.arrayBuffer;Response.prototype.arrayBuffer=function(...args){const row=responseRows.get(this);if(!live||!row)return Reflect.apply(oldBuffer,this,args);row.bodyStart=now();return Reflect.apply(oldBuffer,this,args).then(b=>{row.bodyEnd=now();row.bytes=b.byteLength;return b},e=>{row.bodyEnd=now();row.bodyError=String(e);throw e});};
const oldBitmap=window.createImageBitmap;window.createImageBitmap=function(...args){if(!live)return Reflect.apply(oldBitmap,this,args);const row={start:now(),encodedBytes:args[0]?.size??null};trace.decodes.push(row);return Reflect.apply(oldBitmap,this,args).then(b=>{notify(row);row.width=b.width;row.height=b.height;return b},e=>{notify(row);row.error=String(e);throw e});};
try{const oldDigest=crypto.subtle.digest.bind(crypto.subtle);crypto.subtle.digest=function(...args){if(!live)return oldDigest(...args);const row={start:now(),bytes:args[1]?.byteLength??null};trace.hashes.push(row);return oldDigest(...args).then(r=>{notify(row);return r},e=>{notify(row);throw e});};}catch(e){trace.hookErrors.push("digest:"+e);}
const methods=["texImage2D","texStorage2D","texSubImage2D","compileShader","linkProgram","createTexture","createFramebuffer","bufferData","bufferSubData","drawArrays","drawArraysInstanced","getError"];
for(const name of methods)try{const proto=WebGL2RenderingContext.prototype,old=proto[name];if(typeof old!=="function")continue;proto[name]=function(...args){if(!live)return Reflect.apply(old,this,args);const row={name,start:now()};if(name==="texImage2D"||name==="texStorage2D")row.pixels=args.length>=5&&typeof args[3]==="number"&&typeof args[4]==="number"?args[3]*args[4]:null;if(name==="texSubImage2D")row.pixels=args.length>=9&&typeof args[4]==="number"&&typeof args[5]==="number"?args[4]*args[5]:(args.at(-1)?.width??0)*(args.at(-1)?.height??0);try{return Reflect.apply(old,this,args)}finally{notify(row);trace.gl.push(row);}};}catch(e){trace.hookErrors.push(name+":"+e);}
for(const type of ["pointermove","pointerdown","pointerup","click"])document.addEventListener(type,e=>{if(e.isTrusted&&trace.trusted.length<120)trace.trusted.push({type,eventTime:e.timeStamp,observedAt:now(),ready:window.__NATIVE_READY===true});},{capture:true,passive:true});
window.__d29Trace={finish:()=>{live=false;return trace;},read:()=>trace};
})();"""
report={"build":"d29cb2bd1bccc08e48d3c46f6fbc9430a9327e0b","tree":"910086c6b46a0e1f7dde5d67c84f2a870909a356","coldDefinition":"fresh isolated browser context; verified actual server GETs/resource transfer bytes, browser executable launch excluded","warmDefinition":"new page same browser context after closing cold page; shared HTTP cache not assumed without server/transfer proof","timingScope":"loopback Chrome Windows software-equivalent profile=1; CPU call completion/actual guarded input, not physical display or GPU elapsed or device RTT","cases":[]}
def save():(out/"report.json").write_text(json.dumps(report,indent=2,sort_keys=True))
def need(ok,msg):
 if not ok:raise AssertionError(msg)
def resources(p):
 return p.evaluate("""()=>performance.getEntriesByType('resource').map(e=>({path:new URL(e.name).pathname,type:e.initiatorType,transfer:e.transferSize,encoded:e.encodedBodySize,decoded:e.decodedBodySize,start:e.startTime,end:e.responseEnd,ttfb:e.responseStart-e.requestStart,duration:e.duration}))""")
def stat(v):
 return {"n":len(v),"sum":round(sum(v),2),"median":round(statistics.median(v),2) if v else 0,"max":round(max(v),2) if v else 0}
def spans(arr,start,end="end"):
 q=[r for r in arr if r.get(start) is not None and r.get(end) is not None]
 return {"count":len(q),"wall":round(max(r[end] for r in q)-min(r[start] for r in q),2) if q else 0,"duration":stat([r[end]-r[start] for r in q])}
def summarize(row):
 marks=row["startup"]["marks"];m={x["name"]:x["t"] for x in marks if x["detail"] is None or x["name"] in ("first-draw-end","guarded-host-open")}
 intervals={}
 for pair in [("entry-evaluated","native-ready-publication"),("preflight-start","preflight-end"),("identity-start","identity-end"),("entry-map-start","entry-map-end"),("entry-manifest-start","entry-manifest-end"),("assembly-start","assembly-end"),("runtime-construction-start","runtime-construction-end"),("runtime-start","registry-load-start"),("registry-load-start","registry-load-end"),("registry-load-end","backend-factory-start"),("backend-factory-start","backend-factory-end"),("ui-construction-start","ui-construction-end"),("ui-construction-end","first-draw-start"),("first-draw-start","first-draw-end"),("first-draw-end","guarded-host-open"),("guarded-host-open","native-ready-publication")]:
  if pair[0] in m and pair[1] in m:intervals[pair[0]+"→"+pair[1]]=round(m[pair[1]]-m[pair[0]],2)
 ready=m["native-ready-publication"];t=row["trace"];fetch=t["fetches"];dec=t["decodes"];hashes=t["hashes"];gl=[q for q in t["gl"] if q["start"]<ready]
 duplicate_paths={k:v for k,v in collections.Counter(r["path"] for r in fetch).items() if v>1}
 dup={k:[{f:r.get(f) for f in ("start","end","bodyStart","bodyEnd","bytes","status")} for r in fetch if r["path"]==k] for k in duplicate_paths}
 room_starts={x["detail"]:x["t"] for x in marks if x["name"]=="room-construction-start"};rooms={x["detail"]:round(x["t"]-room_starts[x["detail"]],2) for x in marks if x["name"]=="room-construction-end"}
 group={name:{"calls":len(rs),"cpuMs":stat([r["end"]-r["start"] for r in rs]),"nominalPixels":sum(r.get("pixels") or 0 for r in rs)} for name in set(r["name"] for r in gl) for rs in [[q for q in gl if q["name"]==name]]}
 resource=row["resources"];accepted=[i for i in row["startup"]["inputs"] if i["accepted"]];raw=row["trace"]["trusted"]
 return {"navigationToReadyMs":round(ready,2),"guardFloorMs":row["startup"]["profile"]["authority"]["finalFloor"],"firstAcceptedObservedMs":round(accepted[0]["handledAt"],2) if accepted else None,"firstAcceptedDelayAfterReadyMs":round(accepted[0]["handledAt"]-ready,2) if accepted else None,"firstAcceptedDispatchMs":round(accepted[0]["handledAt"]-accepted[0]["eventTime"],2) if accepted else None,"firstClickDispatchMs":next((round(i["handledAt"]-i["eventTime"],2) for i in accepted if i["type"]=="click"),None),"rawTrustedBeforeReady":sum(x["observedAt"]<ready for x in raw),"acceptedBeforeGuard":sum(x["handledAt"]<m["guarded-host-open"] for x in accepted),"intervalsMs":intervals,"roomsMs":rooms,"fetch":spans(fetch,"start"),"fetchBody":spans(fetch,"bodyStart","bodyEnd"),"uniqueFetchPaths":len(set(r["path"] for r in fetch)),"duplicates":dup,"decoded":spans(dec,"start"),"decodedPixels":sum((r.get("width") or 0)*(r.get("height") or 0) for r in dec),"hashes":spans(hashes,"start"),"hashedBytes":sum(r.get("bytes") or 0 for r in hashes),"GL":group,"resourceBytes":{"transfer":sum(r["transfer"] for r in resource),"encoded":sum(r["encoded"] for r in resource),"cache0Transfer":sum(r["transfer"]==0 and r["encoded"]>0 for r in resource)},"serverGets":sum(row["serverGets"].values())}
def css(viewport,p):
 w,h=viewport["width"],viewport["height"];unit=min((w-2*min(26,max(8,w*.012)))/1344,h/862);return ((w-1344*unit)/2+p[0]*unit,(h-756*unit)/2+p[1]*unit)
def one(ctx,viewport,dpr,label,repeat,mode,arm):
 row={"device":label,"viewport":viewport,"dpr":dpr,"repeat":repeat,"cache":mode,"arm":arm}
 p=ctx.new_page();p.bring_to_front();errors=[];foreign=[];p.on("pageerror",lambda e:errors.append(str(e)));p.on("request",lambda r:foreign.append(r.url) if r.url.startswith(("http:","https:")) and not r.url.startswith(root+"/") else None);p.add_init_script(INIT)
 with lock:before=server_requests.copy()
 try:
  p.goto(parallel if arm=="parallel4" else probe,wait_until="commit");attempt=0
  while attempt<300:
   q=p.evaluate("({ready:window.__NATIVE_READY===true,error:window.__NATIVE_ERROR??null})")
   if q["ready"] or q["error"]:break
   p.mouse.move(*css(viewport,[895+(attempt%2),632]));attempt+=1;p.wait_for_timeout(12)
  need(p.evaluate("window.__NATIVE_READY===true"),str(p.evaluate("window.__NATIVE_ERROR??null")))
  first=p.evaluate("__STARTUP.read()");readyProfile=first["profile"];need(readyProfile["authority"]["status"]=="ready" and readyProfile["authority"]["hostPhase"]=="open" and not readyProfile["authority"]["inputLocked"] and readyProfile["profiler"]["firstSubmissionAtMs"] is not None,"Actual original guarded first frame")
  b=readyProfile["sourceCounters"];need(b["uploads"]==55 and b["allocatedPixels"]==17777160 and b["pages"]==2 and b["nativePuppy"] and b["privatePortalOpening"],"Exact current G6 owner inventory")
  batch=b["assetRegistry"].get("startupFetchBatch");need((batch and batch["maxInFlight"]==batch["limit"]==4 and batch["orderedDecode"] and batch["verified"]==b["assetRegistry"]["verified"]) if arm=="parallel4" else batch is None,"Exact bounded verify-only lane")
  beforeActions=readyProfile["actions"]["hitActions"];p.mouse.move(*css(viewport,[895,632]));p.mouse.click(*css(viewport,[896,631]))
  p.wait_for_function("a=>window.__NATIVE_ERROR||__nativeWorldProfile().actions.hitActions===a+1",arg=beforeActions,timeout=30000)
  need(not p.evaluate("window.__NATIVE_ERROR??null"),str(p.evaluate("window.__NATIVE_ERROR??null")))
  row["startup"]=p.evaluate("__STARTUP.read()");row["readyProfile"]=readyProfile;row["trace"]=p.evaluate("__d29Trace.finish()");row["resources"]=resources(p)
  with lock:row["serverGets"]=dict(server_requests-before)
  row["summary"]=summarize(row);need(row["summary"]["acceptedBeforeGuard"]==0 and row["summary"]["firstAcceptedObservedMs"] is not None and not row["trace"]["hookErrors"],"Trusted input admitted only after actual guard; hooks installed")
  need(not errors and not foreign,"Zero foreign or page errors")
  if repeat==0:p.screenshot(path=str(out/(label+"-"+arm+"-"+mode+".png")))
  row["passed"]=True
 except Exception as e:row["passed"]=False;row["error"]=str(e);row["traceback"]=traceback.format_exc()
 finally:
  row["pageErrors"]=errors;row["foreign"]=foreign;report["cases"].append(row);save();p.close()
def fault(browser,kind):
 global fault_delay
 ctx=browser.new_context(viewport={"width":1000,"height":700});p=ctx.new_page();p.bring_to_front();p.add_init_script(INIT)
 path="assets/layered/sky.webp" if kind=="tamper" else "test/player-compact.webp"
 orig=(stage/path).read_bytes();bad=bytes([orig[0]^1])+orig[1:]
 def route(r):r.fulfill(status=200 if kind=="tamper" else 404,body=bad if kind=="tamper" else b"missing",content_type="application/octet-stream")
 p.route("**/"+path,route);fault_delay=True
 try:
  p.goto(parallel,wait_until="domcontentloaded");p.wait_for_function("window.__NATIVE_ERROR||window.__NATIVE_READY",timeout=90000)
  x=p.evaluate("({ready:window.__NATIVE_READY,error:window.__NATIVE_ERROR,trace:__d29Trace.read()})");count=len(x["trace"]["fetches"]);p.wait_for_timeout(300);x["trace"]=p.evaluate("__d29Trace.finish()")
  reason="Wrong asset hash" if kind=="tamper" else "Asset HTTP 404"
  need(not x["ready"] and reason in x["error"] and not x["trace"]["decodes"] and not any(r["name"] in ("texImage2D","texStorage2D","texSubImage2D") for r in x["trace"]["gl"]) and len(x["trace"]["fetches"])==count,"Actual verify failure aborts and no decode/texture/extra fetch")
  x["abortedFetches"]=sum("abort" in (r.get("error","")+r.get("bodyError","")).lower() for r in x["trace"]["fetches"]);need(x["abortedFetches"]>=1,"Actual outstanding compressed fetch aborted")
  return x
 finally:fault_delay=False;ctx.close()
def parity(browser,name,viewport,dpr):
 captures=[];after=[]
 for arm,url in (("serial",probe),("parallel4",parallel)):
  ctx=browser.new_context(viewport=viewport,device_scale_factor=dpr,reduced_motion="reduce");p=ctx.new_page();p.bring_to_front();p.add_init_script(INIT+";Date.now=()=>1800000000000;Math.random=()=>.41;")
  try:
   p.goto(url,wait_until="domcontentloaded");p.wait_for_function("window.__NATIVE_READY||window.__NATIVE_ERROR",timeout=90000);need(p.evaluate("window.__NATIVE_READY===true"),str(p.evaluate("window.__NATIVE_ERROR??null")))
   x=p.evaluate("__STARTUP.read()");need(x["profile"]["authority"]["hostPhase"]=="open","Actual guarded reduced frame")
   data=p.screenshot(path=str(out/(name+"-"+arm+"-parity-ready.png")));captures.append(Image.open(io.BytesIO(data)).convert("RGBA"))
   count=x["profile"]["actions"]["hitActions"];p.mouse.move(*css(viewport,[895,632]));p.mouse.click(*css(viewport,[896,631]));p.wait_for_function("a=>window.__NATIVE_ERROR||__nativeWorldProfile().actions.hitActions===a+1",arg=count,timeout=30000)
   need(not p.evaluate("window.__NATIVE_ERROR??null"),str(p.evaluate("window.__NATIVE_ERROR??null")));p.wait_for_timeout(120)
   data=p.screenshot(path=str(out/(name+"-"+arm+"-parity-click.png")));after.append(Image.open(io.BytesIO(data)).convert("RGBA"))
  finally:ctx.close()
 def measure(a,b):
  d=ImageChops.difference(a,b);return {"peak":max(x[1] for x in d.getextrema()),"changed":sum(any(x) for x in d.getdata())}
 first=measure(*captures);clicked=measure(*after);return {"guardedReady":first,"trustedClick":clicked,"exact":first["peak"]==clicked["peak"]==0}
try:
 with sync_playwright() as pw:
  browser=pw.chromium.launch(headless=False,args=["--use-angle=swiftshader","--enable-unsafe-swiftshader","--no-first-run"])
  ctx=browser.new_context(viewport={"width":1000,"height":700});p=ctx.new_page();p.bring_to_front();p.add_init_script(INIT);p.goto(normal,wait_until="domcontentloaded");p.wait_for_function("window.__NATIVE_ERROR||window.__NATIVE_READY",timeout=90000)
  r=p.evaluate("({ready:window.__NATIVE_READY,error:window.__NATIVE_ERROR,trace:__d29Trace.finish()})");report["hardwareHold"]=r
  need(not r["ready"] and "HOLD" in r["error"] and not r["trace"]["fetches"] and not r["trace"]["decodes"] and not any(x["name"] in ("texImage2D","texStorage2D","texSubImage2D") for x in r["trace"]["gl"]),"Exact normal fail-closed before asset or GPU write")
  ctx.close();save();report["faults"]={kind:fault(browser,kind) for kind in ("tamper","missing")};save()
  report["parity"]={name:parity(browser,name,v,dpr) for name,v,dpr in (("desktop",{"width":1000,"height":700},1),("compact",{"width":390,"height":844},2))};save()
  for label,v,dpr in [("desktop",{"width":1000,"height":700},1),("windows-user-like",{"width":1920,"height":989},2),("compact",{"width":390,"height":844},2)]:
   for rep in range(3):
    for arm in (("serial","parallel4") if rep%2==0 else ("parallel4","serial")):
     ctx=browser.new_context(viewport=v,device_scale_factor=dpr)
     one(ctx,v,dpr,label,rep,"cold",arm)
     one(ctx,v,dpr,label,rep,"warm",arm)
     ctx.close()
  browser.close()
finally:
 server.shutdown();server.server_close()
 profile={}
 for name in ("desktop","windows-user-like","compact"):
  profile[name]={}
  for mode in ("cold","warm"):
   profile[name][mode]={}
   for arm in ("serial","parallel4"):
    a=[r["summary"] for r in report["cases"] if r["device"]==name and r["cache"]==mode and r["arm"]==arm and r.get("passed")]
    if not a:continue
    def med(key):return round(statistics.median([x[key] for x in a]),2)
    profile[name][mode][arm]={"n":len(a),"navigationReadyMs":med("navigationToReadyMs"),"firstAcceptedAfterReadyMs":med("firstAcceptedDelayAfterReadyMs"),"firstAcceptedDispatchMs":med("firstAcceptedDispatchMs"),"fetchWallMs":round(statistics.median(x["fetch"]["wall"] for x in a),2),"decodeWallMs":round(statistics.median(x["decoded"]["wall"] for x in a),2),"serverGets":med("serverGets"),"phases":{k:round(statistics.median(x["intervalsMs"][k] for x in a),2) for k in a[0]["intervalsMs"]},"glTextureTransferMs":round(statistics.median(sum(x["GL"].get(k,{}).get("cpuMs",{}).get("sum",0) for k in ("texImage2D","texSubImage2D","texStorage2D")) for x in a),2)}
   z=profile[name][mode]
   if len(z)==2:z["savingMs"]=round(z["serial"]["navigationReadyMs"]-z["parallel4"]["navigationReadyMs"],2);z["savingPct"]=round(100*z["savingMs"]/z["serial"]["navigationReadyMs"],2)
 def inventory(row):return sorted((x["path"],x.get("bytes"),x.get("status")) for x in row["trace"]["fetches"])
 def decodes(row):return [(x.get("encodedBytes"),x.get("width"),x.get("height")) for x in row["trace"]["decodes"]]
 paired={}
 for r in report["cases"]:
  if not r.get("passed"):continue
  k=(r["device"],r["cache"],r["repeat"]);paired.setdefault(k,{})[r["arm"]]=r
 mismatches=[]
 for k,v in paired.items():
  if len(v)!=2:continue
  a,b=v["serial"],v["parallel4"];x,y=a["readyProfile"]["sourceCounters"],b["readyProfile"]["sourceCounters"]
  if inventory(a)!=inventory(b) or decodes(a)!=decodes(b) or x["assetRegistry"]["verified"]!=y["assetRegistry"]["verified"] or x["uploads"]!=y["uploads"]:mismatches.append(str(k))
 report["aggregate"]=profile;report["inventoryMismatches"]=mismatches;save()
 print(json.dumps({"aggregate":profile,"faults":{k:{"error":v["error"],"abortedFetches":v["abortedFetches"]} for k,v in report.get("faults",{}).items()},"parity":report.get("parity"),"inventoryMismatches":mismatches,"errors":[{k:r.get(k) for k in ("device","cache","repeat","arm","error")} for r in report["cases"] if not r.get("passed")]}))
if len(report["cases"])!=36 or not all(r.get("passed") for r in report["cases"]) or mismatches or len(report.get("parity",{}))!=2 or not all(x["exact"] for x in report.get("parity",{}).values()):raise SystemExit(1)
