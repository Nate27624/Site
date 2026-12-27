"""Compare exact finite-idle retention with the native reference on one artifact."""
import argparse,json,math,statistics,time
from pathlib import Path
from playwright.sync_api import sync_playwright
from renderer_acceptance import server_for,artifact
p=argparse.ArgumentParser(description=__doc__);p.add_argument('--root',type=Path,required=True);p.add_argument('--out',type=Path,required=True);p.add_argument('--rounds',type=int,default=3);p.add_argument('--seconds',type=float,default=6);a=p.parse_args()
server=server_for(a.root.resolve());result={'artifact':artifact(a.root),'viewport':[1280,720],'dpr':2,'softwareHost':True,'samples':[]}
INIT='''(()=>{window.__idleReplay={gaps:[]};let last;requestAnimationFrame(function tick(t){if(last!==undefined)__idleReplay.gaps.push([t,t-last]);last=t;requestAnimationFrame(tick)})})()'''
try:
 with sync_playwright() as pw:
  for round_ in range(a.rounds):
   for mode in ('native','retained') if round_%2==0 else ('retained','native'):
    browser=pw.chromium.launch();page=browser.new_page(viewport={'width':1280,'height':720},device_scale_factor=2);page.add_init_script(INIT);errors=[];page.on('pageerror',lambda e:errors.append(str(e)))
    page.goto(f'http://127.0.0.1:{server.server_port}/?view=full&render=detail&debug=1'+('&paint=native' if mode=='native' else ''),wait_until='domcontentloaded',timeout=120000)
    page.wait_for_function("document.querySelector('#layered-stage')?.dataset.scenePainted==='true'",timeout=120000)
    page.wait_for_timeout(900);r=page.locator('#layered-stage').bounding_box();page.mouse.move(r['x']+r['width']*.58,r['y']+r['height']*.64)
    state=lambda:page.evaluate("""()=>{const s=document.querySelector('#layered-stage');return {now:performance.now(),paint:s.roomProfile??{},mode:s.dataset.roomIdleRetention,gaps:__idleReplay.gaps.slice()}}""")
    for phase in ('parked','moving'):
     before=state();start=time.monotonic()
     if phase=='parked':page.wait_for_timeout(a.seconds*1000)
     else:
      while time.monotonic()-start<a.seconds:
       t=time.monotonic()-start;page.mouse.move(r['x']+r['width']*(.48+.13*math.sin(t*2.6)),r['y']+r['height']*(.63+.05*math.sin(t*3.7)));time.sleep(.016)
     after=state();gaps=sorted(g[1] for g in after['gaps'] if g[0]>before['now']);delta={id:v['n']-before['paint'].get(id,{}).get('n',0) for id,v in after['paint'].items()}
     row={'round':round_+1,'mode':mode,'actualMode':after['mode'],'phase':phase,'elapsedMs':after['now']-before['now'],'callbackCount':len(gaps),'fps':len(gaps)*1000/(after['now']-before['now']),'p95Ms':gaps[math.ceil(len(gaps)*.95)-1] if gaps else None,'paints':sum(delta.values()),'sourcePaints':delta,'errors':errors.copy()}
     result['samples'].append(row);a.out.parent.mkdir(parents=True,exist_ok=True);a.out.write_text(json.dumps(result,indent=2)+'\n');print(row,flush=True)
     assert not errors and after['mode']==mode,row
    browser.close()
finally:server.shutdown();server.server_close()
