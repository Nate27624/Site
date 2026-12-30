"""Both original mug lifts, real shape and player placement, deterministic parity."""
import io,json,sys
from datetime import datetime,timezone
from pathlib import Path
from PIL import Image,ImageChops,ImageStat
from functools import reduce
from playwright.sync_api import sync_playwright
from renderer_acceptance import server_for
from world_manual_raf import first_manual_frame
prior,root,out=map(Path,sys.argv[1:4]);m=json.loads((root/'test/world.json').read_text())
assert set(m['mugs'])=={'left','right'}
assert next(x for x in m['captureMembers'] if x['id']=='layered-coffee-table')['capture']=='live'
s=server_for(root);r=server_for(prior);url=f'http://127.0.0.1:{s.server_port}/test/';rows=[]
try:
 with sync_playwright() as p:
  b=p.chromium.launch(channel='chrome')
  for w,h,dpr in [(1536,791,2.5),(709,775,2)]:
   u=min((w-2*max(8,min(26,w*.012)))/1344,h/862)
   def point(x,y):return w/2+(x-672)*u,h/2+(y-378)*u
   def cap(q):return Image.open(io.BytesIO(q.screenshot())).convert('RGB')
   def crop(im):
    x,y,a,z=m['boxes']['coffee-table'];l,t=point(x,y);rr,bb=point(x+a,y+z)
    return im.crop(tuple(round(v*dpr) for v in [l,t,rr,bb]))
   opt={'viewport':{'width':w,'height':h},'device_scale_factor':dpr}
   old=b.new_page(**opt);old.goto(f'http://127.0.0.1:{r.server_port}/test/?pose');old.wait_for_selector('canvas[data-ready]')
   native=crop(cap(old));old.close()
   fixed=b.new_page(**opt);fixed.goto(url+'?pose');fixed.wait_for_selector('canvas[data-ready]')
   mean=sum(ImageStat.Stat(ImageChops.difference(native,crop(cap(fixed)))).mean)/3
   assert mean<5,mean;fixed.close()
   pages=[];errors=[];samples=[]
   for mode in ['', '?full']:
    q=b.new_page(**opt);q.clock.set_fixed_time(datetime(2026,12,29,1,tzinfo=timezone.utc));q.on('pageerror',lambda e:errors.append(str(e)))
    q.add_init_script("""let cb,stamp;window.requestAnimationFrame=f=>(cb=f,1);window.worldReplayQueued=()=>typeof cb==='function';
     window.advanceFrames=n=>{stamp??=performance.now()+1000;for(let i=0;i<n;i++){cb(stamp);stamp+=50;}}
     window.readbacks=0;const read=CanvasRenderingContext2D.prototype.getImageData;
     CanvasRenderingContext2D.prototype.getImageData=function(...args){window.readbacks++;return read.apply(this,args)}""")
    q.goto(url+mode);first_manual_frame(q);pages.append(q)
   def sample(label,n):
    states=[];images=[]
    for q in pages:
     q.evaluate('n=>advanceFrames(n)',n);states.append(q.evaluate('world.mugState()'));images.append(cap(q))
    assert states[0]==states[1],(label,states)
    delta=ImageChops.difference(*images);peak=max(v for _,v in delta.getextrema())
    mx=reduce(ImageChops.lighter,delta.split());mask=mx.point(lambda v:255 if v>5 else 0)
    count=mask.histogram()[255];bounds=mask.getbbox()
    pond=[*point(10,310),*point(290,830)]
    rounding=peak==6 and count==1 and bounds and pond[0]*dpr<=bounds[0]<pond[2]*dpr and pond[1]*dpr<=bounds[1]<pond[3]*dpr
    if peak>5 and not rounding:
     for i,im in enumerate(images):im.save(out.parent/f'mug-{w}-{label}-{i}.png')
     delta.save(out.parent/f'mug-{w}-{label}-diff.png')
    assert peak<=5 or rounding,(label,peak,count,bounds)
    samples.append({'label':label,'peak':peak,'outliersOver5':count,'state':states[0]});return states[0],crop(images[0])
   for side,x in [('left',464),('right',550)]:
    for q in pages:q.mouse.click(*point(x,448))
    a,_=sample(side+' approach',3);assert a['name']==side and not a['holding']
    # Real Windows mice may jitter after pointerdown. Stay anchored near
    # the original mug, not the displaced player or a raw pointer event.
    for q in pages:
     px,py=point(x,448)
     q.mouse.move(px+1,py)
     q.mouse.move(px+2,py+1)
    a,lifted=sample(side+' lifted',15);assert a['holding'] and a['contact']>.9 and a['clearance']>=2.24 and a['distance']<=22
    assert sum(ImageStat.Stat(ImageChops.difference(native,lifted)).mean)>1
    # More jitter during a held sip must not reset the action timer.
    for q in pages:
     px,py=point(x,448)
     q.mouse.move(px+3,py-1)
    still_holding,_=sample(side+' holding with jitter',1)
    assert still_holding['holding'] and still_holding['contact']>.9
    a,_=sample(side+' return',18);assert a['holding'] is False
    a,_=sample(side+' settled',12);assert a is None
    for q in pages:q.mouse.move(*point(780,474))
    sample(side+' moved',3)
   for q in pages:
    q.get_by_role('button',name='Drink from the left coffee mug').press('Enter');q.evaluate('advanceFrames(16)');assert q.evaluate('world.mugState().holding')
    q.mouse.move(*point(720,450));q.evaluate('advanceFrames(2)');assert q.evaluate('world.mugState()===null')
    assert q.evaluate("document.querySelectorAll('canvas').length===1 && readbacks===0")
    q.close()
   q=b.new_page(**opt,reduced_motion='reduce');q.goto(url);q.wait_for_selector('canvas[data-ready]')
   q.get_by_role('button',name='Drink from the right coffee mug').press('Enter');q.wait_for_function('world.mugState()?.holding')
   assert q.evaluate('world.mugState().contact===1')
   q.wait_for_function('world.mugState()===null',timeout=3000);q.close()
   assert not errors,errors
   rows.append({'viewport':[w,h,dpr],'closedSourceMeanRGB':mean,'samples':samples})
   out.write_text(json.dumps(rows,indent=2)+'\n')
  b.close()
finally:
 for server in [s,r]:server.shutdown();server.server_close()
