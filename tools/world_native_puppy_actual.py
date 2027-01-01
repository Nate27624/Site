"""Actual trusted puppy interaction, R8 and visible native draw. Software correctness only."""
import sys, pathlib, json, base64, functools, http.server, threading, traceback, time
from playwright.sync_api import sync_playwright
stage=pathlib.Path(sys.argv[1]).resolve();out=pathlib.Path(sys.argv[2]).resolve();out.mkdir(exist_ok=True)
report={"scope":"actual packed native54 puppy candidate","strictLocal":False,"releaseQualified":False,"physicalDeviceVerified":False,"fullWorld":False,"performanceMeasured":False,"cases":{}}
class Handler(http.server.SimpleHTTPRequestHandler):
 def log_message(self,*args):pass
server=http.server.ThreadingHTTPServer(("127.0.0.1",0),functools.partial(Handler,directory=str(stage)));threading.Thread(target=server.serve_forever,daemon=True).start()
url=f"http://127.0.0.1:{server.server_port}/test/native-packed-puppy-actual.html?softwareCorrectness=1"
def save(): (out/"report.json").write_text(json.dumps(report,indent=2,sort_keys=True))
def need(ok,msg):
 if not ok:raise AssertionError(msg)
def evidence(page): return page.evaluate("__PUPPY.evidence()")
def css(v,q):return (v["left"]+q[0]*v["unit"],v["top"]+q[1]*v["unit"])
def extract_capture(page,label):
 c=page.evaluate("window.__puppyCapture")
 png=c.pop("png");(out/(label+"-raw.png")).write_bytes(base64.b64decode(png.split(",",1)[1]))
 pose=c["sourceFrame"]["slots"]["effect:lab-puppy"]["commands"][0]["state"]["pose"]
 # Independent literal original painter on its exact source canvas.
 original=page.evaluate("""async p=>{
  const im=await createImageBitmap(await(await fetch('/test/puppy.png')).blob(),{premultiplyAlpha:'premultiply',colorSpaceConversion:'default'});
  const target=new OffscreenCanvas(64,48),g=target.getContext('2d',{alpha:true,willReadFrequently:true});
  function oval(x,y,w,h,color){g.beginPath();g.ellipse(x,y,w,h,0,0,Math.PI*2);g.fillStyle=color;g.fill();}
  g.save();g.globalAlpha=1-.42*p.hop;oval(32,38.5,24+p.hop*1.1,4.1+.6*p.hop,'#54322d52');g.globalAlpha=(1-p.hop)**3;
  for(const [x,y,w] of [[9.7,41.8,4.6],[27,46.2,5.3],[41.1,34.8,3.6],[55.3,39.4,3.9]])oval(x,y,w+.7*p.land,1.25+.25*p.land,'#41273178');
  g.restore();g.translate(32,p.dy);g.rotate(p.rotation);g.scale(p.sx,p.sy);g.translate(-32,-45);g.drawImage(im,0,0,64,48.75);im.close();
  return Array.from(g.getImageData(0,0,64,48).data);
 }""",pose)
 gpu=c.pop("local");depth=c.pop("readAlpha");writes=c.pop("latestAlpha")
 (out/(label+"-source.rgba")).write_bytes(bytes(original));(out/(label+"-gpu-premul.rgba")).write_bytes(bytes(gpu))
 a=[original[i+3] for i in range(0,len(original),4)]
 peak=max(abs((round(original[i]*original[i-i%4+3]/255) if i%4!=3 else original[i])-gpu[i]) for i in range(len(gpu)))
 alpha_peak=max(abs(a[i]-gpu[i*4+3]) for i in range(len(a)))
 c["local"]={"peak":peak,"alphaPeak":alpha_peak,"opaque":sum(x==255 for x in a)}
 if depth is not None:
  c["depth"]={"readbackPeak":max(abs(x-y) for x,y in zip(depth,a)),"stagedPeak":max(abs(x-y) for x,y in zip(writes,a))}
  (out/(label+"-depth.bin")).write_bytes(bytes(depth))
 page.screenshot(path=str(out/(label+"-compositor.png")))
 return c
def arm_capture(page):
 page.evaluate("()=>{window.__puppyCapture=__PUPPY.capture().catch(e=>({error:String(e)}));return true;}")
