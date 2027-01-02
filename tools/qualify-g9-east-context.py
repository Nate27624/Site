"""Exact current full77 versus full78 east. Actual hosted original context/behavior."""
import functools,http.server,json,pathlib,sys,threading,traceback,base64
from playwright.sync_api import sync_playwright
from PIL import Image
P=pathlib.Path;BASE="27640ac3cdb54f716be814176faacb468944d128";CAND="98a7e9939f5ca49e28f8a6f3765764abd81b6514"
class Quiet(http.server.SimpleHTTPRequestHandler):
 protocol_version="HTTP/1.1"
 def log_message(self,*a):pass
class LoopbackServer(http.server.ThreadingHTTPServer):
 request_queue_size=128
 daemon_threads=True
def main(root,out):
 out.mkdir();report={"scope":"actual hosted software WebGL; strict original source context, exact outside supports and replay, no physical FPS","proofs":[],"behavior":[],"faults":[],"pass":False}
 def save():(out/"report.json").write_text(json.dumps(report,indent=2))
 srv=LoopbackServer(("127.0.0.1",0),functools.partial(Quiet,directory=str(root)));threading.Thread(target=srv.serve_forever,daemon=True).start();origin=f"http://127.0.0.1:{srv.server_port}"
 def prof(p):return p.evaluate("__nativeWorldProfile()")
 def wait(p,expr,timeout=90000):p.wait_for_function(f"()=>({expr})||window.__NATIVE_ERROR",timeout=timeout);assert not p.evaluate("window.__NATIVE_ERROR??null"),p.evaluate("window.__NATIVE_ERROR??null")
 def point(p,pt):
  v=prof(p)["viewport"];sx,sy,ox,oy=v["projection"];return ((ox+sx*pt[0])*v["cssWidth"]/v["backingWidth"],(oy+sy*pt[1])*v["cssHeight"]/v["backingHeight"])
 def click(p,pt):
  xy=point(p,pt);p.mouse.move(*xy);p.wait_for_timeout(80);p.mouse.click(*xy)
 def open_arm(b,arm,v,dpr,proof=False,reduced=False):
  c=b.new_context(viewport=v,device_scale_factor=dpr,reduced_motion="reduce" if reduced else "no-preference");p=c.new_page();errors=[];urls=[];p.on("request",lambda req:urls.append(req.url));p.on("requestfailed",lambda req:errors.append({"url":req.url,"failure":req.failure}));p.on("pageerror",lambda e:errors.append({"pageError":str(e)}))
  p.add_init_script(("window.__coalesceProofMode=true;" if proof else "window.__coalesceProofMode=false;")+"""window.__trusted=[];document.addEventListener('click',e=>__trusted.push({trust:e.isTrusted,x:e.clientX,y:e.clientY,target:e.target.id}),true);localStorage.setItem("personalrealm.workshop-print.v1",JSON.stringify({index:0,start:1798849990000}));""")
  p.goto(f"{origin}/{arm}/test/east-visual.html?profile=1&softwareCorrectness=1",wait_until="domcontentloaded")
  try:wait(p,"window.__NATIVE_READY===true",120000)
  except BaseException as e:raise AssertionError((arm,v,dpr,p.evaluate("window.__NATIVE_ERROR??null"),errors)) from e
  a=prof(p);seal=a["sourceSeal"];assert seal["buildCommit"]==(BASE if arm=="base" else CAND) and a["device"]["gpuWitness"]["correctnessOnly"]
  assert seal["westIslePlateSHA256"]=="4a9e24d7e288032d15fedd862ce4dba73942bb1423e04a39fbedb8748f824129"
  assert seal["packedSkyRawSHA256"]=="f93164eb5ae3aafa61bd492afa0527fb92bf7f4fe57f895de54d64567a203ac2"
  for f in ["test/greenhouse-glass/foreground-color.png","test/greenhouse-glass/glass-alpha.png","test/greenhouse-glass/glass-hit.bin","test/packed-binary/gear-hit.bin.zlib","test/packed-binary/orrery-hit.bin.zlib","test/packed-binary/sofa-hit.bin.zlib","test/packed-binary/world-depth-alpha.bin.zlib","test/west-isle-variant/west-isle-body-source.png","test/west-isle-variant/west-isle-water-source.png","test/sakura-variant/base-consolidated-0.webp","test/projector-variant/house-3.webp","test/gear-variant/table-consolidated-2.webp","test/roof-variant/dome-rail-endpoints.webp"]:
   assert sum(u.endswith("/"+f) for u in urls)==1,(f,urls)
  selected="test/west-isle-variant/base-0.webp" if arm=="base" else "test/east-isle-variant/base-0.webp"
  assert sum(u.endswith("/"+selected) for u in urls)==1 and sum(u.endswith("/base-0.webp") for u in urls)==1
  if arm=="patch":
   assert seal["selectedOuterPlateSHA256"]=="2a05a2a72aa77d6b481cc0a960e60dc524382334a359cc473cd5a6d4b4e305f5"
   assert seal["eastIsleSourceSHA256"]==["f87df0eb753e7fc3486bf99842d889973f92d1e94af3e904d6f0f1b79bc073a5","4f3cf08076578803013541f3f37c6c5f595ebc521f53924e381ad84f3fbc4b36"]
   for f in ["east-isle-authored-body-atlas.png","east-isle-water-source.png"]:assert sum(u.endswith("/test/east-isle-variant/"+f) for u in urls)==1
   assert a["sourceCounters"]["eastIsleRaster"]["uploads"]==2 and a["sourceCounters"]["eastIsleRaster"]["guards"]==1 and a["sourceCounters"]["zeroAlphaEastBase"]["selected"] and a["sourceCounters"]["zeroAlphaEastBase"]["skippedRows"]>0
  p._urls=urls
  return c,p,errors
 def probe(p,label,tag,ordered=False):
  p.evaluate("q=>{window.__eastProbeReceipt=null;window.__eastCompareOverlap=q.ordered;window.__eastProbeRequest=q.label}",{"label":label,"ordered":ordered});wait(p,"window.__eastProbeReceipt?.label==="+json.dumps(label))
  q=p.evaluate("__eastProbeReceipt");assert q["ordered"]==ordered;raw,bg,ref=(base64.b64decode(q[k]) for k in ("candidate","background","reference"));l,t,r,b=q["region"];assert len(raw)==len(bg)==len(ref)==(r-l)*(b-t)*4
  ds=[];actual=expected=0
  for i in range(0,len(raw),4):
   a=raw[i:i+3]!=bg[i:i+3];z=ref[i:i+3]!=bg[i:i+3];actual+=a;expected+=z
   if a or z:ds.extend(abs(raw[i+k]-ref[i+k]) for k in range(3))
  mean=sum(ds)/len(ds);p95=sorted(ds)[int(.95*(len(ds)-1))]
  for key,val in (("candidate",raw),("background",bg),("original",ref)):Image.frombytes("RGBA",(r-l,b-t),val).save(out/f"{tag}-{label}-{key}.png")
  result={"label":label,"ordered":ordered,"state":q["state"],"outside":q["outside"],"replay":q["replay"],"plateReplay":q["plateReplay"],"actual":actual,"expected":expected,"mean":mean,"p95":p95,"max":max(ds),"pass":q["outside"]==q["replay"]==q["plateReplay"]==0 and actual>0 and expected>0 and mean<=4 and p95<=16}
  print("PROBE",tag,json.dumps(result),flush=True);return result
 profiles=[("author",{"width":1400,"height":862},1),("desktop",{"width":1280,"height":800},1),("physical",{"width":1536,"height":791},2.5),("compact",{"width":800,"height":500},1),("narrow",{"width":390,"height":844},3)]
 try:
  with sync_playwright() as pw:
   b=pw.chromium.launch(headless=True,args=["--use-angle=swiftshader","--enable-unsafe-swiftshader"])
   for tag,v,dpr in profiles:
    values={}
    for arm in ("base","patch"):
     c,p,errors=open_arm(b,arm,v,dpr,proof=True)
     try:wait(p,"window.__coalesceProofReceipt&&!window.__coalesceProofReceipt.pending");values[arm]=p.evaluate("__coalesceProofReceipt");assert not errors,errors
     finally:c.close()
    a,z=values["base"],values["patch"];same={k:a[k]==z[k] for k in ("revision","viewport","projection","frameSHA","commandSHA","pixelSHA","region")}
    row={"label":tag,"same":same,"eastChanged":a["insideSHA"]!=z["insideSHA"]};report["proofs"].append(row);print("OUTSIDE",json.dumps(row),flush=True);save()
   for tag,v,dpr in profiles:
    for reduced in (False,True):
     c,p,errors=open_arm(b,"patch",v,dpr,reduced=reduced);label=tag+("-reduced" if reduced else "-normal");row={"tag":label,"probes":[],"pass":False};report["behavior"].append(row)
     try:
      wait(p,"window.__eastWitness&&window.__westWitness&&window.__retainWitness?.roof");assert p.evaluate("__eastWitness.serial===0&&__westWitness.serial===0")
      p.mouse.move(*point(p,(650,570)));start=prof(p)["sourceCounters"]["eastIsleRaster"];row["probes"].append(probe(p,"reduced" if reduced else "idle",label));save()
      click(p,(1303,206))
      if reduced:
       p.wait_for_timeout(250);assert p.evaluate("__eastWitness.serial===0&&__eastWitness.pose.t===0")
       row["hoverAvatar"]=p.evaluate("__eastAvatarWitness");assert row["hoverAvatar"]["presented"],row["hoverAvatar"];row["probes"].append(probe(p,"reduced",label+"-overlap",ordered=True));p.mouse.move(*point(p,(650,570)));p.wait_for_timeout(200);row["probes"].append(probe(p,"reduced",label+"-after"))
      else:
       wait(p,"__eastWitness.serial===1");p.mouse.move(*point(p,(650,570)));row["probes"].append(probe(p,"active",label));assert row["probes"][-1]["state"]["serial"]==1
       if tag=="desktop":
        click(p,(52,140));wait(p,"__westWitness.serial===1")
        p.set_viewport_size({"width":1000,"height":650});wait(p,"__nativeWorldProfile().viewport.cssWidth===1000&&!__nativeWorldProfile().authority.inputLocked")
        row["probes"].append(probe(p,"idle",label+"-resized"))
      end=prof(p)["sourceCounters"]["eastIsleRaster"];assert end["uploads"]==start["uploads"]==2 and end["guards"]==start["guards"]==1 and end["targetPixels"]==9401 and end["sourcePixels"]==48476
      if reduced:assert end["passes"]==start["passes"]==1
      else:assert end["passes"]>start["passes"]
      row["resource"]=end;row["retained"]=p.evaluate("__retainWitness");assert all(row["retained"][k] is not None for k in ("sakura","roof","glass","ivy","dial","study","workshop")),row["retained"]
      if tag=="desktop" and not reduced:
       p.evaluate("()=>{const g=document.querySelector('canvas').getContext('webgl2');window.__lossTest=g.getExtension('WEBGL_lose_context');if(!__lossTest)throw Error('unavailable');__lossTest.loseContext()}")
       p.wait_for_timeout(200);p.evaluate("()=>__lossTest.restoreContext()");wait(p,"__nativeWorldProfile().authority.status==='ready'&&__nativeWorldProfile().sourceCounters.recoveryCount===1")
       wait(p,"__nativeWorldProfile().sourceCounters.eastIsleRaster?.uploads===2")
       row["probes"].append(probe(p,"idle",label+"-recovered"));serial=p.evaluate("__eastWitness.serial");click(p,(1303,206));wait(p,"__eastWitness.serial==="+str(serial+1));row["recovery"]=prof(p)["sourceCounters"]["recoveryCount"]
      row["trusted"]=p.evaluate("__trusted");assert row["trusted"] and all(x["trust"] for x in row["trusted"]);assert not errors,errors
      row["pass"]=all(x["pass"] for x in row["probes"]);print("BEHAVIOR",tag,reduced,row["pass"],flush=True);save()
     finally:c.close()
   for mode,target in [("404","base-0.webp"),("tamper","east-isle-authored-body-atlas.png"),("tamper","east-isle-water-source.png")]:
    c=b.new_context(viewport={"width":1280,"height":800},device_scale_factor=1);p=c.new_page()
    try:
     def intercept(route):
      if mode=="404":route.fulfill(status=404,body="missing");return
      resp=route.fetch();raw=bytearray(resp.body());raw[len(raw)//2]^=1;route.fulfill(response=resp,body=bytes(raw))
     p.route("**/test/east-isle-variant/"+target,intercept);p.goto(f"{origin}/patch/test/east-visual.html?profile=1&softwareCorrectness=1",wait_until="domcontentloaded")
     p.wait_for_function("window.__NATIVE_READY===true||window.__NATIVE_ERROR",timeout=90000);err=p.evaluate("window.__NATIVE_ERROR??null");assert err and not p.evaluate("window.__NATIVE_READY===true"),err;assert ("404" in err if mode=="404" else ("Wrong asset hash" in err or "Unpinned" in err)),err
     report["faults"].append({"mode":mode,"target":target,"error":err});save()
    finally:c.close()
   b.close()
  report["pass"]=len(report["proofs"])==5 and all(all(x["same"].values()) and x["eastChanged"] for x in report["proofs"]) and len(report["behavior"])==10 and all(x["pass"] for x in report["behavior"]) and len(report["faults"])==3
  save();print("FINAL",json.dumps({"pass":report["pass"],"proofs":report["proofs"],"behavior":[{"tag":r["tag"],"pass":r["pass"],"probes":[{k:p[k] for k in ("label","outside","replay","plateReplay","mean","p95","pass")} for p in r["probes"]],"resource":r.get("resource"),"recovery":r.get("recovery")} for r in report["behavior"]],"faults":report["faults"]}),flush=True);assert report["pass"],"Exact east visual/context gate"
 except BaseException as e:report["failure"]=str(e);report["trace"]=traceback.format_exc();save();raise
 finally:srv.shutdown();srv.server_close()
if __name__=="__main__":main(P(sys.argv[1]),P(sys.argv[2]))
