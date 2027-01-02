"""Exact full67/68 staged real browser checks; software proxy only."""
import functools,http.server,json,pathlib,sys,threading,traceback,base64,hashlib,math
from playwright.sync_api import sync_playwright
from PIL import Image,ImageChops
P=pathlib.Path
BASE="466dbca5fa75712e19d58f926530d4d497404332"
CAND="1cc3e5c659cd0f9772036de6f0ca22b4a1bfa3c1"
TREE="6d5b6217b0d34133a9308f7e938918161a2f31e9"
class Quiet(http.server.SimpleHTTPRequestHandler):
 protocol_version="HTTP/1.1"
 def log_message(self,*a):pass
class Server(http.server.ThreadingHTTPServer):
 request_queue_size=128
 daemon_threads=True
 allow_reuse_address=True
def main(root,out):
 out.mkdir();report={"scope":"actual hosted SwiftShader; no physical FPS","pass":False,"rest":[],"behavior":[]}
 def save():
  (out/"report.json").write_text(json.dumps(report,indent=2));print("GEAR_CHECKPOINT",json.dumps(report),flush=True)
 srv=Server(("127.0.0.1",0),functools.partial(Quiet,directory=str(root)));threading.Thread(target=srv.serve_forever,daemon=True).start()
 origin=f"http://127.0.0.1:{srv.server_port}"
 def prof(p):return p.evaluate("__nativeWorldProfile()")
 def wait(p,expr,timeout=90000):
  p.wait_for_function(f"()=>({expr})||window.__NATIVE_ERROR",timeout=timeout)
  assert not p.evaluate("window.__NATIVE_ERROR??null"),p.evaluate("window.__NATIVE_ERROR??null")
 def open_arm(b,arm,viewport,dpr=1,reduced=False,proof=False):
  c=b.new_context(viewport=viewport,device_scale_factor=dpr,reduced_motion="reduce" if reduced else "no-preference");p=c.new_page();errors=[];urls=[]
  p.on("request",lambda req:urls.append(req.url.split('?')[0]))
  p.on("pageerror",lambda e:errors.append(str(e)))
  p.add_init_script(("window.__coalesceProofMode=true;" if proof else "window.__coalesceProofMode=false;")+"""window.__trusted=[];document.addEventListener('click',e=>window.__trusted.push({trust:e.isTrusted,target:e.target.id,x:e.clientX,y:e.clientY}),true);localStorage.setItem("personalrealm.workshop-print.v1",JSON.stringify({index:0,start:1798849990000}));""")
  p.goto(f"{origin}/{arm}/test/g7-coalesce.html?profile=1&softwareCorrectness=1",wait_until="domcontentloaded")
  wait(p,"window.__NATIVE_READY===true")
  q=prof(p);assert q["sourceSeal"]["buildCommit"]==(BASE if arm=="base" else CAND) and q["device"]["gpuWitness"]["correctnessOnly"],q
  if arm=="patch":
   assert q["sourceSeal"]["buildTree"]==TREE and q["sourceSeal"]["composedTableSHA256"]=="09afbf3a6dc43fba88d803d65e6de5e3efa4a0df9e99196bae5de0cd710e6430"
   assert q["sourceSeal"]["worldMapSHA256"]=="3ef88259cdd55f641e26a4552e2da99da017f1236301aa6125273835feac2183"
   assert q["sourceCounters"]["gearCels"]["uploads"]==1 and q["sourceCounters"]["gearCels"]["allocatedPixels"]==828*1116
   assert any(u.endswith("/test/gear-variant/table-consolidated-2.webp") for u in urls) and not any(u.endswith("/test/study-workshop-variant/table-consolidated-2.webp") for u in urls),urls
  return c,p,errors
 def world(p,point):
  v=prof(p)["viewport"];sx,sy,ox,oy=v["projection"]
  return (ox+sx*point[0])*v["cssWidth"]/v["backingWidth"],(oy+sy*point[1])*v["cssHeight"]/v["backingHeight"]
 def click(p,point):
  xy=world(p,point);p.mouse.move(*xy);p.wait_for_timeout(100);p.mouse.click(*xy)
 def trusted(p,n):assert p.evaluate("n=>__trusted.length>=n&&__trusted.every(e=>e.trust)",n)
 def frames(p,n):
  f=prof(p)["sourceCounters"]["frames"];p.wait_for_function("(n)=>__nativeWorldProfile().sourceCounters.frames>=n||window.__NATIVE_ERROR",arg=f+n,timeout=90000)
  assert not p.evaluate("window.__NATIVE_ERROR??null"),p.evaluate("window.__NATIVE_ERROR??null")
 def fixed(p):
  wait(p,"window.__coalesceProofReceipt&&!__coalesceProofReceipt.pending")
  rec=p.evaluate("__coalesceProofReceipt")
  raw=base64.b64decode(p.evaluate("()=>{const a=__gearPixels;let s='';for(let i=0;i<a.length;i+=16384)s+=String.fromCharCode(...a.subarray(i,i+16384));return btoa(s)}"))
  assert len(raw)==rec["viewport"][0]*rec["viewport"][1]*4
  return rec,raw
 try:
  with sync_playwright() as pw:
   b=pw.chromium.launch(headless=True,args=["--use-angle=swiftshader","--enable-unsafe-swiftshader"])
   # Exact same controlled ordinary world phase, except one registered gear source.
   for size,dpr in [({"width":1280,"height":800},1),({"width":800,"height":500},1)]:
    rows=[]
    for arm in ["base","patch"]:
     c,p,errors=open_arm(b,arm,size,dpr,proof=True)
     rec,raw=fixed(p);assert not errors,errors
     rows.append((rec,raw));c.close()
    a,ar=rows[0];z,zr=rows[1];assert a["viewport"]==z["viewport"] and a["projection"]==z["projection"]
    sa=json.loads(a["stateJSON"]);sz=json.loads(z["stateJSON"]);gear=sz["rooms"].pop("lab-gear");assert not gear["active"] and gear["index"]==135 and gear["serial"]==0
    assert sa==sz,"Unrelated world state drift"
    W,H=z["viewport"];sx,sy,ox,oy=z["projection"];x,y,w,h=[1088.234375,545.375,67.5,91.453125]
    left=math.floor(ox+sx*x)-4;right=math.ceil(ox+sx*(x+w))+4
    top=math.floor(oy+sy*y)-4;bottom=math.ceil(oy+sy*(y+h))+4
    A=Image.frombytes("RGBA",(W,H),ar).transpose(Image.Transpose.FLIP_TOP_BOTTOM);Z=Image.frombytes("RGBA",(W,H),zr).transpose(Image.Transpose.FLIP_TOP_BOTTOM)
    A.save(out/f"base-{W}.png");Z.save(out/f"patch-{W}.png")
    aa=A.tobytes();zz=Z.tobytes();n=outside=peak=total=0
    for py in range(H):
     for px in range(W):
      i=(py*W+px)*4;diff=max(abs(a-b) for a,b in zip(aa[i:i+4],zz[i:i+4]))
      if diff:
       if not(left<=px<right and top<=py<bottom):outside+=1
       else:n+=1;peak=max(peak,diff);total+=diff
    row={"viewport":[W,H],"changedInside":n,"outside":outside,"peak":peak,"meanChanged":total/max(1,n),"bbox":[left,top,right,bottom]};report["rest"].append(row);save()
    assert outside==0,"Unrelated actual world pixel drift"
    assert n>0 and total/max(1,n)<12 and peak<100,"Gear idle contextual mismatch"
   for reduced in [False,True]:
    c,p,errors=open_arm(b,"patch",{"width":1280,"height":800},reduced=reduced)
    result={"reduced":reduced};report["behavior"].append(result)
    wait(p,"window.__gearWitness&&__gearWitness.serial===0")
    initial=prof(p)["sourceCounters"]["gearCels"]
    # Find original mask overlap using independent exact staged raw inputs.
    hit=(root/"patch/test/gear-variant/gear-hit.bin").read_bytes();plant=(root/"patch/test/gear-variant/lab-planter-alpha.bin").read_bytes()
    choices=[]
    for py in range(609,634):
     for px in range(1090,1120):
      x,y=px+.5,py+.5;ix=int((x-1088.234375)/67.5*67);iy=int((y-545.375)/91.453125*91);bit=iy*68+ix
      if plant[(py-606)*49+px-1074]>220 and hit[135*782+(bit>>3)]&(1<<(bit&7)):choices.append([x,y])
    assert choices;block=choices[len(choices)//2];click(p,block);frames(p,2);assert p.evaluate("__gearWitness.serial===0&&!__gearWitness.active");result["originalLaterPlanterBlock"]=block
    # Original source click and later planter blocker passed.
    click(p,[1125.359375,587.4434375])
    if reduced:
     frames(p,3);assert p.evaluate("__gearWitness.serial===0&&!__gearWitness.active")
    else:
     wait(p,"__gearWitness.serial===1&&__gearWitness.active")
     click(p,[1125.359375,587.4434375]);wait(p,"__gearWitness.serial===1&&!__gearWitness.active");assert p.evaluate("__gearWitness.index===135");assert p.evaluate("__gearSeen.some(x=>x.serial===1&&x.index>0&&x.index<135)")
     click(p,[1125.359375,587.4434375]);wait(p,"__gearWitness.serial===2&&__gearWitness.active");wait(p,"__gearWitness.serial===2&&!__gearWitness.active")
    trusted(p,2 if reduced else 4)
    p.set_viewport_size({"width":800,"height":500});wait(p,"__nativeWorldProfile().viewport.cssWidth===800&&!__nativeWorldProfile().authority.inputLocked");frames(p,2)
    assert prof(p)["sourceCounters"]["gearCels"]["uploads"]==initial["uploads"]==1
    if not reduced:
     click(p,[1125.359375,587.4434375]);wait(p,"__gearWitness.serial===3&&__gearWitness.active");wait(p,"__gearWitness.serial===3&&!__gearWitness.active")
     p.evaluate("()=>{const g=document.querySelector('canvas').getContext('webgl2');window.__gearLoss=g.getExtension('WEBGL_lose_context');__gearLoss.loseContext()}")
     wait(p,"__nativeWorldProfile().authority.inputLocked")
     p.wait_for_timeout(350);p.evaluate("__gearLoss.restoreContext()")
     wait(p,"window.__NATIVE_READY===true&&__nativeWorldProfile().sourceCounters.recoveryCount===1&&!__nativeWorldProfile().authority.inputLocked")
     frames(p,2);assert prof(p)["sourceCounters"]["gearCels"]["uploads"]==1;assert p.evaluate("__gearWitness.serial===3&&!__gearWitness.active")
     click(p,[1125.359375,587.4434375]);wait(p,"__gearWitness.active&&__gearWitness.serial===4")
    result["seen"]=p.evaluate("__gearSeen");result["final"]=prof(p)["sourceCounters"]["gearCels"];result["trust"]=p.evaluate("__trusted");result["pass"]=True
    assert not errors,errors;save();c.close()
   b.close()
  report["pass"]=True
 except Exception as e:
  report["error"]=str(e);traceback.print_exc();raise
 finally:save();srv.shutdown()
if __name__=="__main__":main(P(sys.argv[1]),P(sys.argv[2]))
