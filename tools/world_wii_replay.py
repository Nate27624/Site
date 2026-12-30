"""Actual world CRT, disc slot, bag, varied bowling, and one-clock behavior."""
import io,json,sys
from datetime import datetime,timezone
from pathlib import Path
from PIL import Image,ImageChops
from playwright.sync_api import sync_playwright
from renderer_acceptance import server_for
from world_manual_raf import first_manual_frame
from world_pixel_parity import parity,tree_states_equal
root,out=map(Path,sys.argv[1:3]);m=json.loads((root/'test/world.json').read_text())
assert m['loungeSeats'] and m['media']
meta=m['mediaMasks']['lounge-wii-console'];l,t,w,h=meta['box'];cw,ch=meta['size'];raw=(root/'test/lounge-wii-console-hit.bin').read_bytes()
pts=[]
for j in range(2,ch-2):
 for i in range(2,cw-2):
  x=l+(i+.5)*w/cw;y=t+(j+.5)*h/ch
  if 243<x<273 and 452<y<472 and all(raw[(j+dy)*cw+i+dx] for dx in [-2,0,2] for dy in [-2,0,2]):
   pts.append((x,y))
assert pts
console=min(pts,key=lambda p:(p[0]-258)**2+(p[1]-463)**2)
# A second real opaque interior point close to the console's upper-right edge.
# Never use a broad stand rectangle or aim at transparent art.
console_edge=max(pts,key=lambda p:p[0]-p[1])
assert console_edge!=console
s=server_for(root);url=f'http://127.0.0.1:{s.server_port}/test/';rows=[]
try:
 with sync_playwright() as p:
  b=p.chromium.launch(channel='chrome')
  for w,h,dpr in [(1536,791,2.5),(709,775,2)]:
   u=min((w-2*max(8,min(26,w*.012)))/1344,h/862)
   def point(x,y):return w/2+(x-672)*u,h/2+(y-378)*u
   pages=[];errors=[];samples=[]
   for mode in ['?debug=1','?debug=1&no-crop','?debug=1&full']:
    q=b.new_page(viewport={'width':w,'height':h},device_scale_factor=dpr)
    q.clock.set_fixed_time(datetime(2026,12,29,1,tzinfo=timezone.utc))
    q.on('pageerror',lambda e:errors.append(str(e)))
    q.add_init_script("""localStorage.setItem('personalRealm.loungeTvPower','off');
    Math.random=()=>.41;
    let cb,stamp;window.requestAnimationFrame=f=>(cb=f,1);window.worldReplayQueued=()=>typeof cb==='function';
    window.advanceFrames=n=>{stamp??=performance.now()+1000;for(let i=0;i<n;i++){cb(stamp);stamp+=75;}}""")
    q.goto(url+mode);first_manual_frame(q);pages.append(q)
   def sample(label,n=1,click=None,move=None,compare=True):
    states=[];images=[]
    for q in pages:
     if click:q.mouse.click(*point(*click))
     if move:q.mouse.move(*point(*move))
     q.evaluate('n=>advanceFrames(n)',n)
     states.append(q.evaluate('({wii:world.wiiState(),seat:world.seatState(),media:world.mediaState(),saved:localStorage.getItem("personalRealm.loungeTvPower")})'))
     if compare:images.append(Image.open(io.BytesIO(q.screenshot())).convert('RGB'))
    assert states[0]==states[1]==states[2],(label,states)
    peak=None;checks=[]
    if compare:
     petals=pages[0].evaluate('world.treePetalState()')
     assert all(tree_states_equal(petals,q.evaluate('world.treePetalState()')) for q in pages[1:]),'tree state diverged'
     for i,j in ((0,1),(0,2),(1,2)):
      delta=ImageChops.difference(images[i],images[j])
      report=parity(delta,[w,h,dpr],m['boxes']['blossom-sway'],petals)
      pk=report['peak'];peak=max(peak or 0,pk)
      if pk>5:print(w,label,[i,j],report,flush=True)
      # The no-crop/full reference must still meet the strict threshold.
      # Cropped draws may differ only within the existing exact native
      # blossom ellipse AA classifier, not anywhere on the Wii or seat.
      ok=pk<=5 or (i==0 and report['accepted'])
      if not ok:
       for k,im in enumerate(images):im.save(out.parent/f'wii-{w}-{label}-{k}.png')
      assert ok,(label,i,j,report)
      checks.append({'pair':[i,j],**report})
    samples.append({'label':label,'peak':peak,'parity':checks,'state':states[0]})
    return states[0]
   assert sample('initial')['media']['power']=='off'
   a=sample('console approach',click=console)
   assert a['wii']['state']['phase']=='approach' and a['seat']['pose']['kind']=='loading' and a['media']['power']=='on' and a['saved']=='off'
   a=sample('disc insertion',8,move=(console[0]-17/u,console[1]));assert a['wii']['state']['phase']=='insert' and a['seat']['pose']['point']==[268,480]
   a=sample('loading splash',4,move=console);assert a['wii']['state']['bootAt'] is not None and a['wii']['state']['phase']=='insert'
   a=sample('return hop',5);assert a['wii']['state']['phase']=='return'
   a=sample('seat and boot',5);assert a['seat']['pose']['seated'] and a['wii']['state']['phase']=='boot'
   a=sample('bowling',9);assert a['wii']['state']['phase']=='bowling' and a['wii']['shot']
   labels={a['wii']['shot']['shot']['label']}
   for i in range(7):
    a=sample(f'shot {i+2}',59,compare=i in (0,3,6));labels.add(a['wii']['shot']['shot']['label'])
   assert len(labels)>=4 and 'STRIKE!' in labels and 'SPARE!' in labels,labels
   a=sample('push off',move=(700,520));assert a['wii']['state'] is None and a['seat']['pose']['kind']=='departing'
   assert sample('departure done',12)['seat']['pose'] is None
   a=sample('plain beanbag',click=(328,466));assert a['wii']['state'] is None
   a=sample('plain sit',12);assert a['seat']['pose']['kind']=='seated' and a['wii']['state'] is None
   sample('leave plain seat',12,move=(700,520))
   a=sample('console edge approach',click=console_edge);assert a['wii']['state']['phase']=='approach'
   a=sample('edge uninterrupted bowling',31);assert a['wii']['state']['phase']=='bowling' and a['wii']['shot']
   a=sample('edge deliberate departure',move=(700,520));assert a['wii']['state'] is None
   for q in pages:
    assert q.evaluate("document.querySelectorAll('canvas').length===1")
    q.close()
   q=b.new_page(viewport={'width':w,'height':h},device_scale_factor=dpr,reduced_motion='reduce')
   q.goto(url);q.wait_for_selector('canvas[data-ready]')
   q.get_by_role('button',name='Load Wii disc and play bowling').press('Enter')
   q.wait_for_function("world.seatState().pose?.seated&&world.wiiState().state?.playing")
   assert q.evaluate("world.wiiState().state.phase")== 'bowling'
   assert q.evaluate("world.seatState().bagScale")==[1,1]
   q.close()
   assert not errors,errors
   rows.append({'viewport':[w,h,dpr],'console':console,'consoleEdge':console_edge,'outcomes':sorted(labels),'samples':samples})
   out.write_text(json.dumps(rows,indent=2)+'\n');print(w,h,'trusted console load, boot, outcomes',sorted(labels),'full/dirty max',max(x['peak'] or 0 for x in samples),flush=True)
  b.close()
finally:s.shutdown();s.server_close()
