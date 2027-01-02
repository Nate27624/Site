"""Actual browser decode/digest parity, timing exploratory software only."""
import pathlib,functools,http.server,threading,json,sys
from playwright.sync_api import sync_playwright
P=pathlib.Path;root=P(sys.argv[1]).resolve();out=P(sys.argv[2]);out.mkdir()
class Quiet(http.server.SimpleHTTPRequestHandler):
 protocol_version="HTTP/1.1"
 def log_message(self,*a):pass
http.server.ThreadingHTTPServer.request_queue_size=128
srv=http.server.ThreadingHTTPServer(("127.0.0.1",0),functools.partial(Quiet,directory=str(root)));threading.Thread(target=srv.serve_forever,daemon=True).start()
rows=json.loads((root/"plan.json").read_text());reports=[]
try:
 with sync_playwright() as pw:
  b=pw.chromium.launch(headless=True,args=["--use-angle=swiftshader","--enable-unsafe-swiftshader"])
  p=b.new_page();p.goto(f"http://127.0.0.1:{srv.server_port}/plan.json")
  for row in rows:
   if not row.get("exactDecodedRGBA"):continue
   evidence=p.evaluate("""async r=>{
    const hash=async b=>Array.from(new Uint8Array(await crypto.subtle.digest("SHA-256",b)),x=>x.toString(16).padStart(2,"0")).join("");
    const i=r.index,old=await(await fetch(i+r.kind)).arrayBuffer(),candidate=await(await fetch(i+(r.kind===".png"?".webp":".zlib"))).arrayBuffer();
    if(await hash(old)!==r.sourceSHA||await hash(candidate)!==r.candidateSHA)throw Error("source drift");
    const samples={base:[],candidate:[]},digests={base:[],candidate:[]};
    for(const arm of ["base","candidate","candidate","base","base","candidate"]){
     const isOld=arm==="base",data=isOld?old:candidate,start=performance.now();
     if(r.kind===".png"){
      const bitmap=await createImageBitmap(new Blob([data],{type:isOld?"image/png":"image/webp"}));samples[arm].push(performance.now()-start);
      if(bitmap.width!==r.size[0]||bitmap.height!==r.size[1])throw Error("wrong image dimensions");
      const canvas=document.createElement("canvas");canvas.width=bitmap.width;canvas.height=bitmap.height;const c=canvas.getContext("2d",{willReadFrequently:true});c.drawImage(bitmap,0,0);const bytes=c.getImageData(0,0,canvas.width,canvas.height).data;digests[arm].push(await hash(bytes));bitmap.close();canvas.width=canvas.height=1;
     }else{
      const d=isOld?data:await new Response(new Blob([data]).stream().pipeThrough(new DecompressionStream("deflate"))).arrayBuffer();samples[arm].push(performance.now()-start);digests[arm].push(await hash(d));
     }
    }
    return {samples,digests,exact:new Set([...digests.base,...digests.candidate]).size===1};
   }""",row)
   reports.append({**row,**evidence})
  b.close()
 (out/"result.json").write_text(json.dumps(reports,indent=2));print("BROWSER_LOSSLESS",json.dumps([{"source":r["source"],"size":r["sourceBytes"],"saved":r["savingsBytes"],"exact":r["exact"],"samples":r["samples"]} for r in reports],separators=(",",":")))
finally:srv.shutdown();srv.server_close()
