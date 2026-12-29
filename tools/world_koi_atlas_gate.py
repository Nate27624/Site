"""Compare old strip painter and new sprite cells at the same simulated poses."""
import io,json,math,sys
from functools import reduce
from pathlib import Path
from PIL import Image,ImageChops,ImageStat
from playwright.sync_api import sync_playwright
from renderer_acceptance import server_for
root=Path(sys.argv[1]).resolve();out=Path(sys.argv[2]);m=json.loads((root/'test/world.json').read_text())
assert m['koiAtlas']
s=server_for(root);rows=[]
try:
 with sync_playwright() as p:
  b=p.chromium.launch(channel='chrome')
  for w,h,d in [(1536,791,2.5),(709,775,2)]:
   u=min((w-2*max(8,min(26,w*.012)))/1344,h/862)
   def screen(x,y):return [(w/2+(x-672)*u)*d,(h/2+(y-378)*u)*d]
   pages=[]
   for flag in ['?pose&strip-koi','?pose']:
    q=b.new_page(viewport={'width':w,'height':h},device_scale_factor=d)
    q.goto(f'http://127.0.0.1:{s.server_port}/test/'+flag);q.wait_for_selector('canvas[data-ready]');pages.append(q)
   samples=[]
   for t in [0,.13,.31,.5,.73,1,1.4,2,3.3,5.1,7.2,12.0]:
    ims=[];states=[]
    for q in pages:
     q.evaluate('t=>world.pose(null,t)',t);ims.append(Image.open(io.BytesIO(q.screenshot())).convert('RGB'))
     states.append(q.evaluate('world.pondState()'))
    assert states[0]==states[1]
    diff=ImageChops.difference(*ims);l,top,pw,ph=m['boxes']['pond-surface']
    for i,f in enumerate(states[0]['fish']):
     x=l+(f['x']-75)*pw/470;y=top+(f['y']-665)*ph/130
     x0,y0=screen(x-34,y-26);x1,y1=screen(x+34,y+26)
     crop=diff.crop((int(x0),int(y0),int(x1),int(y1)))
     peak=reduce(ImageChops.lighter,crop.split())
     row={'t':t,'fish':i,'meanRGB':sum(ImageStat.Stat(crop).mean)/3,'over10':sum(peak.histogram()[11:])/(crop.width*crop.height)}
     samples.append(row)
   result={'viewport':[w,h,d],'samples':samples,'maxMean':max(r['meanRGB'] for r in samples),'maxOver10':max(r['over10'] for r in samples)}
   rows.append(result);out.write_text(json.dumps(rows,indent=2)+'\n');print(result['viewport'],result['maxMean'],result['maxOver10'],flush=True)
   assert result['maxMean']<=3 and result['maxOver10']<=.10,result
   for q in pages:q.close()
  b.close()
finally:s.shutdown();s.server_close()
