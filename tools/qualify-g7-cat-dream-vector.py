"""Actual local GPU source proof and original user-facing cat behavior.
Predeclared perceptual gates: exact support, alpha overlap >= .65, opacity
ratio .75..1.25, centroid <=1.2px, local union premul mean absolute <=18.
Strict byte parity is NOT claimed. User accepts small pixel differences.
"""
import functools,http.server,json,pathlib,sys,threading,traceback
from playwright.sync_api import sync_playwright
P=pathlib.Path
class Quiet(http.server.SimpleHTTPRequestHandler):
 def log_message(self,*a):pass
def main(root,out):
 out.mkdir();report={"scope":"actual software local perceptual and trusted integrated cat behavior; not release or hardware FPS","visual":[],"behavior":[],"pass":False}
 def save():(out/"report.json").write_text(json.dumps(report,indent=2))
 server=http.server.ThreadingHTTPServer(("127.0.0.1",0),functools.partial(Quiet,directory=str(root)));threading.Thread(target=server.serve_forever,daemon=True).start()
 origin=f"http://127.0.0.1:{server.server_port}"
 def prof(p):return p.evaluate("__nativeWorldProfile()")
 def world(p,point):
  v=prof(p)["viewport"];sx,sy,ox,oy=v["projection"];return (ox+sx*point[0])*v["cssWidth"]/v["backingWidth"],(oy+sy*point[1])*v["cssHeight"]/v["backingHeight"]
 def screen(p,name):
  x,y=world(p,(423,333));r,b=world(p,(514,406));p.screenshot(path=str(out/(name+".png")),clip={"x":max(0,x),"y":max(0,y),"width":r-x,"height":b-y})
 try:
  with sync_playwright() as pw:
   b=pw.chromium.launch(headless=True,args=["--use-angle=swiftshader","--enable-unsafe-swiftshader"])
   p=b.new_page();p.goto(origin+"/test/dream-vector-proof.html");p.wait_for_function("typeof window.runDreamVectors==='function'",timeout=30000)
   rows=p.evaluate("runDreamVectors()");p.close()
   for r in rows:
    r["pass"]=r["outside"]==0 and r["alphaOverlap"]>=.65 and r["alphaRatio"] is not None and .75<=r["alphaRatio"]<=1.25 and r["centroidDistance"] is not None and r["centroidDistance"]<=1.2 and r["meanAbsolute"]<=18
   report["visual"]=rows;save();print(json.dumps({"visual":rows},indent=2),flush=True)
   for reduced in ("no-preference","reduce"):
    ctx=b.new_context(viewport={"width":1536,"height":791},device_scale_factor=2.5,reduced_motion=reduced);p=ctx.new_page();errors=[];p.on("pageerror",lambda e:errors.append(str(e)))
    try:
     p.goto(origin+"/test/g7-dream-actual.html?profile=1&softwareCorrectness=1",wait_until="domcontentloaded")
     p.wait_for_function("window.__NATIVE_READY===true||window.__NATIVE_ERROR",timeout=90000)
     assert p.evaluate("window.__NATIVE_READY===true"),p.evaluate("window.__NATIVE_ERROR??null")
     q=prof(p);assert q["sourceSeal"]["buildCommit"]=="43c220a180af9c4493fd4e71483ce2fe9cabbb50"
     assert q["sourceCounters"]["allocatedPixels"]==17777160 and "55 selected, original cat dreams" in q["sourceSeal"]["scope"]
     p.wait_for_function("()=>window.__dreamWitness?.commands.length>0",timeout=30000)
     before=p.evaluate("__dreamWitness");screen(p,"idle-"+reduced)
     if reduced=="no-preference":
      old=prof(p)["actions"]["hitActions"];p.mouse.click(*world(p,(458,380)))
      p.wait_for_function("(n)=>__nativeWorldProfile().actions.hitActions>n&&window.__dreamWitness?.state.petting===true",arg=old,timeout=45000)
      p.wait_for_function("()=>window.__dreamWitness?.commands.length>0",timeout=30000);after=p.evaluate("__dreamWitness");screen(p,"pet-"+reduced)
      assert after["state"]["petting"] and not after["state"]["still"]
      p.mouse.move(*world(p,(620,540)));p.wait_for_function("()=>window.__dreamWitness?.state.petting===false",timeout=45000);screen(p,"depart-"+reduced)
     else:
      after=before;assert after["state"]["still"] and len(after["commands"])==2
     assert not errors and not p.evaluate("window.__NATIVE_ERROR??null")
     report["behavior"].append({"reduced":reduced,"before":before,"after":after,"sourceAtlasPixels":q["sourceCounters"]["allocatedPixels"],"pass":True});save()
    finally:ctx.close()
   b.close()
  report["pass"]=len(report["visual"])==18 and all(r["pass"] for r in report["visual"]) and len(report["behavior"])==2 and all(r["pass"] for r in report["behavior"]);save();print(json.dumps(report,indent=2));assert report["pass"],"Predeclared local dream vector gate or integrated behavior failed"
 except BaseException as e:report["failure"]=str(e);report["trace"]=traceback.format_exc();save();raise
 finally:server.shutdown();server.server_close()
if __name__=="__main__":main(P(sys.argv[1]),P(sys.argv[2]))
