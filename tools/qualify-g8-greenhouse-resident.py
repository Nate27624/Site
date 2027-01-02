import functools,http.server,threading,pathlib,json,base64,hashlib,os
from playwright.sync_api import sync_playwright
from PIL import Image
P=pathlib.Path
class Handler(http.server.SimpleHTTPRequestHandler):
 protocol_version="HTTP/1.1"
 def log_message(self,*args):pass
handler=functools.partial(Handler,directory=str(P(".").resolve()))
class Server(http.server.ThreadingHTTPServer):request_queue_size=128
server=Server(("127.0.0.1",0),handler);threading.Thread(target=server.serve_forever,daemon=True).start()
out=P("_resident");out.mkdir()
with sync_playwright() as pw:
 b=pw.chromium.launch(channel="chrome",args=["--use-gl=angle","--use-angle=swiftshader","--enable-unsafe-swiftshader"])
 p=b.new_page();p.goto(f"http://127.0.0.1:{server.server_port}/labs/world/")
 winner=None
 for fps in [480,560,640,720]:
  d=p.evaluate("""async n=>{const m=await import('./greenhouse-glass-resident-pilot.js');return m.proveResident(n,false)}""",fps)
  red=[r for r in d["rows"] if r["outside"] or r["mean"]>1.5 or r["p95"]>6]
  print("RESULT",json.dumps({"fps":fps,"size":d["size"],"pixels":d["pixels"],"maxRun":d["maxRun"],"mean":max(r["mean"] for r in d["rows"]),"p95":max(r["p95"] for r in d["rows"]),"peak":max(r["peak"] for r in d["rows"]),"red":red,"error":d["error"]}),flush=True)
  if not red and d["error"]==0:
   winner=fps;break
 assert winner,"No exact resident source fidelity"
 d=p.evaluate("""async n=>{const m=await import('./greenhouse-glass-resident-pilot.js');return m.proveResident(n,true)}""",winner)
 assert d["error"]==0 and all(r["outside"]==0 and r["mean"]<=1.5 and r["p95"]<=6 for r in d["rows"]),("exact immutable PNG source path mismatch",d["rows"]);raw=base64.b64decode(d.pop("raw"));meta=d.pop("table");assert len(raw)==d["pixels"]
 Image.frombytes("L",tuple(d["size"]),raw).save(out/"glass-alpha.png",optimize=True)
 (out/"glass-alpha.json").write_text(json.dumps({"fps":winner,"size":d["size"],"rows":meta},separators=(",",":"))+"\n")
 for r in out.iterdir():
  a=r.read_bytes();print("ASSET",r.name,len(a),hashlib.sha256(a).hexdigest(),base64.b64encode(a).decode(),flush=True)
 print("FINAL",json.dumps(d),flush=True);b.close()
server.shutdown()
