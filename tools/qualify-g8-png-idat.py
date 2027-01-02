"""Actual production ImageBitmap options and GPU texture bytes parity."""
import pathlib,functools,http.server,threading,json,sys
from playwright.sync_api import sync_playwright
P=pathlib.Path;root=P(sys.argv[1]).resolve();out=P(sys.argv[2]);out.mkdir();rows=json.loads((root/"plan.json").read_text())
class Quiet(http.server.SimpleHTTPRequestHandler):
 protocol_version="HTTP/1.1"
 def log_message(self,*a):pass
http.server.ThreadingHTTPServer.request_queue_size=128
srv=http.server.ThreadingHTTPServer(("127.0.0.1",0),functools.partial(Quiet,directory=str(root)));threading.Thread(target=srv.serve_forever,daemon=True).start();report=[]
try:
 with sync_playwright() as pw:
  b=pw.chromium.launch(headless=True,args=["--use-angle=swiftshader","--enable-unsafe-swiftshader"])
  p=b.new_page();p.goto(f"http://127.0.0.1:{srv.server_port}/plan.json")
  for r in rows:
   a=p.evaluate("""async r=>{
    const hash=async b=>Array.from(new Uint8Array(await crypto.subtle.digest("SHA-256",b)),x=>x.toString(16).padStart(2,"0")).join("");
    const data={};for(const k of ["base","candidate"]){data[k]=await(await fetch(r.index+"-"+k+".png")).arrayBuffer();if(await hash(data[k])!==r[k+"SHA"])throw Error("transport drift");}
    const canv=document.createElement("canvas"),g=canv.getContext("webgl2");if(!g)throw Error("actual GL unavailable");const t=g.createTexture(),f=g.createFramebuffer();g.bindTexture(g.TEXTURE_2D,t);g.pixelStorei(g.UNPACK_PREMULTIPLY_ALPHA_WEBGL,true);g.bindFramebuffer(g.FRAMEBUFFER,f);
    const hashes={base:[],candidate:[]},timing={base:[],candidate:[]};
    for(const k of ["base","candidate","candidate","base"]){const start=performance.now(),im=await createImageBitmap(new Blob([data[k]],{type:"image/png"}),{premultiplyAlpha:"premultiply",colorSpaceConversion:"default"});timing[k].push(performance.now()-start);if(im.width!==r.size[0]||im.height!==r.size[1])throw Error("size mismatch");
     g.texImage2D(g.TEXTURE_2D,0,g.RGBA, g.RGBA,g.UNSIGNED_BYTE,im);g.framebufferTexture2D(g.FRAMEBUFFER,g.COLOR_ATTACHMENT0,g.TEXTURE_2D,t,0);if(g.checkFramebufferStatus(g.FRAMEBUFFER)!==g.FRAMEBUFFER_COMPLETE)throw Error("FBO");
     const bytes=new Uint8Array(im.width*im.height*4);g.readPixels(0,0,im.width,im.height,g.RGBA,g.UNSIGNED_BYTE,bytes);if(g.getError()!==g.NO_ERROR)throw Error("readback");hashes[k].push(await hash(bytes));im.close();}
    g.deleteFramebuffer(f);g.deleteTexture(t);g.getExtension("WEBGL_lose_context")?.loseContext();return {hashes,timing,exact:new Set([...hashes.base,...hashes.candidate]).size===1};
   }""",r)
   report.append({**r,**a});(out/"result.json").write_text(json.dumps(report,indent=2))
  b.close()
 print("PNG_IDAT_BROWSER",json.dumps([{"source":r["source"],"base":r["baseBytes"],"candidate":r["candidateBytes"],"exact":r["exact"],"timing":r["timing"]} for r in report],separators=(",",":")));assert all(r["exact"] for r in report)
finally:srv.shutdown();srv.server_close()
