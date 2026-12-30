"""Original mailbox modal, local drafts, hinge/letter motion and source parity."""
import io,json,sys
from datetime import datetime,timezone
from pathlib import Path
from PIL import Image,ImageChops,ImageStat
from playwright.sync_api import sync_playwright
from renderer_acceptance import server_for
from world_manual_raf import first_manual_frame
prior,root,out=map(Path,sys.argv[1:4]);m=json.loads((root/'test/world.json').read_text())
assert m['mailbox'];assert all(next(r for r in m['captureMembers'] if r['id']=='layered-'+n)['capture']=='live' for n in ['mailbox','mail-door','mail-flag','mail-letter'])
meta=m['mailMasks']['mailbox'];l,t,w,h=meta['box'];cw,ch=meta['size'];raw=(root/'test/mailbox-hit.bin').read_bytes()
points=[(l+(i+.5)*w/cw,t+(j+.5)*h/ch) for j in range(2,ch-2) for i in range(2,cw-2) if all(raw[(j+dy)*cw+i+dx] for dy in [-2,0,2] for dx in [-2,0,2])]
assert points
hit=min(points,key=lambda p:(p[0]-732)**2+(p[1]-668)**2)
s=server_for(root);r=server_for(prior);url=f'http://127.0.0.1:{s.server_port}/test/';rows=[]
try:
 with sync_playwright() as p:
  b=p.chromium.launch(channel='chrome')
  for w,h,dpr in [(1536,791,2.5),(709,775,2)]:
   u=min((w-2*max(8,min(26,w*.012)))/1344,h/862)
   def point(x,y):return w/2+(x-672)*u,h/2+(y-378)*u
   def cap(q):return Image.open(io.BytesIO(q.screenshot())).convert('RGB')
   def crop(im):
    x,y,a,z=m['boxes']['mailbox'];l,t=point(x,y);rr,bb=point(x+a,y+z)
    return im.crop(tuple(round(v*dpr) for v in [l,t,rr,bb]))
   old=b.new_page(viewport={'width':w,'height':h},device_scale_factor=dpr)
   old.goto(f'http://127.0.0.1:{r.server_port}/test/?pose');old.wait_for_selector('canvas[data-ready]')
   native=crop(cap(old));old.close()
   fixed=b.new_page(viewport={'width':w,'height':h},device_scale_factor=dpr)
   fixed.goto(url+'?pose');fixed.wait_for_selector('canvas[data-ready]')
   mean=sum(ImageStat.Stat(ImageChops.difference(native,crop(cap(fixed)))).mean)/3
   assert mean<4,mean
   fixed.close()
   pages=[];errors=[];samples=[]
   for mode in ['', '?full']:
    q=b.new_page(viewport={'width':w,'height':h},device_scale_factor=dpr)
    q.clock.set_fixed_time(datetime(2026,12,29,1,tzinfo=timezone.utc))
    q.on('pageerror',lambda e:errors.append(str(e)))
    q.add_init_script("""let cb,stamp;window.requestAnimationFrame=f=>(cb=f,1);window.worldReplayQueued=()=>typeof cb==='function';
    window.advanceFrames=n=>{stamp??=performance.now()+1000;for(let i=0;i<n;i++){cb(stamp);stamp+=75;}}""")
    q.goto(url+mode);first_manual_frame(q);pages.append(q)
   def sample(label,n=1):
    images=[]
    for q in pages:
     q.evaluate('n=>advanceFrames(n)',n);images.append(crop(cap(q)))
    delta=ImageChops.difference(*images);peak=max(v for _,v in delta.getextrema())
    states=[q.evaluate('({mail:world.mailboxState(),time:world.time,depth:world.depth})') for q in pages]
    if peak>5:
     for i,im in enumerate(images):im.save(out.parent/f'mail-{w}-{label}-{i}.png')
     delta.save(out.parent/f'mail-{w}-{label}-diff.png')
    assert peak<=5,(label,peak,delta.getbbox(),states)
    samples.append({'label':label,'peak':peak});return images[0]
   closed=sample('closed')
   for q in pages:
    q.mouse.click(*point(*hit));q.get_by_role('dialog').wait_for(state='visible')
    assert q.evaluate('world.mailboxState().open')
    q.get_by_role('button',name='Close mailbox').click()
    q.get_by_role('dialog').wait_for(state='hidden');q.wait_for_function('!world.mailboxState().open');q.wait_for_timeout(100);q.mouse.move(*point(1000,400))
   opened=sample('hinge opens',5)
   flying=sample('letter flies',10)
   assert sum(ImageStat.Stat(ImageChops.difference(closed,opened)).mean)>1
   assert sum(ImageStat.Stat(ImageChops.difference(opened,flying)).mean)>1
   settled=sample('settled',30)
   assert sum(ImageStat.Stat(ImageChops.difference(closed,settled)).mean)/3<.5
   for q in pages:
    assert q.evaluate("document.querySelectorAll('canvas').length===1");q.close()
   q=b.new_page(viewport={'width':w,'height':h},device_scale_factor=dpr,reduced_motion='reduce')
   q.goto(url);q.wait_for_selector('canvas[data-ready]')
   q.get_by_role('button',name='Open mailbox').press('Enter')
   q.get_by_role('dialog').wait_for(state='visible')
   q.get_by_role('button',name='Write a letter').click()
   q.get_by_label('Recipient').fill('Test recipient')
   q.get_by_label('Subject').fill('Fixture letter')
   q.get_by_label('Letter').fill('Only a local test draft.')
   assert 'Unsent' in q.get_by_role('status').inner_text()
   q.get_by_role('button',name='Close mailbox').click()
   q.reload();q.wait_for_selector('canvas[data-ready]')
   q.get_by_role('button',name='Open mailbox').press('Enter')
   q.get_by_role('button',name='Drafts').click()
   assert q.get_by_label('Letter').input_value()=='Only a local test draft.'
   q.keyboard.press('Escape');q.get_by_role('dialog').wait_for(state='hidden');q.close()
   assert not errors,errors
   rows.append({'viewport':[w,h,dpr],'closedSourceMeanRGB':mean,'hit':hit,'samples':samples})
   out.write_text(json.dumps(rows,indent=2)+'\n');print(w,h,'native closed mailbox crop',mean,'hinge and letter parity, local-only drafts and keyboard passed',flush=True)
  b.close()
finally:
 for server in [s,r]:server.shutdown();server.server_close()
