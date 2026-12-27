"""Nonblocking GPU command backpressure preserves exact pixels and releases frames."""
from functools import partial
from http.server import SimpleHTTPRequestHandler,ThreadingHTTPServer
from pathlib import Path
from threading import Thread
from playwright.sync_api import sync_playwright
root=Path(__file__).resolve().parents[1]
class Quiet(SimpleHTTPRequestHandler):
 def log_message(self,*a):pass
server=ThreadingHTTPServer(('127.0.0.1',0),partial(Quiet,directory=str(root)));Thread(target=server.serve_forever,daemon=True).start();url=f'http://127.0.0.1:{server.server_port}/pacing-fixture'
try:
 with sync_playwright() as pw:
  b=pw.chromium.launch(args=['--use-gl=angle','--use-angle=swiftshader','--enable-unsafe-swiftshader']);page=b.new_page();page.route(url,lambda r:r.fulfill(status=200,content_type='text/html',body='<html><body></body></html>'));page.goto(url)
  proof=page.evaluate('''async()=>{const {createGpuSceneBackend}=await import('/src/engine/render/scene-v2/gpu-backend.js'),{createRetainedScene}=await import('/src/engine/render/scene-v2/retained-scene.js');const make=()=>Object.assign(document.createElement('canvas'),{width:128,height:128}),output=make(),source=make(),g=source.getContext('2d');g.fillStyle='#ab3414';g.fillRect(0,0,128,128);const graph=createRetainedScene(),r={id:'tile',element:source,w:128,h:128,visible:true,root:null,registered:true,z:0,localZ:0,nestedZ:0,order:0,revision:0,alpha:1,geometry:[0,0,128,0,0,128,128,128]};graph.add(r);const registry={retained:graph,records:[r],geometrySerial:0,shadowSerial:0,shadows:new Map()},backend=createGpuSceneBackend(output,registry,()=>{},{sharpGpu:true,allowSoftwareGpu:true,paceGpu:true});if(!backend)throw Error('No renderer');while(!backend.prime()){}backend.render();const before=backend.pacingStats(),gl=output.getContext('webgl2');let polls=0;while(!backend.readyToRender()){polls++;await new Promise(r=>setTimeout(r,1));if(polls>1000)throw Error('fence never completed');}const after=backend.pacingStats();g.fillStyle='#28aacc';g.fillRect(10,10,4,4);r.revision++;graph.textureChanged(r,[10,10,4,4]);const update=backend.render(),px=new Uint8Array(4);gl.readPixels(11,128-1-11,1,1,gl.RGBA,gl.UNSIGNED_BYTE,px);while(!backend.readyToRender())await new Promise(r=>setTimeout(r,1));const end=backend.pacingStats();backend.dispose();return {before,after,end,uploadPixels:update.uploadPixels,pixel:[...px]};}''')
  print(proof,flush=True);assert proof['before']['pending'] and proof['before']['fencesIssued']==1 and proof['after']['fencesCompleted']==1 and proof['end']['fencesCompleted']==2 and proof['pixel']==[40,170,204,255] and proof['uploadPixels']==16,proof;b.close()
finally:server.shutdown();server.server_close()
