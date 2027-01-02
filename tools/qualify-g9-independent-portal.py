"""Exact final76 budget/profile source A/B; actual trusted portal passage in software Chromium."""
import functools,http.server,json,pathlib,sys,threading,traceback,math
from playwright.sync_api import sync_playwright
P=pathlib.Path
BASE="1e0d974057d9f6de0cf88d3236aaeadb8cff19fe"
CAND="7906be3f5bf07f394fe7525b568d51b862a7c9a5"
class Quiet(http.server.SimpleHTTPRequestHandler):
 protocol_version="HTTP/1.1"
 def log_message(self,*a):pass
def main(root,out):
 out.mkdir();report={"scope":"actual trusted browser software WebGL2; no physical FPS claim","idle":[],"passages":[],"reduced":[],"realClock":[],"pass":False}
 def save():
  (out/"report.json").write_text(json.dumps(report,indent=2));print("CHECKPOINT",json.dumps(report),flush=True)
 http.server.ThreadingHTTPServer.request_queue_size=128
 srv=http.server.ThreadingHTTPServer(("127.0.0.1",0),functools.partial(Quiet,directory=str(root)));threading.Thread(target=srv.serve_forever,daemon=True).start()
 origin=f"http://127.0.0.1:{srv.server_port}"
 def prof(p):return p.evaluate("__nativeWorldProfile()")
 def open_arm(b,arm,viewport,dpr,controlled=False,reduced=False,real=False):
  c=b.new_context(viewport=viewport,device_scale_factor=dpr,reduced_motion="reduce" if reduced else "no-preference");p=c.new_page();errors=[]
  p.on("requestfailed",lambda req:errors.append({"url":req.url,"failure":req.failure}));p.on("pageerror",lambda e:errors.append({"pageError":str(e)}))
  p.add_init_script(("window.__coalesceProofMode=true;" if controlled else ("window.__coalesceProofMode=false;window.__portalPerfMode=true;" if real else "window.__coalesceProofMode=false;window.__portalTestWall=10;"))+"""window.__trusted=[];document.addEventListener('click',e=>window.__trusted.push({trust:e.isTrusted,target:e.target.id,x:e.clientX,y:e.clientY}),true);localStorage.setItem("personalrealm.workshop-print.v1",JSON.stringify({index:0,start:1798849990000}));""")
  p.goto(f"{origin}/{arm}/test/g7-coalesce.html?profile=1&softwareCorrectness=1",wait_until="domcontentloaded")
  p.wait_for_function("window.__NATIVE_READY===true||window.__NATIVE_ERROR",timeout=90000)
  assert p.evaluate("window.__NATIVE_READY===true"),(arm,p.evaluate("window.__NATIVE_ERROR??null"),errors)
  q=prof(p);assert q["sourceSeal"]["buildCommit"]==(BASE if arm=="base" else CAND) and q["device"]["gpuWitness"]["correctnessOnly"];assert q["sourceSeal"]["buildTree"]==("5f1b0bc15a3c3c0b7fbe1e3a58ef8018a76d0257" if arm=="base" else "f4028b878d53c599bdfb0d4b95688f9b26604ef8")
  seal=q["sourceSeal"];assert seal["westIslePlateSHA256"]=="4a9e24d7e288032d15fedd862ce4dba73942bb1423e04a39fbedb8748f824129" and seal["observatoryRoofEndpointSHA256"]=="5c6b26cb08ceb2d69184d1fcb28e117d352eb8907d74ec30d93692d0426a8537" and seal["packedSkyRawSHA256"]=="f93164eb5ae3aafa61bd492afa0527fb92bf7f4fe57f895de54d64567a203ac2"
  return c,p,errors
 def world(p,point):
  v=prof(p)["viewport"];sx,sy,ox,oy=v["projection"]
  return (ox+sx*point[0])*v["cssWidth"]/v["backingWidth"],(oy+sy*point[1])*v["cssHeight"]/v["backingHeight"]
 def wait(p,expr,timeout=90000):
  p.wait_for_function(f"()=>({expr})||window.__NATIVE_ERROR",timeout=timeout);assert not p.evaluate("window.__NATIVE_ERROR??null"),p.evaluate("window.__NATIVE_ERROR??null")
 def phase(p,t,visual=False):
  p.evaluate("x=>{window.__portalTestWall=x.wall;window.__portalProofRequest=x.visual?x.wall:null}",{"wall":t,"visual":visual})
  wait(p,f"window.__passageWitness?.portal?.wall==={t}")
  if visual:wait(p,f"window.__portalContextProof?.wall==={t}")
  return p.evaluate("__passageWitness")
 def click(p,point):
  xy=world(p,point);p.mouse.move(*xy);p.wait_for_timeout(150);p.mouse.click(*xy)
 def flight_expected(age):
  x=age/3.4;lo=0;hi=1
  for i in range(48):
   u=(lo+hi)/2;v=1-u
   if 3*v*v*u*.42+3*v*u*u*.58+u*u*u<x:lo=u
   else:hi=u
  u=(lo+hi)/2;v=1-u;q=3*v*u*u+u*u*u
  fade=1-q/.24 if q<.24 else 0 if q<=.83 else (q-.83)/.17
  return (.06+.94*fade,fade,q/.24 if q<.24 else (1-q)/.76)
 try:
  with sync_playwright() as pw:
   b=pw.chromium.launch(headless=True,args=["--use-angle=swiftshader","--enable-unsafe-swiftshader"])
   for label,v,dpr in [("desktop",{"width":1280,"height":800},1),("compact",{"width":800,"height":600},1),("physical",{"width":1536,"height":791},2.5)]:
    c,p,errors=open_arm(b,"patch",v,dpr)
    row={"label":label,"phases":[],"pass":False};report["passages"].append(row)
    try:
     click(p,(405.675,278.495));wait(p,"window.__passageWitness?.portal?.passageStarts===1")
     wait(p,"window.__passageWitness?.portal?.threshold?.index>0&&__nativeWorldProfile().sourceCounters.privatePortalThreshold.samples>0");first=p.evaluate("__passageWitness");assert first["portal"]["activations"]==1 and first["portal"]["flight"] is not None,first
     assert first["player"]["avatarPresented"] and first["player"]["riders"]==1,first
     for age in [.2,.816,1.0,1.7,2.46,2.822,3.399]:
      visual=age>=.816
      q=phase(p,10+age,visual);f=q["portal"]["flight"];pose=q["portal"]["passage"];a,beta,travel=flight_expected(age)
      assert abs(f["scale"]-a)<1e-6 and abs(f["opacity"]-beta)<1e-6 and abs(f["age"]-age)<1e-8,(age,f,a,beta)
      assert q["player"]["riders"]==1 and q["player"]["avatarPresented"] and sum(x.get("key")=="playerCompact" for x in q["flightCommands"])==1,q
      assert q["portal"]["passageStarts"]==1
      result={"age":age,"flight":f,"pose":pose,"visiblePlayer":q["player"]["visiblePlayer"],"flightCommands":len(q["flightCommands"])}
      if visual:
       context=p.evaluate("__portalContextProof");result["context"]=context;row["phases"].append(result);save()
       assert context["outside"]==0 and context["changed"]>0 and context["mean"]<=3 and context["p95"]<=18 and context["glError"]==0 and not context["lost"],context
       p.screenshot(path=str(out/f"{label}-{age}.png"))
      else:row["phases"].append(result)
      if age==1.0:
       click(p,(405.675,278.495));wait(p,"window.__passageWitness?.portal?.activations===2")
       assert p.evaluate("__passageWitness.portal.passageStarts")==1
      if age==1.7:
       old=q["player"]["visiblePlayer"];p.mouse.move(*world(p,(650,520)))
       p.wait_for_function("old=>JSON.stringify(__passageWitness.player.visiblePlayer)!==JSON.stringify(old)||window.__NATIVE_ERROR",arg=old,timeout=30000)
       assert p.evaluate("__passageWitness.portal.passageStarts")==1 and p.evaluate("__passageWitness.player.avatarPresented")
     end=phase(p,13.401);assert end["portal"]["flight"] is None and end["portal"]["passage"] is None and not end["flightCommands"] and end["player"]["avatarPresented"] and end["player"]["riders"]==1,end
     resource=prof(p)["sourceCounters"]["privatePortalOpening"]["passage"];assert resource["residentPixels"]==0 and resource["maxCpuPixels"]<=20000 and resource["draws"]>0 and resource["samples"]>0,resource
     row.update({"resource":resource,"trusted":p.evaluate("__trusted"),"pass":True});assert len(row["trusted"])==2 and all(x["trust"] for x in row["trusted"]) and not errors,errors
     save()
    except BaseException:
     row.update({"errors":errors,"last":p.evaluate("window.__passageWitness??null"),"nativeError":p.evaluate("window.__NATIVE_ERROR??null"),"trusted":p.evaluate("window.__trusted??[]")});save();raise
    finally:c.close()
    c,p,errors=open_arm(b,"patch",v,dpr,reduced=True)
    try:
     click(p,(405.675,278.495));p.wait_for_timeout(500);q=p.evaluate("__passageWitness")
     assert q["portal"]["activations"]==0 and q["portal"]["passageStarts"]==0 and q["portal"]["passage"] is None and q["portal"]["flight"] is None and not q["flightCommands"] and q["portal"]["threshold"]["index"]==0 and prof(p)["sourceCounters"]["privatePortalThreshold"]["samples"]==0,q
     report["reduced"].append({"label":label,"trusted":p.evaluate("__trusted"),"pass":True});save();assert not errors,errors
    finally:c.close()
   # Real monotonic wall-clock trusted interaction. Measured CPU submission
   # proxy includes actual full scene; not scanout, no physical FPS claim.
   def stats(rows):
    if not rows:return None
    vals=sorted(x["ms"] for x in rows);gaps=sorted(b["at"]-a["at"] for a,b in zip(rows,rows[1:]))
    pct=lambda v,f:v[min(len(v)-1,int(len(v)*f))] if v else None
    return {"count":len(rows),"drawP50":pct(vals,.5),"drawP95":pct(vals,.95),"drawWorst":max(vals),"submitGapP95":pct(gaps,.95),"submitGapWorst":max(gaps) if gaps else None}
   for arm in ("patch",):
    c,p,errors=open_arm(b,arm,{"width":1280,"height":800},1,real=True)
    try:
     p.wait_for_timeout(1250)
     click(p,(405.675,278.495));wait(p,"window.__passageWitness?.portal?.activations===1")
     clicks=p.evaluate("__trusted");assert len(clicks)==1 and clicks[0]["trust"]
     p.wait_for_timeout(4600)
     p.set_viewport_size({"width":1000,"height":700});wait(p,"__nativeWorldProfile().viewport.cssWidth===1000&&!__nativeWorldProfile().authority.inputLocked");p.set_viewport_size({"width":1280,"height":800});wait(p,"__nativeWorldProfile().viewport.cssWidth===1280&&!__nativeWorldProfile().authority.inputLocked")
     wait(p,"window.__passageWitness?.portal?.threshold?.index===0&&!__nativeWorldProfile().sourceCounters.privatePortalThreshold.active")
     assert prof(p)["sourceCounters"]["privatePortalThreshold"]["samples"]>0
     rows=p.evaluate("__portalPerfRows");first=next(i for i,x in enumerate(rows) if x["activations"]==1);start=rows[first]["wall"]
     before=rows[:first];event=[x for x in rows[first:] if x["wall"]<start+3.4];after=[x for x in rows[first:] if x["wall"]>=start+3.4]
     active=[x for x in event if x["passage"]]
     assert before and event and after and not errors
     if arm in ("base","patch"):
      assert active and any(x["flight"] for x in event) and all(not x["flight"] and not x["passage"] for x in after)
      assert prof(p)["sourceCounters"]["privatePortalOpening"]["passage"]["residentPixels"]==0
     report["realClock"].append({"arm":arm,"before":stats(before),"event":stats(event),"active":stats(active),"after":stats(after),"ticks":len(rows)});save()
     (out/f"real-{arm}.json").write_text(json.dumps(rows))
    finally:c.close()
   b.close()
  report["pass"]=len(report["passages"])==3 and len(report["reduced"])==3 and all(x["pass"] for x in report["passages"]) and len(report["realClock"])==1
  save();print(json.dumps(report));assert report["pass"]
 except BaseException as e:
  report["failure"]=str(e);report["trace"]=traceback.format_exc();save();print(json.dumps(report));raise
 finally:srv.shutdown();srv.server_close()
if __name__=="__main__":main(P(sys.argv[1]),P(sys.argv[2]))
