"""Calibrate source-to-baked-world registration against the original stool legs.

Every variant is measured at both viewport sizes and all three stool locations.
A tiny common offset is allowed only if it improves the unchanged leg pixels
across the two independent captures. The native unpublished atlas stays intact.
"""
import io,json,statistics,sys,tempfile,shutil,os
from datetime import datetime,timezone
from pathlib import Path
from PIL import Image,ImageChops,ImageStat
from playwright.sync_api import sync_playwright
from renderer_acceptance import server_for
prior,raster,css,out=map(Path,sys.argv[1:5]);out.mkdir(parents=True,exist_ok=True)
offsets=[(0,0),(-.25,-.25),(-.5,-.5),(-.5,-.25),(-.25,-.5),(-.67,-.67)]
variants=[]
with tempfile.TemporaryDirectory() as tmp:
 r=Path(tmp)
 for label,source in [('raster',raster),('css',css)]:
  for dx,dy in offsets:
   name=f'{label}-{abs(dx):g}-{abs(dy):g}';q=r/name
   shutil.copytree(source,q)
   path=q/'test/world.json';data=json.loads(path.read_text());path.unlink()
   for s in data['stools']:
    i=s['i'];rect=data['boxes']['stool-'+str(i)]
    rect[0]+=dx;rect[1]+=dy
   path.write_text(json.dumps(data));variants.append((name,label,dx,dy,q))
 shutil.copytree(prior,r/'original')
 srv=server_for(r);results=[]
 try:
  with sync_playwright() as p:
   b=p.chromium.launch(channel='chrome')
   for w,h,dpr in [(1536,791,2.5),(709,775,2)]:
    u=min((w-2*max(8,min(26,w*.012)))/1344,h/862)
    def point(x,y):return w/2+(x-672)*u,h/2+(y-378)*u
    def capture(q,name):
     q.goto(f'http://127.0.0.1:{srv.server_port}/{name}/test/?pose');q.wait_for_selector('canvas[data-ready]')
     q.evaluate('world.pose(null,0)')
     return Image.open(io.BytesIO(q.screenshot())).convert('RGB')
    q=b.new_page(viewport={'width':w,'height':h},device_scale_factor=dpr,timezone_id='UTC')
    q.clock.set_fixed_time(datetime(2026,12,29,1,tzinfo=timezone.utc))
    base=capture(q,'original')
    for name,label,dx,dy,root in variants:
     im=capture(q,name);m=json.loads((root/'test/world.json').read_text());stools=[]
     for s in m['stools']:
      x,y,bw,bh=s['box'];full=tuple(round(v*dpr) for v in (*point(x,y),*point(x+bw,y+bh)))
      leg=tuple(round(v*dpr) for v in (*point(x,y+bh*.5),*point(x+bw,y+bh)))
      a,c=im.crop(full),base.crop(full);d=ImageChops.difference(a,c)
      mean=sum(ImageStat.Stat(d).mean)/3;legmean=sum(ImageStat.Stat(ImageChops.difference(im.crop(leg),base.crop(leg))).mean)/3
      stools.append({'i':s['i'],'fullMean':mean,'legMean':legmean})
      if name in ('raster-0-0','raster-0.5-0.5','css-0-0','css-0.5-0.5'):
       a.save(out/f'{w}-{name}-{s["i"]}.png')
     results.append({'viewport':[w,h,dpr],'name':name,'kind':label,'dx':dx,'dy':dy,'stools':stools})
    q.close()
   b.close()
 finally:srv.shutdown();srv.server_close()
summary=[]
for name,label,dx,dy,_ in variants:
 rows=[x for x in results if x['name']==name];assert len(rows)==2
 values=[s for r in rows for s in r['stools']]
 summary.append({'name':name,'kind':label,'dx':dx,'dy':dy,'legMean':statistics.mean(x['legMean'] for x in values),'worstLeg':max(x['legMean'] for x in values),'fullMean':statistics.mean(x['fullMean'] for x in values),'worstFull':max(x['fullMean'] for x in values)})
summary.sort(key=lambda s:s['legMean'])
(out/'registration.json').write_text(json.dumps({'summary':summary,'results':results},indent=2)+'\n')
print(json.dumps(summary,indent=2),flush=True)
# The next source stage must retain the chosen native source and all held-out
# screenshots. This calibration itself does not qualify the interaction.
