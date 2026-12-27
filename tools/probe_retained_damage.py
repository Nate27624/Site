"""Measure conservative world damage in the exact retained scene; no FPS claims."""
import argparse,json,math,time
from pathlib import Path
from playwright.sync_api import sync_playwright
from renderer_acceptance import server_for,artifact
p=argparse.ArgumentParser(description=__doc__);p.add_argument('--root',type=Path,required=True);p.add_argument('--out',type=Path,required=True);p.add_argument('--draws',type=int,default=24);a=p.parse_args()
server=server_for(a.root.resolve());result={'artifact':artifact(a.root),'viewport':[1536,791],'dpr':2.5,'softwareGL':True,'phases':[]}
try:
 with sync_playwright() as pw:
  b=pw.chromium.launch(args=['--use-gl=angle','--use-angle=swiftshader','--enable-unsafe-swiftshader'])
  page=b.new_page(viewport={'width':1536,'height':791},device_scale_factor=2.5);errors=[];page.on('pageerror',lambda e:errors.append(str(e)))
  page.goto(f'http://127.0.0.1:{server.server_port}/?view=full&render=light&input=frame&kitchenMasonry=baked&batch=scene-v2-sharp-gpu-damage-lab',wait_until='domcontentloaded',timeout=120000)
  page.wait_for_function("document.querySelector('#layered-stage')?.sceneV2Stats?.().active===true",timeout=120000)
  s=page.locator('#layered-stage');r=s.bounding_box()
  point=lambda x,y:(r['x']+x*r['width']/1344,r['y']+y*r['height']/756)
  page.mouse.move(*point(620,450));page.wait_for_timeout(350)
  for phase in ('parked','moving','feeding'):
   if phase=='feeding':
    page.mouse.move(*point(298,574));page.mouse.click(*point(298,574));page.wait_for_function("document.querySelector('#layered-stage').dataset.pondFeeding==='true'",timeout=20000)
   s.evaluate("s=>s.sceneV2ResetDamage()")
   start=time.monotonic()
   if phase=='moving':
    while s.evaluate("s=>s.sceneV2Stats().damage.samples")<a.draws and time.monotonic()-start<90:
     t=time.monotonic()-start;page.mouse.move(*point(640+190*math.sin(t*2),450+45*math.cos(t*2.7)));time.sleep(.016)
   else:page.wait_for_function("n=>document.querySelector('#layered-stage').sceneV2Stats().damage.samples>=n",arg=a.draws,timeout=90000)
   stats=s.evaluate('s=>s.sceneV2Stats()');row={'phase':phase,'elapsedMs':(time.monotonic()-start)*1000,'damage':stats['damage'],'atlasPixels':stats['atlasPixels'],'cropCount':stats['cropCount'],'active':stats['active'],'failure':stats['failure'],'errors':errors.copy()};result['phases'].append(row);print(json.dumps(row),flush=True);a.out.write_text(json.dumps(result,indent=2)+'\n');assert stats['active'] and not errors and stats['damage']['samples']>=a.draws,row
  b.close()
finally:server.shutdown();server.server_close()
