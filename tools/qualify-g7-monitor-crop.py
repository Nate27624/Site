"""Verify G7 monitor crop bytes on real WebGL and correct atomic fault witness.
The fault receipt is captured at the first upload of the same failing batch,
not earlier in another RAF; uncommitted data must never become a ready frame.
"""
import functools,http.server,json,pathlib,sys,threading,traceback
from playwright.sync_api import sync_playwright
P=pathlib.Path
BASE="9ce96dcdcde5836d88d95d021e5dc19822e32a3a"
CAND="adbb4609c417042f93dd02e70011fd2307ffd46a"
INIT=r"""(()=>{
 let monitor=null,crt=null,diagnostic=false,armed=false,cropCalls=0,before=null;
 const original=WebGL2RenderingContext.prototype.texSubImage2D;
 window.__armCropFault=()=>{armed=true;cropCalls=0;before=null;};
 window.__faultCropWitness=()=>({cropCalls,before});
 WebGL2RenderingContext.prototype.texSubImage2D=function(...a){
   const source=a.length===7?a[6]:a.length===9?a[8]:null;
   const isMonitor=source?.width===514&&source?.height===191&&(source instanceof OffscreenCanvas||source instanceof HTMLCanvasElement);
   if(!diagnostic&&armed&&isMonitor&&a.length===9){
      cropCalls++;
      if(cropCalls===1){const p=window.__nativeWorldProfile();before={submitted:p.scheduler.submitted,frames:p.sourceCounters.frames,screen:p.sourceCounters.persistentScreens,actor:p.sourceCounters.sharedActorTransaction,typed:p.sourceCounters.typedGestures};}
      if(cropCalls===2)return original.apply(this,[0,...a.slice(1)]);
   }
   const result=original.apply(this,a);
   if(!diagnostic&&isMonitor)monitor={gl:this,tex:this.getParameter(this.TEXTURE_BINDING_2D),source};
   else if(!diagnostic&&a.length===7&&a[2]===133&&source instanceof OffscreenCanvas&&source.width<=80&&source.height<=73)crt={gl:this,tex:this.getParameter(this.TEXTURE_BINDING_2D),source,offset:a.slice(2,4)};
   return result;
 };
 window.__actualCropRead=()=>{
   if(!monitor||!crt||monitor.tex!==crt.tex||monitor.gl!==crt.gl)throw Error("No same accepted CRT/monitor texture");
   const {gl,tex,source}=monitor,H=191,W=514;
   const fb=gl.createFramebuffer(),oldDraw=gl.getParameter(gl.DRAW_FRAMEBUFFER_BINDING),oldRead=gl.getParameter(gl.READ_FRAMEBUFFER_BINDING),oldTexture=gl.getParameter(gl.TEXTURE_BINDING_2D);
   const keys=[gl.UNPACK_ROW_LENGTH,gl.UNPACK_SKIP_PIXELS,gl.UNPACK_SKIP_ROWS,gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL,gl.UNPACK_FLIP_Y_WEBGL],stores=keys.map(k=>gl.getParameter(k));
   const reference=gl.createTexture(),actual=new Uint8Array(W*H*4),expected=new Uint8Array(actual.length);
   const read=(tex,arr)=>{gl.bindFramebuffer(gl.FRAMEBUFFER,fb);gl.framebufferTexture2D(gl.FRAMEBUFFER,gl.COLOR_ATTACHMENT0,gl.TEXTURE_2D,tex,0);if(gl.checkFramebufferStatus(gl.FRAMEBUFFER)!==gl.FRAMEBUFFER_COMPLETE)throw Error("Crop framebuffer incomplete");gl.readPixels(0,0,W,H,gl.RGBA,gl.UNSIGNED_BYTE,arr);if(gl.getError()!==gl.NO_ERROR||gl.isContextLost())throw Error("Crop framebuffer read failed")};
   diagnostic=true;
   try{
     read(tex,actual);gl.bindTexture(gl.TEXTURE_2D,reference);gl.texImage2D(gl.TEXTURE_2D,0,gl.RGBA8,W,H,0,gl.RGBA,gl.UNSIGNED_BYTE,null);
     keys.forEach((k,i)=>gl.pixelStorei(k,i<3?0:true));
     gl.texSubImage2D(gl.TEXTURE_2D,0,0,0,gl.RGBA,gl.UNSIGNED_BYTE,source);
     gl.texSubImage2D(gl.TEXTURE_2D,0,...crt.offset,gl.RGBA,gl.UNSIGNED_BYTE,crt.source);
     read(reference,expected);
     const supports=[[50,H-54-91,79,91],[205,H-24-85,86,85],[373,H-36-88,85,88],[...crt.offset,crt.source.width,crt.source.height]];
     const rows=supports.map(([x,y,w,h])=>{let peak=0,changed=0;for(let b=y;b<y+h;b++)for(let a=x;a<x+w;a++){let max=0;for(let k=0;k<4;k++)max=Math.max(max,Math.abs(actual[(b*W+a)*4+k]-expected[(b*W+a)*4+k]));if(max)changed++;peak=Math.max(peak,max);}return {rect:[x,y,w,h],peak,changed};});
     return {rows,stats:window.__nativeWorldProfile().sourceCounters.persistentScreens,viewport:window.__nativeWorldProfile().viewport};
   }finally{gl.bindFramebuffer(gl.DRAW_FRAMEBUFFER,oldDraw);gl.bindFramebuffer(gl.READ_FRAMEBUFFER,oldRead);gl.deleteFramebuffer(fb);gl.bindTexture(gl.TEXTURE_2D,oldTexture);gl.deleteTexture(reference);keys.forEach((k,i)=>gl.pixelStorei(k,stores[i]));diagnostic=false;}
 };
})();"""
class Quiet(http.server.SimpleHTTPRequestHandler):
 def log_message(self,*a):pass
