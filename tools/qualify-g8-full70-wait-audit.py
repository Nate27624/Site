"""Actual matched full70 source with test-only existing method wall-time attribution."""
import functools,http.server,json,pathlib,sys,threading,traceback,time,math
from playwright.sync_api import sync_playwright
P=pathlib.Path
class Quiet(http.server.SimpleHTTPRequestHandler):
 protocol_version="HTTP/1.1"
 def log_message(self,*a):pass
class Server(http.server.ThreadingHTTPServer):
 request_queue_size=128
 daemon_threads=True
 allow_reuse_address=True
WITNESS="""(()=>{
 let current=null;
 const dist=a=>{a=a.slice().sort((x,y)=>x-y);const q=p=>a.length?a[Math.min(a.length-1,Math.ceil(a.length*p)-1)]:null;return {count:a.length,p50:q(.5),p95:q(.95),p99:q(.99),max:a.length?a.at(-1):null};};
 globalThis.__auditGL=(key,obj,method,...args)=>{
   const a=current;
   if(!a)return Reflect.apply(obj[method],obj,args);
   const start=performance.now();
   try{return Reflect.apply(obj[method],obj,args);}
   finally{const elapsed=performance.now()-start,r=a.rows[key]??={count:0,total:0,values:[],max:0};r.count++;r.total+=elapsed;r.max=Math.max(elapsed,r.max);if(r.values.length<10000)r.values.push(elapsed);}
 };
 globalThis.__auditFrameBegin=()=>current?performance.now():null;
 globalThis.__auditFrameEnd=t=>{if(current&&t!==null){current.frames++;current.submit.push(performance.now()-t);}};
 globalThis.__auditStart=()=>{current={start:performance.now(),rows:{},frames:0,submit:[]};};
 globalThis.__auditStop=()=>{const a=current;current=null;const rows=Object.entries(a.rows).map(([key,r])=>({key,count:r.count,total:r.total,perFrame:r.total/a.frames,callsPerFrame:r.count/a.frames,dist:dist(r.values),max:r.max})).sort((x,y)=>y.total-x.total);return {durationMs:performance.now()-a.start,frames:a.frames,submit:dist(a.submit),rows};};
 globalThis.__auditCount=()=>current?.frames??0;
})()"""
def main(root,out):
 out.mkdir();report={"scope":"exact full70 actual hosted SwiftShader, test-only attribution of existing calls; no additional query/readback or physical FPS claim","pass":False,"phases":[]}
 def save():
  (out/"report.json").write_text(json.dumps(report,indent=2));print("AUDIT_RESULT",json.dumps(report),flush=True)
 srv=Server(("127.0.0.1",0),functools.partial(Quiet,directory=str(root)));threading.Thread(target=srv.serve_forever,daemon=True).start()
 origin=f"http://127.0.0.1:{srv.server_port}"
 def profile(p):return p.evaluate("__nativeWorldProfile()")
 def wait(p,expr,timeout=90000):p.wait_for_function(f"()=>({expr})||window.__NATIVE_ERROR",timeout=timeout);assert not p.evaluate("window.__NATIVE_ERROR??null"),p.evaluate("window.__NATIVE_ERROR??null")
 def click(p,point):
  v=profile(p)["viewport"];sx,sy,ox,oy=v["projection"];xy=((ox+sx*point[0])*v["cssWidth"]/v["backingWidth"],(oy+sy*point[1])*v["cssHeight"]/v["backingHeight"])
  p.mouse.move(*xy);p.wait_for_timeout(80);p.mouse.click(*xy)
 def summary(p,name,before):
  a=p.evaluate("__auditStop()");q=profile(p);assert a["frames"]>0
  a["name"]=name;a["renderer"]=q["device"]["gpuWitness"]["renderer"];a["viewport"]=q["viewport"]
  a["sourceBefore"]=before["sourceCounters"];a["sourceAfter"]=q["sourceCounters"];a["ownerCpu"]=q["ownerCpu"];a["gpuElapsed"]=q["gpuElapsed"];a["profiler"]=q["profiler"]
  report["phases"].append(a);print("AUDIT_PHASE",json.dumps({k:v for k,v in a.items() if k in ["name","frames","durationMs","submit","rows"]}),flush=True)
  (out/"report.json").write_text(json.dumps(report,indent=2))
 try:
  with sync_playwright() as pw:
   b=pw.chromium.launch(headless=True,args=["--use-angle=swiftshader","--enable-unsafe-swiftshader"])
   # Match actual user G7 CSS and DPR (backing chosen by current product).
   c=b.new_context(viewport={"width":1536,"height":791},device_scale_factor=2.5);p=c.new_page();errors=[];p.on("pageerror",lambda e:errors.append(str(e)));p.add_init_script(WITNESS)
   p.goto(f"{origin}/test/g7-coalesce.html?profile=1&softwareCorrectness=1",wait_until="domcontentloaded");wait(p,"window.__NATIVE_READY===true")
   q=profile(p);assert q["sourceSeal"]["buildCommit"]=="4a367796e1068f6583742a725f5238a834fa59d4" and q["device"]["gpuWitness"]["correctnessOnly"] and q["sourceCounters"]["gearCels"]["uploads"]==1
   f=q["sourceCounters"]["frames"];wait(p,f"__nativeWorldProfile().sourceCounters.frames>={f+12}")
   for name in ["idle","movement","daily","workshop-projector-gear"]:
    before=profile(p);p.evaluate("__auditStart()")
    if name=="movement":
     for i in range(160):
      x=340+(i%40)*12;y=420+80*math.sin(i/9);p.mouse.move(x,y);p.wait_for_timeout(14)
    elif name=="daily":
     e=p.locator("#daily-deep-dive .trigger").bounding_box();assert e
     p.mouse.move(200,400);p.mouse.move(e["x"]+e["width"]/2,e["y"]+e["height"]/2);p.mouse.move(e["x"]+e["width"]/2+2,e["y"]+e["height"]/2)
     wait(p,"document.querySelector('#daily-deep-dive').shadowRoot.querySelector('dialog').open",30000)
     p.wait_for_timeout(1200);p.keyboard.press("Escape");p.wait_for_timeout(300);p.mouse.move(200,400)
    elif name=="workshop-projector-gear":
     for point in [[904.85,582.56],[962.95,597.16],[1125.359375,587.4434375],[726,322]]:click(p,point)
    wait(p,"__auditCount()>=180",90000);summary(p,name,before)
   assert not errors,errors;report["pass"]=True;c.close();b.close()
 except Exception as e:
  report["error"]=str(e);traceback.print_exc();raise
 finally:save();srv.shutdown()
if __name__=="__main__":main(P(sys.argv[1]),P(sys.argv[2]))
