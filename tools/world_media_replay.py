"""Native CRT source, power persistence, speaker routing and dirty/full rendering."""
from datetime import datetime,timezone
import io,json,sys,math
from pathlib import Path
from PIL import Image,ImageChops,ImageStat
from playwright.sync_api import sync_playwright
from renderer_acceptance import server_for
from native_device_gate import QUERY,READY
reference,root,out=map(Path,sys.argv[1:4])
m=json.loads((root/'test/world.json').read_text())
assert m['media'] and m['cat'] and m['koiAtlas']
assert next(r for r in m['captureMembers'] if r['id']=='layered-mountain-screen')['capture']=='live'
def candidate(name,bounds):
 meta=m['mediaMasks'][name];l,t,w,h=meta['box'];cw,ch=meta['size']
 raw=(root/'test'/(name+'-hit.bin')).read_bytes()
 x0,y0,x1,y1=bounds;cx=(x0+x1)/2;cy=(y0+y1)/2
 pts=[]
 for j in range(1,ch-1):
  for i in range(1,cw-1):
   x=l+(i+.5)*w/cw;y=t+(j+.5)*h/ch
   if x0+2<x<x1-2 and y0+2<y<y1-2 and all(raw[(j+dy)*cw+i+dx] for dx in [-1,0,1] for dy in [-1,0,1]):
    pts.append(((x-cx)**2+(y-cy)**2,x,y))
 assert pts,name
 return min(pts)[1:]
tv=candidate('mountain-screen',[239,386,292,436])
left=candidate('media-console',[207,409,226,453]);right=candidate('media-console',[294,394,312,437])
s=server_for(root);r=server_for(reference);url=f'http://127.0.0.1:{s.server_port}/test/'
rows=[]
def capture(p):return Image.open(io.BytesIO(p.screenshot())).convert('RGB')
try:
 with sync_playwright() as p:
  b=p.chromium.launch(channel='chrome')
  for w,h,dpr in [(1536,791,2.5),(709,775,2)]:
   u=min((w-2*max(8,min(26,w*.012)))/1344,h/862)
   def point(x,y):return w/2+(x-672)*u,h/2+(y-378)*u
   def crop(im):
    x,y,a,z=m['boxes']['mountain-screen'];l,t=point(x+a*.23,y+z*.30);rr,bb=point(x+a*.74,y+z*.67)
    return im.crop(tuple(round(v*dpr) for v in [l,t,rr,bb]))
   pages=[];errors=[]
   for mode in ['', '?full']:
    q=b.new_page(viewport={'width':w,'height':h},device_scale_factor=dpr)
    q.clock.set_fixed_time(datetime(2026,12,29,1,tzinfo=timezone.utc))
    q.on('pageerror',lambda e:errors.append(str(e)))
    q.add_init_script("""let cb,stamp;window.requestAnimationFrame=f=>(cb=f,1);
    window.advanceFrames=n=>{stamp??=performance.now()+1000;for(let i=0;i<n;i++){cb(stamp);stamp+=75;}}""")
    q.goto(url+mode);q.wait_for_selector('canvas[data-ready]');q.evaluate('advanceFrames(1)');pages.append(q)
   def sample(label,n=1,click=None,power='on'):
    images=[]
    for q in pages:
     if click:q.mouse.click(*point(*click));q.mouse.move(*point(700,500))
     q.evaluate('n=>advanceFrames(n)',n)
     assert q.evaluate('world.mediaState().power')==power
     images.append(capture(q))
    peak=max(v for _,v in ImageChops.difference(*images).getextrema())
    assert peak<=5,(label,peak)
    return crop(images[0]),peak
   a,p0=sample('fire')
   c,p1=sample('fire-motion',14)
   assert sum(ImageStat.Stat(ImageChops.difference(a,c)).mean)>1
   dark,p2=sample('off',click=tv,power='off')
   dark2,p3=sample('off-still',20,power='off')
   assert max(v for _,v in ImageChops.difference(dark,dark2).getextrema())<=1
   assert sum(ImageStat.Stat(ImageChops.difference(c,dark)).mean)>5
   # Same source reference with its actual authored CRT switched off.
   old=b.new_page(viewport={'width':w,'height':h},device_scale_factor=dpr)
   old.goto(f'http://127.0.0.1:{r.server_port}/?{QUERY}')
   old.wait_for_function(READY,timeout=120000)
   old.get_by_role('button',name='Toggle TV power').press('Enter')
   old.wait_for_function("document.querySelector('#layered-stage').dataset.loungeTv==='off'")
   old.mouse.move(w-1,h-1);old.wait_for_timeout(350)
   # Crop from the native actual screen location to account for page projection.
   box=old.locator('#layered-mountain-screen').bounding_box()
   im=capture(old).crop(tuple(round(v*dpr) for v in [box['x']+box['width']*.23,box['y']+box['height']*.30,box['x']+box['width']*.74,box['y']+box['height']*.67]))
   im=im.resize(dark.size,Image.Resampling.LANCZOS)
   mean=sum(ImageStat.Stat(ImageChops.difference(im,dark)).mean)/3
   assert mean<12,mean
   old.close()
   for q in pages:
    assert q.evaluate("localStorage.getItem('personalRealm.loungeTvPower')")== 'off'
    q.reload();q.wait_for_selector('canvas[data-ready]');q.evaluate('advanceFrames(1)')
    assert q.evaluate('world.mediaState().power')=='off'
    q.close()
   # Original speaker audio still works independently of TV power and keyboard.
   q=b.new_page(viewport={'width':w,'height':h},device_scale_factor=dpr,reduced_motion='reduce')
   q.add_init_script("localStorage.setItem('personalRealm.loungeTvPower','off')")
   q.goto(url);q.wait_for_selector('canvas[data-ready]')
   q.mouse.click(*point(*left));q.wait_for_function('world.mediaState().playing')
   assert q.evaluate('world.mediaState().power')=='off'
   q.wait_for_function('!world.mediaState().playing',timeout=10000)
   q.mouse.click(*point(*right));q.wait_for_function('world.mediaState().playing')
   q.get_by_role('button',name='Toggle TV power').press('Enter')
   q.wait_for_function("world.mediaState().power==='on'")
   assert q.evaluate("document.querySelectorAll('canvas').length===1")
   q.close()
   assert not errors,errors
   rows.append({'viewport':[w,h,dpr],'dirtyFullPeak':max(p0,p1,p2,p3),'nativeOffMeanRGB':mean,'points':[tv,left,right]})
   out.write_text(json.dumps(rows,indent=2)+'\n');print(rows[-1],flush=True)
  b.close()
finally:
 for server in [s,r]:server.shutdown();server.server_close()
