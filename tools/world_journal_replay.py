"""Journal curl should preserve the binding; click turns native texture."""
import io,json,sys
from pathlib import Path
from datetime import datetime,timezone
from PIL import Image,ImageChops,ImageStat
from playwright.sync_api import sync_playwright
from renderer_acceptance import server_for
from world_manual_raf import first_manual_frame
root,out=map(Path,sys.argv[1:3]);m=json.loads((root/'test/world.json').read_text())
assert m['journalAtlas']['poses']==63
assert next(x for x in m['captureMembers'] if x['id']=='layered-open-journal')['capture']=='live'
s=server_for(root);url=f'http://127.0.0.1:{s.server_port}/test/';rows=[]
try:
 with sync_playwright() as p:
  b=p.chromium.launch(channel='chrome')
  for w,h,dpr in [(1536,791,2.5),(709,775,2)]:
   u=min((w-2*max(8,min(26,w*.012)))/1344,h/862)
   def point(x,y):return w/2+(x-672)*u,h/2+(y-378)*u
   def crop(im,source=None):
    x,y,a,z=m['boxes']['open-journal']
    if source:
     sx,sy,sw,sh=source;x+=(sx-94)*a/120;y+=(sy-217)*z/130;a*=sw/120;z*=sh/130
    l,t=point(x,y);rr,bb=point(x+a,y+z)
    return im.crop(tuple(round(v*dpr) for v in [l,t,rr,bb]))
   opt={'viewport':{'width':w,'height':h},'device_scale_factor':dpr}
   def cap(q):return Image.open(io.BytesIO(q.screenshot())).convert('RGB')
   pages=[];errors=[];samples=[]
   for mode in ['', '?full']:
    q=b.new_page(**opt);q.clock.set_fixed_time(datetime(2026,12,29,1,tzinfo=timezone.utc));q.on('pageerror',lambda e:errors.append(str(e)))
    q.add_init_script("""let cb,stamp;window.requestAnimationFrame=f=>(cb=f,1);window.worldReplayQueued=()=>typeof cb==='function';
      window.advanceFrames=n=>{stamp??=performance.now()+1000;for(let i=0;i<n;i++){cb(stamp);stamp+=50;}}
      window.canvasAllocations=0;const create=document.createElement.bind(document);
      document.createElement=(tag,...args)=>{if(tag.toLowerCase()==='canvas')window.canvasAllocations++;return create(tag,...args)};
      window.readbacks=0;const read=CanvasRenderingContext2D.prototype.getImageData;
      CanvasRenderingContext2D.prototype.getImageData=function(...args){window.readbacks++;return read.apply(this,args)}""")
    q.goto(url+mode);first_manual_frame(q);pages.append(q)
   def sample(label,n=1):
    images=[];ages=[]
    for q in pages:
     q.evaluate('n=>advanceFrames(n)',n);ages.append(q.evaluate('world.journal'));images.append(cap(q))
    delta=ImageChops.difference(*[crop(x) for x in images]);peak=max(v for _,v in delta.getextrema())
    assert peak<=5,(label,peak)
    assert ages[0]==ages[1],ages
    samples.append({'label':label,'peak':peak,'state':ages[0]});return images[0]
   base=sample('idle start',1);anchor=crop(base,(112,265,28,20))
   curls=[]
   for i in range(12):
    im=sample('curl '+str(i),7)
    assert max(v for _,v in ImageChops.difference(anchor,crop(im,(112,265,28,20))).getextrema())<=2
    curls.append(crop(im).tobytes())
   assert len(set(curls))>5
   # Test each visible page, including the right edge beside the scope.
   # Move away immediately to expose the turning paper under the avatar.
   # Each actual click must restart the journal (not the telescope) and
   # continue animating after pointer exit.
   for label,x,y in [('binding',593,281),('left page',570,282),('right page',620,284)]:
    for q in pages:
     prior_scope=q.evaluate('world.telescope.age')
     q.mouse.click(*point(x,y))
     q.mouse.move(*point(1000,400))
     q.evaluate('advanceFrames(1)')
     assert q.evaluate('world.journal.age')<.1
     assert q.evaluate('world.telescope.age')>=prior_scope
    a=sample(label+' click turn',11);assert samples[-1]['state']['age']<1.65
    assert sum(ImageStat.Stat(ImageChops.difference(crop(base),crop(a))).mean)>1
    sample(label+' return',30);assert samples[-1]['state']['age']>1.65
   for q in pages:
    assert q.evaluate("readbacks===0&&canvasAllocations===0&&document.querySelectorAll('canvas').length===1")
    q.close()
   q=b.new_page(**opt,reduced_motion='reduce');q.goto(url);q.wait_for_selector('canvas[data-ready]')
   q.get_by_role('button',name='Turn the journal pages').press('Enter')
   assert not q.evaluate('world.journal.active');q.close()
   assert not errors,errors
   rows.append({'viewport':[w,h,dpr],'distinctIdlePoses':len(set(curls)),'samples':samples})
   out.write_text(json.dumps(rows,indent=2)+'\n')
  b.close()
finally:s.shutdown();s.server_close()
