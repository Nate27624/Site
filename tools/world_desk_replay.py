"""Native projected chair identity, trusted click, full spin and continuous exit."""
import io,json,sys
from pathlib import Path
from datetime import datetime,timezone
from PIL import Image,ImageChops,ImageStat
from playwright.sync_api import sync_playwright
from renderer_acceptance import server_for
from world_manual_raf import first_manual_frame
prior,root,out=map(Path,sys.argv[1:4]);m=json.loads((root/'test/world.json').read_text())
assert m['desk'];assert next(x for x in m['captureMembers'] if x['id']=='desk-chair-pose')['capture']=='live'
l,t,w,h=m['boxes']['desk-chair-model'];raw=(root/'test/desk-hit.bin').read_bytes()
points=[(l+(i+.5)*w/159,t+(j+.5)*h/161) for j in range(2,159) for i in range(2,157) if all(raw[(j+dy)*159+i+dx] for dy in [-2,0,2] for dx in [-2,0,2])]
click=min(points,key=lambda q:(q[0]-991)**2+(q[1]-427)**2)
s=server_for(root);r=server_for(prior);url=f'http://127.0.0.1:{s.server_port}/test/';rows=[]
try:
 with sync_playwright() as p:
  b=p.chromium.launch(channel='chrome')
  for vw,vh,dpr in [(1536,791,2.5),(709,775,2)]:
   u=min((vw-2*max(8,min(26,vw*.012)))/1344,vh/862)
   def point(x,y):return vw/2+(x-672)*u,vh/2+(y-378)*u
   def crop(im,box):
    x,y,a,z=box;l,t=point(x,y);rr,bb=point(x+a,y+z)
    return im.crop(tuple(round(v*dpr) for v in [l,t,rr,bb]))
   opt={'viewport':{'width':vw,'height':vh},'device_scale_factor':dpr}
   def cap(q):return Image.open(io.BytesIO(q.screenshot())).convert('RGB')
   old=b.new_page(**opt);old.goto(f'http://127.0.0.1:{r.server_port}/test/?pose');old.wait_for_selector('canvas[data-ready]')
   native=crop(cap(old),m['boxes']['desk-chair-model']);old.close()
   fixed=b.new_page(**opt);fixed.goto(url+'?pose');fixed.wait_for_selector('canvas[data-ready]')
   mean=sum(ImageStat.Stat(ImageChops.difference(native,crop(cap(fixed),m['boxes']['desk-chair-model']))).mean)/3
   assert mean<5,mean;fixed.close()
   pages=[];errors=[];samples=[]
   for mode in ['', '?full']:
    q=b.new_page(**opt);q.clock.set_fixed_time(datetime(2026,12,29,1,tzinfo=timezone.utc));q.on('pageerror',lambda e:errors.append(str(e)))
    q.add_init_script("""let cb,stamp;window.requestAnimationFrame=f=>(cb=f,1);window.worldReplayQueued=()=>typeof cb==='function';
     window.advanceFrames=n=>{stamp??=performance.now()+1000;for(let i=0;i<n;i++){cb(stamp);stamp+=50;}}""")
    q.goto(url+mode);first_manual_frame(q);pages.append(q)
   def sample(label,n=1):
    states=[];images=[]
    for q in pages:q.evaluate('n=>advanceFrames(n)',n);states.append(q.evaluate('world.desk'));images.append(cap(q))
    assert states[0]==states[1],(label,states)
    delta=ImageChops.difference(*[crop(i,(700,300,410,230)) for i in images]);peak=max(v for _,v in delta.getextrema())
    if peak>5:
     for i,im in enumerate(images):crop(im,(700,300,410,230)).save(out.parent/f'desk-{vw}-{label}-{i}.png')
    assert peak<=5,(label,peak,delta.getbbox())
    samples.append({'label':label,'peak':peak,'state':states[0]});return states[0]
   a=sample('home');assert a['angle']==0 and a['pose'] is None
   for q in pages:q.mouse.click(*point(*click))
   for i in range(20):sample('spin '+str(i),2)
   assert max(x['state']['angle'] for x in samples)>6.1
   assert any(x['state']['pose'] and x['state']['pose']['kind']=='contact' for x in samples)
   assert any(x['state']['pose'] and x['state']['pose']['kind']=='swivel' for x in samples)
   a=sample('settled',5);assert a['pose']['kind']=='settled' and a['angle']==0
   for q in pages:q.mouse.move(*point(750,450))
   a=sample('push',1);assert a['pose']['kind']=='push'
   a=sample('departure',5);assert a['pose']['kind']=='depart'
   a=sample('returned',18);assert a['pose'] is None and a['angle']==0
   for q in pages:q.get_by_role('button',name='Sit and swivel at the desk').press('Enter')
   a=sample('early swivel',20);assert a['angle']>0
   for q in pages:q.mouse.move(*point(760,430))
   a=sample('coast',1);assert a['coasting'] and a['angle']>0
   a=sample('coast complete',25);assert a['angle']==0 and a['pose'] is None
   for q in pages:assert q.evaluate("document.querySelectorAll('canvas').length===1");q.close()
   q=b.new_page(**opt,reduced_motion='reduce');q.goto(url);q.wait_for_selector('canvas[data-ready]')
   q.get_by_role('button',name='Sit and swivel at the desk').press('Enter');q.wait_for_function("world.desk.pose?.kind==='settled'")
   assert q.evaluate('world.desk.angle===0');q.close()
   assert not errors,errors
   rows.append({'viewport':[vw,vh,dpr],'sourceMeanRGB':mean,'hit':click,'samples':samples})
   out.write_text(json.dumps(rows,indent=2)+'\n')
  b.close()
finally:
 for server in [s,r]:server.shutdown();server.server_close()
