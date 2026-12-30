"""Native shelf art, hover, paired cascade, reversal and reduced motion."""
import io,json,sys
from pathlib import Path
from datetime import datetime,timezone
from PIL import Image,ImageChops,ImageStat
from playwright.sync_api import sync_playwright
from renderer_acceptance import server_for
from world_manual_raf import first_manual_frame
prior,root,out=map(Path,sys.argv[1:4]);m=json.loads((root/'test/world.json').read_text())
ids=['observatory-library','library-east'];assert set(m['shelfAssets'])=={'source','atlas'}
assert all(next(x for x in m['captureMembers'] if x['id']=='layered-'+n)['capture']=='live' for n in ids)
s=server_for(root);r=server_for(prior);url=f'http://127.0.0.1:{s.server_port}/test/';rows=[]
try:
 with sync_playwright() as p:
  b=p.chromium.launch(channel='chrome')
  for w,h,dpr in [(1536,791,2.5),(709,775,2)]:
   u=min((w-2*max(8,min(26,w*.012)))/1344,h/862)
   def point(x,y):return w/2+(x-672)*u,h/2+(y-378)*u
   def crops(im,top=False):
    ret=[]
    for n in ids:
     x,y,a,z=m['boxes'][n];l,t=point(x,y);rr,bb=point(x+a,y+(z*.30 if top else z))
     ret.append(im.crop(tuple(round(v*dpr) for v in [l,t,rr,bb])))
    return ret
   def cap(q):return Image.open(io.BytesIO(q.screenshot())).convert('RGB')
   def mean(a,b):return sum(ImageStat.Stat(ImageChops.difference(a,b)).mean)/3
   opt={'viewport':{'width':w,'height':h},'device_scale_factor':dpr}
   old=b.new_page(**opt);old.goto(f'http://127.0.0.1:{r.server_port}/test/?pose');old.wait_for_selector('canvas[data-ready]')
   native=crops(cap(old),top=True);old.close()
   fixed=b.new_page(**opt);fixed.goto(url+'?pose');fixed.wait_for_selector('canvas[data-ready]')
   means=[mean(a,b) for a,b in zip(native,crops(cap(fixed),top=True))]
   assert max(means)<6,means;fixed.close()
   pages=[];errors=[];samples=[]
   for mode in ['', '?full']:
    q=b.new_page(**opt);q.clock.set_fixed_time(datetime(2026,12,29,1,tzinfo=timezone.utc));q.on('pageerror',lambda e:errors.append(str(e)))
    q.add_init_script("""let cb,stamp;window.requestAnimationFrame=f=>(cb=f,1);window.worldReplayQueued=()=>typeof cb==='function';
     window.advanceFrames=n=>{stamp??=performance.now()+1000;for(let i=0;i<n;i++){cb(stamp);stamp+=50;}}""")
    q.goto(url+mode);first_manual_frame(q);pages.append(q)
   def sample(label,n=1):
    images=[];states=[]
    for q in pages:
     q.evaluate('n=>advanceFrames(n)',n);states.append(q.evaluate('world.shelves'));images.append(cap(q))
    assert states[0]==states[1],(label,states)
    peaks=[max(v for _,v in ImageChops.difference(x,y).getextrema()) for x,y in zip(crops(images[0]),crops(images[1]))]
    assert max(peaks)<=5,(label,peaks)
    samples.append({'label':label,'peak':max(peaks),'state':states[0]});return states[0],crops(images[0],top=True)
   a,upright=sample('upright');assert a['live']==[] and a['down']==[False,False]
   for q in pages:q.mouse.move(*point(559,240))
   a,hover=sample('hover',9);assert a['live']==['observatory-library']
   assert mean(upright[0],hover[0])>.01
   for q in pages:q.mouse.click(*point(559,240))
   a,_=sample('tip both',15);assert a['down']==[True,True] and len(a['live'])==2
   assert all(max(v for row in bay for v in row)>.1 for bay in a['angles'])
   for q in pages:q.mouse.move(*point(1000,400))
   a,fallen=sample('fallen',55);assert a['live']==[] and a['down']==[True,True]
   assert all(mean(x,y)>.1 for x,y in zip(upright,fallen))
   for q in pages:q.get_by_role('button',name='Tip books on the east shelf').press('Enter')
   a,_=sample('restore',10);assert a['down']==[False,False]
   for q in pages:q.get_by_role('button',name='Tip books on the west shelf').press('Enter')
   a,_=sample('reverse mid-return',8);assert a['down']==[True,True]
   for q in pages:q.get_by_role('button',name='Tip books on the east shelf').press('Enter')
   # The native lantern flickers over the top of the west bay, and
   # keyboard focus draws a legitimate outline. Compare the actual shelf
   # with a fresh upright pose at exactly the same scene time, no focus.
   for q in pages:q.evaluate("document.activeElement?.blur()")
   a,restored=sample('restored',60);assert a['live']==[] and a['down']==[False,False]
   now=pages[0].evaluate('world.time')
   q=b.new_page(**opt);q.goto(url+'?pose');q.wait_for_selector('canvas[data-ready]')
   q.evaluate('t=>world.pose(null,t)',now);at_rest=crops(cap(q),top=True);q.close()
   restoreMeans=[mean(x,y) for x,y in zip(at_rest,restored)]
   if max(restoreMeans)>=.3:
    for i,(x,y) in enumerate(zip(at_rest,restored)):
     x.save(out.parent/f'shelf-{w}-{i}-expected.png');y.save(out.parent/f'shelf-{w}-{i}-restored.png')
   assert max(restoreMeans)<.3,restoreMeans
   for q in pages:assert q.evaluate("document.querySelectorAll('canvas').length===1");q.close()
   q=b.new_page(**opt,reduced_motion='reduce');q.goto(url);q.wait_for_selector('canvas[data-ready]')
   q.get_by_role('button',name='Tip books on the west shelf').press('Enter');assert q.evaluate("world.shelves.down.every(x=>!x)");q.close()
   assert not errors,errors
   rows.append({'viewport':[w,h,dpr],'sourceMeanRGB':means,'restoredMeanRGB':restoreMeans,'samples':samples})
   out.write_text(json.dumps(rows,indent=2)+'\n')
  b.close()
finally:
 for server in [s,r]:server.shutdown();server.server_close()
