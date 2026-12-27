"""Exploratory real worker/main GL pixel parity; not a production worker rollout."""
from functools import partial
from http.server import SimpleHTTPRequestHandler,ThreadingHTTPServer
from pathlib import Path
from threading import Thread
from playwright.sync_api import sync_playwright
root=Path(__file__).resolve().parents[1]
class Quiet(SimpleHTTPRequestHandler):
 def log_message(self,*a):pass
server=ThreadingHTTPServer(('127.0.0.1',0),partial(Quiet,directory=str(root)));Thread(target=server.serve_forever,daemon=True).start();url=f'http://127.0.0.1:{server.server_port}/worker-fixture'
try:
 with sync_playwright() as pw:
  b=pw.chromium.launch(args=['--use-gl=angle','--use-angle=swiftshader','--enable-unsafe-swiftshader']);page=b.new_page();page.route(url,lambda r:r.fulfill(status=200,content_type='text/html',body='<html><body></body></html>'));page.goto(url)
  proof=page.evaluate('''async()=>{const {renderWorkerProbe}=await import('/tools/probe_worker_gpu.js');const make=(w,h)=>Object.assign(document.createElement('canvas'),{width:w,height:h}),art=make(640,360),pen=art.getContext('2d');const gradient=pen.createLinearGradient(0,0,640,360);gradient.addColorStop(0,'#223c66');gradient.addColorStop(1,'#e59b76');pen.fillStyle=gradient;pen.fillRect(0,0,640,360);pen.clearRect(0,0,12,12);pen.fillStyle='rgba(200,180,80,.5)';pen.fillRect(0,0,12,12);const bitmap=()=>createImageBitmap(art,{premultiplyAlpha:'premultiply'});
   const canvas=make(640,360);document.body.append(canvas);const off=canvas.transferControlToOffscreen(),source=await bitmap(),worker=new Worker('/tools/probe_worker_gpu.js',{type:'module'});const remote=await new Promise((resolve,reject)=>{worker.onmessage=e=>e.data.error?reject(Error(e.data.error)):e.data.lost?reject(Error('Worker WebGL context lost before proof')):e.data.first?resolve(e.data):reject(Error(JSON.stringify(e.data)));worker.onerror=e=>reject(Error(e.message));worker.postMessage({canvas:off,bitmap:source},[off,source]);});worker.terminate();const native=await renderWorkerProbe(make(640,360),await bitmap(),make);native.renderer.dispose();function mismatch(a,b){let n=0,max=0;for(let i=0;i<a.length;i++){const d=Math.abs(a[i]-b[i]);if(d)n++;max=Math.max(max,d);}return {n,max};}return {initial:mismatch(native.first,remote.first),updated:mismatch(native.after,remote.after),main:{setup:native.gpuCreatedMs,uploadPixels:native.uploadPixels,partial:native.partialUploads},worker:{setup:remote.gpuCreatedMs,uploadPixels:remote.uploadPixels,partial:remote.partialUploads}};}''')
  print(proof,flush=True);assert proof['initial']['n']==0 and proof['updated']['n']==0 and proof['main']['uploadPixels']==143 and proof['worker']['uploadPixels']==143,proof;b.close()
finally:server.shutdown();server.server_close()