def main(root,out):
 out.mkdir()
 report={"scope":"actual hosted software exact sampled screen bytes and aligned fault receipt; not physical fps","samples":[],"ab":[],"fault":None,"pass":False}
 def save():(out/"report.json").write_text(json.dumps(report,indent=2))
 server=http.server.ThreadingHTTPServer(("127.0.0.1",0),functools.partial(Quiet,directory=str(root)));threading.Thread(target=server.serve_forever,daemon=True).start()
 origin=f"http://127.0.0.1:{server.server_port}"
 def open_arm(b,arm,viewport,dpr,instrument=False,off=False):
  ctx=b.new_context(viewport=viewport,device_scale_factor=dpr);p=ctx.new_page()
  if instrument:p.add_init_script(INIT)
  if off:p.add_init_script("localStorage.setItem('personalRealm.loungeTvPower','off');")
  p.goto(origin+"/"+arm+"/test/g7-monitor-crop.html?profile=1&softwareCorrectness=1",wait_until="domcontentloaded")
  p.wait_for_function("window.__NATIVE_READY===true||window.__NATIVE_ERROR",timeout=90000)
  assert p.evaluate("window.__NATIVE_READY===true"),p.evaluate("window.__NATIVE_ERROR??null")
  d=p.evaluate("__nativeWorldProfile()")
  assert d["sourceSeal"]["buildCommit"]==(BASE if arm=="base" else CAND) and d["device"]["gpuWitness"]["correctnessOnly"]
  return ctx,p
 def prof(p):return p.evaluate("__nativeWorldProfile()")
 def click(p,point):
  v=prof(p)["viewport"];sx,sy,ox,oy=v["projection"];x=(ox+sx*point[0])*v["cssWidth"]/v["backingWidth"];y=(oy+sy*point[1])*v["cssHeight"]/v["backingHeight"];p.mouse.click(x,y)
 def wait_frames(p,n):
  f=prof(p)["sourceCounters"]["frames"];p.wait_for_function("(f)=>__nativeWorldProfile().sourceCounters.frames>=f",arg=f+n,timeout=90000,polling=200)
 def capture(p,label):
  a=p.evaluate("__actualCropRead()");assert a["stats"]["cropOnly"] and all(r["peak"]==0 and r["changed"]==0 for r in a["rows"]),a
  assert a["stats"]["monitorBytes"]==87916*a["stats"]["monitorUploads"] and a["stats"]["monitorTransferCalls"]==3*a["stats"]["monitorUploads"]
  report["samples"].append({"label":label,**a});save()
 try:
  with sync_playwright() as pw:
   b=pw.chromium.launch(headless=True,args=["--use-angle=swiftshader","--enable-unsafe-swiftshader"])
   # Untouched software-only rendering and matched physical-size measurements.
   for arm in ("base","patch","patch","base"):
    ctx,p=open_arm(b,arm,{"width":1536,"height":791},2.5,off=True)
    try:
     wait_frames(p,6);start=prof(p);wait_frames(p,24);end=prof(p)
     a=start["sourceCounters"]["persistentScreens"];c=end["sourceCounters"]["persistentScreens"];frames=end["sourceCounters"]["frames"]-start["sourceCounters"]["frames"]
     report["ab"].append({"arm":arm,"frames":frames,"monitorBytesPerSubmit":(c["monitorBytes"]-a["monitorBytes"])/frames,"crtBytesPerSubmit":(c["crtBytes"]-a["crtBytes"])/frames,"stats":end["profiler"]["callbackWorkMs"],"simulation":end["profiler"]["simulationPhaseCpuMs"],"render":end["profiler"]["renderAttemptCpuMs"]});save()
    finally:ctx.close()
   # Actual current accepted texture contents, reference full upload + same CRT.
   ctx,p=open_arm(b,"patch",{"width":1280,"height":800},1,instrument=True,off=True)
   try:
    wait_frames(p,6);capture(p,"off-desktop")
    click(p,(266,411));p.wait_for_function("localStorage.getItem('personalRealm.loungeTvPower')==='on'",timeout=20000);wait_frames(p,4);capture(p,"fire-0");wait_frames(p,4);capture(p,"fire-1")
    click(p,(266,411));p.wait_for_function("localStorage.getItem('personalRealm.loungeTvPower')==='off'",timeout=20000);wait_frames(p,3);capture(p,"off-before-resize")
    p.set_viewport_size({"width":390,"height":844});p.wait_for_function("()=>__nativeWorldProfile().viewport.cssWidth===390&&!__nativeWorldProfile().authority.inputLocked",timeout=45000);wait_frames(p,4);capture(p,"compact")
   finally:ctx.close()
   # Fault arm may be followed by other normal RAFs before upload; compare
   # against first crop of the actual failing transaction, then post-abort.
   ctx,p=open_arm(b,"patch",{"width":960,"height":640},1,instrument=True,off=True)
   try:
    wait_frames(p,5);p.evaluate("__armCropFault()")
    p.wait_for_function("window.__NATIVE_ERROR",timeout=30000)
    f=p.evaluate("()=>({witness:__faultCropWitness(),failure:window.__monitorCropFailure,error:window.__NATIVE_ERROR})")
    report["fault"]=f;save()
    assert f["witness"]["cropCalls"]==3 and "GL error 0x500 after shared dirty batch" in f["error"],f
    old=f["witness"]["before"];after=f["failure"];assert after["submitted"]==old["submitted"] and after["backend"]["frames"]==old["frames"],f
    screen=after["backend"]["persistentScreens"]
    for k in ("monitorUploads","monitorTransferCalls","monitorBytes","crtUploads","crtBytes","commits"):assert screen[k]==old["screen"][k],(k,f)
    assert screen["textureCount"]==0 and screen["monitorRevision"] is None and screen["crtSerial"] is None
    for k in ("frames","acceptedBytes"):assert after["backend"]["sharedActorTransaction"][k]==old["actor"][k],(k,f)
    assert after["backend"]["typedGestures"]["uploads"]==old["typed"]["uploads"] and after["backend"]["typedGestures"]["committedLanes"]==0
   finally:ctx.close()
   b.close()
  report["pass"]=True;save();print(json.dumps(report,indent=2))
 except BaseException as e:report["failure"]=str(e);report["trace"]=traceback.format_exc();save();raise
 finally:server.shutdown();server.server_close()
if __name__=="__main__":main(P(sys.argv[1]),P(sys.argv[2]))
