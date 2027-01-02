import functools,http.server,threading,pathlib,json
from playwright.sync_api import sync_playwright
P=pathlib.Path
handler=functools.partial(http.server.SimpleHTTPRequestHandler,directory=str(P(".").resolve()))
class Server(http.server.ThreadingHTTPServer):
 request_queue_size=128
server=Server(("127.0.0.1",0),handler)
threading.Thread(target=server.serve_forever,daemon=True).start()
with sync_playwright() as pw:
 b=pw.chromium.launch(channel="chrome",args=["--use-gl=angle","--use-angle=swiftshader","--enable-unsafe-swiftshader"])
 p=b.new_page();p.goto(f"http://127.0.0.1:{server.server_port}/labs/world/")
 d=p.evaluate("""async()=>{const m=await import('./greenhouse-glass-direct-source-pilot.js');return m.proveGlassFiles(Array.from({length:97},(_,i)=>i/80))}""")
 print("FINAL",json.dumps(d),flush=True)
 assert d["error"]==0 and d["counters"]["maxBytes"]<=16896 and all(r["outside"]==0 and r["mean"]<=1.5 and r["p95"]<=6 for r in d["rows"]),d
 b.close()
server.shutdown()
