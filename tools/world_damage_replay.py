"""Long matched native browser replay: tight motion damage vs blanket and full."""
import io,json,sys
from pathlib import Path
from PIL import Image,ImageChops
from playwright.sync_api import sync_playwright
from renderer_acceptance import server_for
root,out=map(Path,sys.argv[1:3]);s=server_for(root);rows=[]
try:
 with sync_playwright() as p:
  b=p.chromium.launch(channel='chrome')
  for w,h,dpr in [(1536,791,2.5),(709,775,2),(1920,1080,1)]:
   pages=[];errors=[];samples=[]
   for mode in ['', '?broad-damage','?full']:
    q=b.new_page(viewport={'width':w,'height':h},device_scale_factor=dpr)
    q.on('pageerror',lambda e:errors.append(str(e)))
    q.add_init_script("""let cb,stamp;window.requestAnimationFrame=f=>(cb=f,1);
    window.advanceFrames=n=>{stamp??=performance.now()+1000;for(let i=0;i<n;i++){cb(stamp);stamp+=100;}}""")
    q.goto(f'http://127.0.0.1:{s.server_port}/test/'+mode);q.wait_for_selector('canvas[data-ready]');q.evaluate('advanceFrames(1)');pages.append(q)
   a,broad=([q.evaluate('world.fixedDamageArea') for q in pages[:2]])
   assert a<broad*.8,(a,broad)
   for n,(x,y) in [(1,(.08,.51)),(10,(.2,.45)),(13,(.87,.63)),(25,(.58,.74)),(31,(.12,.56)),(45,(.8,.15))]:
    images=[]
    for q in pages:
     q.mouse.move(w*x,h*y);q.evaluate('n=>advanceFrames(n)',n)
     images.append(Image.open(io.BytesIO(q.screenshot())).convert('RGB'))
    peak=max(max(v for _,v in ImageChops.difference(images[0],im).getextrema()) for im in images[1:])
    assert peak<=5,(w,h,n,peak)
    samples.append({'time':pages[0].evaluate('world.time'),'peak':peak})
   skipped=pages[0].evaluate('world.skippedPlates')
   assert skipped>0 and pages[1].evaluate('world.skippedPlates')==0
   for q in pages:q.close()
   assert not errors,errors
   row={'viewport':[w,h,dpr],'narrowArea':a,'broadArea':broad,'skippedPlates':skipped,'samples':samples}
   rows.append(row);out.write_text(json.dumps(rows,indent=2)+'\n');print(row,flush=True)
  b.close()
finally:s.shutdown();s.server_close()
