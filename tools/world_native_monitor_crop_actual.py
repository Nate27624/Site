"""Private original monitor proof on exact combined renderer and d29 fixed options."""
from pathlib import Path
from functools import partial
from http.server import ThreadingHTTPServer,SimpleHTTPRequestHandler
import sys,base64,hashlib,io,json,math,threading
from PIL import Image,ImageChops
from playwright.sync_api import sync_playwright
REGIONS=[(50,54,79,91),(205,24,86,85),(373,36,85,88)]
BOX=(907,301,177,66)
INIT=r"""(()=>{
 let slot=null,crtSlot=null,uploads=0,crtUploads=0,transfers=[],diagnostic=false;
 const original=WebGL2RenderingContext.prototype.texSubImage2D;
 WebGL2RenderingContext.prototype.texSubImage2D=function(...a){
  const result=original.apply(this,a);
  if(diagnostic)return result;
  const source=a.length===7?a[6]:a.length===9?a[8]:null;
  if(source?.width===514&&source?.height===191&&(source instanceof OffscreenCanvas||source instanceof HTMLCanvasElement)){
   uploads++;slot={gl:this,tex:this.getParameter(this.TEXTURE_BINDING_2D),source,witness:[this.getParameter(this.UNPACK_PREMULTIPLY_ALPHA_WEBGL),this.getParameter(this.UNPACK_FLIP_Y_WEBGL)]};
   transfers.push({dimensions:a.length===7?[0,0,514,191]:a.slice(2,6),stores:[this.getParameter(this.UNPACK_ROW_LENGTH),this.getParameter(this.UNPACK_SKIP_PIXELS),this.getParameter(this.UNPACK_SKIP_ROWS)]});
  }else if(a.length===7&&a[2]===133&&source instanceof OffscreenCanvas&&source.width<=80&&source.height<=73){
   crtUploads++;crtSlot={gl:this,tex:this.getParameter(this.TEXTURE_BINDING_2D),source,offset:a.slice(2,4)};
  }return result;
 };
 const base=b=>{let s="";for(let i=0;i<b.length;i+=8192)s+=String.fromCharCode(...b.subarray(i,i+8192));return btoa(s);};
 function premul(src){const raw=src.getContext("2d").getImageData(0,0,514,191).data,b=new Uint8Array(raw.length);for(let i=0;i<raw.length;i+=4){for(let k=0;k<3;k++)b[i+k]=Math.round(raw[i+k]*raw[i+3]/255);b[i+3]=raw[i+3];}return base(b);}
 window.__READ_MONITOR=async()=>{
  const cap=await window.__PUPPY.capture(),s=window.__COMBINED.snapshot(),r=s.rooms["desk-monitor"].state,commands=r.slots["effect:desk-monitors"].commands;
  if(commands.length!==3||!slot||r.revision!==cap.backend.persistentScreens.monitorRevision||r.revision!==s.backend.persistentScreens.monitorRevision||!commands.every(c=>c.revision===r.revision))throw Error("No exact synchronized actual monitor revision");
  const {gl,tex,source,witness}=slot,f=gl.createFramebuffer(),draw=gl.getParameter(gl.DRAW_FRAMEBUFFER_BINDING),read=gl.getParameter(gl.READ_FRAMEBUFFER_BINDING),b=new Uint8Array(514*191*4);
  try{gl.bindFramebuffer(gl.FRAMEBUFFER,f);gl.framebufferTexture2D(gl.FRAMEBUFFER,gl.COLOR_ATTACHMENT0,gl.TEXTURE_2D,tex,0);
   if(gl.checkFramebufferStatus(gl.FRAMEBUFFER)!==gl.FRAMEBUFFER_COMPLETE)throw Error("Monitor actual framebuffer");
   gl.readPixels(0,0,514,191,gl.RGBA,gl.UNSIGNED_BYTE,b);if(gl.getError()!==gl.NO_ERROR||gl.isContextLost())throw Error("Monitor actual GPU read");
  }finally{gl.bindFramebuffer(gl.DRAW_FRAMEBUFFER,draw);gl.bindFramebuffer(gl.READ_FRAMEBUFFER,read);gl.deleteFramebuffer(f);}

  if(!crtSlot||crtSlot.tex!==tex||crtSlot.gl!==gl)throw Error("Actual retained CRT missing");
  const oldTexture=gl.getParameter(gl.TEXTURE_BINDING_2D),keys=[gl.UNPACK_ROW_LENGTH,gl.UNPACK_SKIP_PIXELS,gl.UNPACK_SKIP_ROWS,gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL,gl.UNPACK_FLIP_Y_WEBGL],stores=keys.map(k=>gl.getParameter(k)),ref=gl.createTexture(),fb=gl.createFramebuffer(),q=new Uint8Array(b.length);
  diagnostic=true;
  try{
   gl.bindTexture(gl.TEXTURE_2D,ref);gl.texImage2D(gl.TEXTURE_2D,0,gl.RGBA8,514,191,0,gl.RGBA,gl.UNSIGNED_BYTE,null);
   for(const [i,k]of keys.entries())gl.pixelStorei(k,i<3?0:true);
   gl.texSubImage2D(gl.TEXTURE_2D,0,0,0,gl.RGBA,gl.UNSIGNED_BYTE,source);
   gl.texSubImage2D(gl.TEXTURE_2D,0,...crtSlot.offset,gl.RGBA,gl.UNSIGNED_BYTE,crtSlot.source);
   gl.bindFramebuffer(gl.FRAMEBUFFER,fb);gl.framebufferTexture2D(gl.FRAMEBUFFER,gl.COLOR_ATTACHMENT0,gl.TEXTURE_2D,ref,0);
   if(gl.checkFramebufferStatus(gl.FRAMEBUFFER)!==gl.FRAMEBUFFER_COMPLETE)throw Error("Full reference framebuffer");
   gl.readPixels(0,0,514,191,gl.RGBA,gl.UNSIGNED_BYTE,q);if(gl.getError()!==gl.NO_ERROR||gl.isContextLost())throw Error("Full reference read");
  }finally{gl.bindFramebuffer(gl.DRAW_FRAMEBUFFER,draw);gl.bindFramebuffer(gl.READ_FRAMEBUFFER,read);gl.deleteFramebuffer(fb);gl.bindTexture(gl.TEXTURE_2D,oldTexture);gl.deleteTexture(ref);for(const [i,k]of keys.entries())gl.pixelStorei(k,stores[i]);diagnostic=false;}
  const sourcePixels=premul(source),actualUploads=uploads,actualCRT=crtUploads,actualTransfers=transfers.slice(),actualOffsets=crtSlot.offset.slice();
  const compositor=await (async()=>{
   const m=await import("../labs/world/gpu-native-target-owner.js"),crt=await import("../labs/world/native-persistent-screen-batch.js"),gpu=await import("../src/engine/render/scene-v2/gpu-backend.js"),motion=await import("../labs/world/monitor-motion.js");
   const cv=new OffscreenCanvas(960,640),g=cv.getContext("webgl2",{alpha:false,antialias:false,depth:false,stencil:true,preserveDrawingBuffer:true}),mp=gpu.createSceneProgram(g,m.NATIVE_TARGET_VERTEX,m.NATIVE_TARGET_FRAGMENT),cp=gpu.createSceneProgram(g,crt.CRT_ATLAS_VERTEX,crt.CRT_ATLAS_FRAGMENT),vao=g.createVertexArray(),projection=s.view.projection,plan=crt.planPersistentCRT(projection);
   const ul=(p,n)=>g.getUniformLocation(p,n);
   const render=arr=>{
    const t=g.createTexture();g.bindTexture(g.TEXTURE_2D,t);g.texImage2D(g.TEXTURE_2D,0,g.RGBA8,514,191,0,g.RGBA,g.UNSIGNED_BYTE,arr);
    for(const k of [g.TEXTURE_MIN_FILTER,g.TEXTURE_MAG_FILTER])g.texParameteri(g.TEXTURE_2D,k,g.LINEAR);for(const k of [g.TEXTURE_WRAP_S,g.TEXTURE_WRAP_T])g.texParameteri(g.TEXTURE_2D,k,g.CLAMP_TO_EDGE);
    g.viewport(0,0,960,640);g.enable(g.BLEND);g.blendFunc(g.ONE,g.ONE_MINUS_SRC_ALPHA);g.clearColor(.12,.09,.15,1);g.clear(g.COLOR_BUFFER_BIT);g.bindVertexArray(vao);g.useProgram(mp);const [sx,sy,ox,oy]=projection;
    g.uniform1i(ul(mp,"uTarget"),0);g.uniform2f(ul(mp,"uSize"),960,640);g.uniform2f(ul(mp,"uTargetSize"),514,191);g.uniform1f(ul(mp,"uAlpha"),1);g.uniform1i(ul(mp,"uParentClip"),0);
    for(const [x,y,w,h] of motion.monitorRegions){const [l,t,bw,bh]=motion.monitorBox,q=[l+x*bw/514,t+y*bh/191,w*bw/514,h*bh/191];g.uniform2f(ul(mp,"uOrigin"),q[0]*sx+ox,q[1]*sy+oy);g.uniform2f(ul(mp,"uDx"),q[2]*sx,0);g.uniform2f(ul(mp,"uDy"),0,q[3]*sy);g.uniform4fv(ul(mp,"uSource"),[x,y,w,h]);g.drawArrays(g.TRIANGLES,0,6);}
    g.useProgram(cp);const [x,y,w,h]=plan.rect,[ax,ay]=plan.atlas;g.uniform1i(ul(cp,"uTexture"),0);g.uniform2f(ul(cp,"uSize"),960,640);g.uniform2f(ul(cp,"uOrigin"),x,y);g.uniform2f(ul(cp,"uExtent"),w,h);g.uniform2i(ul(cp,"uStart"),x,y);g.uniform2i(ul(cp,"uAtlas"),ax,ay);g.uniform1i(ul(cp,"uHeight"),640);g.drawArrays(g.TRIANGLES,0,6);
    const out=new Uint8Array(960*640*4);g.readPixels(0,0,960,640,g.RGBA,g.UNSIGNED_BYTE,out);if(g.getError()!==g.NO_ERROR)throw Error("Actual compositor read");g.deleteTexture(t);return out;
   };
   try{const x=render(b),y=render(q);let peak=0,changed=0;for(let i=0;i<x.length;i+=4){let p=0;for(let k=0;k<4;k++)p=Math.max(p,Math.abs(x[i+k]-y[i+k]));peak=Math.max(peak,p);if(p)changed++;}return {peak,changed};}
   finally{g.deleteVertexArray(vao);g.deleteProgram(mp);g.deleteProgram(cp);g.getExtension("WEBGL_lose_context")?.loseContext();}
  })();
  return {gpu:base(b),full:base(q),source:sourcePixels,witness,uploads:actualUploads,crtUploads:actualCRT,transfers:actualTransfers,crtOffsets:actualOffsets,compositor,screen:cap.png,room:r,pose:commands[0].rasterPose,view:s.view,backend:cap.backend.persistentScreens,actions:s.runtime.independentMonitorActions};
 };
 window.__LITERAL_MONITOR=async pose=>{
  const row=await (await fetch("./monitor-literal.json",{cache:"no-store"})).json();
  const sha=async b=>Array.from(new Uint8Array(await crypto.subtle.digest("SHA-256",b)),x=>x.toString(16).padStart(2,"0")).join("");
  if(row.blob!=="39a1aa9b2c40e44dcaa0187b123b1f95fc322209"||await sha(new TextEncoder().encode(row.body))!==row.bodySHA256)throw Error("Original monitor literal seal");
  const art=await (await fetch("./desk-monitors.webp",{cache:"no-store"})).arrayBuffer();
  if(await sha(art)!=="37bb7fcfc6e94d6186592321972b5a2440eab5ae8fb34829a6590c00b2ecea82")throw Error("Original monitor art seal");
  const im=new Image();const url=URL.createObjectURL(new Blob([art],{type:"image/webp"}));im.src=url;await im.decode();URL.revokeObjectURL(url);
  if(im.naturalWidth!==771||im.naturalHeight!==287)throw Error("Original monitor image dimensions");
  const cv=document.createElement("canvas");cv.width=514;cv.height=191;const ctx=cv.getContext("2d");ctx.setTransform(514/771,0,0,191/287,0,0);
  const rect=(x,y,w,h,color)=>{ctx.fillStyle=color;ctx.fillRect(x,y,w,h)},cyan="#52efff",ice="#d5faff",pink="#ff819d",smooth=x=>{const p=Math.max(0,Math.min(1,x));return p*p*(3-2*p);};
  const chartFrame=new Path2D("M0 -94H112V3H0Z"),terminalFrame=new Path2D("M311 39H433V159H311Z"),mascotFrame=new Path2D("M562 57H683V183H562Z"),chartGradients=new WeakMap();
  const age=pose.t-pose.activation,response=age<1.4?smooth(age/.16)*(1-smooth((age-.16)/1.24)):0;
  new Function("ctx","im","rect","cyan","ice","pink","smooth","chartFrame","terminalFrame","mascotFrame","chartGradients","activation","t","response",row.body+";chart(t,response);terminal(t,response);mascot(t,response);")(ctx,im,rect,cyan,ice,pink,smooth,chartFrame,terminalFrame,mascotFrame,chartGradients,pose.activation,pose.t,response);
  return {pixels:premul(cv),response};
 };
})();"""
class Handler(SimpleHTTPRequestHandler):
    extensions_map={**SimpleHTTPRequestHandler.extensions_map,".js":"text/javascript"}
    def log_message(self,*a):pass
