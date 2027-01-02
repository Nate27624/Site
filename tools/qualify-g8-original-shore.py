"""Actual Windows/Linux software WebGL correctness, not physical FPS."""
import functools,http.server,json,pathlib,sys,threading,traceback,base64
from playwright.sync_api import sync_playwright
from PIL import Image
P=pathlib.Path
BASE="e948d16eb96b1e65dc2a00a2a2e248c1eb6e2569"
CAND="f47830b365e33f8f5a32072c0133f03d63970494"
class Quiet(http.server.SimpleHTTPRequestHandler):
 def log_message(self,*a):pass
def main(root,out):
 out.mkdir();report={"scope":"actual software WebGL, exact normal source plus test-only proof, no hardware FPS","proofs":[],"behavior":[],"pass":False}
 def save():(out/"report.json").write_text(json.dumps(report,indent=2))
 srv=http.server.ThreadingHTTPServer(("127.0.0.1",0),functools.partial(Quiet,directory=str(root)));threading.Thread(target=srv.serve_forever,daemon=True).start()
 origin=f"http://127.0.0.1:{srv.server_port}"
 def prof(p):return p.evaluate("__nativeWorldProfile()")
 def open_arm(b,arm,viewport,dpr,reduced=False,proof=True):
  c=b.new_context(viewport=viewport,device_scale_factor=dpr,reduced_motion="reduce" if reduced else "no-preference");p=c.new_page();errors=[]
  p.on("requestfailed",lambda req:errors.append({"url":req.url,"failure":req.failure}));p.on("pageerror",lambda e:errors.append({"pageError":str(e)}))
  p.add_init_script(("window.__coalesceProofMode=true;" if proof else "window.__coalesceProofMode=false;")+"""window.__shoreProofEnabled=true;window.__shoreInputRoutes=[];window.__trusted=[];document.addEventListener('click',e=>window.__trusted.push({trust:e.isTrusted,target:e.target.id,x:e.clientX,y:e.clientY}),true);localStorage.setItem("personalrealm.workshop-print.v1",JSON.stringify({index:0,start:1798849990000}));""")
  p.goto(f"{origin}/{arm}/test/g7-coalesce.html?profile=1&softwareCorrectness=1",wait_until="domcontentloaded")
  p.wait_for_function("window.__NATIVE_READY===true||window.__NATIVE_ERROR",timeout=90000)
  assert p.evaluate("window.__NATIVE_READY===true"),(arm,p.evaluate("window.__NATIVE_ERROR??null"),errors)
  q=prof(p);assert q["sourceSeal"]["buildCommit"]==(BASE if arm=="base" else CAND) and q["device"]["gpuWitness"]["correctnessOnly"]
  return c,p,errors
 def world(p,point):
  v=prof(p)["viewport"];sx,sy,ox,oy=v["projection"]
  return (ox+sx*point[0])*v["cssWidth"]/v["backingWidth"],(oy+sy*point[1])*v["cssHeight"]/v["backingHeight"]
 def click(p,point):
  xy=world(p,point);p.mouse.move(*xy);p.wait_for_timeout(150)
  print("ACTUAL_CLICK",point,xy,p.evaluate("xy=>{const e=document.elementFromPoint(...xy);return {tag:e?.tagName,id:e?.id,cls:e?.className}}",list(xy)),flush=True)
  p.mouse.click(*xy)
 def wait(p,expr,timeout=90000):p.wait_for_function(f"()=>({expr})||window.__NATIVE_ERROR",timeout=timeout);assert not p.evaluate("window.__NATIVE_ERROR??null"),p.evaluate("window.__NATIVE_ERROR??null")
 def frames(p,n):
  f=prof(p)["sourceCounters"]["frames"];p.wait_for_function("(n)=>__nativeWorldProfile().sourceCounters.frames>=n||window.__NATIVE_ERROR",arg=f+n,timeout=90000);assert not p.evaluate("window.__NATIVE_ERROR??null")
 def raw(patch):return base64.b64decode(patch["rgba"])
 def context(p,proof):
  return p.evaluate("""async q=>{const out=[];for(const patch of q.patches){const [l,t,r,b]=patch.rect,w=r-l,h=b-t,[sx,sy,ox,oy]=q.projection;const can=new OffscreenCanvas(w,h),g=can.getContext("2d",{alpha:true,colorSpace:"srgb"});const name=patch.key==="frog"?"frog-perched.png":"turtle-bank.png",res=await fetch(name);if(!res.ok)throw Error("Original endpoint missing "+name);const im=await createImageBitmap(await res.blob(),{premultiplyAlpha:"premultiply",colorSpaceConversion:"default"});g.setTransform(sx,0,0,sy,ox-l,oy-t);g.drawImage(im,...patch.box);im.close();const a=g.getImageData(0,0,w,h).data;let s="";for(let i=0;i<a.length;i+=8192)s+=String.fromCharCode(...a.subarray(i,i+8192));out.push(btoa(s));}return out;}""",proof)
 try:
  with sync_playwright() as pw:
   b=pw.chromium.launch(headless=True,args=["--use-angle=swiftshader","--enable-unsafe-swiftshader"])
   for label,v,dpr in [("desktop",{"width":1280,"height":800},1),("physical-viewport",{"width":1536,"height":791},2.5)]:
    values={};refs=None
    for arm in ("base","patch"):
     c,p,errors=open_arm(b,arm,v,dpr)
     try:
      wait(p,"window.__coalesceProofReceipt&&!window.__coalesceProofReceipt.pending")
      q=p.evaluate("__coalesceProofReceipt");assert q["revision"]==30
      (out/f"{label}-{arm}-frame.json").write_text(q.pop("frameJSON"))
      (out/f"{label}-{arm}-commands.json").write_text(q.pop("commandJSON"))
      if arm=="base":refs=context(p,q)
      values[arm]=q
      for patch in q["patches"]:
       l,t,r,bb=patch["rect"];Image.frombytes("RGBA",(r-l,bb-t),raw(patch)).save(out/f"{label}-{arm}-{patch['key']}.png")
      assert not errors,errors
     finally:c.close()
    one=values["base"];two=values["patch"];same={k:one[k]==two[k] for k in ("revision","viewport","frameSHA","commandSHA","pixelSHA","projection")}
    details=[]
    for a,z,enc in zip(one["patches"],two["patches"],refs):
     assert a["key"]==z["key"] and a["rect"]==z["rect"]
     a0,z0,src=raw(a),raw(z),base64.b64decode(enc);assert len(a0)==len(z0)==len(src)>0
     changed=0;outside=0;d=[]
     for i in range(0,len(src),4):
      alpha=src[i+3]/255
      if alpha:
       changed+=int(a0[i:i+4]!=z0[i:i+4]);d.extend(abs(z0[i+k]-round(src[i+k]*alpha+a0[i+k]*(1-alpha))) for k in range(3))
      elif a0[i:i+4]!=z0[i:i+4]:outside+=1
     assert d and changed>0
     mean=sum(d)/len(d);p95=sorted(d)[int(.95*(len(d)-1))]
     details.append({"key":a["key"],"changed":changed,"outside":outside,"mean":mean,"p95":p95,"max":max(d)})
     same[a["key"]+"Visible"]=outside==0 and mean<=3 and p95<=8
    report["proofs"].append({"label":label,"same":same,"details":details});save()
   for reduced in [False,True]:
    c,p,errors=open_arm(b,"patch",{"width":1280,"height":800},1,reduced,proof=False)
    result={"reduced":reduced,"pass":False};report["behavior"].append(result)
    try:
     wait(p,"window.__shoreWitness?.frog?.state==='perched'&&window.__shoreWitness?.turtle?.state==='bank'")
     initial=prof(p)["sourceCounters"]["shoreRaster"];frames(p,3) if not reduced else p.wait_for_timeout(200)
     assert prof(p)["sourceCounters"]["shoreRaster"]["uploads"]==initial["uploads"],"idle endpoints reused"
     click(p,(435,594))
     wait(p,"window.__shoreWitness?.frog?.state==='water'&&!window.__shoreWitness?.frog?.active",timeout=90000)
     end=prof(p)["sourceCounters"]["shoreRaster"];assert "frog-flight" not in end["targets"] and "frog-splash" not in end["targets"] and end["targets"]["frog"]["state"]["state"]=="water"
     click(p,(435,594));frames(p,3) if not reduced else p.wait_for_timeout(200)
     assert prof(p)["sourceCounters"]["shoreRaster"]["uploads"]==end["uploads"],"frog one-shot endpoints reused"
     click(p,(128,499))
     if not reduced:wait(p,"window.__shoreWitness?.turtle?.active")
     wait(p,"window.__shoreWitness?.turtle?.state==='posed'&&!window.__shoreWitness?.turtle?.active")
     pose=prof(p)["sourceCounters"]["shoreRaster"];frames(p,3) if not reduced else p.wait_for_timeout(200);assert prof(p)["sourceCounters"]["shoreRaster"]["uploads"]==pose["uploads"]
     click(p,(128,499));wait(p,"window.__shoreWitness?.turtle?.state==='bank'&&!window.__shoreWitness?.turtle?.active")
     frames(p,3) if not reduced else p.wait_for_timeout(200);rows=p.evaluate("window.__shoreProofRows");assert rows and all(r["alphaPeak"]<=1 and r["above2"]==r["outside"]==0 for r in rows),rows
     flight=[r for r in rows if r["key"]=="frog-flight"];splash=[r for r in rows if r["key"]=="frog-splash"];turtle=[r for r in rows if r["key"]=="turtle" and r["state"]["active"]]
     if reduced:assert not flight and not splash and not turtle
     else:assert len(flight)>=5 and len(splash)>=5 and len(turtle)>=8 and any(r["state"]["target"]==1 for r in turtle) and any(r["state"]["target"]==0 for r in turtle)
     q=prof(p);result.update({"rows":len(rows),"flight":len(flight),"splash":len(splash),"turtleActive":len(turtle),"peak":max(r["peak"] for r in rows),"alphaPeak":max(r["alphaPeak"] for r in rows),"counters":q["sourceCounters"]["shoreRaster"],"trusted":p.evaluate("window.__trusted")})
     (out/f"shore-local-{reduced}.json").write_text(json.dumps(rows,indent=2))
     assert len(result["trusted"])>=4 and all(r["trust"] for r in result["trusted"]) and not errors and q["sourceCounters"]["shoreRaster"]["maxPatchPixels"]<=4608
     result["pass"]=True;save()
    except BaseException:
     result.update({"witness":p.evaluate("window.__shoreWitness"),"inputRoutes":p.evaluate("window.__shoreInputRoutes"),"trusted":p.evaluate("window.__trusted"),"debug":p.evaluate("__shoreDebug().inputQueueWitness"),"profile":prof(p)["actions"],"rows":p.evaluate("window.__shoreProofRows"),"errors":errors});save();raise
    finally:c.close()
   b.close()
  report["pass"]=len(report["proofs"])==2 and all(all(r["same"].values()) for r in report["proofs"]) and len(report["behavior"])==2 and all(r["pass"] for r in report["behavior"])
  save();print(json.dumps(report));assert report["pass"],"original shore actual gate"
 except BaseException as e:report["failure"]=str(e);report["trace"]=traceback.format_exc();save();print(json.dumps(report));raise
 finally:srv.shutdown();srv.server_close()
if __name__=="__main__":main(P(sys.argv[1]),P(sys.argv[2]))
