"""Calibrate native Chromium CSS-pixel registration using original art at fractional boxes."""
from functools import partial
from http.server import SimpleHTTPRequestHandler,ThreadingHTTPServer
from pathlib import Path
from threading import Thread
from PIL import Image,ImageChops,ImageStat
from playwright.sync_api import sync_playwright
from io import BytesIO
root=Path(__file__).resolve().parents[1]
fixture=b'''<!doctype html><style>html,body{margin:0;width:600px;height:400px;overflow:hidden;background:#17243b}img,canvas{position:absolute;object-fit:fill;pointer-events:none}canvas{left:0;top:0;width:600px;height:400px}</style><img id="native" style="transform:rotate(0deg)"><canvas id="gpu"></canvas>'''
class Quiet(SimpleHTTPRequestHandler):
 def log_message(self,*a):pass
 def do_GET(self):
  if self.path=='/__sampling__':
   self.send_response(200);self.send_header('Content-Type','text/html');self.send_header('Content-Length',str(len(fixture)));self.end_headers();self.wfile.write(fixture)
  else:super().do_GET()
server=ThreadingHTTPServer(('127.0.0.1',0),partial(Quiet,directory=str(root)));Thread(target=server.serve_forever,daemon=True).start()
try:
 with sync_playwright() as pw:
  browser=pw.chromium.launch(args=['--use-gl=angle','--use-angle=swiftshader','--enable-unsafe-swiftshader'])
  for dpr in (1,2.5):
   page=browser.new_page(viewport={'width':600,'height':400},device_scale_factor=dpr)
   page.goto(f'http://127.0.0.1:{server.server_port}/__sampling__')
   page.evaluate('''async()=>{const {createGpuSceneBackend}=await import('/src/engine/render/scene-v2/gpu-backend.js');const {createRetainedScene}=await import('/src/engine/render/scene-v2/retained-scene.js');const {snapCssQuad}=await import('/src/engine/render/scene-v2/direct-room-node.js');
    window.makeSample=async(src,box,transform='rotate(0deg)',origin='50% 50%')=>{window.renderFrame?.cancel?.();const im=document.querySelector('#native'),old=document.querySelector('#gpu'),gpu=old.cloneNode();old.replaceWith(gpu);const dpr=devicePixelRatio,W=Math.round(innerWidth*dpr),H=Math.round(innerHeight*dpr),view={left:0,top:0,width:innerWidth,height:innerHeight};gpu.width=W;gpu.height=H;im.src='/assets/layered/'+src;await im.decode();Object.assign(im.style,{left:box[0]+'px',top:box[1]+'px',width:box[2]+'px',height:box[3]+'px',transform,transformOrigin:origin});Object.assign(gpu.style,{width:innerWidth+'px',height:innerHeight+'px'});const r=im.getBoundingClientRect(),style=getComputedStyle(im),matrix=new DOMMatrixReadOnly(style.transform),[ox,oy]=style.transformOrigin.split(' ').map(parseFloat),pre=matrix.isIdentity?null:{a:matrix.a,d:matrix.d,e:matrix.e,f:matrix.f,ox,oy},base=[r.left*dpr,r.top*dpr,r.right*dpr,r.top*dpr,r.left*dpr,r.bottom*dpr,r.right*dpr,r.bottom*dpr];const graph=createRetainedScene(),record={id:'image',element:im,w:im.naturalWidth,h:im.naturalHeight,visible:true,alpha:1,z:1,localZ:0,nestedZ:0,order:0,revision:0,geometryRevision:0,geometry:base};graph.add(record);const registry={retained:graph,records:[record],get gpuRecords(){return graph.ordered;},geometrySerial:0,shadows:new Map()},renderer=createGpuSceneBackend(gpu,registry,()=>{},{sharpGpu:true,allowSoftwareGpu:true});if(!renderer)throw Error('no renderer');while(!renderer.prime()){}let id;function loop(){renderer.render();id=requestAnimationFrame(loop);}loop();window.renderFrame={cancel(){cancelAnimationFrame(id);renderer.dispose();}};window.variant=mode=>{im.style.visibility=mode==='native'?'visible':'hidden';gpu.style.visibility=mode==='native'?'hidden':'visible';record.geometry=mode==='snap'?snapCssQuad(base,view,W,H,pre):mode==='final'?snapCssQuad(base,view,W,H):base;graph.geometryChanged(record);};};}''')
   for name,box in [('sofa.webp',[53.31,65.57,388.72,166.39]),('stair-rail-right.webp',[81.39,34.27,171.22,241.44]),('desk-monitors.webp',[143.18,89.3,171.47,62.91])]:
    page.evaluate('(a)=>makeSample(...a)',[name,box]);variants={}
    for mode in ['native','exact','snap']:
     page.evaluate('(m)=>variant(m)',mode);page.wait_for_timeout(120);variants[mode]=Image.open(BytesIO(page.screenshot(scale='device'))).convert('RGB')
    scores={mode:sum(ImageStat.Stat(ImageChops.difference(variants['native'],variants[mode])).mean)/3 for mode in ('exact','snap')}
    print(dpr,name,scores,flush=True)
    assert scores['snap']<scores['exact'],scores
    if name!='desk-monitors.webp':assert scores['snap']<.025,scores
   if dpr==2.5:
    page.set_viewport_size({'width':1536,'height':791});page.evaluate("Object.assign(document.documentElement.style,{width:'1536px',height:'791px'});Object.assign(document.body.style,{width:'1536px',height:'791px'})")
    page.evaluate('(a)=>makeSample(...a)',['observatory-dome.webp',[151.34375,48.640625,1233.296875,693.71875],'scaleX(1.02132)','907.538px 0px']);variants={}
    for mode in ['native','exact','final','snap']:
     page.evaluate('(m)=>variant(m)',mode);page.wait_for_timeout(150);variants[mode]=Image.open(BytesIO(page.screenshot(scale='device'))).convert('RGB')
    scores={mode:sum(ImageStat.Stat(ImageChops.difference(variants['native'],variants[mode])).mean)/3 for mode in ('exact','final','snap')}
    print('transformed dome',scores,flush=True);assert scores['snap']<scores['final'] and scores['snap']<=scores['exact'],scores
   page.close()
  browser.close()
finally:server.shutdown();server.server_close()
