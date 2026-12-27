"""Distinguish authoring-reference variability from a cached-crown fallback bug.

Repeat the actual original noncanonical geometry fixture with the same
baseline and isolated prepared candidate, record all within/between-arm
pair differences. No visual tolerance is relaxed or release pass inferred.
"""
import argparse,base64,json,itertools
from pathlib import Path
import numpy as np
from playwright.sync_api import sync_playwright
from renderer_acceptance import artifact,server_for
p=argparse.ArgumentParser(description=__doc__)
p.add_argument('--baseline',type=Path,required=True);p.add_argument('--candidate',type=Path,required=True)
p.add_argument('--out',type=Path,required=True);p.add_argument('--rounds',type=int,default=3)
p.add_argument('--fixed-clock',action='store_true')
a=p.parse_args()
servers={n:server_for(r.resolve()) for n,r in [('baseline',a.baseline),('candidate',a.candidate)]}
result={'artifacts':{n:artifact(r) for n,r in [('baseline',a.baseline),('candidate',a.candidate)]},'case':'noncanonical-complete-dome','fixedClock':a.fixed_clock,'visits':[],'pairs':[]}
INIT="""(()=>{window.crownStripReads=0;const read=CanvasRenderingContext2D.prototype.getImageData;CanvasRenderingContext2D.prototype.getImageData=function(...args){if(this.canvas.width===620&&this.canvas.height===24&&args[2]===620&&args[3]===24)crownStripReads++;return read.apply(this,args);};const get=Element.prototype.getBoundingClientRect;Element.prototype.getBoundingClientRect=function(){const r=get.call(this);return this.id==='layered-dome'?new DOMRect(r.x+1,r.y,r.width,r.height):r;};})()"""
def visit(browser,name,round_):
 page=browser.new_page(viewport={'width':1536,'height':791},device_scale_factor=2.5,reduced_motion='reduce')
 if a.fixed_clock:
  from datetime import datetime,timezone
  page.clock.set_fixed_time(datetime(2026,12,27,12,tzinfo=timezone.utc))
 page.add_init_script(INIT);errors=[];page.on('pageerror',lambda e:errors.append(str(e)))
 page.goto(f'http://127.0.0.1:{servers[name].server_port}/?view=full&render=light&canvas2d=scene&input=frame&debug=1',wait_until='domcontentloaded',timeout=120000)
 page.wait_for_function("""()=>{const s=document.querySelector('#layered-stage');return s?.dataset.scenePainted==='true'&&s.realmVisualReady('dome-crown')&&s.accentAtlas?.complete&&s.accentAtlas.naturalWidth}""",timeout=120000)
 page.wait_for_timeout(300)
 data=page.evaluate("""()=>{const s=document.querySelector('#layered-stage'),c=document.querySelector('#layered-dome-crown'),bytes=c.getContext('2d').getImageData(0,0,c.width,c.height).data;let str='';for(let i=0;i<bytes.length;i+=8192)str+=String.fromCharCode(...bytes.subarray(i,i+8192));return {raw:btoa(str),width:c.width,height:c.height,mode:s.dataset.crownCapMode??'original',reads:crownStripReads,paint:s.roomProfile?.['dome-crown']};}""")
 pixels=np.frombuffer(base64.b64decode(data.pop('raw')),dtype=np.uint8).reshape(data['height'],data['width'],4)
 data.update(artifact=name,round=round_,errors=errors.copy())
 assert data['reads']>=1 and not errors and data['mode']==('original' if name=='baseline' else 'native-fallback'),data
 page.close();return pixels,data
try:
 with sync_playwright() as pw:
  b=pw.chromium.launch(args=['--use-gl=angle','--use-angle=swiftshader','--enable-unsafe-swiftshader'])
  images=[]
  for i in range(a.rounds):
   for name in ('baseline','candidate') if i%2==0 else ('candidate','baseline'):
    pixels,data=visit(b,name,i+1)
    images.append((pixels,data));result['visits'].append(data);print(data,flush=True)
  b.close()
 for (x,xmeta),(y,ymeta) in itertools.combinations(images,2):
  delta=np.abs(x.astype(int)-y.astype(int));premul=lambda v:np.concatenate((v[:,:,:3].astype(float)*v[:,:,3:4]/255,v[:,:,3:4]),axis=2)
  pd=np.abs(premul(x)-premul(y));row={'a':[xmeta['artifact'],xmeta['round']],'b':[ymeta['artifact'],ymeta['round']],'differentChannels':int(np.count_nonzero(delta)),'maxDelta':int(delta.max()),'premulMean':float(pd.mean()),'premulOver10':float(np.any(pd>10,axis=2).mean())}
  result['pairs'].append(row);print(row,flush=True)
 a.out.parent.mkdir(parents=True,exist_ok=True);a.out.write_text(json.dumps(result,indent=2))
finally:
 for s in servers.values():s.shutdown();s.server_close()
