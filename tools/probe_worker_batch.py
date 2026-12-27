"""Matched synthetic representative atlas submissions; not a full-scene or hardware FPS test."""
import argparse,json,statistics,time,math
from pathlib import Path
from functools import partial
from http.server import SimpleHTTPRequestHandler,ThreadingHTTPServer
from threading import Thread
from playwright.sync_api import sync_playwright
root=Path(__file__).resolve().parents[1]
p=argparse.ArgumentParser();p.add_argument('--out',type=Path,required=True);p.add_argument('--rounds',type=int,default=2);p.add_argument('--duration-ms',type=int,default=6000);p.add_argument('--fence',action='store_true');a=p.parse_args();a.out.parent.mkdir(parents=True,exist_ok=True)
class Quiet(SimpleHTTPRequestHandler):
 def log_message(self,*a):pass
server=ThreadingHTTPServer(('127.0.0.1',0),partial(Quiet,directory=str(root)));Thread(target=server.serve_forever,daemon=True).start();url=f'http://127.0.0.1:{server.server_port}/worker-batch-fixture';rows=[]
try:
 with sync_playwright() as pw:
  for i in range(a.rounds):
   for mode in ((['main-fence','worker-fence'] if i%2==0 else ['worker-fence','main-fence']) if a.fence else (['main','worker'] if i%2==0 else ['worker','main'])):
    b=pw.chromium.launch(args=['--use-gl=angle','--use-angle=swiftshader','--enable-unsafe-swiftshader']);page=b.new_page(viewport={'width':1536,'height':791},device_scale_factor=2.5);page.route(url,lambda r:r.fulfill(status=200,content_type='text/html',body='<html><style>html,body{margin:0;overflow:hidden;background:#17243b}</style><body></body></html>'));page.goto(url);errors=[];page.on('pageerror',lambda e:errors.append(str(e)))
    page.evaluate('''async({mode,duration})=>{const {runBatch}=await import('/tools/probe_worker_batch.js');window.result=null;runBatch(mode,duration).then(x=>result=x).catch(e=>result={error:String(e?.stack||e)});}''',{'mode':mode,'duration':a.duration_ms});start=time.monotonic();host=0
    while time.monotonic()-start<90:
     if page.evaluate('window.result!==null'):break
     t=time.monotonic()-start;page.mouse.move(768+250*math.sin(t*2.1),400+130*math.cos(t*1.7));host+=1;time.sleep(.03)
    result=page.evaluate('window.result');row={'round':i+1,'mode':mode,'hostMoves':host,'errors':errors,'result':result};print(row,flush=True);rows.append(row);a.out.write_text(json.dumps({'softwareGL':True,'durationMs':a.duration_ms,'rows':rows},indent=2));assert result and not result.get('error') and result['applied']>0 and not errors,row;b.close()
finally:server.shutdown();server.server_close()