try:
 with sync_playwright() as pw:
  b=pw.chromium.launch(headless=False,args=["--use-angle=swiftshader","--enable-unsafe-swiftshader","--no-first-run"])
  for name,viewport,dpr,reduced in [("desktop",{"width":960,"height":640},1,False),("compact-reduced",{"width":390,"height":844},2,True)]:
   case={};report["cases"][name]=case
   ctx=b.new_context(viewport=viewport,device_scale_factor=dpr,reduced_motion="reduce" if reduced else "no-preference")
   page=ctx.new_page();page.bring_to_front()
   errors=[];foreign=[];page.on("pageerror",lambda e:errors.append(str(e)));page.on("request",lambda r:foreign.append(r.url) if r.url.startswith(("http:","https:")) and not r.url.startswith(url.split("/test/")[0]+"/") else None)
   page.add_init_script("""window.__trusted=[];for(const type of ['pointerdown','pointerup','click','visibilitychange','webglcontextlost','webglcontextrestored'])document.addEventListener(type,e=>{window.__trusted.push({type,trust:e.isTrusted,hidden:document.hidden})},{capture:true,passive:true});""")
   try:
    page.goto(url,wait_until="domcontentloaded")
    page.wait_for_function("window.__NATIVE_READY||window.__NATIVE_ERROR",timeout=90000)
    need(page.evaluate("window.__NATIVE_READY===true"),str(page.evaluate("window.__NATIVE_ERROR??null")))
    init=evidence(page);case["initial"]={k:init[k] for k in ("sourceState","rgbaWrites","r8Writes","view","witness","backend")}
    need(init["backend"]["pages"]==2 and init["backend"]["allocatedPixels"]==17777160 and init["backend"]["uploads"]==55 and init["backend"]["nativePuppy"]["uploads"]>=1 and init["runtime"]["viewAuthority"]["inputLocked"] is False,"Shared exact packed55/guard")
    v=init["view"];point=[895,632]
    page.mouse.move(*css(v,point))
    page.wait_for_function("window.__NATIVE_ERROR||(__PUPPY.evidence().lastGroup?.flags?.labPuppy&&__PUPPY.evidence().backend.depth.puppyDepthGroups>0)",timeout=20000)
    need(not page.evaluate("window.__NATIVE_ERROR??null"),str(page.evaluate("window.__NATIVE_ERROR??null")))
    arm_capture(page);page.mouse.move(*css(v,[896,631]))
    c=extract_capture(page,name+"-overlap");case["overlap"]=c;save()
    need(c["local"]["peak"]<=1 and c["local"]["alphaPeak"]==0 and c["local"]["opaque"]>0,"Original raster bytes")
    need(c["depth"]["readbackPeak"]==0 and c["depth"]["stagedPeak"]==0 and c["group"]["flags"]["labPuppy"],"Actual R8 source and group")
    before=evidence(page);serial=before["sourceState"]["source"]["serial"];actions=before["runtime"]["hitActions"]
    page.mouse.click(*css(v,[896,631]))
    page.wait_for_function("(a)=>window.__NATIVE_ERROR||__PUPPY.evidence().runtime.hitActions===a+1",arg=actions,timeout=20000)
    need(not page.evaluate("window.__NATIVE_ERROR??null"),str(page.evaluate("window.__NATIVE_ERROR??null")))
    if not reduced:
     page.wait_for_function("(s)=>__PUPPY.evidence().sourceState.source.serial===s+1&&__PUPPY.evidence().sourceState.source.pose.hop>.04",arg=serial,timeout=20000)
    arm_capture(page);page.mouse.move(*css(v,[897,630]))
    c=extract_capture(page,name+"-clicked");case["clicked"]=c;save()
    need(c["local"]["peak"]<=1 and c["local"]["alphaPeak"]==0 and c["depth"]["readbackPeak"]==c["depth"]["stagedPeak"]==0,"Actual click-phase original transfer")
    after=evidence(page);need(after["sourceState"]["source"]["serial"]==serial+(0 if reduced else 1),"Original reduced/interactive serial")
    if not reduced:
     page.wait_for_function("__PUPPY.evidence().sourceState.source.pose.age>=.92",timeout=25000)
     page.mouse.move(*css(v,[930,690]));page.wait_for_timeout(200)
     # Actual context-loss event only, preserving the same authoritative room.
     before=evidence(page)
     page.evaluate("()=>{const g=document.querySelector('canvas').getContext('webgl2');window.__lose=g.getExtension('WEBGL_lose_context');window.__lose.loseContext();}")
     page.wait_for_function("__PUPPY.evidence().runtime.status==='context-lost'||window.__NATIVE_ERROR",timeout=10000)
     # Restore the actual lost context, not a synthetic event.
     page.evaluate("window.__lose.restoreContext()")
     page.wait_for_function("(r)=>window.__NATIVE_ERROR||(__PUPPY.evidence().runtime.recoveryCount>r&&__PUPPY.evidence().runtime.status==='ready')",arg=before["runtime"]["recoveryCount"],timeout=90000)
     need(not page.evaluate("window.__NATIVE_ERROR??null"),str(page.evaluate("window.__NATIVE_ERROR??null")))
     recovered=evidence(page);case["recovered"]={k:recovered[k] for k in ("sourceState","backend","runtime")}
     need(recovered["sourceState"]["source"]["serial"]==serial+1 and recovered["runtime"]["viewAuthority"]["inputLocked"] is False,"Original room identity and rebind")
    trusted=page.evaluate("window.__trusted");case["trusted"]=trusted
    need(any(e["type"]=="pointerdown" and e["trust"] for e in trusted) and any(e["type"]=="click" and e["trust"] for e in trusted),"actual trusted pointer")
    need(not errors and not foreign,"page errors or foreign requests")
    case["passed"]=True
   except Exception as e:case["passed"]=False;case["error"]=str(e);case["traceback"]=traceback.format_exc()
   finally:
    case["pageErrors"]=errors;case["foreign"]=foreign;save();ctx.close()
  b.close()
finally:
 server.shutdown();server.server_close()
 report["strictLocal"]=len(report["cases"])==2 and all(v.get("passed") for v in report["cases"].values());save()
 print(json.dumps({k:{"passed":v.get("passed"),"error":v.get("error"),"overlap":v.get("overlap",{}).get("local"),"depth":v.get("overlap",{}).get("depth")} for k,v in report["cases"].items()}))
if not report["strictLocal"]:raise SystemExit(1)
