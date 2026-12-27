"""Test native Canvas2D versus transferred ImageBitmap atlas patches in software GL."""
from functools import partial
from http.server import SimpleHTTPRequestHandler,ThreadingHTTPServer
from pathlib import Path
from threading import Thread
from playwright.sync_api import sync_playwright
root=Path(__file__).resolve().parents[1]
class Quiet(SimpleHTTPRequestHandler):
 def log_message(self,*a):pass
server=ThreadingHTTPServer(('127.0.0.1',0),partial(Quiet,directory=str(root)));Thread(target=server.serve_forever,daemon=True).start();url=f'http://127.0.0.1:{server.server_port}/transport-fixture'
try:
 with sync_playwright() as pw:
  b=pw.chromium.launch(args=['--use-gl=angle','--use-angle=swiftshader','--enable-unsafe-swiftshader']);page=b.new_page();page.route(url,lambda r:r.fulfill(status=200,content_type='text/html',body='<html><body></body></html>'));page.goto(url)
  proof=page.evaluate('''async()=>{const {transportProof}=await import('/tools/probe_worker_transport.js');const make=(w,h)=>Object.assign(document.createElement('canvas'),{width:w,height:h}),W=514,H=191,base=make(W,H),pen=base.getContext('2d');const gradient=pen.createLinearGradient(0,0,W,H);gradient.addColorStop(0,'rgba(35,80,130,.8)');gradient.addColorStop(1,'rgba(250,170,75,.3)');pen.fillStyle=gradient;pen.fillRect(0,0,W,H);const source=await createImageBitmap(base,{premultiplyAlpha:'premultiply'}),updated=make(W,H),g=updated.getContext('2d');g.drawImage(base,0,0);const rects=[[50,54,79,91],[205,24,86,85],[373,36,85,88]];for(const [i,[x,y,w,h]] of rects.entries()){g.clearRect(x,y,w,h);g.fillStyle=`rgba(${40+i*60},180,95,.7)`;g.fillRect(x,y,w,h);g.fillStyle='#ffedbc';for(let j=0;j<9;j++)g.fillRect(x+3,y+3+j*7,w-6,2);}
   const creation=performance.now(),patches=await Promise.all(rects.map(async rect=>({rect,bitmap:await createImageBitmap(updated,...rect,{premultiplyAlpha:'premultiply'})}))),bitmapMs=performance.now()-creation;
   const off=make(32,32).transferControlToOffscreen(),worker=new Worker('/tools/probe_worker_transport.js',{type:'module'});const remote=await new Promise((resolve,reject)=>{worker.onmessage=e=>e.data.error?reject(Error(e.data.error)):resolve(e.data);worker.onerror=e=>reject(Error(e.message));worker.postMessage({canvas:off,source,patches},[off,source,...patches.map(p=>p.bitmap)]);});worker.terminate();
   const native=transportProof(make(32,32),base,rects.map(rect=>({rect,bitmap:updated})),true);function diff(a,b){let n=0,max=0,total=0;for(let i=0;i<a.length;i++){const d=Math.abs(a[i]-b[i]);if(d)n++;max=Math.max(max,d);total+=d;}return {n,max,mean:total/a.length};}return {initial:diff(native.before,remote.before),updated:diff(native.after,remote.after),bitmapMs,mainSubmitMs:native.submitMs,workerSubmitMs:remote.submitMs,pixels:rects.reduce((n,r)=>n+r[2]*r[3],0)};}''')
  print(proof,flush=True);assert proof['initial']['max']<=1 and proof['updated']['max']<=1 and proof['pixels']==21979,proof;b.close()
finally:server.shutdown();server.server_close()
