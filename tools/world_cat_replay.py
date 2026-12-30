"""Exact stage browser proof: both seat sides, one clock, full/dirty parity."""
from datetime import datetime,timezone
import io,json,sys
from pathlib import Path
from PIL import Image,ImageChops
from playwright.sync_api import sync_playwright
from renderer_acceptance import server_for
from world_manual_raf import first_manual_frame
root=Path(sys.argv[1]).resolve();out=Path(sys.argv[2])
m=json.loads((root/'test/world.json').read_text())
assert m['cat'] and m['animals'] and m['ui']
assert [s['effect'] for s in m['painterBands']['sofa'] if 'effect'in s]==['cat','cat-dreams']
assert next(r for r in m['captureMembers'] if r['id']=='layered-napping-cat')['capture']=='live'
s=server_for(root);url=f'http://127.0.0.1:{s.server_port}/test/'
report=[]
try:
 with sync_playwright() as p:
  b=p.chromium.launch(channel='chrome')
  for w,h,dpr in [(1536,791,2.5),(709,775,2)]:
   unit=min((w-2*max(8,min(26,w*.012)))/1344,h/862)
   def point(x,y):return (w/2+(x-672)*unit,h/2+(y-378)*unit)
   pages=[];errors=[];rows=[]
   for mode in ['', '?full']:
    page=b.new_page(viewport={'width':w,'height':h},device_scale_factor=dpr)
    page.clock.set_fixed_time(datetime(2026,12,29,1,tzinfo=timezone.utc))
    page.on('pageerror',lambda e:errors.append(str(e)))
    page.add_init_script("""let cb,stamp;window.requestAnimationFrame=f=>(cb=f,1);window.worldReplayQueued=()=>typeof cb==='function';
    window.advanceFrames=n=>{stamp??=performance.now()+1000;for(let i=0;i<n;i++){cb(stamp);stamp+=75;}}""")
    page.goto(url+mode);first_manual_frame(page)
    pages.append(page)
   def sample(label,n=1,click=None,move=None,peakmax=5):
    states=[];images=[]
    for page in pages:
     if click:page.mouse.click(*point(*click))
     if move:page.mouse.move(*point(*move))
     page.evaluate('n=>advanceFrames(n)',n)
     states.append(page.evaluate('world.catState()'))
     images.append(Image.open(io.BytesIO(page.screenshot())).convert('RGB'))
    assert states[0]==states[1],states
    peak=max(v for _,v in ImageChops.difference(*images).getextrema())
    rows.append({'label':label,'state':states[0],'peak':peak})
    assert peak<=peakmax,rows[-1]
    return states[0]
   assert sample('start') is None
   q=sample('right-hop',click=(479,389));assert q['kind']=='landing' and q['side']=='right'
   q=sample('right-land',14);assert q['kind']=='petting' and q['point']==[494,389]
   q=sample('right-pet',8);assert q['petAge']>0
   q=sample('right-exit',move=(614,483));assert q['kind']=='departing'
   assert sample('exit-done',12) is None
   q=sample('left-hop',click=(440,385));assert q['kind']=='landing' and q['side']=='left'
   q=sample('left-land',14);assert q['kind']=='petting' and q['point']==[412,406]
   q=sample('left-pet',9);assert q['petAge']>0
   assert sample('depart',16,move=(670,480)) is None
   for page in pages:
    assert page.evaluate("document.querySelectorAll('canvas').length===1")
    page.close()
   q=b.new_page(viewport={'width':w,'height':h},device_scale_factor=dpr,reduced_motion='reduce')
   q.goto(url);q.wait_for_selector('canvas[data-ready]')
   q.get_by_role('button',name='Sit beside and pet the cat').press('Enter')
   q.wait_for_function("world.catState()?.kind==='petting'&&world.catState().side==='left'")
   q.mouse.move(*point(700,500));q.wait_for_function('world.catState()===null')
   q.close()
   assert not errors,errors
   report.append({'viewport':[w,h,dpr],'samples':rows,'errors':errors})
   out.write_text(json.dumps(report,indent=2)+'\n')
   print(w,h,'both sides, hop, pet, release, keyboard reduced motion, max dirty/full difference',max(r['peak'] for r in rows),flush=True)
  b.close()
finally:
 s.shutdown();s.server_close()
