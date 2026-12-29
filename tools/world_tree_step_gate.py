"""Measure exact dirty/full pixels and submitted texture pixels on moving pointer."""
import io,json,sys,math,statistics
from datetime import datetime,timezone
from pathlib import Path
from PIL import Image,ImageChops
from playwright.sync_api import sync_playwright
from renderer_acceptance import server_for
from world_pixel_parity import parity,tree_states_equal
root,out=map(Path,sys.argv[1:3]);s=server_for(root);rows=[]
m=json.loads((root/"test/world.json").read_text())
try:
 with sync_playwright() as p:
  b=p.chromium.launch(channel='chrome')
  for w,h,dpr in [(1536,791,2.5),(709,775,2)]:
   u=min((w-2*max(8,min(26,w*.012)))/1344,h/862)
   def point(x,y):return w/2+(x-672)*u,h/2+(y-378)*u
   pages=[];errors=[];samples=[]
   for mode in ['?no-tree-cache', '', '?full&no-tree-cache']:
    q=b.new_page(viewport={'width':w,'height':h},device_scale_factor=dpr)
    q.clock.set_fixed_time(datetime(2026,12,29,1,tzinfo=timezone.utc))
    q.on('pageerror',lambda e:errors.append(str(e)))
    q.add_init_script("""let cb,stamp;window.requestAnimationFrame=f=>(cb=f,1);
    window.advanceFrames=n=>{stamp??=performance.now()+1000;for(let i=0;i<n;i++){cb(stamp);stamp+=16.6666667;}}""")
    q.goto(f'http://127.0.0.1:{s.server_port}/test/'+mode);q.wait_for_selector('canvas[data-ready]');q.evaluate('advanceFrames(1)');pages.append(q)
   for i in range(96):
    angle=i*math.tau/96
    x,y=650+460*math.sin(angle),380+250*math.cos(angle)
    states=[]
    for q in pages:
     q.mouse.move(*point(x,y));
     if i in (16, 60):q.keyboard.press('Space')
     q.evaluate('advanceFrames(1)')
     states.append(q.evaluate("({source:world.plateSourcePixels,full:world.plateFullPixels,depth:world.depth,draws:world.plateDraws,skips:world.skippedPureEffects,cache:world.cachedPlates,cacheDraws:world.cacheDraws,cacheSource:world.cacheSourcePixels,damageArea:world.petalDamageArea,sparse:world.sparsePlates,treeCache:world.treeCache})"))
    assert all(a['depth']==states[0]['depth'] for a in states)
    assert not states[0]['treeCache']['active'] and states[1]['treeCache']['active'] and not states[2]['treeCache']['active']
    assert pages[1].evaluate('world.cachedPlates.count>0&&world.cachedPlates.pixels<=world.cachedPlates.maxPixels&&world.cacheDraws>0')
    assert pages[2].evaluate('world.cachedPlates.count>0&&world.cachedPlates.pixels<=world.cachedPlates.maxPixels')
    if i%8==0 or i in (16,17,18,149,150,151,152,197,198,199,200):
     ims=[Image.open(io.BytesIO(q.screenshot())).convert('RGB') for q in pages]
     # The crop candidate must match the very same dirty renderer without
     # source cropping, and the exact new dirty support must match full painting.
     d=ImageChops.difference(ims[0],ims[1]);fullDiff=ImageChops.difference(ims[0],ims[2])
     peak=max(v for _,v in d.getextrema());fullPeak=max(v for _,v in fullDiff.getextrema())
     petals=pages[0].evaluate('world.treePetalState()') if max(peak,fullPeak)>5 else []
     if petals:
      assert all(tree_states_equal(petals,q.evaluate('world.treePetalState()'))for q in pages[1:]),'native petal states differ'
     reports=[parity(x,[w,h,dpr],m['boxes']['blossom-sway'],petals)for x in (d,fullDiff)]
     for label,diff,report in zip(('cache-dirty','cache-full'),(d,fullDiff),reports):
      if report['outliersOver5']:print(w,i,label,report,flush=True)
      if not report['accepted']:
       for k,im in enumerate(ims):im.save(out.parent/f'{label}-{w}-{i}-{k}.png')
       diff.save(out.parent/f'{label}-{w}-{i}-diff.png')
      assert report['accepted'],(w,i,label,report)
    else:peak=fullPeak=None;reports=[]
    samples.append({'sample':i,'peak':peak,'fullPeak':fullPeak,'parity':reports,'crop':states[0]['source'],'full':states[1]['source'],'draws':states[0]['draws'],'fullDraws':states[1]['draws'],'skippedPureEffects':states[0]['skips'],'cache':states[1]['cache'],'cacheDraws':states[1]['cacheDraws'],'cacheSource':states[1]['cacheSource'],'wideCacheSource':states[0]['cacheSource'],'damageArea':states[1]['damageArea'],'wideDamageArea':states[0]['damageArea'],'treeCache':states[1]['treeCache']})
   ratio=statistics.mean(r['cacheSource']/r['wideCacheSource'] for r in samples)
   rows.append({'viewport':[w,h,dpr],'meanSourceFraction':ratio,'meanPlateDraws':statistics.mean(r['draws'] for r in samples),'meanFullDraws':statistics.mean(r['fullDraws'] for r in samples),'samples':samples});out.write_text(json.dumps(rows,indent=2)+'\n')
   assert samples[-1]['cache']['count']>0
   assert not errors,errors
   for q in pages:q.close()
   print(w,h,'cache source fraction',ratio,'peak',max(r['peak'] for r in samples if r['peak'] is not None),flush=True)
  b.close()
finally:s.shutdown();s.server_close()
