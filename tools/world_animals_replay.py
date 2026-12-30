"""Trusted frog and turtle interactions, state and matched full/dirty pixels."""
from datetime import datetime,timezone
import io,json,sys
from pathlib import Path
from PIL import Image,ImageChops
from playwright.sync_api import sync_playwright
from renderer_acceptance import server_for
from world_manual_raf import first_manual_frame
root=Path(sys.argv[1]).resolve();out=Path(sys.argv[2])
m=json.loads((root/'test/world.json').read_text());assert m['animals']
members={r['id']:r['capture'] for r in m['captureMembers']}
for id in ['layered-pond-frog','layered-pond-frog-flight','layered-pond-turtle']:
 assert members[id]=='live',id
s=server_for(root);url=f'http://127.0.0.1:{s.server_port}/test/'
report=[]
try:
 with sync_playwright() as p:
  b=p.chromium.launch(channel='chrome')
  for w,h,dpr in [(1536,791,2.5),(709,775,2)]:
   unit=min((w-2*max(8,min(26,w*.012)))/1344,h/862)
   def view(x,y):return (w/2+(x-672)*unit,h/2+(y-378)*unit)
   def click(page,label):
    x,y,bw,bh=m['boxes'][label+'-hit'];page.mouse.click(*view(x+bw/2,y+bh/2))
   pages=[];errors=[];seq=[]
   for flag in ['', '?full']:
    page=b.new_page(viewport={'width':w,'height':h},device_scale_factor=dpr,reduced_motion='no-preference')
    page.clock.set_fixed_time(datetime(2026,12,29,1,tzinfo=timezone.utc))
    page.on('pageerror',lambda e:errors.append(str(e)))
    page.add_init_script("""let cb,stamp;window.requestAnimationFrame=f=>(cb=f,1);window.worldReplayQueued=()=>typeof cb==='function';
    window.advanceFrames=n=>{stamp??=performance.now()+1000;for(let i=0;i<n;i++){cb(stamp);stamp+=75;}}""")
    page.goto(url+flag);first_manual_frame(page)
    pages.append(page)
   def sample(label,n=1,action=None):
    states=[];images=[]
    for page in pages:
     if action:click(page,action)
     page.evaluate('n=>advanceFrames(n)',n)
     states.append(page.evaluate('world.animalState()'))
     images.append(Image.open(io.BytesIO(page.screenshot())).convert('RGB'))
    assert states[0]==states[1],states
    peak=max(v for _,v in ImageChops.difference(*images).getextrema())
    seq.append({'label':label,'state':states[0],'peak':peak})
    return states[0],images[0]
   a,initial=sample('perched')
   assert a['frog']['state']=='perched' and a['turtle']['state']=='bank'
   a,_=sample('frog-jump',1,'frog')
   assert a['frog']['state']=='jumping'
   a,_=sample('frog-splash',9)
   assert a['frog']['state']=='water' and a['frog']['active']
   a,final=sample('frog-gone',8)
   assert a['frog']['state']=='water' and not a['frog']['active']
   x,y,bw,bh=m['boxes']['frog'];l,t=view(x,y);r,bot=view(x+bw,y+bh)
   patch=(int(l*dpr),int(t*dpr),int(r*dpr),int(bot*dpr))
   assert ImageChops.difference(initial.crop(patch),final.crop(patch)).getbbox(),'Frog perch pixels did not change'
   a,_=sample('frog-reclick',1,'frog')
   assert a['frog']['state']=='water' and not a['frog']['active']
   poses=[]
   a,_=sample('turtle-start',1,'turtle');poses.append(a['turtle']['pose'])
   for j in range(4):
    a,_=sample('turtle-rise-'+str(j),2);poses.append(a['turtle']['pose'])
   assert all(x<y for x,y in zip(poses,poses[1:])),poses
   a,_=sample('turtle-posed',6);assert a['turtle']['state']=='posed'
   a,_=sample('turtle-rest',4,'turtle');assert 0<a['turtle']['pose']<1
   a,_=sample('turtle-retarget',1,'turtle');assert a['turtle']['target']==1
   a,_=sample('turtle-posed-again',14);assert a['turtle']['state']=='posed'
   a,_=sample('turtle-back',15,'turtle');assert a['turtle']['state']=='bank'
   row={'viewport':[w,h,dpr],'sequence':seq,'errors':errors}
   report.append(row);out.write_text(json.dumps(report,indent=2)+'\n')
   assert not errors and max(q['peak'] for q in seq)<=5,row
   for page in pages:page.close()
   # Reduced-motion route still executes both interactions, without animation.
   q=b.new_page(viewport={'width':w,'height':h},device_scale_factor=dpr,reduced_motion='reduce')
   q.goto(url);q.wait_for_function('window.world?.frames>1')
   click(q,'frog');q.wait_for_function("world.animalState().frog.state==='water'")
   click(q,'turtle');q.wait_for_function("world.animalState().turtle.state==='posed'")
   assert not q.evaluate('world.animalState().frog.active || world.animalState().turtle.active')
   q.close()
   print(w,h,'frog single leap, full disappearance, reversible turtle, reduced motion, max delta',max(q['peak'] for q in seq),flush=True)
  b.close()
finally:
 s.shutdown();s.server_close()
