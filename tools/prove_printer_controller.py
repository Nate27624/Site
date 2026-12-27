"""Verify printer body invariance across job progress and actual controls."""
import argparse,base64,hashlib,json
from datetime import datetime,timedelta,timezone
from pathlib import Path
from PIL import Image
from io import BytesIO
from playwright.sync_api import sync_playwright,expect
from check_native_bistro_fidelity import GATE,QUERY,diff,capture
from renderer_acceptance import artifact,server_for
p=argparse.ArgumentParser();p.add_argument('--root',type=Path,required=True);p.add_argument('--out',type=Path,required=True);a=p.parse_args();a.out.mkdir(parents=True,exist_ok=True)
info=artifact(a.root);assert info['revision']=='56f4e4ddc663'
server=server_for(a.root.resolve());report={'artifact':info,'physicalDeviceVerified':False,'samples':[],'bodySHA':None}
start=datetime(2026,12,21,1,tzinfo=timezone.utc)
def raw(s):return base64.b64decode(s.split(',')[1])
def rgba(s):return Image.open(BytesIO(raw(s))).convert('RGBA')
def sample(page,label):
 page.evaluate("new Promise(resolve=>requestAnimationFrame(()=>requestAnimationFrame(()=>{window.freezeAuthoredFrame=true;resolve()})))")
 row=page.evaluate("""async()=>{const c=document.getElementById('layered-lab-core');const state=()=>({model:c.dataset.printModel,layer:c.dataset.printLayer,status:c.dataset.printState,label:c.getAttribute('aria-label'),expanded:c.getAttribute('aria-expanded'),statusText:document.getElementById('printer-status').value});
 const before=state(),cap=c.workshopSplitCapture(),after=state(),im=new Image(),em=new Image();im.src=cap.body;em.src=cap.effect;await Promise.all([im.decode(),em.decode()]);
 const cv=document.createElement('canvas');cv.width=c.width;cv.height=c.height;const g=cv.getContext('2d');g.drawImage(im,0,0);g.drawImage(em,0,0);
 return {...cap,before,after,original:c.toDataURL(),recomposed:cv.toDataURL()}}""")
 assert row['before']==row['after'],row
 api=(hashlib.sha256(raw(row['body'])).hexdigest())
 if report['bodySHA'] is None:report['bodySHA']=api
 assert report['bodySHA']==api,('changed housing',label)
 x,y=rgba(row['original']),rgba(row['recomposed']);errors=[]
 for bg in [(0,0,0,255),(255,255,255,255)]:
  errors.append(diff(Image.alpha_composite(Image.new('RGBA',x.size,bg),x).convert('RGB'),Image.alpha_composite(Image.new('RGBA',y.size,bg),y).convert('RGB')))
 for tag in ('body','effect','original','recomposed'):(a.out/f'{label}-{tag}.png').write_bytes(raw(row[tag]))
 sample={'label':label,'state':row['before'],'effectSHA':hashlib.sha256(raw(row['effect'])).hexdigest(),'errors':errors};report['samples'].append(sample);print(sample,flush=True)
 assert max(e['mean'] for e in errors)<.6 and max(e['fractionAbove10'] for e in errors)<.005,sample
 page.evaluate('window.freezeAuthoredFrame=false')
def ready(page):
 page.goto(f'http://127.0.0.1:{server.server_port}/?{QUERY}&measure=workshop-bodies&surface=offline-static-effects',wait_until='domcontentloaded',timeout=120000)
 page.wait_for_function("document.querySelector('#layered-stage')?.dataset.roomPainted==='true'&&typeof document.querySelector('#layered-lab-core')?.workshopSplitCapture==='function'&&typeof document.querySelector('#layered-lab-core')?.workshopEffectController?.activate==='function'",timeout=60000)
