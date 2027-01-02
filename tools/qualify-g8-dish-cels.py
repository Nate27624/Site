"""Actual hosted Chromium, exact idle and active frame/command comparison.
Source cel sample independently checked against pinned atlas + GPU underlay.
No physical FPS or GPU timer claims; readback is proof-only.
"""
import functools,http.server,json,pathlib,sys,threading,traceback,base64,math,hashlib
from PIL import Image
from playwright.sync_api import sync_playwright
P=pathlib.Path
BASE="e948d16eb96b1e65dc2a00a2a2e248c1eb6e2569"
CAND="3620584d4f5093813f488cb580b7fa4ddbd685d4"
class Quiet(http.server.SimpleHTTPRequestHandler):
 def log_message(self,*a):pass
def compare_source(layer,atlas,manifest):
 l,t,r,b=layer["inside"];w=r-l;h=b-t;x,y,dw,dh=layer["box"];idx=layer["index"]
 cw,ch=manifest["cell"];sw,sh=manifest["stride"];pad=manifest["padding"]
 u=(idx%manifest["cols"])*sw+pad;v=(idx//manifest["cols"])*sh+pad
 before=base64.b64decode(layer["before"]);after=base64.b64decode(layer["after"]);assert len(before)==len(after)==w*h*4
 errors=[];changed=0
 for yy in range(h):
  py=t+yy+.5;vf=(py-y)/dh*ch-.5+v;iy=math.floor(vf);fy=vf-iy
  for xx in range(w):
   px=l+xx+.5;uf=(px-x)/dw*cw-.5+u;ix=math.floor(uf);fx=uf-ix
   coords=[(ix,iy,(1-fx)*(1-fy)),(ix+1,iy,fx*(1-fy)),(ix,iy+1,(1-fx)*fy),(ix+1,iy+1,fx*fy)]
   samples=[(atlas.getpixel((a,b)),f) for a,b,f in coords]
   prem=[sum(round(c[k]*c[3]/255)*f for c,f in samples) for k in range(3)]
   alpha=sum(c[3]*f for c,f in samples)/255
   j=((h-1-yy)*w+xx)*4
   for k in range(3):errors.append(abs(after[j+k]-round(prem[k]+before[j+k]*(1-alpha))))
   changed+=int(before[j:j+4]!=after[j:j+4])
 assert changed>0 and errors
 errors.sort();mean=sum(errors)/len(errors);p95=errors[int(.95*(len(errors)-1))];maximum=max(errors)
 assert mean<=1.5 and p95<=4,(mean,p95,maximum)
 return {"index":idx,"sourceRGBAmean":mean,"sourceRGBAp95":p95,"sourceRGBAmax":maximum,"painted":changed}
def main(root,out):
 out.mkdir();report={"scope":"Hosted software browser original source cel, exact unaffected scene, actual trusted click; no hardware FPS","proof":[],"behavior":[],"pass":False}
 def save():(out/"report.json").write_text(json.dumps(report,indent=2))
 srv=http.server.ThreadingHTTPServer(("127.0.0.1",0),functools.partial(Quiet,directory=str(root)));threading.Thread(target=srv.serve_forever,daemon=True).start()
 origin=f"http://127.0.0.1:{srv.server_port}"
 atlas=Image.open(root/"patch"/"test"/"dish-cels"/"dish-cels.webp").convert("RGBA")
 manifest=json.loads((root/"patch"/"test"/"dish-cels"/"dish-cels.json").read_text())
 assert atlas.size==tuple(manifest["atlasSize"]) and hashlib.sha256((root/"patch"/"test"/"dish-cels"/"dish-cels.webp").read_bytes()).hexdigest()==manifest["atlasSHA256"]
 canonical_path=root/"patch"/"test"/"base-consolidated-0.webp"
 assert hashlib.sha256(canonical_path.read_bytes()).hexdigest()==manifest["canonicalPlateSHA256"]
 canonical=Image.open(canonical_path).convert("RGBA").crop(tuple(manifest["cropPlate"]))
 cw,ch=manifest["cell"];sw,sh=manifest["stride"];pad=manifest["padding"]
 def getcell(i):
  x=(i%manifest["cols"])*sw+pad;y=(i//manifest["cols"])*sh+pad
  return atlas.crop((x,y,x+cw,y+ch))
 assert getcell(0).tobytes()==canonical.tobytes()==getcell(80).tobytes()
 assert hashlib.sha256(canonical.tobytes()).hexdigest()==manifest["idleRGBA"]
 assert len(manifest["records"])==80
 for record in manifest["records"]:
  assert hashlib.sha256(getcell(record["frame"]).tobytes()).hexdigest()==record["rgbaSHA256"]
 def prof(p):return p.evaluate("__nativeWorldProfile()")
 def open_arm(browser,arm,viewport,dpr,proof=False,reduced=False):
  c=browser.new_context(viewport=viewport,device_scale_factor=dpr,reduced_motion="reduce" if reduced else "no-preference");p=c.new_page()
  if proof:p.add_init_script("""window.__dishProofMode=true;localStorage.setItem("personalrealm.workshop-print.v1",JSON.stringify({index:0,start:1798849990000}));""")
  errors=[];p.on("requestfailed",lambda req:errors.append({"url":req.url,"failure":req.failure}));p.on("pageerror",lambda e:errors.append({"pageError":str(e)}))
  p.goto(f"{origin}/{arm}/test/g8-dish.html?profile=1&softwareCorrectness=1",wait_until="domcontentloaded")
  p.wait_for_function("window.__NATIVE_READY===true||window.__NATIVE_ERROR",timeout=90000)
  assert p.evaluate("window.__NATIVE_READY===true"),(p.evaluate("window.__NATIVE_ERROR??null"),errors)
  assert prof(p)["sourceSeal"]["buildCommit"]==(BASE if arm=="base" else CAND)
  return c,p
 def world(p,point):
  v=prof(p)["viewport"];sx,sy,ox,oy=v["projection"]
  return (ox+sx*point[0])*v["cssWidth"]/v["backingWidth"],(oy+sy*point[1])*v["cssHeight"]/v["backingHeight"]
 def receipt(p):
  p.wait_for_function("()=>window.__dishReceipt&&!window.__dishReceipt.pending&&!!window.__dishPending",timeout=90000,polling=100)
  return p.evaluate("__dishReceipt")
 def step(p):
  old=receipt(p)["revision"];p.evaluate("window.__dishStep()")
  p.wait_for_function("old=>window.__dishReceipt?.revision>old&&!window.__dishReceipt.pending&&!!window.__dishPending",arg=old,timeout=90000,polling=100)
  return receipt(p)
 def real_action(p,point,portal=False):
  key="portalOpeningActions" if portal else "hitActions";old=prof(p)["actions"][key];p.mouse.click(*world(p,point))
  p.wait_for_function("x=>__nativeWorldProfile().actions[x.key]>x.old",arg={"key":key,"old":old},timeout=25000,polling=100)
 def frames(p,n):
  f=prof(p)["sourceCounters"]["frames"];p.wait_for_function("n=>__nativeWorldProfile().sourceCounters.frames>=n",arg=f+n,timeout=90000,polling=250)
 try:
  with sync_playwright() as pw:
   b=pw.chromium.launch(headless=True,args=["--use-angle=swiftshader","--enable-unsafe-swiftshader"])
   for label,v,dpr in [("desktop",{"width":1280,"height":800},1),("physical-viewport",{"width":1536,"height":791},2.5),("compact-projected",{"width":430,"height":740},1)]:
    sides={}
    for arm in ("base","patch"):
     c,p=open_arm(b,arm,v,dpr,proof=True)
     try:
      idle=receipt(p);assert idle["revision"]==30,(arm,idle["revision"])
      accepted_before=prof(p)["authority"]["ingressAccepted"];p.mouse.click(*world(p,(473,34)))
      accepted_after=prof(p)["authority"]["ingressAccepted"]
      assert accepted_after>=accepted_before+3,(arm,prof(p)["authority"],prof(p)["actions"],world(p,(473,34)))
      active=[step(p) for _ in range(8)]
      if arm=="patch":
       assert active[-1]["dish"]["serial"]==1 and active[-1]["dish"]["index"]>0,(active[-1]["dish"],prof(p)["authority"],prof(p)["actions"])
       p.mouse.click(*world(p,(473,34)))
      else:p.mouse.click(*world(p,(473,34)))
      again=step(p)
      if arm=="patch":
       assert again["dish"]["serial"]==1,again["dish"]
       assert prof(p)["sourceCounters"]["dishCels"]["uploads"]==1
       assert prof(p)["sourceCounters"]["dishCels"]["samples"]>0
      sides[arm]=(idle,active,again)
      # Later source expiration is tested in the real-clock path; no
      # 53-frame software readback loop wastes cycles here.
     finally:c.close()
    a,z=sides["base"],sides["patch"]
    def same(v,w):
     q={k:v[k]==w[k] for k in ("revision","t","rect","view","frameSHA","commandSHA","pixelSHA")}
     assert all(q.values()),q
     return q
    idle=same(a[0],z[0]);assert a[0]["crop"]==z[0]["crop"]
    rows=[]
    for i,(v,w) in enumerate(zip(a[1],z[1])):
     same_row=same(v,w)
     if w["dish"]["index"]>0:
      assert w["layer"] and w["layer"]["index"]==w["dish"]["index"] and v["crop"]!=w["crop"]
      rows.append({"frame":i,**compare_source(w["layer"],atlas,manifest)})
     else:assert v["crop"]==w["crop"]
    same(a[2],z[2]);assert len(rows)>=5
    report["proof"].append({"label":label,"idle":idle,"activeFrames":rows,"retriggerSerial":z[2]["dish"]["serial"]});save()
   # Ordinary real-clock path, actual pointer trust; no raw proof readback.
   c,p=open_arm(b,"patch",{"width":1536,"height":791},2.5)
   try:
    before=prof(p)["sourceCounters"]["dishCels"];assert before["uploads"]==1
    real_action(p,(473,34))
    p.wait_for_function("()=>window.__dishWitness?.serial===1",timeout=30000)
    p.wait_for_function("()=>window.__dishWitness?.active===false",timeout=40000)
    after=prof(p)["sourceCounters"]["dishCels"];assert after["uploads"]==1 and after["samples"]>before["samples"]
    real_action(p,(477,64));p.wait_for_function("()=>window.__dishWitness?.serial===2",timeout=30000)
    p.wait_for_function("()=>window.__dishWitness?.active===false",timeout=40000)
    p.set_viewport_size({"width":1280,"height":800});p.wait_for_function("()=>__nativeWorldProfile().viewport.cssWidth===1280&&!__nativeWorldProfile().authority.inputLocked",timeout=90000)
    real_action(p,(473,34));p.wait_for_function("()=>window.__dishWitness?.serial===3",timeout=30000)
    p.wait_for_function("()=>window.__dishWitness?.active===false",timeout=40000)
    assert prof(p)["sourceCounters"]["dishCels"]["uploads"]==1
    real_action(p,(761,595));real_action(p,(1013,625));p.wait_for_function("()=>!document.querySelector('#printer-status').hidden",timeout=25000)
    p.mouse.click(*world(p,(1013,625)));p.wait_for_function("()=>document.querySelector('#printer-status').hidden",timeout=25000)
    real_action(p,(405.675,278.495),True);real_action(p,(266,411));real_action(p,(259,458));assert p.evaluate("localStorage.getItem('personalRealm.loungeTvPower')")=="off"
    box=p.locator("#daily-deep-dive .trigger").bounding_box();assert box;p.mouse.move(box["x"]+box["width"]/2,box["y"]+box["height"]/2)
    p.wait_for_function("()=>document.querySelector('#daily-deep-dive').shadowRoot.querySelector('dialog').open",timeout=30000)
    p.keyboard.press("Escape");p.wait_for_function("()=>!document.querySelector('#daily-deep-dive').shadowRoot.querySelector('dialog').open&&!__nativeWorldProfile().authority.inputLocked",timeout=30000)
    assert not p.evaluate("window.__NATIVE_ERROR??null");report["behavior"].append({"realTrustedDishTouches":3,"uploads":1,"samples":prof(p)["sourceCounters"]["dishCels"]["samples"],"afterResize":True,"rackPrinterPortalTVWiiDaily":True});save()
   finally:c.close()
   c,p=open_arm(b,"patch",{"width":1280,"height":800},1,reduced=True)
   try:
    q=prof(p);p.mouse.click(*world(p,(473,34)));p.wait_for_timeout(500)
    assert p.evaluate("__dishWitness?.serial===0") and prof(p)["sourceCounters"]["dishCels"]["samples"]==0
    report["behavior"].append({"reducedNoDishAnimation":True});save()
   finally:c.close()
   b.close()
  report["pass"]=len(report["proof"])==3 and len(report["behavior"])==2;save();print(json.dumps(report,indent=2));assert report["pass"]
 except BaseException as e:report["failure"]=str(e);report["trace"]=traceback.format_exc();save();raise
 finally:srv.shutdown();srv.server_close()
if __name__=="__main__":main(P(sys.argv[1]),P(sys.argv[2]))
