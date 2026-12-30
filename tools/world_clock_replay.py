"""Real wall-clock progression, time zone, reduced motion and one-canvas parity."""
import io,json,sys
from datetime import datetime,timedelta,timezone
from pathlib import Path
from PIL import Image,ImageChops,ImageStat
from playwright.sync_api import sync_playwright
from renderer_acceptance import server_for
from world_manual_raf import first_manual_frame
root,out=map(Path,sys.argv[1:3]);m=json.loads((root/'test/world.json').read_text())
s=server_for(root);rows=[];start=datetime(2026,12,29,3,14,25,tzinfo=timezone.utc)
try:
 with sync_playwright() as p:
  b=p.chromium.launch(channel='chrome')
  for w,h,dpr in [(1536,791,2.5),(709,775,2)]:
   u=min((w-2*max(8,min(26,w*.012)))/1344,h/862)
   def point(x,y):return w/2+(x-672)*u,h/2+(y-378)*u
   x,y,bw,bh=m['boxes']['wall-clock'];box=tuple(round(v*dpr) for v in (*point(x-3,y-3),*point(x+bw+3,y+bh+3)))
   qs=[];errors=[];samples=[]
   for mode in ['', '?full']:
    q=b.new_page(viewport={'width':w,'height':h},device_scale_factor=dpr,timezone_id='America/New_York')
    q.clock.set_fixed_time(start);q.on('pageerror',lambda e:errors.append(str(e)))
    q.add_init_script("""let cb,stamp;window.requestAnimationFrame=f=>(cb=f,1);window.worldReplayQueued=()=>typeof cb==='function';
    window.advanceFrames=n=>{stamp??=performance.now()+1000;for(let i=0;i<n;i++){cb(stamp);stamp+=75;}}""")
    q.goto(f'http://127.0.0.1:{s.server_port}/test/'+mode);first_manual_frame(q);qs.append(q)
   prev=None
   for seconds in [0,1,10,60,3600]:
    states=[];ims=[]
    for q in qs:
     q.clock.set_fixed_time(start+timedelta(seconds=seconds));q.evaluate('advanceFrames(1)')
     states.append(q.evaluate('world.wallClock'));ims.append(Image.open(io.BytesIO(q.screenshot())).convert('RGB').crop(box))
    assert states[0]==states[1],states
    assert abs(states[0]['time']-(start+timedelta(seconds=seconds)).timestamp()*1000)<100
    # At UTC 03:14 local New York is 22:14 the prior day.
    if seconds==0:assert 22/12<states[0]['hands'][0]<23/12
    d=ImageChops.difference(*ims);peak=max(v for _,v in d.getextrema());assert peak<=5,(seconds,peak)
    if prev is not None:assert sum(ImageStat.Stat(ImageChops.difference(prev,ims[0])).mean)>0
    prev=ims[0];samples.append({'seconds':seconds,'state':states[0],'peak':peak})
   for q in qs:
    assert q.evaluate("document.querySelectorAll('canvas').length===1");q.close()
   q=b.new_page(viewport={'width':w,'height':h},device_scale_factor=dpr,reduced_motion='reduce',timezone_id='UTC')
   q.clock.set_fixed_time(start);q.goto(f'http://127.0.0.1:{s.server_port}/test/');q.wait_for_selector('canvas[data-ready]')
   a=q.evaluate('world.wallClock.time');q.clock.set_fixed_time(start+timedelta(seconds=65));q.wait_for_function('world.wallClock.time>'+str(a))
   assert q.evaluate('world.wallClock.time%1000===0');q.close()
   assert not errors,errors
   rows.append({'viewport':[w,h,dpr],'samples':samples})
   out.write_text(json.dumps(rows,indent=2)+'\n')
   print(w,h,'local-time wall clock, seconds/minute/hour, reduced motion and parity PASS',flush=True)
  b.close()
finally:s.shutdown();s.server_close()
