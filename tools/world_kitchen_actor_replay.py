"""Native pan/fridge projection, trusted action, exact dirty/full and reduced proof."""
import io,json,sys
from datetime import datetime,timezone
from pathlib import Path
from PIL import Image,ImageChops,ImageStat
from playwright.sync_api import sync_playwright
from renderer_acceptance import server_for
from world_manual_raf import first_manual_frame,wait_manual_queue
prior,root,out=map(Path,sys.argv[1:4]);m=json.loads((root/'test/world.json').read_text());k=m['kitchenActors']
s=server_for(root);old=server_for(prior);rows=[]
try:
 with sync_playwright() as p:
  b=p.chromium.launch(channel='chrome')
  for w,h,dpr in [(1536,791,2.5),(709,775,2)]:
   u=min((w-2*max(8,min(26,w*.012)))/1344,h/862)
   def point(x,y):return w/2+(x-672)*u,h/2+(y-378)*u
   def atlas(x,y):
    l,t,bw,bh=k['projection'];return l+(x-42)*bw/488,t+(y-118)*bh/388
   def crop(im,box):
    x,y,bw,bh=box;return im.crop(tuple(round(v*dpr)for v in (*point(x,y),*point(x+bw,y+bh))))
   def shot(q):return Image.open(io.BytesIO(q.screenshot())).convert('RGB')
   def setup(server,mode,manual=True):
    q=b.new_page(viewport={'width':w,'height':h},device_scale_factor=dpr)
    q.clock.set_fixed_time(datetime(2026,12,29,1,tzinfo=timezone.utc))
    if manual:q.add_init_script("""let cb,stamp;window.requestAnimationFrame=f=>(cb=f,1);window.worldReplayQueued=()=>typeof cb==='function';window.advanceFrames=n=>{stamp??=performance.now()+1000;for(let i=0;i<n;i++){cb(stamp);stamp+=75;}}""")
    q.goto(f'http://127.0.0.1:{server.server_port}/test/'+mode)
    if manual:wait_manual_queue(q)
    else:q.wait_for_selector('canvas[data-ready]')
    return q
   a=setup(old,'?pose',False);z=setup(s,'?pose',False);ims=[shot(a),shot(z)]
   init=[]
   for id in ['kitchen-fridge',*[f'kitchen-pan-{i}'for i in range(4)]]:
    crops=[crop(im,m['boxes'][id])for im in ims];d=ImageChops.difference(*crops);mean=sum(ImageStat.Stat(d).mean)/3
    init.append({'id':id,'mean':mean})
    for i,im in enumerate(crops):im.save(out.parent/f'{w}-{id}-still-{i}.png')
    assert mean<3,(id,mean)
   a.close();z.close()
   qs=[setup(s,''),setup(s,'?full')];samples=[];errors=[]
   for q in qs:q.on('pageerror',lambda e:errors.append(str(e)));first_manual_frame(q)
   def sample(label,n=1,click=None,move=None):
    states=[];ims=[]
    for q in qs:
     if click:q.mouse.click(*point(*click))
     if move:q.mouse.move(*point(*move))
     q.evaluate('n=>advanceFrames(n)',n)
     states.append(q.evaluate('world.kitchenActors()'));ims.append(crop(shot(q),(215,175,215,142)))
    assert states[0]==states[1],(label,states)
    d=ImageChops.difference(*ims);peak=max(v for _,v in d.getextrema())
    if peak>5:
     for i,im in enumerate(ims):im.save(out.parent/f'{w}-{label}-{i}.png')
     d.save(out.parent/f'{w}-{label}-diff.png')
    assert peak<=5,(label,peak)
    samples.append({'label':label,'peak':peak,'state':states[0]});return states[0],ims[0]
   for i,(x,y)in enumerate([(328.7,291.8),(359.4,293.2),(386.2,272.1),(416.2,276.7)]):
    a,im=sample(f'pan-{i}-swing',2,click=atlas(x,y));assert abs(a['angles'][i])>1
    v,_=sample(f'pan-{i}-settle',45,move=(710,455));assert v['angles']==[0]*4
   a,_=sample('fridge-start',3,click=atlas(465,321));assert 0<a['cell']<32
   a,opened=sample('fridge-open',10,move=(710,455));assert a['cell']==32
   a,closed=sample('fridge-auto-close',60);assert a['cell']==0
   assert sum(ImageStat.Stat(ImageChops.difference(opened,closed)).mean)>1
   a,_=sample('fridge-second-open',4,click=atlas(465,321));assert 0<a['cell']<32
   a,_=sample('fridge-interrupt',2,click=atlas(465,321));assert a['cell']<32
   a,_=sample('fridge-restored',14,move=(710,455));assert a['cell']==0
   for q in qs:assert q.evaluate("document.querySelectorAll('canvas').length===1");q.close()
   q=b.new_page(viewport={'width':w,'height':h},device_scale_factor=dpr,reduced_motion='reduce')
   q.goto(f'http://127.0.0.1:{s.server_port}/test/');q.wait_for_selector('canvas[data-ready]')
   q.get_by_role('button',name='Open or close the refrigerator').press('Enter');q.wait_for_function('world.kitchenActors().cell===32')
   q.get_by_role('button',name='Open or close the refrigerator').press('Enter');q.wait_for_function('world.kitchenActors().cell===0')
   q.get_by_role('button',name='Swing hanging pan 1').press('Enter');assert q.evaluate('world.kitchenActors().angles.every(x=>x===0)')
   q.close();assert not errors,errors
   rows.append({'viewport':[w,h,dpr],'source':init,'samples':samples});out.write_text(json.dumps(rows,indent=2)+'\n');print(w,h,'native kitchen actions, auto-close, reduced motion, worst pixel',max(x['peak']for x in samples),flush=True)
  b.close()
finally:
 for a in (s,old):a.shutdown();a.server_close()
