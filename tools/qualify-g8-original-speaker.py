"""Exact idle visual parity and actual Web Audio trusted speaker activation.
Reads only source mask, tests source output graph rather than recording audio."""
import functools,hashlib,http.server,json,pathlib,sys,threading,traceback,math
from playwright.sync_api import sync_playwright
P=pathlib.Path
BASE="9bf8b0593b394ffc8b1135ed8bae7bcffff9e03b"
CAND="b8f12f7ac215b42b49207b146b26c5bfac1cf1f4"
class Quiet(http.server.SimpleHTTPRequestHandler):
 def log_message(self,*a):pass
AUDIO_WITNESS="""()=>{
 const w=window.__audioWitness={contexts:[],resumes:[],starts:[],ends:0,stops:0,click:false};
 document.addEventListener("click",e=>{if(e.isTrusted){w.click=true;setTimeout(()=>w.click=false,0)}},true);
 document.addEventListener("click",()=>w.click=false,false);
 const Native=window.AudioContext;if(!Native)throw Error("Actual browser Web Audio unavailable");
 const resume=Native.prototype.resume;Native.prototype.resume=function(...a){w.resumes.push({trusted:w.click,active:navigator.userActivation.isActive,time:performance.now()});return resume.apply(this,a)};
 window.AudioContext=new Proxy(Native,{construct(target,args){const c=Reflect.construct(target,args,target);w.contexts.push({trusted:w.click,active:navigator.userActivation.isActive,time:performance.now()});return c}});
 const start=AudioBufferSourceNode.prototype.start,stop=AudioBufferSourceNode.prototype.stop;
 AudioBufferSourceNode.prototype.start=function(...a){w.starts.push({time:performance.now(),contextTime:this.context.currentTime,state:this.context.state});this.addEventListener("ended",()=>w.ends++);return start.apply(this,a)};
 AudioBufferSourceNode.prototype.stop=function(...a){w.stops++;return stop.apply(this,a)};
}"""
def point_for(mask,box,center):
 x0,y0,x1,y1=box;points=[]
 for y in range(y0,y1+1):
  for x in range(x0,x1+1):
   ix,iy=x-199,y-377
   if 1<=ix<120 and 1<=iy<115 and min(mask[(iy+dy)*121+ix+dx] for dx in (-1,0,1) for dy in (-1,0,1))>0:
    points.append((math.hypot(x-center[0],y-center[1]),x+.5,y+.5))
 assert points,box
 return list(min(points)[1:])
