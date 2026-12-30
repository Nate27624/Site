"""Same-clock candidate/original visual and state equivalence during real actions."""
import io,json,sys
from datetime import datetime,timezone
from pathlib import Path
from PIL import Image,ImageChops,ImageStat
from playwright.sync_api import sync_playwright
from renderer_acceptance import server_for
from world_manual_raf import first_manual_frame
old,new,out=map(Path,sys.argv[1:4]);m=json.loads((new/'test/world.json').read_text())
meta=m['mediaMasks']['lounge-wii-console'];l,t,w,h=meta['box'];cw,ch=meta['size'];raw=(new/'test/lounge-wii-console-hit.bin').read_bytes()
points=[(l+(i+.5)*w/cw,t+(j+.5)*h/ch) for i in range(2,cw-2) for j in range(2,ch-2) if all(raw[(j+dy)*cw+i+dx] for dy in (-2,0,2) for dx in (-2,0,2))]
console=min((p for p in points if 243<p[0]<273 and 452<p[1]<472),key=lambda p:(p[0]-258)**2+(p[1]-463)**2)
servers=[server_for(p) for p in (old,new)];rows=[]
try:
 with sync_playwright() as p:
  b=p.chromium.launch(channel='chrome')
  for w,h,dpr in [(1536,791,2.5),(709,775,2)]:
   u=min((w-2*max(8,min(26,w*.012)))/1344,h/862)
   def point(x,y):return w/2+(x-672)*u,h/2+(y-378)*u
   qs=[];errors=[];samples=[]
   for s in servers:
    q=b.new_page(viewport={'width':w,'height':h},device_scale_factor=dpr)
    q.clock.set_fixed_time(datetime(2026,12,29,1,tzinfo=timezone.utc))
    q.on('pageerror',lambda e:errors.append(str(e)))
    q.add_init_script("""Math.random=()=>.41;localStorage.setItem('personalRealm.loungeTvPower','off');
      let cb,stamp;window.requestAnimationFrame=f=>(cb=f,1);window.worldReplayQueued=()=>typeof cb==='function';
      window.advanceFrames=n=>{stamp??=performance.now()+1000;for(let i=0;i<n;i++){cb(stamp);stamp+=75;}}""")
    q.goto(f'http://127.0.0.1:{s.server_port}/test/?full')
    first_manual_frame(q);qs.append(q)
   def sample(label,n=1,click=None,move=None):
    states=[];ims=[]
    for q in qs:
     if click:q.mouse.click(*point(*click))
     if move:q.mouse.move(*point(*move))
     q.evaluate('n=>advanceFrames(n)',n)
     states.append(q.evaluate("""()=>({seat:world.seatState(),media:world.mediaState(),wii:world.wiiState(),mug:world.mugState(),printer:world.printerState(),desk:world.desk,mail:world.mailboxState(),depth:world.depth})"""))
     ims.append(Image.open(io.BytesIO(q.screenshot())).convert('RGB'))
    assert states[0]==states[1],(label,states)
    d=ImageChops.difference(*ims);mx=ImageChops.lighter(ImageChops.lighter(*d.split()[:2]),d.split()[2])
    mean=sum(ImageStat.Stat(d).mean)/3;tail=sum(mx.histogram()[11:])/(d.width*d.height)
    row={'label':label,'meanRGB':mean,'fractionOver10':tail,'peak':max(v for _,v in d.getextrema())};samples.append(row)
    if mean>.1 or tail>.002:
     for i,im in enumerate(ims):im.save(out.parent/f'merge-live-{w}-{label}-{i}.png')
     d.save(out.parent/f'merge-live-{w}-{label}-diff.png')
    assert mean<=.1 and tail<=.002,row
    return states[0]
   sample('idle')
   a=sample('beanbag-hop',click=(328,466));assert a['seat']['pose']['kind']=='landing'
   a=sample('beanbag-settled',12);assert a['seat']['pose']['seated']
   sample('beanbag-push',4,move=(700,520));sample('beanbag-restored',12)
   a=sample('coffee-lift',18,click=(464,448));assert a['mug']['holding'];sample('coffee-restored',40)
   a=sample('wii-start',click=console);assert a['wii']['state']
   sample('wii-disc',8);sample('wii-return',10);sample('wii-boot',10);sample('wii-play',28)
   sample('wii-exit',12,move=(700,520))
   sample('frog-flight',click=(433,593));sample('frog-landed',15)
   sample('turtle',click=(128,499));sample('turtle-pose',15)
   sample('printer',click=(1008,631));sample('printer-close',move=(900,510))
   for q in qs:
    assert q.evaluate("document.querySelectorAll('canvas').length===1")
    q.close()
   assert not errors,errors
   rows.append({'viewport':[w,h,dpr],'samples':samples});out.write_text(json.dumps(rows,indent=2)+'\n')
   print(w,h,'same-clock dynamic equivalence',max(s['meanRGB'] for s in samples),max(s['fractionOver10'] for s in samples),flush=True)
  b.close()
finally:
 for s in servers:s.shutdown();s.server_close()
