"""Native stool placement, three trusted seat actions, compression/release and crop parity."""
import io,json,sys
from datetime import datetime,timezone
from pathlib import Path
from PIL import Image,ImageChops,ImageStat
from playwright.sync_api import sync_playwright
from renderer_acceptance import server_for
from world_manual_raf import first_manual_frame
prior,root,out=map(Path,sys.argv[1:4])
m=json.loads((root/'test/world.json').read_text());assert len(m['stools'])==3
s=server_for(root);old=server_for(prior)
url=f'http://127.0.0.1:{s.server_port}/test/';ref=f'http://127.0.0.1:{old.server_port}/test/';rows=[]
try:
 with sync_playwright() as p:
  b=p.chromium.launch(channel='chrome')
  for w,h,dpr in [(1536,791,2.5),(709,775,2)]:
   unit=min((w-2*max(8,min(26,w*.012)))/1344,h/862)
   def point(x,y):return w/2+(x-672)*unit,h/2+(y-378)*unit
   def crop(im,box=(225,260,420,405)):
    return im.crop(tuple(round(v*dpr) for v in (*point(*box[:2]),*point(*box[2:]))))
   def shot(q):return Image.open(io.BytesIO(q.screenshot())).convert('RGB')
   qs=[];errors=[];samples=[]
   for path in [url,url+'?full',ref]:
    q=b.new_page(viewport={'width':w,'height':h},device_scale_factor=dpr)
    q.clock.set_fixed_time(datetime(2026,12,29,1,tzinfo=timezone.utc))
    q.on('pageerror',lambda e:errors.append(str(e)))
    q.add_init_script("""let cb,stamp;window.requestAnimationFrame=f=>(cb=f,1);window.worldReplayQueued=()=>typeof cb==='function';
    window.advanceFrames=n=>{stamp??=performance.now()+1000;for(let i=0;i<n;i++){cb(stamp);stamp+=75;}}""")
    q.goto(path);first_manual_frame(q);qs.append(q)
   # Old source had pressure already applied at load; one subpixel upholstery
   # change when restoring the unloaded chair is intentional. Hardwood fixed.
   initial=[];candidate=shot(qs[0]);source=shot(qs[2])
   for a in m['stools']:
    x,y,bw,bh=a['box']
    box=(x,y,x+bw,y+bh)
    first=crop(candidate,box);second=crop(source,box)
    first.save(out.parent/f'stool-{w}-{a["i"]}-initial.png');second.save(out.parent/f'stool-{w}-{a["i"]}-source.png')
    delta=ImageChops.difference(first,second);mean=sum(ImageStat.Stat(delta).mean)/3
    legs=(x,y+bh*.50,x+bw,y+bh)
    legmean=sum(ImageStat.Stat(ImageChops.difference(crop(candidate,legs),crop(source,legs))).mean)/3
    initial.append({'mean':mean,'legMean':legmean})
    assert mean<4 and legmean<3,(a['i'],mean,legmean)
   qs.pop().close()
   def sample(label,n=1,click=None,move=None):
    states=[];ims=[]
    for q in qs:
     if click:q.mouse.click(*point(*click))
     if move:q.mouse.move(*point(*move))
     q.evaluate('n=>advanceFrames(n)',n)
     states.append(q.evaluate('world.stoolState()'));ims.append(crop(shot(q)))
    assert states[0]==states[1],states
    peak=max(v for _,v in ImageChops.difference(*ims).getextrema())
    if peak>5:
     for i,im in enumerate(ims):im.save(out.parent/f'stool-{w}-{label}-{i}.png')
    assert peak<=5,(label,peak)
    samples.append({'label':label,'peak':peak,'state':states[0]});return states[0]
   for i,a in enumerate(m['stools']):
    x,y=a['seat']['x'],a['seat']['y']
    sample(f'{i}-approach',move=(x,y+12))
    v=sample(f'{i}-hop',click=(x,y));assert v['pose']['kind']=='landing' and v['pose']['seatKind']=='stool',v
    v=sample(f'{i}-land',10);assert v['pose']['seated'] and v['pressure'][i]>0 and all(p==0 for j,p in enumerate(v['pressure']) if j!=i),v
    v=sample(f'{i}-still',4,move=(x+3,y+2));assert v['pose']['kind']=='seated'
    v=sample(f'{i}-depart',move=(420,395));assert v['pose']['kind']=='departing'
    v=sample(f'{i}-released',14);assert v['pose'] is None and v['pressure']==[0,0,0],v
   for q in qs:
    assert q.evaluate("document.querySelectorAll('canvas').length===1")
    q.close()
   q=b.new_page(viewport={'width':w,'height':h},device_scale_factor=dpr,reduced_motion='reduce')
   q.goto(url);q.wait_for_selector('canvas[data-ready]')
   for i,a in enumerate(m['stools']):
    q.get_by_role('button',name=f'Sit on kitchen stool {i+1}').press('Enter')
    q.wait_for_function("world.stoolState().pose?.seatKind==='stool'&&world.stoolState().pose?.seated")
    assert q.evaluate("world.stoolState().pressure")==[0,0,0]
    q.mouse.move(*point(420,395));q.wait_for_function("world.stoolState().pose===null")
   q.close();assert not errors,errors
   rows.append({'viewport':[w,h,dpr],'sourceComparison':initial,'samples':samples})
   out.write_text(json.dumps(rows,indent=2)+'\n');print(w,h,'all native seats, contact and pressure release',initial,'peak',max(x['peak'] for x in samples),flush=True)
  b.close()
finally:s.shutdown();s.server_close()
