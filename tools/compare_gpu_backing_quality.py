"""Same-shape and fixed-clock native-vs-CPU-friendly source backing quality."""
import argparse,json
from datetime import datetime,timezone
from pathlib import Path
from PIL import Image,ImageChops,ImageStat
from playwright.sync_api import sync_playwright
from renderer_acceptance import server_for,artifact
p=argparse.ArgumentParser(description=__doc__);p.add_argument('--root',type=Path,required=True);p.add_argument('--out',type=Path,required=True);p.add_argument('--mode',default='scene',choices=['scene','cpu']);a=p.parse_args();a.out.mkdir(parents=True,exist_ok=True)
server=server_for(a.root.resolve());result={'artifact':artifact(a.root),'softwareGL':True,'samples':[]}
try:
 with sync_playwright() as pw:
  browser=pw.chromium.launch(args=['--use-gl=angle','--use-angle=swiftshader','--enable-unsafe-swiftshader'])
  for shape,w,h,dpr,profile in [('windows',1536,791,2.5,'light'),('detail',1280,720,2,'detail')]:
   rows=[]
   for mode in ('native',a.mode):
    page=browser.new_page(viewport={'width':w,'height':h},device_scale_factor=dpr,reduced_motion='reduce');errors=[];page.on('pageerror',lambda e:errors.append(str(e)))
    page.clock.set_fixed_time(datetime(2026,12,27,12,tzinfo=timezone.utc))
    page.goto(f'http://127.0.0.1:{server.server_port}/?view=full&render={profile}&input=frame&kitchenMasonry=baked&batch=scene-v2-sharp-gpu-composite-lab&canvas2d={mode}',wait_until='domcontentloaded',timeout=120000)
    page.wait_for_function("document.querySelector('#layered-stage')?.sceneV2Stats?.().active===true",timeout=120000)
    page.evaluate("()=>document.getAnimations().forEach(a=>{a.pause();a.currentTime=0})")
    page.wait_for_timeout(300)
    data=page.evaluate("""()=>{const s=document.querySelector('#layered-stage');return {active:s.sceneV2Stats().active,failure:s.sceneV2Stats().failure,contexts:s.canvasContextStats?.(),n:s.sceneV2Stats().registry.compositeSources}}""")
    assert data['active'] and not data['failure'] and not errors,data
    image=a.out/f'{shape}-{mode}.png';page.screenshot(path=str(image),scale='device');rows.append((Image.open(image).convert('RGB'),data));page.close()
   x,y=rows[0][0],rows[1][0];d=ImageChops.difference(x,y);m=ImageChops.lighter(ImageChops.lighter(d.getchannel('R'),d.getchannel('G')),d.getchannel('B'))
   row={'shape':shape,'viewport':[w,h,dpr],'profile':profile,'mean':sum(ImageStat.Stat(d).mean)/3,'fractionAbove10':sum(m.histogram()[11:])/(x.width*x.height),'native':rows[0][1],'candidate':rows[1][1]};result['samples'].append(row);print(row,flush=True)
   (a.out/'results.json').write_text(json.dumps(result,indent=2)+'\n')
  browser.close()
finally:server.shutdown();server.server_close()
