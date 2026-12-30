"""Trusted native greenhouse chair, stable scene art and continuous departure."""
import io,json,sys,math
from pathlib import Path
from datetime import datetime,timezone
from PIL import Image,ImageChops
from playwright.sync_api import sync_playwright
from renderer_acceptance import server_for
from world_manual_raf import first_manual_frame
root,out=map(Path,sys.argv[1:3])
m=json.loads((root/'test/world.json').read_text())
assert m['gardenSeat']
meta=m['mediaMasks']['reading-chair'];l,t,bw,bh=meta['box'];cw,ch=meta['size']
mask=(root/'test/reading-chair-hit.bin').read_bytes()
def opaque(x,y):
 a=int((x-l)*cw/bw);b=int((y-t)*ch/bh)
 return 2<=a<cw-2 and 2<=b<ch-2 and all(mask[(b+dy)*cw+a+dx] for dx in [-2,0,2] for dy in [-2,0,2])
pts=[(x,y) for x in range(1107,1173) for y in range(184,249) if opaque(x,y)]
assert pts
click=min(pts,key=lambda p:(p[0]-1137)**2+(p[1]-224)**2)
s=server_for(root);url=f'http://127.0.0.1:{s.server_port}/test/';rows=[]
try:
 with sync_playwright() as p:
  browser=p.chromium.launch(channel='chrome')
  for w,h,dpr in [(1536,791,2.5),(709,775,2)]:
   unit=min((w-2*max(8,min(26,w*.012)))/1344,h/862)
   def point(x,y):return w/2+(x-672)*unit,h/2+(y-378)*unit
   def crop(im):
    return im.crop(tuple(round(v*dpr) for v in (*point(1030,135),*point(1340,405))))
   qs=[];errors=[];samples=[]
   for mode in ['', '?full']:
    q=browser.new_page(viewport={'width':w,'height':h},device_scale_factor=dpr)
    q.clock.set_fixed_time(datetime(2026,12,29,1,tzinfo=timezone.utc))
    q.on('pageerror',lambda e:errors.append(str(e)))
    q.add_init_script("""let cb,stamp;window.requestAnimationFrame=f=>(cb=f,1);window.worldReplayQueued=()=>typeof cb==='function';
    window.advanceFrames=n=>{stamp??=performance.now()+1000;for(let i=0;i<n;i++){cb(stamp);stamp+=75;}}""")
    q.goto(url+mode);first_manual_frame(q)
    qs.append(q)
   def sample(label,n=1,c=None,move=None):
    states=[];ims=[]
    for q in qs:
     if c:q.mouse.click(*point(*c))
     if move:q.mouse.move(*point(*move))
     q.evaluate('n=>advanceFrames(n)',n)
     states.append(q.evaluate('world.seatState()'));ims.append(crop(Image.open(io.BytesIO(q.screenshot())).convert('RGB')))
    assert states[0]==states[1],states
    peak=max(v for _,v in ImageChops.difference(*ims).getextrema())
    if peak>5:
     for i,im in enumerate(ims):im.save(out.parent/f'garden-{w}-{label}-{i}.png')
    assert peak<=5,(label,peak)
    samples.append({'label':label,'peak':peak,'state':states[0]});return states[0]['pose']
   sample('approach',move=(1100,260))
   a=sample('land',c=click);assert a['kind']=='landing' and a['seatKind']=='greenhouse' and not a['pet']
   a=sample('seated',8);assert a['kind']=='seated' and a['point']==[1137,224] and a['seated']
   assert sample('small movement',4,move=(1138,225))['kind']=='seated'
   a=sample('gather',move=(1205,321));assert a['kind']=='departing' and a['seated']
   a=sample('push',4);assert not a['seated'] and 1137<a['point'][0]<1205
   assert sample('retarget',move=(1241,335))['kind']=='departing'
   assert sample('restored',12) is None
   for q in qs:
    assert q.evaluate("document.querySelectorAll('canvas').length===1")
    q.close()
   q=browser.new_page(viewport={'width':w,'height':h},device_scale_factor=dpr,reduced_motion='reduce')
   q.goto(url);q.wait_for_selector('canvas[data-ready]')
   q.get_by_role('button',name='Sit in greenhouse').press('Enter')
   q.wait_for_function("world.seatState().pose?.seatKind==='greenhouse'&&world.seatState().pose?.seated")
   assert q.evaluate('world.seatState().pose.point')==[1137,224]
   q.mouse.move(*point(1240,330));q.wait_for_function("world.seatState().pose===null");q.close()
   assert not errors,errors
   rows.append({'viewport':[w,h,dpr],'click':click,'samples':samples})
   out.write_text(json.dumps(rows,indent=2)+'\n')
   print(w,h,'greenhouse land, gather, push, retarget, keyboard and reduced motion; crop peak',max(r['peak'] for r in samples),flush=True)
  browser.close()
finally:s.shutdown();s.server_close()
