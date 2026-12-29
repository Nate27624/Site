"""Measure exact dirty/full pixels and submitted texture pixels on moving pointer."""
import io,json,sys,math,statistics
from datetime import datetime,timezone
from pathlib import Path
from PIL import Image,ImageChops
from playwright.sync_api import sync_playwright
from renderer_acceptance import server_for
root,out=map(Path,sys.argv[1:3]);s=server_for(root);rows=[]
try:
 with sync_playwright() as p:
  b=p.chromium.launch(channel='chrome')
  for w,h,dpr in [(1536,791,2.5),(709,775,2)]:
   u=min((w-2*max(8,min(26,w*.012)))/1344,h/862)
   def point(x,y):return w/2+(x-672)*u,h/2+(y-378)*u
   pages=[];errors=[];samples=[]
   for mode in ['', '?no-crop','?full']:
    q=b.new_page(viewport={'width':w,'height':h},device_scale_factor=dpr)
    q.clock.set_fixed_time(datetime(2026,12,29,1,tzinfo=timezone.utc))
    q.on('pageerror',lambda e:errors.append(str(e)))
    q.add_init_script("""let cb,stamp;window.requestAnimationFrame=f=>(cb=f,1);
    window.advanceFrames=n=>{stamp??=performance.now()+1000;for(let i=0;i<n;i++){cb(stamp);stamp+=75;}}""")
    q.goto(f'http://127.0.0.1:{s.server_port}/test/'+mode);q.wait_for_selector('canvas[data-ready]');q.evaluate('advanceFrames(1)');pages.append(q)
   for i in range(48):
    angle=i*math.tau/48
    x,y=650+460*math.sin(angle),380+250*math.cos(angle)
    states=[]
    for q in pages:
     q.mouse.move(*point(x,y));q.evaluate('advanceFrames(2)')
     states.append(q.evaluate("({source:world.plateSourcePixels,full:world.plateFullPixels,depth:world.depth,draws:world.plateDraws,skips:world.skippedPureEffects})"))
    assert all(a['depth']==states[0]['depth'] for a in states)
    assert states[1]['source']==states[1]['full'] and states[2]['source']==states[2]['full']
    if i%6==0:
     ims=[Image.open(io.BytesIO(q.screenshot())).convert('RGB') for q in pages]
     # The crop candidate must match the very same dirty renderer without
     # source cropping, and the exact new dirty support must match full painting.
     d=ImageChops.difference(ims[0],ims[1]);peak=max(v for _,v in d.getextrema())
     if peak>5:
      for k,im in enumerate(ims):im.save(out.parent/f'crop-{w}-{i}-{k}.png')
      d.save(out.parent/f'crop-{w}-{i}-diff.png')
     assert peak<=5,(w,i,peak)
     fullDiff=ImageChops.difference(ims[0],ims[2]);fullPeak=max(v for _,v in fullDiff.getextrema())
     if fullPeak>5:
      for k,im in enumerate(ims):im.save(out.parent/f'full-{w}-{i}-{k}.png')
      fullDiff.save(out.parent/f'full-{w}-{i}-diff.png')
     assert fullPeak<=5,(w,i,fullPeak)
    else:peak=fullPeak=None
    samples.append({'sample':i,'peak':peak,'fullPeak':fullPeak,'crop':states[0]['source'],'full':states[1]['source'],'draws':states[0]['draws'],'fullDraws':states[1]['draws'],'skippedPureEffects':states[0]['skips']})
   ratio=statistics.mean(r['crop']/r['full'] for r in samples)
   rows.append({'viewport':[w,h,dpr],'meanSourceFraction':ratio,'meanPlateDraws':statistics.mean(r['draws'] for r in samples),'meanFullDraws':statistics.mean(r['fullDraws'] for r in samples),'samples':samples});out.write_text(json.dumps(rows,indent=2)+'\n')
   assert ratio<.9,ratio
   assert not errors,errors
   for q in pages:q.close()
   print(w,h,'cropped source fraction',ratio,'peak',max(r['peak'] for r in samples if r['peak'] is not None),flush=True)
  b.close()
finally:s.shutdown();s.server_close()
