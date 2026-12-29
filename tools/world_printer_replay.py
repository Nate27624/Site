"""Real printer lifecycle through the exact original job and world painter."""
import io,json,sys
from datetime import datetime,timedelta,timezone
from pathlib import Path
from PIL import Image,ImageChops,ImageStat
from playwright.sync_api import sync_playwright
from renderer_acceptance import server_for
from native_device_gate import QUERY,READY
reference,root,out=map(Path,sys.argv[1:4]);m=json.loads((root/'test/world.json').read_text())
assert m['printer'] and m['media']
assert next(x for x in m['captureMembers'] if x['id']=='layered-lab-core')['capture']=='live'
s=server_for(root);r=server_for(reference);url=f'http://127.0.0.1:{s.server_port}/test/'
start=datetime(2026,12,29,1,tzinfo=timezone.utc);rows=[]
def cap(q):return Image.open(io.BytesIO(q.screenshot())).convert('RGB')
try:
 with sync_playwright() as p:
  b=p.chromium.launch(channel='chrome')
  for w,h,dpr in [(1536,791,2.5),(709,775,2)]:
   u=min((w-2*max(8,min(26,w*.012)))/1344,h/862)
   def point(x,y):return w/2+(x-672)*u,h/2+(y-378)*u
   def crop(im):
    x,y,a,z=m['boxes']['printer'];l,t=point(x,y);rr,bb=point(x+a,y+z)
    return im.crop(tuple(round(v*dpr) for v in [l,t,rr,bb]))
   pages=[];errors=[];samples=[]
   for mode in ['', '?full']:
    ctx=b.new_context(viewport={'width':w,'height':h},device_scale_factor=dpr,reduced_motion='reduce');q=ctx.new_page()
    q.on('pageerror',lambda e:errors.append(str(e)))
    q.clock.set_fixed_time(start)
    q.add_init_script("""let cb,stamp;window.requestAnimationFrame=f=>(cb=f,1);
     window.advanceFrames=n=>{stamp??=performance.now()+1000;for(let i=0;i<n;i++){cb(stamp);stamp+=75;}}""")
    q.goto(url+mode);q.wait_for_selector('canvas[data-ready]');q.evaluate('advanceFrames(1)');pages.append(q)
   def sample(label,delta):
    states=[];images=[]
    for q in pages:
     q.clock.set_fixed_time(start+delta);q.evaluate('advanceFrames(2)')
     states.append(q.evaluate('world.printerState()'));images.append(cap(q))
    assert states[0]==states[1],states
    peak=max(v for _,v in ImageChops.difference(*images).getextrema())
    assert peak<=5,(label,peak)
    samples.append({'label':label,'state':states[0],'peak':peak})
    return states[0],crop(images[0])
   a,initial=sample('initial',timedelta());assert a['printModel']=='Robot' and a['printLayer']=='1'
   a,_=sample('30 seconds',timedelta(seconds=30));assert a['printLayer']=='1'
   a,half=sample('halfway',timedelta(minutes=17));assert a['printModel']=='Robot' and 13<=int(a['printLayer'])<=18
   assert sum(ImageStat.Stat(ImageChops.difference(initial,half)).mean)>0.1
   # Independent original renderer at the same real-life print progress. The native
   # retained route needs motion enabled to reach its startup readiness gate.
   old=b.new_page(viewport={'width':w,'height':h},device_scale_factor=dpr)
   old.clock.set_fixed_time(start);old.goto(f'http://127.0.0.1:{r.server_port}/?{QUERY}')
   old.wait_for_function(READY,timeout=120000);old.clock.set_fixed_time(start+timedelta(minutes=17))
   old.wait_for_function("Number(document.querySelector('#layered-lab-core').dataset.printLayer)>=13")
   native=old.locator('#layered-lab-core').bounding_box()
   nc=cap(old).crop(tuple(round(v*dpr) for v in [native['x'],native['y'],native['x']+native['width'],native['y']+native['height']])).resize(half.size,Image.Resampling.LANCZOS)
   mean=sum(ImageStat.Stat(ImageChops.difference(half,nc)).mean)/3
   assert mean<12,mean
   old.close()
   for q in pages:
    q.reload();q.wait_for_selector('canvas[data-ready]');q.evaluate('advanceFrames(1)')
   a,_=sample('reloaded',timedelta(minutes=17));assert 13<=int(a['printLayer'])<=18
   a,finished=sample('complete',timedelta(minutes=35));assert a['printState']=='complete'
   a,later=sample('three hours same visit',timedelta(hours=3));assert a['printModel']=='Robot' and a['printState']=='complete'
   assert max(v for _,v in ImageChops.difference(finished,later).getextrema())<=1
   for q in pages:
    q.mouse.click(*point(1008,631));q.evaluate('advanceFrames(1)')
    assert q.evaluate('world.printerState().expanded')
    assert '100%' in q.locator('#printer-status').evaluate('e=>e.value') and 'on the plate' in q.locator('#printer-status').evaluate('e=>e.value')
    q.get_by_role('button',name='3D printer status: Robot finished').press('Escape')
    assert not q.evaluate('world.printerState().expanded')
    nextvisit=q.context.new_page();nextvisit.clock.set_fixed_time(start+timedelta(hours=3))
    nextvisit.goto(url);nextvisit.wait_for_selector('canvas[data-ready]')
    nextvisit.wait_for_function("world.printerState().printModel==='Rocket'&&world.printerState().printLayer==='1'")
    nextvisit.close();q.bring_to_front();q.evaluate('advanceFrames(1)')
    assert q.evaluate("world.printerState().printModel==='Robot'&&document.querySelectorAll('canvas').length===1")
    q.context.close()
   assert not errors,errors
   rows.append({'viewport':[w,h,dpr],'nativeHalfMeanRGB':mean,'samples':samples})
   out.write_text(json.dumps(rows,indent=2)+'\n');print(w,h,'printer lifetime, click/keyboard, native crop',mean,'dirty/full max',max(x['peak'] for x in samples),flush=True)
  b.close()
finally:
 for x in [s,r]:x.shutdown();x.server_close()
