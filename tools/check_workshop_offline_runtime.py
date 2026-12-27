"""Real hosted Chrome only; verify continuous offline presentation and native restoration."""
import argparse,json,math
from pathlib import Path
from playwright.sync_api import sync_playwright,expect
from check_native_bistro_fidelity import GATE,QUERY,capture,diff
from renderer_acceptance import artifact,server_for
p=argparse.ArgumentParser();p.add_argument('--root',type=Path,required=True);p.add_argument('--out',type=Path,required=True);a=p.parse_args()
a.out.mkdir(parents=True,exist_ok=True)
info=artifact(a.root);assert info['revision']=='99b02842460d',info
server=server_for(a.root.resolve());result={'artifact':info,'physicalDeviceVerified':False,'samples':[],'interactions':None}
ids=json.loads((a.root/'assets/layered/workshop-static/provenance.json').read_text())['sourceGeometry']
ids=[r['id'] for r in ids]
stage='#layered-stage'
active="document.querySelector('#layered-stage').workshopPlaneStats?.().members===17"
def stats(page):
 return page.evaluate("document.querySelector('#layered-stage').workshopPlaneStats()")
def visibility(page):
 return page.evaluate("ids=>ids.map(id=>getComputedStyle(document.getElementById('layered-'+id)).visibility)",ids)
def ready(page):
 page.goto(f'http://127.0.0.1:{server.server_port}/?{QUERY}&surface=offline-workshop',wait_until='domcontentloaded',timeout=120000)
 page.wait_for_function(active,timeout=60000)
 assert visibility(page)==['hidden']*17
def freeze(page):
 page.evaluate("document.getAnimations().forEach(a=>a.pause())")
 page.evaluate("new Promise(resolve=>requestAnimationFrame(()=>requestAnimationFrame(()=>{window.freezeAuthoredFrame=true;resolve()})))")
def still(browser,shape,w,h,dpr):
 page=browser.new_page(viewport={'width':w,'height':h},device_scale_factor=dpr);page.add_init_script(GATE)
 errors=[];page.on('pageerror',lambda e:errors.append(str(e)))
 try:
  ready(page);s=stats(page);page.wait_for_timeout(800);post=stats(page)
  assert post['frames']>s['frames'] and post['dirtyPixels']>s['dirtyPixels'],(s,post)
  assert post['failed'] is None and post['commands']==14 and post['images']==4,post
  freeze(page);rect=page.locator('#offline-workshop-plane').bounding_box();before=stats(page)
  x=capture(page,a.out,f'{shape}-offline')
  page.evaluate("document.querySelector('#layered-stage').workshopPlaneInspectNative()")
  assert visibility(page)==['visible']*17
  page.wait_for_timeout(200);y=capture(page,a.out,f'{shape}-native')
  crop=(max(0,math.floor(rect['x']*dpr)),max(0,math.floor(rect['y']*dpr)),min(x.width,math.ceil((rect['x']+rect['width'])*dpr)),min(x.height,math.ceil((rect['y']+rect['height'])*dpr)))
  cx,cy=x.crop(crop),y.crop(crop);cx.save(a.out/f'{shape}-offline-close.png');cy.save(a.out/f'{shape}-native-close.png')
  full,close=diff(x,y),diff(cx,cy)
  report={'shape':shape,'viewport':[w,h,dpr],'before':before,'after':stats(page),'full':full,'close':close,'crop':crop,'errors':errors}
  print(report,flush=True);result['samples'].append(report)
  assert not errors and full['mean']<.16 and close['mean']<2.0 and close['fractionAbove10']<.07,report
 except Exception:
  try: print('still failure',shape, page.evaluate("()=>({stage:{...document.querySelector('#layered-stage').dataset},stats:document.querySelector('#layered-stage').workshopPlaneStats?.()})"),errors,flush=True)
  except Exception: pass
  raise
 finally:page.close()
def interactions(browser):
 page=browser.new_page(viewport={'width':1536,'height':791},device_scale_factor=2.5)
 errors=[];page.on('pageerror',lambda e:errors.append(str(e)))
 try:
  ready(page)
  gear=page.locator('#layered-lab-gear');b=gear.bounding_box()
  # Compare the real displayed gear area, not merely the source animation counter.
  old=gear.evaluate('c=>c.toDataURL()');pre=stats(page)
  page.mouse.click(b['x']+b['width']*.5,b['y']+b['height']*.53)
  page.wait_for_function("old=>document.getElementById('layered-lab-gear').toDataURL()!==old",arg=old,timeout=10000)
  page.wait_for_function(f"document.querySelector('#layered-stage').workshopPlaneStats().frames>{pre['frames']}",timeout=10000)
  assert stats(page)['members']==17 and not errors
  page.wait_for_timeout(400);capture(page,a.out,'trusted-gear')
  # Real browser user input, then editor transition; original geometry remains available.
  page.locator(stage).evaluate("s=>s.classList.add('layout-editing')")
  expect(page.locator('#offline-workshop-plane')).to_have_count(0,timeout=10000)
  assert visibility(page)==['visible']*17
  page.locator(stage).evaluate("s=>s.classList.remove('layout-editing')")
  page.wait_for_function(active,timeout=30000)
  # Simulate the viewport and physical scale change caused by zoom/resizing.
  cdp=page.context.new_cdp_session(page)
  cdp.send('Emulation.setDeviceMetricsOverride',{'width':1396,'height':719,'deviceScaleFactor':2.75,'mobile':False})
  page.wait_for_function("devicePixelRatio===2.75&&innerWidth===1396",timeout=10000)
  page.wait_for_function("document.querySelector('#layered-stage').workshopPlaneStats().installs>=3&&"+active,timeout=35000)
  assert visibility(page)==['hidden']*17
  capture(page,a.out,'resized')
  # Context loss must restore the normal presentation without hiding source hits.
  page.locator('#offline-workshop-plane').evaluate("c=>c.dispatchEvent(new Event('contextlost'))")
  expect(page.locator('#offline-workshop-plane')).to_have_count(0,timeout=10000)
  assert visibility(page)==['visible']*17 and stats(page)['failed']=='contextlost' and not errors
  result['interactions']={'gearClick':True,'editorRestore':True,'scaleViewportRestore':True,'contextLossRestore':True,'stats':stats(page),'errors':errors}
  print(result['interactions'],flush=True)
 finally:page.close()
try:
 with sync_playwright() as pw:
  browser=pw.chromium.launch(channel='chrome')
  for shape,w,h,dpr in [('windows',1536,791,2.5),('compact',1280,720,2)]:
   still(browser,shape,w,h,dpr)
  interactions(browser);browser.close()
finally:
 (a.out/'results.json').write_text(json.dumps(result,indent=2)+'\n');server.shutdown();server.server_close()
