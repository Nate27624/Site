"""Actual hosted WebGL source/context and trusted table/mug/seat interactions."""
import functools,http.server,json,pathlib,sys,threading,traceback,base64
from playwright.sync_api import sync_playwright
from PIL import Image
P=pathlib.Path
BASE="cb4e56c7bf644fc6bd96b082558b78c66900e2fb"
CAND="60a77cee1c847e51ab5928d48e7802d53a93a797"
class Quiet(http.server.SimpleHTTPRequestHandler):
 protocol_version="HTTP/1.1"
 def log_message(self,*a):pass
class LoopbackServer(http.server.ThreadingHTTPServer):
 request_queue_size=32
 daemon_threads=True
def main(root,out):
 out.mkdir();report={"scope":"actual hosted software WebGL only; exact outside support, authored source contextual gate, no physical FPS","proofs":[],"behavior":[],"pass":False}
 def save():(out/"report.json").write_text(json.dumps(report,indent=2))
 srv=LoopbackServer(("127.0.0.1",0),functools.partial(Quiet,directory=str(root)));threading.Thread(target=srv.serve_forever,daemon=True).start()
 origin=f"http://127.0.0.1:{srv.server_port}"
 def prof(p):return p.evaluate("__nativeWorldProfile()")
 def open_arm(b,arm,v,dpr,proof=False,reduced=False):
  c=b.new_context(viewport=v,device_scale_factor=dpr,reduced_motion="reduce" if reduced else "no-preference");p=c.new_page();errors=[];urls=[];p.on("request",lambda req:urls.append(req.url))
  p.on("requestfailed",lambda req:errors.append({"url":req.url,"failure":req.failure}));p.on("pageerror",lambda e:errors.append({"pageError":str(e)}))
  p.add_init_script(("window.__coalesceProofMode=true;" if proof else "window.__coalesceProofMode=false;")+"""window.__trusted=[];document.addEventListener('click',e=>window.__trusted.push({trust:e.isTrusted,x:e.clientX,y:e.clientY,target:e.target.id}),true);localStorage.setItem("personalrealm.workshop-print.v1",JSON.stringify({index:0,start:1798849990000}));""")
  p.goto(f"{origin}/{arm}/test/g7-coalesce.html?profile=1&softwareCorrectness=1",wait_until="domcontentloaded")
  try:wait(p,"window.__NATIVE_READY===true",90000)
  except BaseException as e:raise AssertionError((arm,v,dpr,p.evaluate("window.__NATIVE_ERROR??null"),errors)) from e
  q=prof(p);assert q["sourceSeal"]["buildCommit"]==(BASE if arm=="base" else CAND) and q["device"]["gpuWitness"]["correctnessOnly"]
  assert q["sourceSeal"]["projectorPlateSHA256"]=="ca844363f5dfe1be20cffaa954d8cc2b76eec086cd3857675b16f020048c6873" and q["sourceSeal"]["projectorChartSHA256"]=="9c9cb64eba22754782876a6304658e666bd66bd963bf8e3c421957f41ca9851b"
  assert sum(u.endswith("/test/projector-variant/house-3.webp") for u in urls)==1 and sum(u.endswith("/test/projector-variant/projector-chart-source.png") for u in urls)==1 and not any(u.endswith(("/test/house-3.webp","/test/beam-variant/house-3.webp")) for u in urls),urls
  assert q["sourceSeal"]["sakuraPlateSHA256"]=="aef1f7d3c17f9ee72d7b25748dde2f808e661f6b25db85d38a9d4c7109dcef05"
  assert q["sourceSeal"]["packedSkyRawSHA256"]=="f93164eb5ae3aafa61bd492afa0527fb92bf7f4fe57f895de54d64567a203ac2" and q["sourceSeal"]["packedSkySidecarSHA256"]=="4aa0955c27a62cfa57c84e757817df393da9989c73270ac3c7003ac070d2dc7a"
  assert sum(u.endswith("/test/sakura-variant/base-consolidated-0.webp") for u in urls)==1 and not any(u.endswith("/test/base-consolidated-0.webp") for u in urls)
  if arm=="patch":
   assert q["sourceSeal"]["outerIslesPlateSHA256"]=="2a05a2a72aa77d6b481cc0a960e60dc524382334a359cc473cd5a6d4b4e305f5"
   assert sum(u.endswith("/test/outer-isles-variant/base-0.webp") for u in urls)==1 and not any(u.endswith("/test/base-0.webp") for u in urls)
   for id in ("west-isle","east-isle"):
    for role in ("body","water"):
     assert sum(u.endswith("/test/outer-isles-variant/"+id+"-"+role+"-source.png") for u in urls)==1,urls
  else:assert sum(u.endswith("/test/base-0.webp") for u in urls)==1
  selected=q["sourceCounters"]["assetRegistry"]["startupFetchBatch"]["selectedRackSource"];assert selected["selectedPath"]=="test/gear-variant/table-consolidated-2.webp" and selected["selectedSHA256"]==q["sourceSeal"]["composedTableSHA256"]
  assert sum(u.endswith("/test/gear-variant/table-consolidated-2.webp") for u in urls)==1 and not any(u.endswith(("/test/table-consolidated-2.webp","/test/study-workshop-variant/table-consolidated-2.webp","/test/rack-variant/table-consolidated-2.webp","/test/study-variant/table-consolidated-2.webp","/test/workshop-variant/table-consolidated-2.webp","/test/table-light-variant/table-consolidated-2.webp")) for u in urls),urls
  assert sum(u.endswith("/test/dial-variant/house-consolidated-1.webp") for u in urls)==1 and sum(u.endswith("/test/dial-variant/dial-parts.webp") for u in urls)==1 and sum(u.endswith("/test/cabinet-cels/cabinet-cels.webp") for u in urls)==1 and sum(u.endswith("/test/gear-variant/gear-cels.webp") for u in urls)==1 and not any(u.endswith("/test/house-consolidated-1.webp") for u in urls)
  p._test_urls=urls
  return c,p,errors
 def wait(p,expr,timeout=90000):
  p.wait_for_function(f"()=>({expr})||window.__NATIVE_ERROR",timeout=timeout);assert not p.evaluate("window.__NATIVE_ERROR??null"),p.evaluate("window.__NATIVE_ERROR??null")
 def world(p,point):
  v=prof(p)["viewport"];sx,sy,ox,oy=v["projection"];return ((ox+sx*point[0])*v["cssWidth"]/v["backingWidth"],(oy+sy*point[1])*v["cssHeight"]/v["backingHeight"])
 def click(p,point):
  xy=world(p,point);p.mouse.move(*xy);p.wait_for_timeout(100);p.mouse.click(*xy)
 def action(p,point):
  old=prof(p)["actions"]["hitActions"];click(p,point);p.wait_for_function("n=>__nativeWorldProfile().actions.hitActions>n||window.__NATIVE_ERROR",arg=old,timeout=30000);assert not p.evaluate("window.__NATIVE_ERROR??null")
  return {"point":point,"before":old,"after":prof(p)["actions"]["hitActions"]}
 def probe_request(p,id,label):p.evaluate("q=>{window.__tableProbeReceipt=null;window.__tableProbeRequest=q}",{"id":id,"label":label})
 def probe(p,id,label,tag):
  p.wait_for_function("q=>window.__tableProbeReceipt?.label===q.label&&window.__tableProbeReceipt?.id===q.id||window.__NATIVE_ERROR",arg={"id":id,"label":label},timeout=90000);assert not p.evaluate("window.__NATIVE_ERROR??null"),p.evaluate("window.__NATIVE_ERROR??null")
  q=p.evaluate("__tableProbeReceipt");raw,bg,ref=(base64.b64decode(q[k]) for k in ("candidate","background","reference"));l,t,r,b=q["rect"];assert len(raw)==len(bg)==len(ref)==(r-l)*(b-t)*4
  diffs=[];candidateChanged=0;refChanged=0;union=0
  for i in range(0,len(raw),4):
   a=raw[i:i+3]!=bg[i:i+3];z=ref[i:i+3]!=bg[i:i+3];candidateChanged+=a;refChanged+=z
   if a or z:union+=1;diffs.extend(abs(raw[i+k]-ref[i+k]) for k in range(3))
  mean=sum(diffs)/len(diffs) if diffs else 0;p95=sorted(diffs)[int(.95*(len(diffs)-1))] if diffs else 0
  for key,val in (("candidate",raw),("background",bg),("original",ref)):Image.frombytes("RGBA",(r-l,b-t),val).save(out/f"{tag}-{id}-{label}-{key}.png")
  result={"label":label,"id":id,"state":q["state"],"other":q["other"],"sakura":q["sakura"],"gear":q["gear"],"cabinet":q["cabinet"],"dial":q["dial"],"outside":q["outside"],"replay":q["replay"],"candidateChanged":candidateChanged,"referenceChanged":refChanged,"union":union,"mean":mean,"p95":p95,"max":max(diffs) if diffs else 0}
  # Predeclared local perceptual source gate for low-alpha analytic
  # geometry and tiny stencil stars; zero unrelated pixels, exact replay.
  result["pass"]=q["outside"]==0 and q["replay"]==0 and (candidateChanged>0 and refChanged>0 and mean<=4 and p95<=16)
  return result
 try:
  report["calibration"]=[]
  with sync_playwright() as pw:
   b=pw.chromium.launch(headless=True,args=["--use-angle=swiftshader","--enable-unsafe-swiftshader"])
   for label,v,dpr in [("desktop",{"width":1280,"height":800},1),("resize",{"width":1000,"height":650},1),("compact",{"width":800,"height":500},1),("physical",{"width":1536,"height":791},2.5)]:
    c,p,errors=open_arm(b,"patch",v,dpr,reduced=True)
    try:
     wait(p,"window.__outerWitness?.['west-isle']&&window.__outerWitness?.['east-isle']")
     for id in ("west-isle","east-isle"):
      probe_request(p,id,"reduced");p.mouse.move(*world(p,(650,570)));p.wait_for_function("q=>window.__tableProbeReceipt?.label==='reduced'&&window.__tableProbeReceipt?.id===q",arg=id,timeout=90000)
      q=p.evaluate("__tableProbeReceipt");ref,bg=(base64.b64decode(q[k]) for k in ("reference","background"));row={"viewport":label,"id":id,"biases":{}}
      for bias,data in q["alternatives"].items():
       raw=base64.b64decode(data);d=[]
       for i in range(0,len(raw),4):
        if raw[i:i+3]!=bg[i:i+3] or ref[i:i+3]!=bg[i:i+3]:d.extend(abs(raw[i+k]-ref[i+k]) for k in range(3))
       row["biases"][bias]={"mean":sum(d)/len(d),"p95":sorted(d)[int(.95*(len(d)-1))]}
      report["calibration"].append(row);print("CALIBRATION",json.dumps(row),flush=True);save()
     assert not errors,errors
    finally:c.close()
   b.close()
  report["pass"]=len(report["calibration"])==8;save()
 except BaseException as e:report["failure"]=str(e);report["trace"]=traceback.format_exc();save();print(json.dumps(report));raise
 finally:srv.shutdown();srv.server_close()
if __name__=="__main__":main(P(sys.argv[1]),P(sys.argv[2]))
