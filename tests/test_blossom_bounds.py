"""Compare every cropped blossom pose to a full-cell reference in Chromium."""
from pathlib import Path
from functools import partial
from http.server import SimpleHTTPRequestHandler,ThreadingHTTPServer
from threading import Thread
from PIL import Image
from playwright.sync_api import sync_playwright
root=Path(__file__).resolve().parents[1];assets=root/'assets/layered'
class Quiet(SimpleHTTPRequestHandler):
 def log_message(self,*args):pass
server=ThreadingHTTPServer(('127.0.0.1',0),partial(Quiet,directory=str(root)));Thread(target=server.serve_forever,daemon=True).start();url=f'http://127.0.0.1:{server.server_port}/blossom-native-fixture'
try:
 with sync_playwright() as playwright:
  browser=playwright.chromium.launch();page=browser.new_page();page.route(url,lambda r:r.fulfill(status=200,content_type='text/html',body='<html><body></body></html>'));page.goto(url)
  boxes=page.evaluate("""async()=>{const {branchBounds}=await import('/src/rooms/pond/blossom-composite.js');return branchBounds;}""")
  assert len(boxes)==12
  with Image.open(assets/'blossom-branches.png') as image:
   alpha=image.convert('RGBA').getchannel('A')
   for i,box in enumerate(boxes,1):
    x,y=i%4*260,i//4*241;a,b,c,d=alpha.crop((x,y,x+260,y+241)).getbbox();left,top=max(0,a-2),max(0,b-2)
    assert box==[left,top,min(260,c+2)-left,min(241,d+2)-top]
  result=page.evaluate("""async()=>{
   const {paintBlossomFrame}=await import('/src/rooms/pond/blossom-composite.js');
   const sheet=new Image();sheet.src='/assets/layered/blossom-branches.png';const [branches]=await Promise.all([fetch('/assets/layered/blossom-motion.json').then(r=>r.json()),sheet.decode()]);
   function context(){const c=document.createElement('canvas');c.width=260;c.height=241;return c.getContext('2d',{willReadFrequently:true});}
   const brush=context(),ref=context();let sum=0,max=0,changed=0;
   for(let frame=0;frame<108;frame++){
    paintBlossomFrame(brush,sheet,branches,frame);
    ref.clearRect(0,0,260,241);ref.drawImage(sheet,0,0,260,241,0,0,260,241);
    branches.forEach(([px,py,angles],i)=>{ref.save();ref.translate(px,py);ref.rotate(angles[frame]);ref.drawImage(sheet,(i+1)%4*260,Math.floor((i+1)/4)*241,260,241,-px,-py,260,241);ref.restore();});
    const a=ref.getImageData(0,0,260,241).data,b=brush.getImageData(0,0,260,241).data;
    for(let i=0;i<a.length;i++){const alpha=i|3,delta=i===alpha?Math.abs(a[i]-b[i]):Math.abs(a[i]*a[alpha]-b[i]*b[alpha])/255;sum+=delta;max=Math.max(max,delta);if(delta)changed++;}
   }return {sum,max,changed};
  }""")
  print(result);channels=108*260*241*4
  assert result['sum']/channels<.01
  assert result['changed']/channels<.001
  browser.close()
finally:server.shutdown();server.server_close()
