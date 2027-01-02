"""Hosted full-scene original portal threshold proof; exact source active/contextual/idle."""
import functools,http.server,json,pathlib,sys,threading,traceback
from playwright.sync_api import sync_playwright
P=pathlib.Path
BASE="27640ac3cdb54f716be814176faacb468944d128"
# Candidate must equal workflow checkout and explicit build seal.
CAND=sys.argv[3]
class Quiet(http.server.SimpleHTTPRequestHandler):
 def log_message(self,*a):pass
def main(root,out):
 out.mkdir();report={"scope":"hosted actual full-scene threshold; no physical FPS","idle":[],"active":[],"reduced":[],"pass":False}
 def save():(out/"report.json").write_text(json.dumps(report,indent=2))
 srv=http.server.ThreadingHTTPServer(("127.0.0.1",0),functools.partial(Quiet,directory=str(root)));threading.Thread(target=srv.serve_forever,daemon=True).start()
 origin=f"http://127.0.0.1:{srv.server_port}"
 def prof(p):return p.evaluate("__nativeWorldProfile()")
 def open_arm(b,arm,viewport,dpr,reduced=False,controlled=False):
  c=b.new_context(viewport=viewport,device_scale_factor=dpr,reduced_motion="reduce" if reduced else "no-preference");p=c.new_page();errors=[]
  p.on("requestfailed",lambda req:errors.append({"url":req.url,"failure":req.failure}));p.on("pageerror",lambda e:errors.append(str(e)))
  p.add_init_script(("window.__coalesceProofMode=true;" if controlled else "window.__coalesceProofMode=false;")+"""window.__trusted=[];document.addEventListener('click',e=>window.__trusted.push({trust:e.isTrusted,x:e.clientX,y:e.clientY,target:e.target.id}),true);localStorage.setItem("personalrealm.workshop-print.v1",JSON.stringify({index:0,start:1798849990000}));""")
  p.goto(f"{origin}/{arm}/test/g7-coalesce.html?profile=1&softwareCorrectness=1",wait_until="domcontentloaded")
  p.wait_for_function("window.__NATIVE_READY===true||window.__NATIVE_ERROR",timeout=90000)
  assert p.evaluate("window.__NATIVE_READY===true"),(arm,p.evaluate("window.__NATIVE_ERROR??null"),errors)
  q=prof(p);assert q["sourceSeal"]["buildCommit"]==(BASE if arm=="base" else CAND) and q["device"]["gpuWitness"]["correctnessOnly"]
  assert q["sourceSeal"]["buildTree"]==("1980850a4d04fdab654d94080635dab3a8955728" if arm=="base" else "a5908caf1b7e0f143ce306a615fac26f76a4c66b")
  assert q["sourceCounters"]["privatePortalThreshold"]["retainedCpuSourcePixels"]==(621400 if arm=="base" else 119360)
  return c,p,errors
 def world(p,point):
  v=prof(p)["viewport"];sx,sy,ox,oy=v["projection"]
  return (ox+sx*point[0])*v["cssWidth"]/v["backingWidth"],(oy+sy*point[1])*v["cssHeight"]/v["backingHeight"]
 def click(p,point):
  xy=world(p,point);p.mouse.move(*xy);p.wait_for_timeout(200);print("TRUSTED_TARGET",point,xy,p.evaluate("xy=>{const e=document.elementFromPoint(...xy);return [e?.tagName,e?.id,e?.className]}",list(xy)),flush=True);p.mouse.click(*xy)
 def wait(p,expr,timeout=90000):
  p.wait_for_function(f"()=>({expr})||window.__NATIVE_ERROR",timeout=timeout);assert not p.evaluate("window.__NATIVE_ERROR??null"),p.evaluate("window.__NATIVE_ERROR??null")
 def request(p,nonce,minimum,avoid=None):
  p.evaluate("q=>window.__thresholdProbeRequest=q",{"nonce":nonce,"min":minimum,"avoid":avoid})
 def probe(p,nonce):
  wait(p,f"window.__thresholdProbeResult?.nonce==={nonce}");return p.evaluate("__thresholdProbeResult")
 try:
  with sync_playwright() as pw:
   b=pw.chromium.launch(headless=True,args=["--use-angle=swiftshader","--enable-unsafe-swiftshader"])
   for label,v,dpr in [("physical-viewport",{"width":1536,"height":791},2.5),("compact",{"width":800,"height":600},1),("narrow",{"width":430,"height":740},1)]:
    receipts={}
    for arm in ("base","patch"):
     c,p,errors=open_arm(b,arm,v,dpr,controlled=True)
     try:
      wait(p,"window.__coalesceProofReceipt&&!window.__coalesceProofReceipt.pending");receipts[arm]=p.evaluate("__coalesceProofReceipt");assert not errors,errors
     finally:c.close()
    same={k:receipts["base"][k]==receipts["patch"][k] for k in ("revision","viewport","projection","frameSHA","commandSHA","pixelSHA")}
    report["idle"].append({"label":label,"same":same,"receipts":receipts});save();assert all(same.values()),same
    c,p,errors=open_arm(b,"patch",v,dpr);row={"label":label,"context":[],"pass":False};report["active"].append(row)
    try:
     wait(p,"window.__thresholdWitness?.portal?.threshold?.index===0")
     initial=prof(p)["sourceCounters"]["privatePortalThreshold"];assert initial["samples"]==0 and initial["uploads"]==2 and not initial["active"]
     click(p,(754,260));wait(p,"window.__thresholdWitness?.beam?.serial===1",30000)
     click(p,(405.675,278.495));wait(p,"window.__thresholdWitness?.portal?.activations===1",30000)
     # Reclick immediately, before expensive contextual readback can alter wall time.
     click(p,(405.675,278.495));wait(p,"window.__thresholdWitness?.portal?.activations===2",30000)
     a=p.evaluate("__thresholdWitness");accepted=p.evaluate("window.__thresholdAccepts");assert len(accepted)==2,accepted
     expected_age=a["t"]-accepted[1]["t"];expected_passages=1+int(accepted[1]["wall"]-accepted[0]["wall"]>=3.4)
     assert abs(a["portal"]["threshold"]["age"]-expected_age)<1e-8 and a["portal"]["passageStarts"]==expected_passages and 0<=expected_age<2.4,(a,accepted)
     row["acceptedClocks"]=accepted;row["expectedPassageStarts"]=expected_passages;row["thresholdResetAge"]=expected_age;save()
     request(p,1,6);q=probe(p,1);row["context"].append(q);save();assert q["pass"] and q["beam"]["serial"]==1 and q["beam"]["age"]<2.6,q
     request(p,2,23 if q["index"]<23 else 1,q["index"]);q=probe(p,2);row["context"].append(q);save();assert q["pass"],q
     p.evaluate("window.__thresholdProbeRequest=null")
     wait(p,"window.__thresholdWitness?.portal?.threshold?.age>2.4&&window.__thresholdWitness.portal.threshold.index===0")
     end=prof(p)["sourceCounters"]["privatePortalThreshold"];assert end["samples"]>initial["samples"] and not end["active"] and end["residentProjected"]==0 and end["maxProjectedPixels"]<=32768
     p.wait_for_timeout(500);later=prof(p)["sourceCounters"]["privatePortalThreshold"];assert later["samples"]==end["samples"] and later["projectedUploads"]==end["projectedUploads"]
     trusted=p.evaluate("__trusted");assert len(trusted)==3 and all(x["trust"] for x in trusted) and not errors,errors
     row.update({"combinedCounters":prof(p)["sourceCounters"],"initial":initial,"end":end,"afterIdle":later,"trusted":trusted,"pass":True});save()
    except BaseException:
     row.update({"trusted":p.evaluate("window.__trusted??[]"),"actions":prof(p)["actions"],"last":p.evaluate("window.__thresholdWitness??null"),"contextLast":p.evaluate("window.__thresholdProbeResult??null"),"nativeError":p.evaluate("window.__NATIVE_ERROR??null"),"errors":errors});save();raise
    finally:c.close()
    c,p,errors=open_arm(b,"patch",v,dpr,reduced=True)
    try:
     click(p,(405.675,278.495));p.wait_for_timeout(350)
     q=p.evaluate("__thresholdWitness.portal");r=prof(p)["sourceCounters"]["privatePortalThreshold"];assert q["activations"]==0 and q["threshold"]["index"]==0 and r["samples"]==r["projectedUploads"]==0 and not r["active"],q
     report["reduced"].append({"label":label,"resource":r,"trusted":p.evaluate("__trusted"),"pass":True});save();assert not errors,errors
    finally:c.close()
   c,p,errors=open_arm(b,"patch",{"width":800,"height":600},1)
   try:
    before=prof(p)["sourceCounters"]["recoveryCount"]
    click(p,(405.675,278.495));wait(p,"window.__thresholdWitness?.portal?.threshold?.index>0")
    p.evaluate("()=>{const g=document.querySelector('canvas').getContext('webgl2'),e=g.getExtension('WEBGL_lose_context');if(!e)throw Error('No context loss extension');e.loseContext();setTimeout(()=>e.restoreContext(),250);}")
    p.wait_for_function(f"__nativeWorldProfile().sourceCounters.recoveryCount>{before}&&!__nativeWorldProfile().authority.inputLocked",timeout=90000)
    q=prof(p);assert q["sourceCounters"]["privatePortalThreshold"]["uploads"]==2 and q["sourceCounters"]["privatePortalThreshold"]["retainedCpuSourcePixels"]==119360 and not errors,errors
    report["recovery"]={"count":q["sourceCounters"]["recoveryCount"],"resource":q["sourceCounters"]["privatePortalThreshold"],"pass":True};save()
   finally:c.close()
   c=b.new_context(viewport={"width":800,"height":600});p=c.new_page()
   try:
    p.route("**/test/threshold-cels/threshold-pulse-0.webp",lambda route:route.fulfill(status=200,content_type="image/webp",body=b"corrupt threshold source"))
    p.goto(f"{origin}/patch/test/g7-coalesce.html?profile=1&softwareCorrectness=1",wait_until="domcontentloaded")
    p.wait_for_function("window.__NATIVE_ERROR||window.__NATIVE_READY===true",timeout=90000);fault=p.evaluate("({error:window.__NATIVE_ERROR??null,ready:window.__NATIVE_READY??false})")
    assert not fault["ready"] and "Unpinned" in fault["error"],fault
    report["fault"]={**fault,"pass":True};save()
   finally:c.close()
   b.close()
  report["pass"]=len(report["idle"])==3 and len(report["active"])==3 and len(report["reduced"])==3 and all(x["pass"] for x in report["active"])
  save();print(json.dumps(report));assert report["pass"]
 except BaseException as e:report["failure"]=str(e);report["trace"]=traceback.format_exc();save();print(json.dumps(report));raise
 finally:srv.shutdown();srv.server_close()
if __name__=="__main__":main(P(sys.argv[1]),P(sys.argv[2]))
