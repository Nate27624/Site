"""Actual full53 portal-opening-only software correctness, trusted click/visibility cohorts."""
from pathlib import Path
from functools import partial
from http.server import ThreadingHTTPServer,SimpleHTTPRequestHandler
import argparse,base64,hashlib,io,json,math,threading
from PIL import Image,ImageChops
from playwright.sync_api import sync_playwright
sha=lambda b:hashlib.sha256(b).hexdigest()
INIT=r"""(()=>{
 let dynamic=null,fore=null,ordered=null,prefix=null,armed=true,uploads=0;
 const raw=WebGL2RenderingContext.prototype.texSubImage2D;
 WebGL2RenderingContext.prototype.texSubImage2D=function(...a){
  const v=raw.apply(this,a);
  if(a.length===7&&a[6]?.width===184&&a[6]?.height===225&&a[6] instanceof HTMLCanvasElement){dynamic={gl:this,tex:this.getParameter(this.TEXTURE_BINDING_2D)};uploads++;}
  if(a.length===7&&a[6]?.width===223&&a[6]?.height===124&&a[6] instanceof ImageBitmap){fore={gl:this,tex:this.getParameter(this.TEXTURE_BINDING_2D)};}
  return v;
 };
 const draw=WebGL2RenderingContext.prototype.drawArrays;
 function frame(gl){
  const w=gl.drawingBufferWidth,h=gl.drawingBufferHeight,b=new Uint8Array(w*h*4),out=new Uint8ClampedArray(b.length);
  gl.readPixels(0,0,w,h,gl.RGBA,gl.UNSIGNED_BYTE,b);
  if(gl.getError()!==gl.NO_ERROR)throw Error("Ordered threshold read guard");
  for(let y=0;y<h;y++)out.set(b.subarray((h-1-y)*w*4,(h-y)*w*4),y*w*4);
  const c=document.createElement("canvas");c.width=w;c.height=h;c.getContext("2d",{alpha:false}).putImageData(new ImageData(out,w,h),0,0);
  return c.toDataURL("image/png").split(",")[1];
 }
 WebGL2RenderingContext.prototype.drawArrays=function(...a){
  const target=armed&&dynamic&&fore&&this===dynamic.gl&&this===fore.gl&&a[0]===this.TRIANGLES&&a[1]===0&&a[2]===6&&this.getParameter(this.DRAW_FRAMEBUFFER_BINDING)===null,tex=target?this.getParameter(this.TEXTURE_BINDING_2D):null;
  if(tex===dynamic?.tex)prefix=frame(this);
  const v=draw.apply(this,a);
  if(target&&prefix&&tex===fore?.tex){ordered={prefix,post:frame(this),uploads};prefix=null;armed=false;}
  return v;
 };
 window.__ARM_THRESHOLD=()=>{armed=true;ordered=null;prefix=null;};
 window.__READ_THRESHOLD=()=>{
  if(!dynamic||!ordered)throw Error("No actual ordered threshold capture");
  const {gl,tex}=dynamic,draw=gl.getParameter(gl.DRAW_FRAMEBUFFER_BINDING),read=gl.getParameter(gl.READ_FRAMEBUFFER_BINDING),f=gl.createFramebuffer(),b=new Uint8Array(184*225*4);
  try{gl.bindFramebuffer(gl.FRAMEBUFFER,f);gl.framebufferTexture2D(gl.FRAMEBUFFER,gl.COLOR_ATTACHMENT0,gl.TEXTURE_2D,tex,0);
   if(gl.checkFramebufferStatus(gl.FRAMEBUFFER)!==gl.FRAMEBUFFER_COMPLETE)throw Error("Threshold texture FBO");
   gl.readPixels(0,0,184,225,gl.RGBA,gl.UNSIGNED_BYTE,b);if(gl.getError()!==gl.NO_ERROR||gl.isContextLost())throw Error("Threshold local GPU guard");
  }finally{gl.bindFramebuffer(gl.DRAW_FRAMEBUFFER,draw);gl.bindFramebuffer(gl.READ_FRAMEBUFFER,read);gl.deleteFramebuffer(f);}
  let s="";for(let i=0;i<b.length;i+=8192)s+=String.fromCharCode(...b.subarray(i,i+8192));return {...ordered,local:btoa(s)};
 };
})();"""
class Handler(SimpleHTTPRequestHandler):
    protocol_version="HTTP/1.1"
    extensions_map={**SimpleHTTPRequestHandler.extensions_map,".js":"text/javascript"}
    def log_message(self,*a):pass
