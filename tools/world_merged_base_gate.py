"""Compare exact same-time runtime screenshots across merged vs original plates."""
import io,json,sys
from datetime import datetime,timezone
from pathlib import Path
from PIL import Image,ImageChops,ImageStat
from playwright.sync_api import sync_playwright
from renderer_acceptance import server_for
orig,new,out=map(Path,sys.argv[1:4]);a=server_for(orig);b=server_for(new);rows=[]
try:
 with sync_playwright() as pw:
  browser=pw.chromium.launch(channel='chrome')
  for w,h,dpr in [(1536,791,2.5),(709,775,2)]:
   qs=[];errors=[];samples=[]
   for s in [a,b]:
    q=browser.new_page(viewport={'width':w,'height':h},device_scale_factor=dpr)
    q.clock.set_fixed_time(datetime(2026,12,29,1,tzinfo=timezone.utc))
    q.on('pageerror',lambda e:errors.append(str(e)))
    q.goto(f'http://127.0.0.1:{s.server_port}/test/?pose')
    q.wait_for_selector('canvas[data-ready]');qs.append(q)
   for t,pt in [(0,None),(1,None),(2,[991,427]),(3,[260,324]),(4,[390,440]),(5,[720,563])]:
    ims=[]
    for q in qs:
     q.evaluate('([p,t])=>world.pose(p,t)',[pt,t])
     ims.append(Image.open(io.BytesIO(q.screenshot())).convert('RGB'))
    d=ImageChops.difference(*ims);m=ImageChops.lighter(ImageChops.lighter(*d.split()[:2]),d.split()[2])
    mean=sum(ImageStat.Stat(d).mean)/3;over10=sum(m.histogram()[11:])/(d.width*d.height)
    metric={'t':t,'point':pt,'meanRGB':mean,'fractionOver10':over10,'peak':max(v for _,v in d.getextrema())};samples.append(metric)
    if mean>.1 or over10>.002:
     for i,im in enumerate(ims):im.save(out.parent/f'merge-{w}-{t}-{i}.png')
     d.save(out.parent/f'merge-{w}-{t}-diff.png')
    assert mean<=.1 and over10<=.002,metric
   for q in qs:q.close()
   assert not errors,errors
   rows.append({'viewport':[w,h,dpr],'samples':samples})
   out.write_text(json.dumps(rows,indent=2)+'\n')
   print(w,h,'same-clock visual merge',max(s['meanRGB'] for s in samples),max(s['fractionOver10'] for s in samples),flush=True)
  browser.close()
finally:a.shutdown();a.server_close();b.shutdown();b.server_close()
