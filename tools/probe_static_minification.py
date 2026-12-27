"""Compare source prefiltering with native CSS paint; dev-only visual diagnostic."""
import json,io
from pathlib import Path
from PIL import Image,ImageChops,ImageStat
from playwright.sync_api import sync_playwright
from renderer_acceptance import server_for
s=server_for(Path(__file__).resolve().parents[1]);url=f'http://127.0.0.1:{s.server_port}/minify-fixture'
fixture='''<!doctype html><style>html,body{margin:0;width:600px;height:400px;overflow:hidden;background:#17243b}img,canvas{position:absolute;object-fit:fill;pointer-events:none}canvas{left:0;top:0;width:600px;height:400px}</style><img id="native" style="transform:rotate(0deg)"><canvas id="gpu"></canvas>'''
try:
 with sync_playwright() as pw:
  b=pw.chromium.launch(args=['--use-gl=angle','--use-angle=swiftshader','--enable-unsafe-swiftshader'])
  for dpr,worldScale in [(1,1),(2.5,1.43),(2.5,2.5)]:
   page=b.new_page(viewport={'width':600,'height':400},device_scale_factor=dpr);page.route(url,lambda r:r.fulfill(status=200,content_type='text/html',body=fixture));page.goto(url)
   page.evaluate('''async()=>{const {createGpuSceneBackend}=await import('/src/engine/render/scene-v2/gpu-backend.js'),{createRetainedScene}=await import('/src/engine/render/scene-v2/retained-scene.js'),{snapCssQuad}=await import('/src/engine/render/scene-v2/direct-room-node.js');window.setupSample=async(src,box,scale,mode)=>{window.renderFrame?.cancel?.();const im=document.querySelector('#native'),old=document.querySelector('#gpu'),gpu=old.cloneNode();old.replaceWith(gpu);const W=gpu.width=Math.round(innerWidth*scale),H=gpu.height=Math.round(innerHeight*scale),sx=W/innerWidth,sy=H/innerHeight,view={left:0,top:0,width:innerWidth,height:innerHeight};if(!im.src.endsWith(src)){im.src='/assets/layered/'+src;await im.decode();}Object.assign(im.style,{left:box[0]+'px',top:box[1]+'px',width:box[2]+'px',height:box[3]+'px'});const r=im.getBoundingClientRect(),geometry=snapCssQuad([r.left*sx,r.top*sy,r.right*sx,r.top*sy,r.left*sx,r.bottom*sy,r.right*sx,r.bottom*sy],view,W,H);if(mode==='native'){im.style.visibility='visible';gpu.style.visibility='hidden';return null;}im.style.visibility='hidden';gpu.style.visibility='visible';let source=im,sw=im.naturalWidth,sh=im.naturalHeight,downsampleMs=0;if(mode!=='normal'){const a=performance.now(),c=document.createElement('canvas');c.width=Math.min(sw,Math.max(1,Math.round(geometry[2]-geometry[0])));c.height=Math.min(sh,Math.max(1,Math.round(geometry[5]-geometry[1])));const g=c.getContext('2d');g.imageSmoothingQuality=mode;g.drawImage(im,0,0,c.width,c.height);source=c;sw=c.width;sh=c.height;downsampleMs=performance.now()-a;}const graph=createRetainedScene(),record={id:'image',element:source,w:sw,h:sh,visible:true,alpha:1,z:1,localZ:0,nestedZ:0,order:0,revision:0,geometry};graph.add(record);const registry={retained:graph,records:[record],get gpuRecords(){return graph.ordered;},geometrySerial:0,shadows:new Map()},renderer=createGpuSceneBackend(gpu,registry,()=>{},{sharpGpu:true,allowSoftwareGpu:true});if(!renderer)throw Error('no GL');while(!renderer.prime()){}let id;function loop(){renderer.render();id=requestAnimationFrame(loop);}loop();window.renderFrame={cancel(){cancelAnimationFrame(id);renderer.dispose();}};return {sw,sh,downsampleMs};};}''')
   for name,box in [('desk-monitors.webp',[143.18,89.3,171.47,62.91]),('coffee-table.webp',[55.31,65.57,155.72,100.39]),('sofa.webp',[53.31,65.57,388.72,166.39])]:
    pics={};meta={}
    for mode in ['native','normal','low','high']:
     meta[mode]=page.evaluate('(a)=>setupSample(...a)',[name,box,worldScale,mode]);page.wait_for_timeout(120);pics[mode]=Image.open(io.BytesIO(page.screenshot(scale='device'))).convert('RGB')
    scores={mode:round(sum(ImageStat.Stat(ImageChops.difference(pics['native'],pics[mode])).mean)/3,5) for mode in ['normal','low','high']};print(json.dumps({'dpr':dpr,'worldScale':worldScale,'source':name,'scores':scores,'meta':meta}),flush=True)
   page.close()
  b.close()
finally:s.shutdown();s.server_close()