class Server(ThreadingHTTPServer):daemon_threads=True
def image64(v):return Image.open(io.BytesIO(base64.b64decode(v))).convert("RGBA")
def peak(a,b,mask=None):
    d=ImageChops.difference(a,b);q=ImageChops.lighter(ImageChops.lighter(d.getchannel("R"),d.getchannel("G")),ImageChops.lighter(d.getchannel("B"),d.getchannel("A")))
    hist=q.histogram();res={"peak":q.getextrema()[1],"changed":sum(hist[1:]),"gt1":sum(hist[2:]),"gt5":sum(hist[6:])}
    if mask is not None:
        res["outsidePeak"]=ImageChops.multiply(q,ImageChops.invert(mask)).getextrema()[1]
        res["insideChanged"]=sum(ImageChops.multiply(q,mask).histogram()[1:])
    return res,d
def main(stage,out):
    out.mkdir(parents=True,exist_ok=True);rows={line.split("  ",1)[1]:line.split("  ",1)[0] for line in (stage.parent/"stage.sha256").read_text().splitlines()}
    found={f.relative_to(stage.parent).as_posix():sha(f.read_bytes()) for f in stage.rglob("*") if f.is_file()}
    assert len(rows)==104 and rows==found
    report={"scope":"private actual full53 opening plus threshold and original foreground; no full passage/flight","physicalDeviceVerified":False,"performanceMeasured":False,"releaseGatePass":False,"fullWorld":False,"thresholdQualified":False,"passageQualified":False,"flightQualified":False,"strictPass":False,"samples":[],"actions":[],"pageErrors":[]}
    def save(): (out/"report.json").write_text(json.dumps(report,indent=2,sort_keys=True))
    save()
    server=Server(("127.0.0.1",0),partial(Handler,directory=str(stage)));threading.Thread(target=server.serve_forever,daemon=True).start()
    url=f"http://127.0.0.1:{server.server_port}/test/native-portal-opening-actual.html?diagnostic=1&softwareCorrectness=1&portal=1&threshold="
    def snapshot(p):return p.evaluate("()=>window.__PORTAL_DIAG.snapshot()")
    def capture(p,first=False,arm=False):
        if arm:p.evaluate("()=>window.__ARM_THRESHOLD()")
        return p.evaluate("()=>window.__PORTAL_DIAG."+("first()" if first else "capture()"))
    def click(p,target):
        rect=p.evaluate("(target)=>window.__PORTAL_DIAG.targets()[target]",target)
        v=snapshot(p)["view"];x=v["left"]+(rect[0]+rect[2]/2)*v["unit"];y=v["top"]+(rect[1]+rect[3]/2)*v["unit"]
        p.mouse.click(x,y);return [x,y]
    def mask_for(p,im):
        v=snapshot(p)["view"];boxes=p.evaluate("()=>{const t=window.__PORTAL_DIAG.targets();return [t.threshold,t.foreground]}")
        sx,sy,ox,oy=v["projection"];m=Image.new("L",im.size,0)
        for x,y,w,h in boxes:
            l,t,r,b=[math.floor(x*sx+ox)-2,math.floor(y*sy+oy)-2,math.ceil((x+w)*sx+ox)+2,math.ceil((y+h)*sy+oy)+2]
            m.paste(255,(max(0,l),max(0,t),min(im.width,r),min(im.height,b)))
        return m
    def compare(p,base,cap,label):
        assert base["revision"]==cap["revision"],(base["revision"],cap["revision"])
        pose=cap["portal"]["threshold"]["pose"];raw=p.evaluate("()=>window.__READ_THRESHOLD()")
        assert raw["uploads"]==cap["thresholdCost"]["uploads"],(raw["uploads"],cap["thresholdCost"])
        local=Image.frombytes("RGBA",(184,225),base64.b64decode(raw["local"]))
        literal=Image.frombytes("RGBA",(184,225),base64.b64decode(p.evaluate("q=>window.__PORTAL_DIAG.referenceThresholdLocal(q)",pose)))
        loc,ld=peak(local,literal)
        pre=image64(raw["prefix"]);post=image64(raw["post"]);expected=image64(p.evaluate("([pose,base])=>window.__PORTAL_DIAG.referenceThresholdContext(pose,base)",[pose,raw["prefix"]]))
        m=mask_for(p,pre);ctx,cd=peak(expected,post,m);final=image64(cap["raw"]);before=image64(base["raw"]);ab,d=peak(before,final,m)
        for k,im in [("prefix",pre),("post",post),("literal",expected),("ordered-diff",cd),("baseline",before),("actual",final),("final-diff",d),("local",local),("local-literal",literal),("local-diff",ld)]:
            im.save(out/(label+"-"+k+".png"))
        report["samples"].append({"label":label,"pose":pose,"local":loc,"ordered":ctx,"wholeScene":ab,"cost":cap["thresholdCost"],"revision":cap["revision"]});save()
    try:
      with sync_playwright() as pw:
        browser=pw.chromium.launch(headless=False,args=["--use-gl=angle","--use-angle=swiftshader","--enable-unsafe-swiftshader","--disable-gpu-sandbox"])
        def arm(enabled,reduced="no-preference"):
            c=browser.new_context(viewport={"width":960,"height":640},device_scale_factor=1,reduced_motion=reduced);p=c.new_page();p.add_init_script(INIT)
            p.on("pageerror",lambda e:report["pageErrors"].append(str(e)))
            p.goto(url+str(int(enabled)),wait_until="domcontentloaded");p.wait_for_function("window.__NATIVE_READY||window.__NATIVE_ERROR",timeout=45000)
            err=p.evaluate("window.__NATIVE_ERROR||null");assert err is None,err
            s=snapshot(p);assert s["thresholdEnabled"]==enabled and s["runtime"]["status"]=="ready" and s["runtime"]["submitted"]==1 and s["host"]["phase"]=="open" and "swiftshader" in s["witness"]["renderer"].lower()
            return c,p
        c,p=arm(False);base0=capture(p,True);click(p,"stone");capture(p);p.evaluate("()=>window.__PORTAL_DIAG.step(12)");base1=capture(p);c.close()
        c,p=arm(True);now0=capture(p,True);compare(p,base0,now0,"rest")
        before=snapshot(p)["runtime"]["portalOpeningActions"];point=click(p,"stone");capture(p);p.evaluate("()=>window.__PORTAL_DIAG.step(12)");now1=capture(p,arm=True)
        after=snapshot(p)["runtime"]["portalOpeningActions"];report["actions"].append({"target":"stone","css":point,"before":before,"after":after});save()
        assert after==before+1 and now1["portal"]["threshold"]["pose"]["pulse"]>0
        compare(p,base1,now1,"active")
        c.close()
        c,p=arm(True,"reduce");first=capture(p,True);click(p,"door");last=capture(p,arm=True);r=snapshot(p)["runtime"]
        report["reduced"]={"sourceActions":r["portalOpeningActions"],"pose":last["portal"]["threshold"]["pose"],"uploads":last["thresholdCost"]["uploads"]};save()
        assert report["reduced"]["sourceActions"]==0 and report["reduced"]["pose"]["pulse"]==0 and report["reduced"]["uploads"]==1
        c.close();browser.close()
      report["strictPass"]=not report["pageErrors"] and len(report["samples"])==2 and all(x["local"]["peak"]<=1 and x["ordered"]["peak"]<=1 and x["ordered"]["outsidePeak"]==0 and x["wholeScene"]["outsidePeak"]==0 for x in report["samples"]) and report["samples"][0]["wholeScene"]["peak"]<=1 and report["samples"][1]["wholeScene"]["insideChanged"]>0
      report["thresholdQualified"]=report["strictPass"];save()
    except BaseException as exc:
      report["error"]=repr(exc);save();raise
    finally:server.shutdown()
    print(json.dumps(report,indent=2));assert report["strictPass"],"Strict threshold local/context/idle and whole-outside gate RED"
if __name__=="__main__":
    p=argparse.ArgumentParser();p.add_argument("stage",type=Path);p.add_argument("out",type=Path);a=p.parse_args();main(a.stage.resolve(),a.out.resolve())
