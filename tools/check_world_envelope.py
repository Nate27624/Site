"""Actual same-route cropped-vs-full visual proof for the guarded framebuffer."""
import argparse
import json
from pathlib import Path
from PIL import Image,ImageChops,ImageStat
from playwright.sync_api import sync_playwright
from renderer_acceptance import server_for,artifact

p=argparse.ArgumentParser(description=__doc__);p.add_argument("--root",type=Path,required=True);p.add_argument("--out",type=Path,required=True);a=p.parse_args()
server=server_for(a.root.resolve());a.out.mkdir(parents=True,exist_ok=True);result={"artifact":artifact(a.root),"softwareGL":True,"samples":[]}
RAF="""(()=>{const real=requestAnimationFrame.bind(window),cancel=cancelAnimationFrame.bind(window);let next=1000000;const jobs=new Map();window.freezeEnvelopeProof=false;window.requestAnimationFrame=cb=>{const id=next++;const tick=t=>{if(!jobs.has(id))return;if(window.freezeEnvelopeProof){jobs.set(id,real(tick));return;}jobs.delete(id);cb(t);};jobs.set(id,real(tick));return id;};window.cancelAnimationFrame=id=>{if(jobs.has(id)){cancel(jobs.get(id));jobs.delete(id);}else cancel(id);};})();"""
query="?scene=layered&view=full&render=light&input=frame&kitchenMasonry=baked&batch=scene-v2-sharp-gpu-composite-lab&canvas2d=scene"
state="""()=>{const s=document.querySelector('#layered-stage'),z=s.sceneV2Stats(),c=document.querySelector('#realm-v2-scene');return {active:z.active,full:[z.internalWidth,z.internalHeight],envelope:z.worldEnvelope,disabled:z.worldEnvelopeDisabled,guardFallbacks:z.worldEnvelopeGuardFallbacks,canvas:[c.width,c.height],canvasCSS:c.getBoundingClientRect().toJSON(),graphPrepares:z.graphPrepares};}"""
try:
 with sync_playwright() as pw:
  browser=pw.chromium.launch(args=['--use-gl=angle','--use-angle=swiftshader','--enable-unsafe-swiftshader'])
  # Actual pure guard module from staged source.
  page=browser.new_page();url=f"http://127.0.0.1:{server.server_port}/__envelope-fixture";page.route(url,lambda r:r.fulfill(status=200,content_type="text/html",body="<html><body></body></html>"));page.goto(url)
  fixture=page.evaluate("""async()=>{const {safeWorldEnvelope,alignEnvelopeToCss,envelopeContainsVisibleRecords}=await import('/src/engine/render/scene-v2/world-envelope.js');const r={geometry:[60,150,140,150,60,300,140,300],visible:true},hidden={visible:false,geometry:[20,180,40,180,20,200,40,200]};const e=safeWorldEnvelope([r,hidden],200,400);if(!e||!envelopeContainsVisibleRecords([r],200,400,e))throw Error('guard failed');if(envelopeContainsVisibleRecords([{visible:true,geometry:[0,0,5,0,0,5,5,5]}],200,400,e))throw Error('missed overflow');if(safeWorldEnvelope([{visible:true,geometry:[]}],200,400))throw Error('invalid visible record cropped');const aligned=alignEnvelopeToCss({x:0,y:723,width:1074,height:1602,guard:117},1074,2325,390,844);if(!aligned||aligned.y>723||Math.abs(aligned.y*844/2325-Math.round(aligned.y*844/2325))>.02)throw Error('edge alignment failed');return {e,aligned};}""")
  result["fixture"]=fixture;page.close()
  for label,w,h,dpr in [('windows',1536,791,2.5),('narrow',709,775,2),('mobile',390,844,3),('ultrawide',2560,1080,1)]:
   values={};pages={}
   for arm in ('full','crop'):
    page=browser.new_page(viewport={'width':w,'height':h},device_scale_factor=dpr,reduced_motion='reduce');page.add_init_script(RAF);errors=[];page.on('pageerror',lambda e:errors.append(str(e)))
    page.goto(f"http://127.0.0.1:{server.server_port}/{query}"+('&envelope=off' if arm=='full' else ''),wait_until='domcontentloaded',timeout=120000)
    page.wait_for_function("document.querySelector('#layered-stage')?.sceneV2Stats?.().active===true",timeout=120000)
    page.evaluate("new Promise(resolve=>requestAnimationFrame(()=>{window.freezeEnvelopeProof=true;resolve();}))")
    path=a.out/(label+'-'+arm+'.png');page.screenshot(path=str(path),scale='device',timeout=30000)
    values[arm]={'state':page.evaluate(state),'errors':errors,'path':path};pages[arm]=page;assert not errors,errors
   x=Image.open(values['full']['path']).convert('RGB');y=Image.open(values['crop']['path']).convert('RGB')
   diff=ImageChops.difference(x,y);maxdiff=ImageChops.lighter(ImageChops.lighter(diff.getchannel('R'),diff.getchannel('G')),diff.getchannel('B'))
   row={'shape':label,'capture':list(x.size),'full':values['full']['state'],'crop':values['crop']['state'],'mean':sum(ImageStat.Stat(diff).mean)/3,'fractionOver10':sum(maxdiff.histogram()[11:])/(x.width*x.height)}
   assert row['full']['envelope'] is None and row['full']['canvas']==row['full']['full']
   env=row['crop']['envelope'];row['guardTest']=None
   if env:
    assert row['crop']['canvas']==[env['width'],env['height']],row
    # Move the original rocket into an excluded but visible border. A
    # changed layout must restore native layers and rebuild a full target.
    page=pages['crop'];page.evaluate("window.freezeEnvelopeProof=false")
    chosen=page.evaluate("""()=>{const s=document.querySelector('#layered-stage'),r=s.getBoundingClientRect(),z=s.sceneV2Stats(),e=z.worldEnvelope,rocket=document.querySelector('#layered-rocket');if(!e||!rocket)return false;
      if(e.y>10){rocket.style.top=(-r.top/r.height*100)+'%';return true;}
      if(e.x>10){rocket.style.left=(-r.left/r.width*100)+'%';return true;}return false;}""")
    if chosen:
     page.wait_for_function("document.querySelector('#layered-stage').sceneV2Stats().worldEnvelopeDisabled===true",timeout=30000)
     page.wait_for_function("document.querySelector('#layered-stage').sceneV2Stats().active===true",timeout=90000)
     after=page.evaluate(state);assert after['envelope'] is None and after['guardFallbacks']>=1 and after['canvas']==after['full'],after;row['guardTest']=after
   result['samples'].append(row);(a.out/'results.json').write_text(json.dumps(result,indent=2));print(row,flush=True)
   for page in pages.values():page.close()
  browser.close()
finally:server.shutdown();server.server_close()
