"""One narrow actual A/B parity witness. Previous timing/fault RED stays immutable; no new speed claim."""
import sys,pathlib,json,functools,http.server,threading,hashlib,base64,io,traceback
from PIL import Image,ImageChops
from playwright.sync_api import sync_playwright
stage=pathlib.Path(sys.argv[1]).resolve();out=pathlib.Path(sys.argv[2]).resolve();out.mkdir(exist_ok=True)
class Handler(http.server.SimpleHTTPRequestHandler):
 def log_message(self,*a):pass
 def end_headers(self):self.send_header("Cache-Control","public, max-age=3600");super().end_headers()
server=http.server.ThreadingHTTPServer(("127.0.0.1",0),functools.partial(Handler,directory=str(stage)));threading.Thread(target=server.serve_forever,daemon=True).start()
root=f"http://127.0.0.1:{server.server_port}"
INIT="""(()=>{
Date.now=()=>1800000000000;Math.random=()=>.41;
const nativeRequest=requestAnimationFrame.bind(window),pending=new Map();let i=0,ts=null,last=null,count=0;
window.requestAnimationFrame=fn=>{const id=++i;pending.set(id,fn);return id};window.cancelAnimationFrame=id=>pending.delete(id);
const encode=u=>{let s='';for(let i=0;i<u.length;i+=16384)s+=String.fromCharCode(...u.subarray(i,i+16384));return btoa(s)};
window.__MATCH={pending:()=>pending.size,step:()=>new Promise(resolve=>nativeRequest(real=>{
 if(ts===null)ts=real;else ts+=1000/60;
 const ids=[...pending.keys()];for(const id of ids){const fn=pending.get(id);if(fn){pending.delete(id);fn(ts)}}
 resolve({timestamp:ts,callbacks:ids.length,count});
})),
 capture(frame,commands,view){const canvas=document.querySelector('canvas'),gl=canvas.getContext('webgl2');
 if(!gl||gl.getParameter(gl.FRAMEBUFFER_BINDING)!==null)throw Error('Expected exact accepted native draw to default framebuffer');
 const w=gl.drawingBufferWidth,h=gl.drawingBufferHeight,raw=new Uint8Array(w*h*4);
 gl.readPixels(0,0,w,h,gl.RGBA,gl.UNSIGNED_BYTE,raw);if(gl.getError()!==gl.NO_ERROR)throw Error('Actual raw frame readback failed');
 last={revision:frame.revision,t:frame.t,wallMs:frame.wallMs,reduced:frame.reduced,rooms:JSON.stringify(frame.rooms),portal:JSON.stringify(frame.portalOpening??null),commands:JSON.stringify(commands),view:JSON.stringify(view),raw,w,h,count:++count};
 },
 read(){if(!last)return null;const {raw,...v}=last;return {...v,rawBase64:encode(raw)}}
};
})();"""
def need(v,msg):
 if not v:raise AssertionError(msg)
def css(viewport,p):
 w,h=viewport["width"],viewport["height"];unit=min((w-2*min(26,max(8,w*.012)))/1344,h/862);return ((w-1344*unit)/2+p[0]*unit,(h-756*unit)/2+p[1]*unit)
def sha(v):return hashlib.sha256(v).hexdigest()
report={"previousRedRun":53160939942,"previousRedArtifact":18411475890,"timingScope":"Diagnostic matched accepted frames only, not performance","profiles":{},"errors":[]}
def save(): (out/"report.json").write_text(json.dumps(report,indent=2),encoding="utf8")
def capture(p,profile,phase,arm):
 x=p.evaluate("__MATCH.read()");need(x and x["reduced"] and x["revision"]==p.evaluate("__nativeWorldProfile().actions.revision"),"Actual captured revision must equal accepted source revision")
 raw=base64.b64decode(x.pop("rawBase64"));need(len(raw)==x["w"]*x["h"]*4,"Exact raw dimensions")
 img=Image.frombytes("RGBA",(x["w"],x["h"]),raw).transpose(Image.Transpose.FLIP_TOP_BOTTOM)
 img.save(out/f"{profile}-{arm}-{phase}-raw.png")
 shot=p.screenshot(path=str(out/f"{profile}-{arm}-{phase}-compositor.png"));c=Image.open(io.BytesIO(shot)).convert("RGBA")
 d={key:x.pop(key) for key in ("rooms","portal","commands","view")}
 pstate=p.evaluate("__nativeWorldProfile()");startup=p.evaluate("__STARTUP.read()")
 need(pstate["authority"]["hostPhase"]=="open" and pstate["authority"]["status"]=="ready" and not pstate["authority"]["inputLocked"],"Actual guarded open view")
 state={**x,"hashes":{k:sha(v.encode()) for k,v in d.items()},"roomHashes":{k:sha(json.dumps(v,sort_keys=True).encode()) for k,v in json.loads(d["rooms"]).items()},"rawSHA":sha(raw),"compositorRGBA_SHA":sha(c.tobytes()),"actions":pstate["actions"],"viewport":pstate["viewport"],"sourceSeal":pstate["sourceSeal"],"inputEvents":startup["inputs"],"hostPhase":pstate["authority"]["hostPhase"],"sourceFrames":pstate["sourceCounters"]["frames"],"sourceUploads":pstate["sourceCounters"]["uploads"]}
 return state,img,c
