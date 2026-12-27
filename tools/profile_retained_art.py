"""Measure authored paint submission hotspots in a staged retained scene."""
import argparse,json,math,time
from pathlib import Path
from playwright.sync_api import sync_playwright
from renderer_acceptance import server_for,artifact
p=argparse.ArgumentParser(description=__doc__);p.add_argument('--root',type=Path,required=True);p.add_argument('--out',type=Path,required=True);p.add_argument('--mode',default='scene-v2-sharp-gpu-crop-lab');p.add_argument('--seconds',type=float,default=8);p.add_argument('--query',default='');a=p.parse_args()
s=server_for(a.root.resolve());result={'artifact':artifact(a.root),'mode':a.mode,'query':a.query,'softwareGL':True,'viewport':[1536,791],'dpr':2.5,'phases':[]}
try:
 with sync_playwright() as pw:
  b=pw.chromium.launch(args=['--use-gl=angle','--use-angle=swiftshader','--enable-unsafe-swiftshader']);page=b.new_page(viewport={'width':1536,'height':791},device_scale_factor=2.5);errors=[];page.on('pageerror',lambda e:errors.append(str(e)))
  page.goto(f'http://127.0.0.1:{s.server_port}/?view=full&render=light&input=frame&kitchenMasonry=baked&batch={a.mode}&debug=1'+('&'+a.query.lstrip('&?') if a.query else ''),wait_until='domcontentloaded',timeout=120000)
  page.wait_for_function("document.querySelector('#layered-stage')?.sceneV2Stats?.().active===true",timeout=120000)
  stage=page.locator('#layered-stage');r=stage.bounding_box();page.mouse.move(r['x']+r['width']*.58,r['y']+r['height']*.64)
  def snapshot():
   return stage.evaluate("""s=>({paint:s.roomProfile??{},scheduler:s.roomScheduler??{},gpu:s.sceneV2Stats(),kitchen:[...s.querySelectorAll('[data-effect-ms],[data-paint-ms]')].map(e=>({id:e.id,effectMs:e.dataset.effectMs??null,paintMs:e.dataset.paintMs??null}))})""")
  startup=snapshot();result['initialPaintSnapshot']=startup;
  for phase in ('parked','moving'):
   before=snapshot();start=time.monotonic()
   if phase=='parked':page.wait_for_timeout(a.seconds*1000)
   else:
    while time.monotonic()-start<a.seconds:
     t=time.monotonic()-start;page.mouse.move(r['x']+r['width']*(.48+.13*math.sin(t*2.6)),r['y']+r['height']*(.63+.05*math.sin(t*3.7)));time.sleep(.016)
   after=snapshot();elapsed=time.monotonic()-start
   rows=[]
   for id,stats in after['paint'].items():
    old=before['paint'].get(id,{});n=stats['n']-old.get('n',0);total=stats.get('totalMs',0)-old.get('totalMs',0)
    if n:rows.append({'id':id,'paints':n,'totalMs':total,'meanSubmitMs':total/n,'pixels':stats['pixels'],'allTimeMaxMs':stats['max']})
   rows.sort(key=lambda q:q['totalMs'],reverse=True);gpu=after['gpu'];g0=before['gpu'];draws=gpu['drawCalls']-g0['drawCalls']
   row={'phase':phase,'elapsedSeconds':elapsed,'roomPaints':rows,'totalAuthoredSubmitMs':sum(q['totalMs'] for q in rows),'kitchenLastSample':after['kitchen'],'schedulerLast':after['scheduler'],'worldDraws':draws,'uploadPixelsPerWorldDraw':(gpu['uploadPixels']-g0['uploadPixels'])/max(1,draws),'gpuTopSources':gpu['retained']['topUploads'],'errors':errors.copy()}
   result['phases'].append(row);a.out.write_text(json.dumps(result,indent=2)+'\n');print(phase,'top authored',rows[:8],'kitchen last',after['kitchen'],'draws',draws,flush=True);assert gpu['active'] and not errors,row
  b.close()
finally:s.shutdown();s.server_close()
