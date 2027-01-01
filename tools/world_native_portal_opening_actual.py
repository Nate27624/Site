"""Actual full53 portal-opening-only software correctness, trusted click/visibility cohorts."""
from pathlib import Path
from functools import partial
from http.server import ThreadingHTTPServer,SimpleHTTPRequestHandler
import argparse,base64,hashlib,io,json,math,threading
from PIL import Image,ImageChops
from playwright.sync_api import sync_playwright
sha=lambda b:hashlib.sha256(b).hexdigest()
INIT=r"""(()=>{
 let slot=null,transferCalls=0,ordered=null;
 const orig=WebGL2RenderingContext.prototype.texSubImage2D;
 WebGL2RenderingContext.prototype.texSubImage2D=function(...a){
  const tex=this.getParameter(this.TEXTURE_BINDING_2D);
  const value=orig.apply(this,a);
  if(a.length===9&&a[4]===111&&a[5]===239&&a[8]?.width===185&&a[8]?.height===300){
   transferCalls++;slot={gl:this,tex,witness:[this.getParameter(this.UNPACK_ROW_LENGTH),this.getParameter(this.UNPACK_SKIP_PIXELS),this.getParameter(this.UNPACK_SKIP_ROWS),this.getParameter(this.UNPACK_PREMULTIPLY_ALPHA_WEBGL),this.getParameter(this.UNPACK_FLIP_Y_WEBGL)]};
  }return value;
 };
 const draw=WebGL2RenderingContext.prototype.drawArrays;
 function frame(gl){
  const w=gl.drawingBufferWidth,h=gl.drawingBufferHeight,b=new Uint8Array(w*h*4),out=new Uint8ClampedArray(b.length);
  gl.readPixels(0,0,w,h,gl.RGBA,gl.UNSIGNED_BYTE,b);
  if(gl.getError()!==gl.NO_ERROR)throw Error("Ordered prefix read guard");
  for(let y=0;y<h;y++)out.set(b.subarray((h-1-y)*w*4,(h-y)*w*4),y*w*4);
  const c=document.createElement("canvas");c.width=w;c.height=h;c.getContext("2d",{alpha:false}).putImageData(new ImageData(out,w,h),0,0);
  return c.toDataURL("image/png").split(",")[1];
 }
 WebGL2RenderingContext.prototype.drawArrays=function(...a){
  const target=slot&&this===slot.gl&&a[0]===this.TRIANGLES&&a[1]===0&&a[2]===6&&this.getParameter(this.TEXTURE_BINDING_2D)===slot.tex&&this.getParameter(this.DRAW_FRAMEBUFFER_BINDING)===null;
  if(!target)return draw.apply(this,a);
  const prefix=frame(this),value=draw.apply(this,a),post=frame(this);
  ordered={prefix,post,transferCalls};return value;
 };
 window.__READ_PORTAL_ORDERED=()=>ordered;
 window.__READ_PORTAL_TEXTURE=()=>{
  if(!slot)throw Error("No actual portal crop GPU transfer");
  const {gl,tex,witness}=slot,draw=gl.getParameter(gl.DRAW_FRAMEBUFFER_BINDING),read=gl.getParameter(gl.READ_FRAMEBUFFER_BINDING),f=gl.createFramebuffer(),b=new Uint8Array(111*239*4);
  try{gl.bindFramebuffer(gl.FRAMEBUFFER,f);gl.framebufferTexture2D(gl.FRAMEBUFFER,gl.COLOR_ATTACHMENT0,gl.TEXTURE_2D,tex,0);
   if(gl.checkFramebufferStatus(gl.FRAMEBUFFER)!==gl.FRAMEBUFFER_COMPLETE)throw Error("Portal actual texture read FBO");
   gl.readPixels(0,0,111,239,gl.RGBA,gl.UNSIGNED_BYTE,b);
   if(gl.getError()!==gl.NO_ERROR||gl.isContextLost())throw Error("Portal actual texture read guard");
  }finally{gl.bindFramebuffer(gl.DRAW_FRAMEBUFFER,draw);gl.bindFramebuffer(gl.READ_FRAMEBUFFER,read);gl.deleteFramebuffer(f);}
  let s="";for(let i=0;i<b.length;i+=8192)s+=String.fromCharCode(...b.subarray(i,i+8192));return {bytes:btoa(s),transferCalls,witness};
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
    assert len(rows)==101 and rows==found
    report={"scope":"actual separate full53 same packed single GPU world with opt-in original opening only; not threshold/full passage/flight","physicalDeviceVerified":False,"performanceMeasured":False,"fullWorld":False,"releaseGatePass":False,"thresholdQualified":False,"passageQualified":False,"flightQualified":False,"strictPass":False,"samples":[],"local":[],"actions":[],"visibility":{},"pageErrors":[]}
    def save(): (out/"report.json").write_text(json.dumps(report,indent=2,sort_keys=True))
    save()
    server=Server(("127.0.0.1",0),partial(Handler,directory=str(stage)));threading.Thread(target=server.serve_forever,daemon=True).start()
    url=f"http://127.0.0.1:{server.server_port}/test/native-portal-opening-actual.html?diagnostic=1&softwareCorrectness=1&portal="
    def snapshot(p):return p.evaluate("()=>window.__PORTAL_DIAG.snapshot()")
    def capture(p,first=False):return p.evaluate("()=>window.__PORTAL_DIAG."+("first()" if first else "capture()"))
    def click(p,target):
        rect=p.evaluate("(target)=>window.__PORTAL_DIAG.targets()[target]",target)
        v=snapshot(p)["view"];x=v["left"]+(rect[0]+rect[2]/2)*v["unit"];y=v["top"]+(rect[1]+rect[3]/2)*v["unit"]
        assert 0<x<v["w"] and 0<y<v["h"],(target,x,y)
        p.mouse.click(x,y);return {"target":target,"css":[x,y]}
    def local(p,cap,label):
        pose=cap["portal"]["pose"];raw=p.evaluate("()=>window.__READ_PORTAL_TEXTURE()");ref=p.evaluate("pose=>window.__PORTAL_DIAG.referenceLocal(pose)",pose)
        assert raw["witness"]==[185,36,44,True,False] and raw["transferCalls"]==cap["portalCost"]["uploads"]
        a=Image.frombytes("RGBA",(111,239),base64.b64decode(ref));b=Image.frombytes("RGBA",(111,239),base64.b64decode(raw["bytes"]))
        s,d=peak(a,b);a.save(out/(label+"-source.png"));b.save(out/(label+"-gpu.png"));d.save(out/(label+"-localdiff.png"))
        report["local"].append({"label":label,"pose":pose,"peak":s,"cost":cap["portalCost"],"pixelStore":raw["witness"]});save()
    def compare(base,other,p,label):
        assert base["revision"]==other["revision"],(base["revision"],other["revision"])
        a=image64(base["raw"]);b=image64(other["raw"]);v=snapshot(p)["view"];box=p.evaluate("()=>window.__PORTAL_DIAG.targets().opening")
        x,y,w,h=box;sx,sy,ox,oy=v["projection"];l,t,r,bot=[math.floor(x*sx+ox)-1,math.floor(y*sy+oy)-1,math.ceil((x+w)*sx+ox)+1,math.ceil((y+h)*sy+oy)+1]
        mask=Image.new("L",a.size,0);mask.paste(255,(max(0,l),max(0,t),min(a.width,r),min(a.height,bot)))
        ab,delta=peak(a,b,mask);expected=image64(p.evaluate("([pose,base])=>window.__PORTAL_DIAG.referenceContext(pose,base)",[other["portal"]["pose"],base["raw"]]))
        ctx,cd=peak(expected,b,mask)
        ordered=p.evaluate("()=>window.__READ_PORTAL_ORDERED()")
        assert ordered and ordered["transferCalls"]==other["portalCost"]["uploads"]
        prefix=image64(ordered["prefix"]);post=image64(ordered["post"])
        ref=image64(p.evaluate("([pose,base])=>window.__PORTAL_DIAG.referenceContext(pose,base)",[other["portal"]["pose"],ordered["prefix"]]))
        orderdiff,od=peak(ref,post,mask)
        prefix.save(out/(label+"-ordered-prefix.png"));post.save(out/(label+"-ordered-post.png"));ref.save(out/(label+"-ordered-literal.png"));od.save(out/(label+"-ordered-diff.png"))
        a.save(out/(label+"-baseline.png"));b.save(out/(label+"-actual.png"));expected.save(out/(label+"-literal-context.png"));delta.save(out/(label+"-delta.png"));cd.save(out/(label+"-contextdiff.png"))
        report["samples"].append({"label":label,"revision":base["revision"],"support":[l,t,r,bot],"effectDifference":ab,"literalContextDifference":ctx,"orderedLocalContextDifference":orderdiff,"cost":other["portalCost"]})
        save()
    try:
      with sync_playwright() as pw:
        browser=pw.chromium.launch(headless=False,args=["--use-gl=angle","--use-angle=swiftshader","--enable-unsafe-swiftshader","--disable-gpu-sandbox"])
        def arm(enabled,reduced="no-preference",viewport={"width":960,"height":640},dpr=1):
            c=browser.new_context(viewport=viewport,device_scale_factor=dpr,reduced_motion=reduced);p=c.new_page();p.add_init_script(INIT)
            p.on("pageerror",lambda e:report["pageErrors"].append(str(e)))
            p.goto(url+str(int(enabled)),wait_until="domcontentloaded")
            p.wait_for_function("window.__NATIVE_READY||window.__NATIVE_ERROR",timeout=45000)
            err=p.evaluate("window.__NATIVE_ERROR||null");assert err is None,err
            s=snapshot(p);assert s["portalEnabled"]==enabled and s["runtime"]["status"]=="ready" and s["runtime"]["submitted"]==1 and s["host"]["phase"]=="open" and s["visibility"]=="visible" and "swiftshader" in s["witness"]["renderer"].lower()
            return c,p
        # Matching full-scene ambient A/B at identical revision and fixed
        # original room-wall clock, no cursor movement; separate render pages.
        c,p=arm(False);base0=capture(p,True);p.evaluate("()=>window.__PORTAL_DIAG.step(8)");base1=capture(p);c.close()
        c,p=arm(True);other0=capture(p,True);local(p,other0,"first");compare(base0,other0,p,"first")
        p.evaluate("()=>window.__PORTAL_DIAG.step(8)");other1=capture(p);local(p,other1,"ambient");compare(base1,other1,p,"ambient")
        assert other1["portal"]["paintSerial"]>other0["portal"]["paintSerial"]
        # Already executed real trusted interaction in original diagnostic; do
        # not repeat broad clicks or the unavailable real visibility cohort.
        report["visibility"]={"qualified":False,"hold":"prior hosted actual second-tab hidden timeout; no synthetic substitution"}
        c.close()
        # Reduced motion variant: no source motion or click activation. Original
        # door stays static at source t=0, not removed.
        c,p=arm(True,"reduce");still0=capture(p,True);local(p,still0,"reduced")
        a=click(p,"stone");still1=capture(p);s=snapshot(p);report["reduced"]={"before":still0["portal"],"after":still1["portal"],"sourceActions":s["runtime"]["portalOpeningActions"],"cost":still1["portalCost"]};save()
        assert still0["portal"]["pose"]["reduced"] and still1["portal"]["pose"]["t"]==0 and still1["portal"]["pose"]["pull"]==0 and report["reduced"]["sourceActions"]==0
        c.close();browser.close()
      report["orderedBoundaryProof"]=not report["pageErrors"] and len(report["samples"])==2 and all(x["effectDifference"]["outsidePeak"]==0 and x["effectDifference"]["insideChanged"]>30 and x["orderedLocalContextDifference"]["peak"]<=1 and x["orderedLocalContextDifference"]["outsidePeak"]==0 for x in report["samples"]) and all(x["peak"]["peak"]<=1 for x in report["local"])
      save()
    except BaseException as exc:
      report["error"]=repr(exc);save();raise
    finally:server.shutdown()
    print(json.dumps(report,indent=2));assert report["orderedBoundaryProof"],"Ordered source comparison RED; full context strict release remains RED"
if __name__=="__main__":
    p=argparse.ArgumentParser();p.add_argument("stage",type=Path);p.add_argument("out",type=Path);a=p.parse_args();main(a.stage.resolve(),a.out.resolve())
