"""Actual native full73 Wii trust, source-alpha footprint, CRT/game and saved TV choice."""
import functools,http.server,json,pathlib,sys,threading,traceback,hashlib,math
from playwright.sync_api import sync_playwright
from PIL import Image
P=pathlib.Path
BUILD="cb4e56c7bf644fc6bd96b082558b78c66900e2fb";TREE="154a9e01f50014671cecbfe47d2cde7beaf93c72"
class Quiet(http.server.SimpleHTTPRequestHandler):
 protocol_version="HTTP/1.1"
 def log_message(self,*a):pass
class Server(http.server.ThreadingHTTPServer):
 request_queue_size=128;daemon_threads=True
def main(root,out):
 out.mkdir();report={"scope":"actual hosted native software renderer; no physical FPS","cases":[],"pass":False}
 def save(): (out/"report.json").write_text(json.dumps(report,indent=2));print("CHECKPOINT",json.dumps(report),flush=True)
 s=Server(("127.0.0.1",0),functools.partial(Quiet,directory=str(root)));threading.Thread(target=s.serve_forever,daemon=True).start()
 origin=f"http://127.0.0.1:{s.server_port}/test/g8-wii-actual.html?profile=1&softwareCorrectness=1"
 m=json.loads((root/"oracle-world.json").read_text())["mediaMasks"]["lounge-wii-console"];assert m==json.loads((root/"test/gear-variant/world.json").read_text())["mediaMasks"]["lounge-wii-console"];raw=(root/"test/lounge-wii-console-hit.bin").read_bytes()
 assert m=={"size":[73,42],"box":[236,437,73,42],"sha256":"778f9d3160471c89a342d0a71273206d03e2fa6c2c2fba35be98fe30f3927af6"} and hashlib.sha256(raw).hexdigest()==m["sha256"] and len(raw)==73*42
 pts=[(x+236+.5,y+437+.5) for y in range(42) for x in range(73) if raw[y*73+x]]
 bounds=[min(q[0] for q in pts),min(q[1] for q in pts),max(q[0] for q in pts),max(q[1] for q in pts)]
 assert len(pts)>20 and bounds==[242.5,451.5,273.5,470.5],bounds
 near=lambda a:min(pts,key=lambda p:math.dist(p,a))
 def dist(p):return min(math.dist(p,q) for q in pts)
 # Actual alpha-derived center/edge anchors, exact original focus rectangle, and
 # user-visible edge affordance. No coordinate selected on candidate response.
 cases=[("user-center",(259,458),True),("raw-center",near((257.5,461.5)),True),("raw-left",near((242.5,461.5)),True),("raw-right",near((273.5,461.5)),True),("raw-bottom",near((254.5,470.5)),True),("expanded-below",(254,475),True),("outside",(228,475),False)]
 report["oracle"]={"mask":m,"support":bounds,"opaqueSamples":len(pts),"cases":[{"name":n,"point":q,"distanceToOpaqueCenter":dist(q),"wiiExpected":yes} for n,q,yes in cases]}
 assert all(dist(q)<=8 for _,q,yes in cases if yes) and dist(cases[-1][1])>8
 mask=Image.new("L",(73,42));mask.putdata([255 if k else 0 for k in raw]);mask.resize((438,252),Image.Resampling.NEAREST).save(out/"source-alpha-mask.png")
 def prof(p):return p.evaluate("__nativeWorldProfile()")
 def wait(p,expr,timeout=90000):p.wait_for_function("()=>("+expr+")||window.__NATIVE_ERROR",timeout=timeout);assert not p.evaluate("window.__NATIVE_ERROR??null"),p.evaluate("window.__NATIVE_ERROR??null")
 def frames(p,n):
  f=prof(p)["sourceCounters"]["frames"];p.wait_for_function("x=>__nativeWorldProfile().sourceCounters.frames>=x||window.__NATIVE_ERROR",arg=f+n,timeout=60000);assert not p.evaluate("window.__NATIVE_ERROR??null")
 def world(p,point):
  v=prof(p)["viewport"];sx,sy,ox,oy=v["projection"];return (ox+sx*point[0])*v["cssWidth"]/v["backingWidth"],(oy+sy*point[1])*v["cssHeight"]/v["backingHeight"]
 def click(p,point):
  p.mouse.move(*world(p,(650,520)));p.mouse.move(*world(p,point));p.wait_for_timeout(100);p.mouse.click(*world(p,point))
 def open_arm(browser,v,dpr):
  c=browser.new_context(viewport=v,device_scale_factor=dpr);p=c.new_page();errors=[]
  p.on("pageerror",lambda e:errors.append(str(e)));p.on("requestfailed",lambda r:errors.append({"url":r.url,"failure":r.failure}))
  p.add_init_script("""if(!sessionStorage.getItem("wiiAuditInit")){localStorage.setItem("personalRealm.loungeTvPower","off");sessionStorage.setItem("wiiAuditInit","1");}window.__trustedWii=[];document.addEventListener("click",e=>__trustedWii.push({trust:e.isTrusted,x:e.clientX,y:e.clientY,target:e.target.id}),true);""")
  p.goto(origin,wait_until="domcontentloaded");wait(p,"window.__NATIVE_READY===true&&!!window.__wiiWitness")
  q=prof(p);assert q["sourceSeal"]["buildCommit"]==BUILD and q["sourceSeal"]["buildTree"]==TREE and q["device"]["gpuWitness"]["correctnessOnly"];assert q["tabCohortError"] is None
  assert p.evaluate("__wiiWitness.power")== "off" and p.evaluate("__wiiWitness.wiiWake")==0
  return c,p,errors
 def capture(p,path,box=(196,375,380,505)):
  x,y=world(p,box[:2]);r,b=world(p,box[2:]);p.screenshot(path=str(path),clip={"x":max(0,x),"y":max(0,y),"width":r-x,"height":b-y})
 try:
  with sync_playwright() as pw:
   b=pw.chromium.launch(headless=True,args=["--use-angle=swiftshader","--enable-unsafe-swiftshader"])
   for label,v,dpr in [("native-css",{"width":1280,"height":800},1),("high-dpr",{"width":1536,"height":791},2.5)]:
    for name,point,expected in cases:
     c,p,errors=open_arm(b,v,dpr);row={"viewport":label,"case":name,"point":point,"expectedWii":expected};report["cases"].append(row)
     try:
      if name=="user-center":capture(p,out/f"{label}-original-footprint.png")
      click(p,point);frames(p,4)
      q=p.evaluate("__wiiWitness");dispatch=p.evaluate("window.__wiiDispatch??[]");trusted=p.evaluate("__trustedWii")
      row.update({"receipt":q,"dispatch":dispatch,"trusted":trusted,"errors":errors,"persistedPower":p.evaluate("localStorage.getItem('personalRealm.loungeTvPower')")});save()
      assert len(trusted)==1 and trusted[0]["trust"] and not errors
      if expected:
       assert q["wiiWake"]==1 and q["power"]=="on" and q["wii"] is not None and any(d["acted"] and d["id"]=="lounge-seats" and d["target"]=="wii" for d in dispatch),row
       assert row["persistedPower"]=="off","Wii wake must preserve explicit saved choice"
       if name=="user-center":
        wait(p,"__wiiWitness.wii?.playing===true&&__wiiWitness.screenRevision.startsWith('bowling:')",120000)
        timeline=p.evaluate("__wiiTimeline");phases={r["screenRevision"].split(":")[0] for r in timeline if r["screenRevision"]};pose={r["pose"]["phase"] for r in timeline if r["pose"]}
        assert {"approach","insert","boot","bowling"}.issubset(pose) and {"boot","bowling"}.issubset(phases),(pose,phases)
        assert any(r["props"] for r in timeline if r["pose"] and r["pose"]["phase"] in ("approach","insert")),timeline[:3]
        assert any(r["pose"] and r["pose"]["slide"]>0 for r in timeline) and p.evaluate("__wiiWitness.wii.playing"),"disc insertion and actual playing"
        capture(p,out/f"{label}-bowling.png");a=p.evaluate("__wiiWitness");old=prof(p)["sourceCounters"]["persistentScreens"]["crtPaints"];frames(p,5);assert prof(p)["sourceCounters"]["persistentScreens"]["crtPaints"]>old
        click(p,(266,410));wait(p,"__wiiWitness.power==='off'&&__wiiWitness.screenRevision.startsWith('off:')",30000)
        assert p.evaluate("localStorage.getItem('personalRealm.loungeTvPower')")=="off"
        before=p.evaluate("window.__wiiDispatch");assert any(d["acted"] and d["id"]=="media" and d["target"]=="tv-power" for d in before)
        capture(p,out/f"{label}-tv-off.png")
        p.reload(wait_until="domcontentloaded");wait(p,"window.__NATIVE_READY===true&&!!window.__wiiWitness")
        assert p.evaluate("__wiiWitness.power==='off'&&__wiiWitness.wiiWake===0&&localStorage.getItem('personalRealm.loungeTvPower')==='off'")
        row["sequence"]={"phases":sorted(phases),"posePhases":sorted(pose),"timelineFrames":len(timeline),"bowling":a,"togglePersistReload":True};save()
      else:assert q["wiiWake"]==0 and q["power"]=="off" and not any(d["acted"] and d["target"]=="wii" for d in dispatch),row
      row["pass"]=True;save()
     except BaseException as e:
      row["failure"]=str(e);row["errors"]=errors;save()
     finally:c.close()
   b.close()
  report["pass"]=len(report["cases"])==len(cases)*2 and all(r.get("pass") for r in report["cases"]);save();assert report["pass"]
 except BaseException as e:report["failure"]=str(e);report["trace"]=traceback.format_exc();save();raise
 finally:s.shutdown();s.server_close()
if __name__=="__main__":main(P(sys.argv[1]),P(sys.argv[2]))
