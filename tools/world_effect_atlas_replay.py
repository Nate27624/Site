"""Prove trimmed native texture cells preserve actual animated pixels and interactions."""
import io,json,sys
from pathlib import Path
from datetime import datetime,timezone
from PIL import Image,ImageChops,ImageStat
from playwright.sync_api import sync_playwright
from renderer_acceptance import server_for
from world_manual_raf import first_manual_frame
old,new,out=map(Path,sys.argv[1:4]);m=json.loads((new/'test/world.json').read_text())
px,py,pw,ph=m['boxes']['pond-flight'];feedPoint=(px+(300-15)*pw/560,py+(700-605)*ph/340)
ss=[server_for(x)for x in (old,new)];rows=[]
try:
 with sync_playwright() as p:
  b=p.chromium.launch(channel='chrome')
  for w,h,dpr in [(1536,791,2.5),(709,775,2)]:
   unit=min((w-2*max(8,min(26,w*.012)))/1344,h/862)
   def point(x,y):return w/2+(x-672)*unit,h/2+(y-378)*unit
   qs=[];errors=[];samples=[]
   for s in ss:
    q=b.new_page(viewport={'width':w,'height':h},device_scale_factor=dpr)
    q.clock.set_fixed_time(datetime(2026,12,29,1,tzinfo=timezone.utc));q.on('pageerror',lambda e:errors.append(str(e)))
    q.add_init_script("""let cb,stamp;window.requestAnimationFrame=f=>(cb=f,1);window.worldReplayQueued=()=>typeof cb==='function';
      window.advanceFrames=n=>{stamp??=performance.now()+1000;for(let i=0;i<n;i++){cb(stamp);stamp+=75;}}""")
    q.goto(f'http://127.0.0.1:{s.server_port}/test/?full');first_manual_frame(q);qs.append(q)
   def sample(label,n=1,click=None,move=None):
    states=[];ims=[]
    for q in qs:
     if click:q.mouse.click(*point(*click))
     if move:q.mouse.move(*point(*move))
     q.evaluate('n=>advanceFrames(n)',n)
     states.append(q.evaluate('({tree:world.step,pond:world.pondState(),journal:world.journal,stool:world.stoolState()})'))
     ims.append(Image.open(io.BytesIO(q.screenshot())).convert('RGB'))
    assert states[0]==states[1],label
    d=ImageChops.difference(*ims);mx=ImageChops.lighter(ImageChops.lighter(*d.split()[:2]),d.split()[2])
    mean=sum(ImageStat.Stat(d).mean)/3;tail=sum(mx.histogram()[11:])/(d.width*d.height);peak=max(v for _,v in d.getextrema())
    samples.append({'label':label,'meanRGB':mean,'over10':tail,'peak':peak})
    if mean>.02 or tail>.0001:
     for i,im in enumerate(ims):im.save(out.parent/f'atlas-{w}-{label}-{i}.png')
     d.save(out.parent/f'atlas-{w}-{label}-diff.png')
    assert mean<=.02 and tail<=.0001,samples[-1]
    return states[0]
   for i in range(14):sample('idle-'+str(i),8)
   a=sample('journal-click',5,click=(593,281));assert a['journal']['age']<1.65
   for j in range(5):sample('journal-turn-'+str(j),4)
   a=sample('pond-feed',6,click=feedPoint);assert a['pond']['feeds']>=1
   for j in range(8):sample('feed-'+str(j),8)
   for i,s in enumerate(m['stools']):
    x,y=s['seat']['x'],s['seat']['y'];a=sample('stool-hop-'+str(i),1,click=(x,y));assert a['stool']['pose']['seatKind']=='stool'
    a=sample('stool-land-'+str(i),10);assert a['stool']['pose']['seated']
    sample('stool-release-'+str(i),12,move=(420,395))
   for q in qs:assert q.evaluate("document.querySelectorAll('canvas').length===1");q.close()
   assert not errors,errors
   rows.append({'viewport':[w,h,dpr],'samples':samples});out.write_text(json.dumps(rows,indent=2)+'\n')
   print(w,h,'exact same motion',len(samples),'max mean',max(x['meanRGB'] for x in samples),'max tail',max(x['over10'] for x in samples),flush=True)
  b.close()
finally:
 for s in ss:s.shutdown();s.server_close()