def one(browser,profile,v,dpr,arm):
 ctx=browser.new_context(viewport=v,device_scale_factor=dpr,reduced_motion="reduce");p=ctx.new_page();p.bring_to_front();p.add_init_script(INIT)
 errs=[];p.on("pageerror",lambda e:errs.append(str(e)))
 try:
  p.goto(root+("/test/startup-probe.html?profile=1" if arm=="serial" else "/test/startup-parallel-probe.html?profile=1"),wait_until="commit")
  for _ in range(1000):
   q=p.evaluate("({ready:window.__NATIVE_READY===true,error:window.__NATIVE_ERROR??null,pending:__MATCH.pending()})")
   if q["ready"] or q["error"]:break
   if q["pending"]:p.evaluate("__MATCH.step()")
   else:p.wait_for_timeout(20)
  need(p.evaluate("window.__NATIVE_READY===true"),str(p.evaluate("window.__NATIVE_ERROR??null")))
  first=capture(p,profile,"ready",arm);old=first[0];need(old["sourceFrames"]==1 and old["count"]==1,"First guarded ready frame must be first accepted submission")
  p.mouse.move(*css(v,[895,632]));p.mouse.click(*css(v,[896,631]))
  for _ in range(15):
   if p.evaluate("__MATCH.pending()"):p.evaluate("__MATCH.step()")
   state=p.evaluate("__nativeWorldProfile().actions");need(not p.evaluate("window.__NATIVE_ERROR??null"),"Native error after trusted action")
   if state["hitActions"]==old["actions"]["hitActions"]+1:break
  clicked=capture(p,profile,"click",arm);need(clicked[0]["actions"]["hitActions"]==old["actions"]["hitActions"]+1 and clicked[0]["sourceFrames"]>old["sourceFrames"] and any(e["type"]=="click" and e["accepted"] for e in clicked[0]["inputEvents"]),"Exact original pointer accepted and subsequent source drawn")
  need(not errs,str(errs))
  return {"ready":first,"click":clicked}
 finally:ctx.close()
def cmp(a,b):
 sa,ra,ca=a;sb,rb,cb=b
 exact_keys=("revision","t","wallMs","reduced","hashes","roomHashes","viewport","sourceFrames","sourceUploads","count")
 state_match={k:sa[k]==sb[k] for k in exact_keys}
 def diff(a,b):
  d=ImageChops.difference(a,b);return {"peak":max(x[1] for x in d.getextrema()),"changed":sum(any(x) for x in d.getdata()),"bbox":d.getbbox()}
 raw=diff(ra,rb);compositor=diff(ca,cb);return {"serial":sa,"parallel4":sb,"matchedState":state_match,"mismatchedRooms":[k for k,v in sa["roomHashes"].items() if sb["roomHashes"].get(k)!=v],"raw":raw,"compositor":compositor,"exact":all(state_match.values()) and raw["peak"]==compositor["peak"]==0}
try:
 with sync_playwright() as pw:
  browser=pw.chromium.launch(headless=False,args=["--use-angle=swiftshader","--enable-unsafe-swiftshader","--no-first-run"])
  for name,v,dpr in (("desktop",{"width":1000,"height":700},1),("compact",{"width":390,"height":844},2)):
   a=one(browser,name,v,dpr,"serial");b=one(browser,name,v,dpr,"parallel4")
   report["profiles"][name]={phase:cmp(a[phase],b[phase]) for phase in ("ready","click")};save()
  browser.close()
except Exception as e:report["errors"].append({"error":str(e),"traceback":traceback.format_exc()})
finally:server.shutdown();server.server_close();save()
print(json.dumps({"profiles":{p:{phase:{k:v[k] for k in ("matchedState","mismatchedRooms","raw","compositor","exact")} for phase,v in a.items()} for p,a in report["profiles"].items()},"errors":report["errors"]}))
if report["errors"] or len(report["profiles"])!=2 or not all(v["exact"] for a in report["profiles"].values() for v in a.values()):raise SystemExit(1)