class Server(ThreadingHTTPServer):daemon_threads=True
def sha(b):return hashlib.sha256(b).hexdigest()
def img64(v):return Image.open(io.BytesIO(base64.b64decode(v.split(",")[-1]))).convert("RGBA")
def raw(v):return Image.frombytes("RGBA",(514,191),base64.b64decode(v))
def peak(a,b):
    d=ImageChops.difference(a,b);q=ImageChops.lighter(ImageChops.lighter(d.getchannel("R"),d.getchannel("G")),ImageChops.lighter(d.getchannel("B"),d.getchannel("A")));h=q.histogram()
    return {"peak":q.getextrema()[1],"changed":sum(h[1:]),"gt1":sum(h[2:]),"gt5":sum(h[6:])}
def main(stage,out):
    out.mkdir(parents=True,exist_ok=True)
    inv=json.loads((stage/"combined-inventory.json").read_bytes());assert all(sha((stage/p).read_bytes())==v for p,v in inv["rows"].items())
    r={"scope":"exact combined 4912 product d29 options, monitor-only actual local and visible crop motion","physicalDeviceVerified":False,"performanceMeasured":False,"releaseGatePass":False,"fullWorld":False,"strictPass":False,"samples":[],"actions":[],"errors":[]}
    def save():(out/"report.json").write_text(json.dumps(r,indent=2,sort_keys=True))
    save();server=Server(("127.0.0.1",0),partial(Handler,directory=str(stage)));threading.Thread(target=server.serve_forever,daemon=True).start()
    url=f"http://127.0.0.1:{server.server_port}/test/native-provisional-combined-actual.html?dog=1&softwareCorrectness=1"
    def snapshot(p):return p.evaluate("()=>window.__COMBINED.snapshot()")
    def captures(p,label):
        a=p.evaluate("()=>window.__READ_MONITOR()")
        assert a["witness"]==[True,True] and a["uploads"]==a["backend"]["monitorTransferCalls"] and a["crtUploads"]==a["backend"]["crtUploads"],(a["witness"],a["uploads"],a["backend"])
        assert a["compositor"]=={"peak":0,"changed":0},a["compositor"]
        assert peak(raw(a["gpu"]),raw(a["full"]))["peak"]==0
        expected=[{"dimensions":[x,191-y-h,w,h],"stores":[514,x,191-y-h]} for x,y,w,h in REGIONS] if a["backend"]["cropOnly"] else [{"dimensions":[0,0,514,191],"stores":[0,0,0]}]
        assert a["transfers"]==expected*a["backend"]["monitorUploads"],a["transfers"]
        literal=p.evaluate("q=>window.__LITERAL_MONITOR(q)",a["pose"]);gpu0,source,reference=map(raw,(a["gpu"],a["source"],literal["pixels"]));gpu=gpu0.transpose(Image.Transpose.FLIP_TOP_BOTTOM)
        screen=img64(a["screen"]);v=a["view"];sx,sy,ox,oy=v["projection"];vis=[]
        row={"label":label,"pose":a["pose"],"response":literal["response"],"roomRevision":a["room"]["revision"],"actions":a["actions"],"pixelStore":a["witness"],"cost":a["backend"],"regions":[],"actualTransferCalls":a["uploads"],"actualCRTWrites":a["crtUploads"],"crtOffset":a["crtOffsets"],"rawVsFull":peak(raw(a["gpu"]),raw(a["full"])),"compositor":a["compositor"]}
        for i,(x,y,w,h) in enumerate(REGIONS):
            crop=(x,y,x+w,y+h);xx=BOX[0]+x*BOX[2]/514;yy=BOX[1]+y*BOX[3]/191;ww=w*BOX[2]/514;hh=h*BOX[3]/191
            # Exact original monitor support; shrink to whole interior pixels to exclude surrounding desk.
            world=(math.ceil(xx*sx+ox),math.ceil(yy*sy+oy),math.floor((xx+ww)*sx+ox),math.floor((yy+hh)*sy+oy));assert world[2]>world[0] and world[3]>world[1]
            vis.append(screen.crop(world))
            row["regions"].append({"name":["chart","terminal","mascot"][i],"localGpuVsOriginal":peak(gpu.crop(crop),reference.crop(crop)),"actualSourceVsOriginal":peak(source.crop(crop),reference.crop(crop)),"worldCrop":world})
        for n,im in [("screen",screen),("gpu",gpu),("source",source),("original",reference)]:im.save(out/(label+"-"+n+".png"))
        r["samples"].append(row);save();return row,vis
    try:
      with sync_playwright() as pw:
        b=pw.chromium.launch(headless=True,args=["--use-gl=angle","--use-angle=swiftshader","--enable-unsafe-swiftshader","--disable-gpu-sandbox"])
        def arm(reduced,crop=True):
            c=b.new_context(viewport={"width":960,"height":640},device_scale_factor=1,reduced_motion=reduced);p=c.new_page();p.add_init_script("localStorage.setItem('personalRealm.loungeTvPower','off');"+INIT);p.on("pageerror",lambda e:r["errors"].append(str(e)))
            p.goto(url+"&monitorCrops="+("1" if crop else "0"),wait_until="domcontentloaded");p.wait_for_function("window.__NATIVE_READY||window.__NATIVE_ERROR",timeout=60000);assert p.evaluate("window.__NATIVE_ERROR||null") is None,p.evaluate("window.__NATIVE_ERROR")
            s=snapshot(p);assert s["runtime"]["status"]=="ready" and s["host"]["phase"]=="open" and "swiftshader" in s["witness"]["renderer"].lower() and s["backend"]["nativePuppy"] and s["backend"]["privatePortalOpening"]
            return c,p
        c,p=arm("no-preference",False);base0,_=captures(p,"baseline-0")
        p.wait_for_function("q=>window.__COMBINED.snapshot().backend.persistentScreens.monitorRevision>=q",arg=base0["roomRevision"]+25,timeout=30000)
        base1,_=captures(p,"baseline-1");c.close()
        c,p=arm("no-preference");a,visible_a=captures(p,"idle-0")
        p.wait_for_function("q=>window.__COMBINED.snapshot().backend.persistentScreens.monitorRevision>=q",arg=a["roomRevision"]+25,timeout=30000)
        b0,visible_b=captures(p,"idle-1");r["ambientVisible"]=[{"name":["chart","terminal","mascot"][i],**peak(x,y)} for i,(x,y) in enumerate(zip(visible_a,visible_b))];save()
        def cost(u,v):
            d={k:v["cost"][k]-u["cost"][k] for k in ["monitorUploads","monitorTransferCalls","monitorBytes","crtUploads","crtBytes"]}
            assert u["cost"]["crtSerial"]==v["cost"]["crtSerial"],(u["cost"],v["cost"])
            return d
        old,new=cost(base0,base1),cost(a,b0);assert old["monitorUploads"]>=25 and new["monitorUploads"]>=25
        assert old["monitorTransferCalls"]==old["monitorUploads"] and old["monitorBytes"]==392696*old["monitorUploads"] and old["crtUploads"]==old["monitorUploads"]
        assert new["monitorTransferCalls"]==3*new["monitorUploads"] and new["monitorBytes"]==87916*new["monitorUploads"] and new["crtUploads"]==new["crtBytes"]==0
        r["matchedTransferDeltas"]={"legacy":old,"crop":new,"nominalMonitorBytesReduction":1-87916/392696};save()
        def click(point,label):
            s=snapshot(p);n=s["runtime"]["independentMonitorActions"];v=s["view"];x=v["left"]+point[0]*v["unit"];y=v["top"]+point[1]*v["unit"]
            p.mouse.click(x,y)
            p.wait_for_function("n=>{const s=window.__COMBINED.snapshot(),m=s.rooms['desk-monitor'];return s.runtime.independentMonitorActions===n&&!m.state.still&&m.clock.t-m.state.activation>.12}",arg=n+1,timeout=15000)
            row,_=captures(p,label);r["actions"].append({"name":label,"css":[x,y],"before":n,"after":row["actions"],"response":row["response"]});save();assert row["actions"]==n+1 and row["response"]>.02
        click((990,324),"screen-click");click((1017,361),"keyboard-click");c.close()
        c,p=arm("reduce");s=snapshot(p);n=s["runtime"]["independentMonitorActions"];v=s["view"];p.mouse.click(v["left"]+990*v["unit"],v["top"]+324*v["unit"]);p.wait_for_timeout(200);q=snapshot(p);m=q["rooms"]["desk-monitor"]["state"]
        r["reduced"]={"sourceActionsBefore":n,"sourceActionsAfter":q["runtime"]["independentMonitorActions"],"monitorUploads":q["backend"]["persistentScreens"]["monitorUploads"],"still":m["still"],"commands":len(m["slots"]["effect:desk-monitors"]["commands"])}
        assert r["reduced"]=={"sourceActionsBefore":0,"sourceActionsAfter":0,"monitorUploads":0,"still":True,"commands":0}
        c.close();b.close()
      r["strictPass"]=not r["errors"] and len(r["samples"])==6 and all(x["localGpuVsOriginal"]["peak"]<=1 and x["actualSourceVsOriginal"]["peak"]<=1 for s in r["samples"] for x in s["regions"]) and all(x["changed"]>0 for x in r["ambientVisible"]) and len(r["actions"])==2
      save();print(json.dumps(r,indent=2));assert r["strictPass"],"Strict monitor local/actual motion or response gate RED"
    except BaseException as e:r["error"]=repr(e);save();raise
    finally:server.shutdown()
if __name__=="__main__":main(Path(sys.argv[1]).resolve(),Path(sys.argv[2]).resolve())
