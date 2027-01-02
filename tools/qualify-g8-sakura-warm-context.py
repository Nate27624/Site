"""Actual graphics-context recovery exact immutable Sakura body lease."""
import pathlib,functools,http.server,threading,json,sys
from playwright.sync_api import sync_playwright
P=pathlib.Path;root=P(sys.argv[1]).resolve();out=P(sys.argv[2]);out.mkdir()
class Quiet(http.server.SimpleHTTPRequestHandler):
 protocol_version="HTTP/1.1"
 def log_message(self,*a):pass
http.server.ThreadingHTTPServer.request_queue_size=128
server=http.server.ThreadingHTTPServer(("127.0.0.1",0),functools.partial(Quiet,directory=str(root)));threading.Thread(target=server.serve_forever,daemon=True).start()
origin=f"http://127.0.0.1:{server.server_port}/patch/test/g7-coalesce.html?profile=1&softwareCorrectness=1"
try:
 with sync_playwright() as pw:
  b=pw.chromium.launch(headless=True,args=["--use-angle=swiftshader","--enable-unsafe-swiftshader"])
  p=b.new_page(viewport={"width":1280,"height":800});errors=[];p.on("pageerror",lambda e:errors.append(str(e)));p.goto(origin)
  p.wait_for_function("window.__NATIVE_READY===true||window.__NATIVE_ERROR",timeout=120000);assert not p.evaluate("window.__NATIVE_ERROR??null")
  prof=lambda:p.evaluate("__nativeWorldProfile()")
  a=prof();assert a["sourceSeal"]["buildCommit"]=="27640ac3cdb54f716be814176faacb468944d128"
  def body(row):return row["sourceCounters"]["sakuraRaster"]["sakura-body"]
  assert body(a)["uploads"]==1 and body(a)["allocatedPixels"]==73499 and body(a)["samples"]>0
  def extra(row):
   c=row["sourceCounters"];roof=c["observatoryRoofMotion"];west=c["westIsleRaster"];binary=c["assetRegistry"]["binaryTransport"];glass=c["glassSource"];dec=c["assetRegistry"]["parallelDecode"];assert dec["limit"]==3 and dec["maxInFlight"]==3 and dec["completed"]==dec["orderedAdoptions"] and dec["prepareLivePixels"]==0;assert binary["reads"]==4 and binary["rawBytes"]==1007116 and binary["encodedBytes"]==58843;assert glass["resident"] and glass["immutableUploads"]==2 and glass["uploads"]==0 and glass["bytes"]==0;assert roof["uploads"]==1 and roof["samples"]==roof["marks"] and roof["samples"]>0 and roof["allocatedPixels"]==853*858;assert west["west-isle-body"]["uploads"]==1 and west["west-isle-body"]["allocatedPixels"]==92748 and west["west-isle-flow"]["allocatedPixels"]==17*125
  extra(a)
  old=a["sourceCounters"]["recoveryCount"]
  p.evaluate("""()=>{const c=document.querySelector('canvas'),g=c.getContext('webgl2'),e=g.getExtension('WEBGL_lose_context');if(!e)throw Error('missing actual context loss extension');window.__lost=false;window.__restored=false;c.addEventListener('webglcontextlost',()=>{window.__lost=true;setTimeout(()=>e.restoreContext(),350)},{once:true});c.addEventListener('webglcontextrestored',()=>window.__restored=true,{once:true});e.loseContext();}""")
  p.wait_for_function("window.__lost===true&&window.__restored===true",timeout=60000)
  p.wait_for_function("n=>{try{const p=__nativeWorldProfile();return p.sourceCounters.recoveryCount>n&&p.authority.status==='ready'&&!p.authority.blocked&&!p.authority.inputLocked}catch{return false}}",arg=old,timeout=120000)
  z=prof();assert z["sourceCounters"]["recoveryCount"]==old+1 and body(z)["uploads"]==1 and body(z)["allocatedPixels"]==73499 and body(z)["samples"]>0
  extra(z)
  before=z["sourceCounters"]["frames"];p.mouse.move(650,570);p.wait_for_function("n=>__nativeWorldProfile().sourceCounters.frames>n",arg=before,timeout=60000)
  final=prof();assert body(final)["uploads"]==1 and body(final)["samples"]>=body(z)["samples"]
  extra(final)
  assert not errors
  (out/"result.json").write_text(json.dumps({"passed":True,"before":body(a),"after":body(z),"final":body(final),"recovery":z["sourceCounters"]["recoveryCount"],"errors":errors},indent=2));print("Actual context loss/restoration exact original body once per generation, accepted next draw")
  b.close()
finally:server.shutdown();server.server_close()
