"""Trusted orrery turns, continuous original trajectory, reduced motion and crop parity."""
import io,json,sys,math
from datetime import datetime,timezone
from pathlib import Path
from PIL import Image,ImageChops,ImageStat
from playwright.sync_api import sync_playwright
from renderer_acceptance import server_for
from world_manual_raf import first_manual_frame
root,out=map(Path,sys.argv[1:3]);m=json.loads((root/'test/world.json').read_text());s=server_for(root);rows=[]
try:
 with sync_playwright() as p:
  b=p.chromium.launch(channel='chrome')
  for w,h,dpr in [(1536,791,2.5),(709,775,2)]:
   u=min((w-2*max(8,min(26,w*.012)))/1344,h/862)
   def point(x,y):return w/2+(x-672)*u,h/2+(y-378)*u
   x,y,bw,bh=m['boxes']['orrery'];box=tuple(round(v*dpr) for v in (*point(x-2,y-2),*point(x+bw+2,y+bh+2)))
   click=(x+bw/2,y+bh*152/229)
   qs=[];errors=[];samples=[]
   for mode in ['', '?full']:
    q=b.new_page(viewport={'width':w,'height':h},device_scale_factor=dpr,timezone_id='UTC')
    q.clock.set_fixed_time(datetime(2026,12,29,3,14,25,tzinfo=timezone.utc))
    q.on('pageerror',lambda e:errors.append(str(e)))
    q.add_init_script("""let cb,stamp;window.requestAnimationFrame=f=>(cb=f,1);window.worldReplayQueued=()=>typeof cb==='function';
    window.advanceFrames=n=>{stamp??=performance.now()+1000;for(let i=0;i<n;i++){cb(stamp);stamp+=75;}}""")
    q.goto(f'http://127.0.0.1:{s.server_port}/test/'+mode);first_manual_frame(q);qs.append(q)
   before=[None]
   def sample(label,n=1,turn=False):
    states=[];ims=[]
    for q in qs:
     if turn:q.mouse.click(*point(*click))
     q.evaluate('n=>advanceFrames(n)',n);states.append(q.evaluate('world.orrery'));ims.append(Image.open(io.BytesIO(q.screenshot())).convert('RGB').crop(box))
    assert states[0]==states[1],(label,states)
    d=ImageChops.difference(*ims);peak=max(v for _,v in d.getextrema())
    if peak>5:
     for i,im in enumerate(ims):im.save(out.parent/f'orrery-{w}-{label}-{i}.png')
    assert peak<=5,(label,peak)
    diff=0 if before[0] is None else sum(ImageStat.Stat(ImageChops.difference(before[0],ims[0])).mean)/3
    before[0]=ims[0];samples.append({'label':label,'state':states[0],'peak':peak,'motionMean':diff});return states[0],diff
   a,_=sample('idle');a,d=sample('idle movement',18);assert d>0 and not a['active']
   a,_=sample('click',turn=True);assert a['active'] and a['serial']==1
   a,_=sample('mid-turn',12);assert 0<a['sweep']<2*math.pi
   a,_=sample('stack-turn',turn=True);assert a['active'] and a['serial']==2
   a,_=sample('stack-progress',15);assert a['sweep']>1
   a,_=sample('settled',90);assert not a['active'] and a['serial']==2
   for q in qs:
    assert q.evaluate("document.querySelectorAll('canvas').length===1");q.close()
   q=b.new_page(viewport={'width':w,'height':h},device_scale_factor=dpr,reduced_motion='reduce')
   q.goto(f'http://127.0.0.1:{s.server_port}/test/');q.wait_for_selector('canvas[data-ready]')
   q.get_by_role('button',name='Turn the celestial orrery').press('Enter')
   assert q.evaluate('world.orrery.t===0&&!world.orrery.active');q.close()
   assert not errors,errors
   rows.append({'viewport':[w,h,dpr],'samples':samples})
   out.write_text(json.dumps(rows,indent=2)+'\n');print(w,h,'orrery idle, stacked trusted turns, reduced motion, parity PASS',flush=True)
  b.close()
finally:s.shutdown();s.server_close()