try:
 with sync_playwright() as pw:
  browser=pw.chromium.launch(channel='chrome');context=browser.new_context(viewport={'width':1536,'height':791},device_scale_factor=2.5)
  page=context.new_page();page.add_init_script(GATE);errors=[];page.on('pageerror',lambda e:errors.append(str(e)));page.clock.set_fixed_time(start)
  try:ready(page)
  except Exception:
   print('readiness failure',page.evaluate("()=>({stage:{...document.querySelector('#layered-stage')?.dataset},printer:document.querySelector('#layered-lab-core')?.outerHTML,capture:typeof document.querySelector('#layered-lab-core')?.workshopSplitCapture,controller:typeof document.querySelector('#layered-lab-core')?.workshopEffectController})"),errors,flush=True);raise
  printer=page.locator('#layered-lab-core');status=page.locator('#printer-status')
  expect(printer).to_have_attribute('data-print-model','Robot');expect(printer).to_have_attribute('data-print-layer','1');sample(page,'initial')
  page.evaluate("new Promise(resolve=>requestAnimationFrame(()=>requestAnimationFrame(()=>{window.freezeAuthoredFrame=true;resolve()})))")
  proof=printer.evaluate("""async c=>{const native=c.toDataURL(),split=c.workshopSplitCapture(),body=new Image();body.src=split.body;await body.decode();
    c.workshopEffectController.activate(body);const effect=c.toDataURL(),active=c.workshopEffectController.isActive();
    c.workshopEffectController.restore();const restored=c.toDataURL();return {native,restored,effect,expected:split.effect,active};}""")
  assert proof['active'] and proof['effect']==proof['expected'] and proof['native']==proof['restored'],'effect switch/restore mismatch'
  page.evaluate('window.freezeAuthoredFrame=false')
  # While effect-only, a real click on the fixed housing must still reach
  # the printer via its lazy full hit silhouette.
  printer.evaluate("""async c=>{const body=new Image();body.src=c.workshopSplitCapture().body;await body.decode();c.workshopEffectController.activate(body);}""")
  r=printer.bounding_box();page.mouse.click(r['x']+r['width']*.5,r['y']+r['height']*.22)
  expect(status).to_be_visible(timeout=10000)
  printer.evaluate('c=>c.workshopEffectController.restore()')
  assert printer.evaluate('c=>!c.workshopEffectController.isActive()')
  report['effectOnlyAndRestore']=True;report['housingHitPreserved']=True
  expect(status).to_contain_text('34 min left')
  page.clock.set_fixed_time(start+timedelta(minutes=17));expect(status).to_contain_text('50%');sample(page,'half')
  page.reload(wait_until='domcontentloaded');page.wait_for_function("typeof document.querySelector('#layered-lab-core')?.workshopSplitCapture==='function'&&document.querySelector('#layered-stage')?.dataset.roomPainted==='true'",timeout=60000)
  expect(printer).to_have_attribute('data-print-model','Robot');assert 13<=int(printer.get_attribute('data-print-layer'))<=18;sample(page,'resumed')
  page.clock.set_fixed_time(start+timedelta(minutes=35));expect(printer).to_have_attribute('data-print-state','complete',timeout=20000)
  final_layer=printer.get_attribute('data-print-layer');sample(page,'finished')
  printer.press('Enter');expect(status).to_contain_text('on the plate')
  page.clock.set_fixed_time(start+timedelta(hours=3));expect(printer).to_have_attribute('data-print-model','Robot');expect(printer).to_have_attribute('data-print-layer',final_layer);sample(page,'retained')
  later=context.new_page();later.add_init_script(GATE);later.clock.set_fixed_time(start+timedelta(hours=3));ready(later)
  new=later.locator('#layered-lab-core');expect(new).to_have_attribute('data-print-model','Rocket');expect(new).to_have_attribute('data-print-layer','1');sample(later,'next')
  assert not errors,errors
  assert len({s['effectSHA'] for s in report['samples']})>=3
  report['passed']=True;browser.close()
finally:
 (a.out/'results.json').write_text(json.dumps(report,indent=2)+'\n');server.shutdown();server.server_close()