def main(root,out):
 out.mkdir();report={"pass":False,"scope":"actual hosted browser Web Audio graph and trusted activation; no music reconstruction and no physical FPS claim","proofs":[],"behavior":[]}
 def save():(out/"report.json").write_text(json.dumps(report,indent=2))
 mask=(root/"patch/test/media-console-hit.bin").read_bytes()
 assert hashlib.sha256(mask).hexdigest()=="fbe2d0bd2305cad065eedc9f6cbfb2b4d35ed1ec48d814b5b4b3f41d592ce7e2" and len(mask)==121*116
 left=point_for(mask,(207,409,225,452),(220,431));right=point_for(mask,(295,395,311,436),(303,416));overlap=point_for(mask,(228,410,236,439),(232,425))
 report["sourcePoints"]={"left":left,"right":right,"overlap":overlap};save()
 srv=http.server.ThreadingHTTPServer(("127.0.0.1",0),functools.partial(Quiet,directory=str(root)));threading.Thread(target=srv.serve_forever,daemon=True).start()
 origin=f"http://127.0.0.1:{srv.server_port}"
 def prof(p):return p.evaluate("__nativeWorldProfile()")
 def witness(p):return p.evaluate("__audioWitness")
 def open_arm(b,arm,v,dpr,proof=False,reduced="no-preference"):
  c=b.new_context(viewport=v,device_scale_factor=dpr,reduced_motion=reduced);p=c.new_page();errs=[]
  p.on("requestfailed",lambda req:errs.append({"url":req.url,"failure":req.failure}));p.on("pageerror",lambda e:errs.append({"pageError":str(e)}))
  p.add_init_script("("+AUDIO_WITNESS+")()")
  if proof:p.add_init_script("""window.__coalesceProofMode=true;localStorage.setItem("personalrealm.workshop-print.v1",JSON.stringify({index:0,start:1798849990000}));""")
  p.goto(f"{origin}/{arm}/test/g7-coalesce.html?profile=1&softwareCorrectness=1",wait_until="domcontentloaded")
  p.wait_for_function("window.__NATIVE_READY===true||window.__NATIVE_ERROR",timeout=90000)
  assert p.evaluate("window.__NATIVE_READY===true"),(arm,p.evaluate("window.__NATIVE_ERROR??null"),errs)
  q=prof(p);assert q["sourceSeal"]["buildCommit"]==(BASE if arm=="base" else CAND) and q["device"]["gpuWitness"]["correctnessOnly"]
  assert len(witness(p)["contexts"])==0 and len(witness(p)["starts"])==0
  return c,p
 def world(p,point):
  v=prof(p)["viewport"];sx,sy,ox,oy=v["projection"]
  return ((ox+sx*point[0])*v["cssWidth"]/v["backingWidth"],(oy+sy*point[1])*v["cssHeight"]/v["backingHeight"])
 def action(p,point):
  n=prof(p)["actions"]["hitActions"];p.mouse.click(*world(p,point))
  p.wait_for_function("n=>__nativeWorldProfile().actions.hitActions>n",arg=n,timeout=30000)
 def frames(p,n):
  f=prof(p)["sourceCounters"]["frames"];p.wait_for_function("n=>__nativeWorldProfile().sourceCounters.frames>=n",arg=f+n,timeout=90000)
 try:
  with sync_playwright() as pw:
   b=pw.chromium.launch(headless=True,args=["--use-angle=swiftshader","--enable-unsafe-swiftshader"])
   for label,v,dpr in [("desktop",{"width":1280,"height":800},1),("physical-viewport",{"width":1536,"height":791},2.5)]:
    values={}
    for arm in ("base","patch"):
     c,p=open_arm(b,arm,v,dpr,proof=True)
     try:
      p.wait_for_function("()=>window.__coalesceProofReceipt&&!window.__coalesceProofReceipt.pending",timeout=90000)
      q=p.evaluate("__coalesceProofReceipt");assert q["revision"]==30 and q["speakerHeld"]==(arm=="base")
      (out/f"{label}-{arm}-frame.json").write_text(q.pop("frameJSON"));(out/f"{label}-{arm}-commands.json").write_text(q.pop("commandJSON"))
      values[arm]=q
     finally:c.close()
    same={k:values["base"][k]==values["patch"][k] for k in ("revision","viewport","frameSHA","commandSHA","pixelSHA")}
    report["proofs"].append({"label":label,"same":same,"arms":values});save()
   for reduced in ("no-preference","reduce"):
    c,p=open_arm(b,"patch",{"width":1280,"height":800},1,reduced=reduced)
    try:
     lx,ly=world(p,left);rx,ry=world(p,right)
     # Untrusted DOM pointer sequences never prime or play.
     p.evaluate("""([x,y])=>{const cv=document.querySelector("canvas");for(const type of ["pointerdown","pointerup","click"])cv.dispatchEvent(new PointerEvent(type,{bubbles:true,clientX:x,clientY:y,pointerId:11,pointerType:"mouse",isPrimary:true,button:0}));}""",[lx,ly])
     assert len(witness(p)["contexts"])==0
     p.mouse.move(lx,ly);p.mouse.down();p.mouse.move(*world(p,[400,450]));p.mouse.up()
     assert len(witness(p)["contexts"])==0
     # First real speaker click must prime inside the real click listener,
     # not merely exploit a later callback's transient activation.
     if reduced=="reduce":
      before=prof(p)["actions"]["hitActions"];p.mouse.dblclick(*world(p,left),delay=0)
      p.wait_for_function("n=>__nativeWorldProfile().actions.hitActions>=n",arg=before+2,timeout=30000)
     else:action(p,left)
     p.wait_for_function("()=>__audioWitness.starts.length>0",timeout=30000)
     w=witness(p);n=len(w["starts"]);assert n==21 and len(w["contexts"])==1 and w["contexts"][0]["trusted"] and w["contexts"][0]["active"] and any(x["trusted"] and x["active"] for x in w["resumes"]) and all(x["state"]=="running" for x in w["starts"]),w
     # Original speaker/TV overlap is speaker-priority, must not toggle TV.
     power=p.evaluate("()=>localStorage.getItem('personalRealm.loungeTvPower')")
     p.wait_for_function("n=>__audioWitness.ends>=n",arg=n,timeout=30000)
     assert len(witness(p)["starts"])==n,"Repeat must not launch second audio graph"
     action(p,overlap);p.wait_for_function("n=>__audioWitness.starts.length>=2*n",arg=n,timeout=30000)
     assert p.evaluate("()=>localStorage.getItem('personalRealm.loungeTvPower')")==power
     p.wait_for_function("n=>__audioWitness.ends>=2*n",arg=n,timeout=30000)
     action(p,right);p.wait_for_function("n=>__audioWitness.starts.length>=3*n",arg=n,timeout=30000)
     assert len(witness(p)["contexts"])==1 and len(witness(p)["starts"])==3*n
     action(p,[266,411]);assert p.evaluate("localStorage.getItem('personalRealm.loungeTvPower')")=="off"
     action(p,[259,458]);assert p.evaluate("localStorage.getItem('personalRealm.loungeTvPower')")=="off"
     final=witness(p)
     row={"reduced":reduced,"firstGraphNotes":n,"graphCount":len(final["starts"])//n,"audioContextCount":len(final["contexts"]),"constructorTrusted":final["contexts"][0],"trustedPrimeResumes":sum(x["trusted"] and x["active"] for x in final["resumes"]),"tvToggleAndWii":True,"repeatTest":reduced=="reduce"}
     report["behavior"].append(row);save()
     assert not p.evaluate("window.__NATIVE_ERROR??null")
    finally:c.close()
   b.close()
  report["pass"]=len(report["proofs"])==2 and all(all(x["same"].values()) for x in report["proofs"]) and len(report["behavior"])==2
  save();print(json.dumps(report,indent=2));assert report["pass"]
 except BaseException as e:report["failure"]=str(e);report["trace"]=traceback.format_exc();save();raise
 finally:srv.shutdown();srv.server_close()
if __name__=="__main__":main(P(sys.argv[1]),P(sys.argv[2]))
