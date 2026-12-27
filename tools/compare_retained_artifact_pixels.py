"""Compare two exact staged retained runtimes under matched fixed scene poses.

Unlike native-vs-GPU fallback checks, isolate a proposed retained-renderer
change from the existing native/retained registration differences.
Use fixed wall clock, reduced motion, authored-frame gate and device pixels.
"""
import argparse,json
from datetime import datetime,timezone
from pathlib import Path
from PIL import Image,ImageChops,ImageStat
from playwright.sync_api import sync_playwright
from renderer_acceptance import artifact,server_for
p=argparse.ArgumentParser(description=__doc__)
p.add_argument('--baseline',type=Path,required=True);p.add_argument('--candidate',type=Path,required=True)
p.add_argument('--output',type=Path,required=True)
p.add_argument('--query',default='canvas2d=scene')
p.add_argument('--shape',choices=('windows','detail','compact'),action='append',help='Limit to specific shape(s); default all')
p.add_argument("--chrome-channel")
a=p.parse_args();a.output.mkdir(parents=True,exist_ok=True)
servers={n:server_for(r.resolve()) for n,r in [('baseline',a.baseline),('candidate',a.candidate)]}
result={'artifacts':{n:artifact(r) for n,r in [('baseline',a.baseline),('candidate',a.candidate)]},'softwareGL':True,'samples':[]}
GATE="""(()=>{const real=window.requestAnimationFrame.bind(window),cancel=window.cancelAnimationFrame.bind(window);let next=1000000;const jobs=new Map();window.freezeAuthoredFrame=false;window.requestAnimationFrame=cb=>{const id=next++;const tick=t=>{if(!jobs.has(id))return;if(window.freezeAuthoredFrame){jobs.set(id,real(tick));return;}jobs.delete(id);cb(t);};jobs.set(id,real(tick));return id;};window.cancelAnimationFrame=id=>{if(jobs.has(id)){cancel(jobs.get(id));jobs.delete(id);}else cancel(id);};})();"""
try:
 with sync_playwright() as pw:
  b=pw.chromium.launch(args=['--use-gl=angle','--use-angle=swiftshader','--enable-unsafe-swiftshader'],**({'channel':a.chrome_channel} if a.chrome_channel else {}))
  for shape,w,h,dpr,profile in [('windows',1536,791,2.5,'light'),('compact',1280,720,2,'light'),('detail',1280,720,2,'detail')]:
   if a.shape and shape not in a.shape:continue
   rows=[];stats=[]
   for name in ('baseline','candidate'):
    page=b.new_page(viewport={'width':w,'height':h},device_scale_factor=dpr,reduced_motion='reduce')
    page.add_init_script(GATE);page.clock.set_fixed_time(datetime(2026,12,27,12,tzinfo=timezone.utc))
    errors=[];page.on('pageerror',lambda e:errors.append(str(e)))
    page.goto(f'http://127.0.0.1:{servers[name].server_port}/?view=full&render={profile}&input=frame&kitchenMasonry=baked&batch=scene-v2-sharp-gpu-composite-lab&'+a.query.lstrip('&?'),wait_until='domcontentloaded',timeout=120000)
    try:page.wait_for_function("['active','native-fallback'].includes(document.querySelector('#layered-stage')?.dataset.sceneV2)",timeout=120000)
    except Exception as exc:
     state=page.evaluate("()=>{const s=document.querySelector('#layered-stage');return {dataset:s?{...s.dataset}:null,stats:s?.sceneV2Stats?.()??null}}")
     stats.append({'active':False,'failure':str(exc),'observed':state,'errors':errors.copy()})
     rows.append(None);page.close();continue
    page.evaluate("document.getAnimations().forEach(a=>{a.pause();a.currentTime=0})")
    page.evaluate("new Promise(resolve=>requestAnimationFrame(()=>{window.freezeAuthoredFrame=true;resolve();}))")
    state=page.evaluate("()=>({stage:document.querySelector('#layered-stage').dataset.sceneV2,...document.querySelector('#layered-stage').sceneV2Stats()})")
    path=a.output/f'{shape}-{name}.png';page.screenshot(path=str(path),scale='device',timeout=20000)
    rows.append(Image.open(path).convert('RGB'));stats.append({'active':state['active'],'state':state['stage'],'failure':state['failure'],'graphPrepares':state['graphPrepares'],'sourceCount':state['sourceCount'],'atlasPixels':state['atlasPixels'],'errors':errors.copy()})
    page.close()
   row={'shape':shape,'baseline':stats[0],'candidate':stats[1],'retainedPair':all(x['active'] and not x['errors'] and not x.get('failure') for x in stats)}
   x,y=rows
   if x is not None and y is not None:
    assert x.size==y.size
    d=ImageChops.difference(x,y);m=ImageChops.lighter(ImageChops.lighter(d.getchannel('R'),d.getchannel('G')),d.getchannel('B'))
    row.update(size=x.size,mean=sum(ImageStat.Stat(d).mean)/3,fractionAbove10=sum(m.histogram()[11:])/(x.width*x.height))
   result['samples'].append(row);(a.output/'results.json').write_text(json.dumps(result,indent=2));print(row,flush=True)
  b.close()
finally:
 for s in servers.values():s.shutdown();s.server_close()
