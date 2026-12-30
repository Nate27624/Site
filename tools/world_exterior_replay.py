"""Native exterior and telescope animation, trusted actions, and same-clock parity."""
import io,json,sys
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
   def crop(im,id):
    x,y,bw,bh=m['boxes'][id];return im.crop(tuple(round(v*dpr)for v in (*point(x,y),*point(x+bw,y+bh))))
   ids=['sky-city','windmill','brass-scope'];qs=[];errors=[];samples=[];previous=[None]
   def hit(name,mask,size,region):
    l,t,bw,bh=m['boxes'][name];cw,ch=size;raw=(root/'test'/mask).read_bytes();pts=[]
    for y in range(2,ch-2):
     for x in range(2,cw-2):
      if not all(raw[(y+dy)*cw+x+dx] for dx in (-2,0,2) for dy in (-2,0,2)):continue
      px=l+(x+.5)*bw/cw;py=t+(y+.5)*bh/ch
      if point(px,py)[0]<w-2 and region(px,py):pts.append((px,py))
    assert pts
    return min(pts,key=lambda p:(p[0]-(l+bw*.5))**2+(p[1]-(t+bh*.5))**2)
   city=hit('sky-city','city-hit.bin',[333,165],lambda x,y:True)
   scope=hit('brass-scope','scope-hit.bin',[158,203],lambda x,y:True)
   for mode in ['', '?full']:
    q=b.new_page(viewport={'width':w,'height':h},device_scale_factor=dpr,timezone_id='UTC')
    q.clock.set_fixed_time(datetime(2026,12,29,3,14,25,tzinfo=timezone.utc));q.on('pageerror',lambda e:errors.append(str(e)))
    q.add_init_script("""let cb,stamp;window.requestAnimationFrame=f=>(cb=f,1);window.worldReplayQueued=()=>typeof cb==='function';
    window.advanceFrames=n=>{stamp??=performance.now()+1000;for(let i=0;i<n;i++){cb(stamp);stamp+=75;}}""")
    q.goto(f'http://127.0.0.1:{s.server_port}/test/'+mode);first_manual_frame(q);qs.append(q)
   def sample(label,n=1,click=None):
    states=[];ims=[]
    for q in qs:
     if click:q.mouse.click(*point(*click))
     q.evaluate('n=>advanceFrames(n)',n);states.append(q.evaluate('({ext:world.exterior,scope:world.telescope})'));ims.append(Image.open(io.BytesIO(q.screenshot())).convert('RGB'))
    assert states[0]==states[1],(label,states)
    crops=[crop(ims[0],id)for id in ids];peaks=[max(v for _,v in ImageChops.difference(crops[i],crop(ims[1],id)).getextrema())for i,id in enumerate(ids)]
    if max(peaks)>5:
     for i,im in enumerate(ims):im.save(out.parent/f'exterior-{w}-{label}-{i}.png')
    assert max(peaks)<=5,(label,peaks)
    motion=[] if previous[0] is None else [sum(ImageStat.Stat(ImageChops.difference(a,b)).mean)/3 for a,b in zip(previous[0],crops)]
    previous[0]=crops;samples.append({'label':label,'state':states[0],'peak':max(peaks),'motion':motion});return states[0],motion
   sample('idle')
   a,d=sample('continuous',20);assert d[0]>0 and d[1]>0
   a,_=sample('city-click',click=city);assert a['ext']['cityAge']<.2,a
   a,d=sample('city-bounce',8);assert d[0]>0
   a,_=sample('scope-click',click=scope);assert a['scope']['age']<.2,a
   a,d=sample('scope-focus',24);assert 0<a['scope']['age']<3.3 and d[2]>.05
   a,_=sample('scope-return',65);assert a['scope']['age']>3.3
   for q in qs:
    assert q.evaluate("document.querySelectorAll('canvas').length===1");q.close()
   q=b.new_page(viewport={'width':w,'height':h},device_scale_factor=dpr,reduced_motion='reduce');q.goto(f'http://127.0.0.1:{s.server_port}/test/');q.wait_for_selector('canvas[data-ready]')
   q.get_by_role('button',name='Focus the brass telescope').press('Enter');assert q.evaluate('world.telescope.time===0&&world.telescope.age===100')
   q.get_by_role('button',name='Nudge the floating citadel').press('Enter');assert q.evaluate('world.exterior.cityTime===0&&world.exterior.windTime===0')
   q.close();assert not errors,errors
   rows.append({'viewport':[w,h,dpr],'cityClick':city,'scopeClick':scope,'samples':samples});out.write_text(json.dumps(rows,indent=2)+'\n');print(w,h,'native exterior/observatory actions, animation and parity PASS',flush=True)
  b.close()
finally:s.shutdown();s.server_close()
