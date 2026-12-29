"""Diagnose the unrelated single-pixel petal outlier in real seat replay.

Compare identical-time sparse/culling, dirty without source crops/culling,
and full redraw. Retain exact differences, never change the reference gate.
"""
import json,io,sys
from datetime import datetime,timezone
from pathlib import Path
from PIL import Image,ImageChops
from functools import reduce
from playwright.sync_api import sync_playwright
from renderer_acceptance import server_for
root,out=map(Path,sys.argv[1:3]);out.parent.mkdir(parents=True,exist_ok=True)
m=json.loads((root/'test/world.json').read_text())
masks={n:(root/'test'/(n+'-hit.bin')).read_bytes() for n in m['mediaMasks']}
def opaque(name,x,y):
 meta=m['mediaMasks'][name];l,t,w,h=meta['box'];cw,ch=meta['size']
 a=int((x-l)*cw/w);b=int((y-t)*ch/h);raw=masks[name]
 return 2<=a<cw-2 and 2<=b<ch-2 and all(raw[(b+dy)*cw+a+dx]for dx in[-2,0,2]for dy in[-2,0,2])
pts=[(x,y)for x in range(311,357)for y in range(451,484)if opaque('lounge-beanbag',x,y)and not any(opaque(n,x,y)for n in['coffee-table','lounge-books','mountain-screen','media-console'])]
bag=min(pts,key=lambda p:(p[0]-334)**2+(p[1]-467.5)**2)
s=server_for(root);url=f'http://127.0.0.1:{s.server_port}/test/';rows=[]
try:
 with sync_playwright() as p:
  b=p.chromium.launch(channel='chrome')
  for w,h,dpr in [(1536,791,2.5),(709,775,2)]:
   u=min((w-2*max(8,min(26,w*.012)))/1344,h/862)
   def point(x,y):return w/2+(x-672)*u,h/2+(y-378)*u
   pages=[];samples=[]
   for mode in ('','?no-crop','?full'):
    q=b.new_page(viewport={'width':w,'height':h},device_scale_factor=dpr)
    q.clock.set_fixed_time(datetime(2026,12,29,1,tzinfo=timezone.utc))
    q.add_init_script("""let cb,stamp;window.requestAnimationFrame=f=>(cb=f,1);window.advanceFrames=n=>{stamp??=performance.now()+1000;for(let i=0;i<n;i++){cb(stamp);stamp+=75;}}""")
    q.goto(url+mode);q.wait_for_selector('canvas[data-ready]');q.evaluate('advanceFrames(1)');pages.append(q)
   def sample(label,n=1,click=None,move=None):
    states=[];images=[]
    for q in pages:
     if click:q.mouse.click(*point(*click))
     if move:q.mouse.move(*point(*move))
     q.evaluate('n=>advanceFrames(n)',n);states.append(q.evaluate('world.seatState()'))
     images.append(Image.open(io.BytesIO(q.screenshot())).convert('RGB'))
    assert states[0]==states[1]==states[2],states
    diffs={}
    for a,b in[(0,1),(1,2),(0,2)]:
     d=ImageChops.difference(images[a],images[b]);mx=reduce(ImageChops.lighter,d.split())
     mask=mx.point(lambda v:255 if v>5 else 0);bbox=mask.getbbox()
     entry={'peak':max(v for _,v in d.getextrema()),'over5':mask.histogram()[255],'bbox':bbox}
     if bbox:
      x,y=bbox[:2];entry.update(world=[672+(x/dpr-w/2)/u,378+(y/dpr-h/2)/u],values=[images[i].getpixel((x,y))for i in range(3)])
      d.save(out.parent/f'{w}-{label}-{a}-{b}-diff.png')
     diffs[f'{a}-{b}']=entry
    if any(r['over5']for r in diffs.values()):
     for i,im in enumerate(images):im.save(out.parent/f'{w}-{label}-{i}.png')
    samples.append({'label':label,'pairs':diffs})
    print(w,label,diffs,flush=True)
   sample('bag-hop',click=bag);sample('bag-settle',12);sample('still-seated',4);sample('bag-exit',move=(700,520));sample('bag-release',12)
   for q in pages:q.close()
   rows.append({'viewport':[w,h,dpr],'samples':samples});out.write_text(json.dumps(rows,indent=2)+'\n')
  b.close()
finally:s.shutdown();s.server_close()
