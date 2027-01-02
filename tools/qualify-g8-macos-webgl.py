"""Hosted macOS browser WebGL2 and exact full61 stage interaction qualification.
No physical hardware FPS claim. This browser-controlled check is NOT tab lifecycle.
Separate actual native no-CDP harness covers lifecycle if OS permission exists.
"""
import functools,http.server,json,pathlib,sys,threading,traceback
from playwright.sync_api import sync_playwright
P=pathlib.Path
BASE="84336e8d06983dce2da38550f44fa1951ebb53d1"
TREE="dd4e1d96c033b7fd7a2c6a0584b1a3024f914ac8"
class Quiet(http.server.SimpleHTTPRequestHandler):
 def log_message(self,*a):pass
PROBE="""()=>{const c=document.createElement('canvas');c.width=c.height=2;const g=c.getContext('webgl2',{failIfMajorPerformanceCaveat:false});if(!g)return {available:false};const ext=g.getExtension('WEBGL_debug_renderer_info');g.clearColor(0.25,0.5,0.75,1);g.clear(g.COLOR_BUFFER_BIT);const px=new Uint8Array(4);g.readPixels(0,0,1,1,g.RGBA,g.UNSIGNED_BYTE,px);return {available:true,renderer:ext&&g.getParameter(ext.UNMASKED_RENDERER_WEBGL),vendor:ext&&g.getParameter(ext.UNMASKED_VENDOR_WEBGL),readback:Array.from(px),error:g.getError(),lost:g.isContextLost(),reduced:matchMedia('(prefers-reduced-motion: reduce)').matches};}"""
def need(ok,msg):
 if not ok:raise AssertionError(msg)
def main(root,out):
 out.mkdir();report={"scope":"hosted macOS browser-controlled assets and trusted interactions; no physical FPS or tab visibility claim","build":BASE,"tree":TREE,"probes":{},"behavior":[],"pass":False}
 def save():(out/"report.json").write_text(json.dumps(report,indent=2))
 srv=http.server.ThreadingHTTPServer(("127.0.0.1",0),functools.partial(Quiet,directory=str(root)));threading.Thread(target=srv.serve_forever,daemon=True).start()
 url=f"http://127.0.0.1:{srv.server_port}/patch/test/g7-coalesce.html?softwareCorrectness=1&profile=1"
 try:
  with sync_playwright() as pw:
   for label,args in [("default",[]),("swiftshader",["--use-angle=swiftshader","--enable-unsafe-swiftshader"])]:
    b=None
    try:
     b=pw.chromium.launch(headless=True,args=args);p=b.new_page();p.goto("about:blank");r=p.evaluate(PROBE)
     r["actualReadback"]=r.get("readback")==[64,128,191,255] and r.get("error")==0 and r.get("lost") is False
     report["probes"][label]=r
    except Exception as e:report["probes"][label]={"failure":str(e)}
    finally:
     if b:b.close()
    save()
   witness=report["probes"]["swiftshader"]
   need(witness.get("available") and witness.get("actualReadback") and "swiftshader" in str(witness.get("renderer")).lower(),"MAC_WEBGL_BLOCKER: exact stage requires actual SwiftShader WebGL2 readback")
   b=pw.chromium.launch(headless=True,args=["--use-angle=swiftshader","--enable-unsafe-swiftshader"])
   context=b.new_context(viewport={"width":1280,"height":800},device_scale_factor=1,reduced_motion="no-preference",accept_downloads=True)
   p=context.new_page();p.goto(url,wait_until="domcontentloaded")
   p.wait_for_function("window.__NATIVE_READY===true||window.__NATIVE_ERROR",timeout=90000)
   need(p.evaluate("window.__NATIVE_READY===true"),str(p.evaluate("window.__NATIVE_ERROR??null")))
   def prof():return p.evaluate("__nativeWorldProfile()")
   def world(xy):
    v=prof()["viewport"];sx,sy,ox,oy=v["projection"]
    return (ox+sx*xy[0])*v["cssWidth"]/v["backingWidth"],(oy+sy*xy[1])*v["cssHeight"]/v["backingHeight"]
   def action(name,xy,key="hitActions"):
    before=prof()["actions"][key];p.mouse.click(*world(xy))
    p.wait_for_function("(a)=>__nativeWorldProfile().actions[a.key]>a.before",arg={"key":key,"before":before},timeout=25000)
    report["behavior"].append({"name":name,"point":xy,"before":before,"after":prof()["actions"][key]});save()
   q=prof();need(q["sourceSeal"]["buildCommit"]==BASE and q["sourceSeal"]["buildTree"]==TREE and q["device"]["gpuWitness"]["correctnessOnly"] is True,"Exact stage source seal")
   report["boot"]=q["sourceSeal"];report["device"]=q["device"];save()
   for xy in [(550,475),(650,530),(740,590),(620,505)]:p.mouse.move(*world(xy))
   action("server-rack",(761,595))
   action("printer",(1013,625))
   p.mouse.click(*world((1013,625)));p.wait_for_function("()=>document.querySelector('#printer-status').hidden",timeout=25000)
   action("portal",(405.675,278.495),"portalOpeningActions")
   action("pond",(278.4,576.8))
   action("TV",(266,411));need(p.evaluate("localStorage.getItem('personalRealm.loungeTvPower')")=="off","TV flag")
   action("Wii",(260,471))
   box=p.locator("#daily-deep-dive .trigger").bounding_box();need(box,"Daily Dive host trigger")
   p.mouse.move(box["x"]+box["width"]/2,box["y"]+box["height"]/2)
   p.wait_for_function("()=>document.querySelector('#daily-deep-dive').shadowRoot.querySelector('dialog').open",timeout=30000)
   p.keyboard.press("Escape");p.wait_for_function("()=>!document.querySelector('#daily-deep-dive').shadowRoot.querySelector('dialog').open&&!__nativeWorldProfile().authority.inputLocked",timeout=30000)
   report["behavior"].append({"name":"Daily Dive","opened":True,"closed":True})
   action("beanbag",(321,466))
   q=prof();need(q["authority"]["status"]=="ready" and not p.evaluate("window.__NATIVE_ERROR??null"),"Final ready")
   (out/"profile.json").write_text(json.dumps(q,indent=2));p.screenshot(path=str(out/"browser.png"))
   with p.expect_download(timeout=30000) as d:p.get_by_role("button",name="Download native world performance profile JSON").click()
   d.value.save_as(out/"actual-download.json")
   context.close();b.close()
   report["pass"]=True
 except Exception as e:report["failure"]=str(e);report["trace"]=traceback.format_exc()
 finally:save();srv.shutdown();srv.server_close()
 print(json.dumps(report,indent=2));need(report["pass"],report.get("failure"))
if __name__=="__main__":main(P(sys.argv[1]),P(sys.argv[2]))
