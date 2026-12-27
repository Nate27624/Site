"""Direct native effects above immutable room bases, two independent painter intervals."""
import argparse,json,math,base64
from pathlib import Path
from playwright.sync_api import sync_playwright,expect
from check_native_bistro_fidelity import GATE,QUERY,capture,diff
from renderer_acceptance import artifact,server_for
p=argparse.ArgumentParser();p.add_argument('--root',type=Path,required=True);p.add_argument('--out',type=Path,required=True);a=p.parse_args();a.out.mkdir(parents=True,exist_ok=True)
info=artifact(a.root);assert info['revision']=='a7cc01bceae2',info
server=server_for(a.root.resolve());result={'artifact':info,'physicalDeviceVerified':False,'samples':[],'interactions':None,'fullRedrawProofs':[]}
stage='#layered-stage';names=['workshop','study']
ids={name:[r['id'] for r in json.loads((a.root/f'assets/layered/{name}-static-effects/provenance.json').read_text())['sourceGeometry']] for name in names}
active="(()=>{const s=document.querySelector('#layered-stage')?.staticEffectCoordinatorStats?.();return s?.sourceOwners===26&&s.regions[0].members===17&&s.regions[1].members===9})()"
def stats(page):
 return page.evaluate("document.querySelector('#layered-stage').staticEffectCoordinatorStats()")
def region(page,name):
 return next(r for r in stats(page)['regions'] if r['id']==name)
def visible(page,name):
 return page.evaluate("ids=>ids.every(id=>{const e=document.getElementById('layered-'+id),c=getComputedStyle(e);return c.visibility==='visible'&&c.opacity==='1'&&!e.hidden})",ids[name])
def presented(page,name):
 return page.evaluate("ids=>ids.filter(id=>{const e=document.getElementById('layered-'+id),c=getComputedStyle(e);return c.visibility==='hidden'||c.opacity==='0'}).length",ids[name])==({'workshop':7,'study':1}[name])
def ready(page):
 page.goto(f'http://127.0.0.1:{server.server_port}/?{QUERY}&surface=offline-static-effects&measure=static-direct',wait_until='domcontentloaded',timeout=120000)
 page.wait_for_function(active,timeout=90000)
 s=stats(page);assert s['paintSubscribers']==s['frameSubscribers']==1
 assert [r['controllers'] for r in s['regions']]==[8,5]
 assert [r['commands'] for r in s['regions']]==[10,8]
 assert [r['assets'] for r in s['regions']]==[17,8]
 assert all(presented(page,n) for n in names);assert [r['presentedSurfaces'] for r in stats(page)['regions']]==[11,9]
def freeze(page):
 page.evaluate("document.getAnimations().forEach(a=>a.pause())")
 page.evaluate("new Promise(resolve=>requestAnimationFrame(()=>requestAnimationFrame(()=>{window.freezeAuthoredFrame=true;resolve()})))")
def resume(page):
 page.evaluate("window.freezeAuthoredFrame=false;document.getAnimations().forEach(a=>a.play())")
def direct_proof(page,label):
 for name in names:
  assert page.locator('#offline-'+name+'-static-base').count()==1
  assert page.locator('#offline-'+name+'-moving-effects').count()==0
  assert region(page,name)['direct']
 result['fullRedrawProofs'].append({'label':label,'direct':True})
def still(browser,shape,w,h,dpr):
 page=browser.new_page(viewport={'width':w,'height':h},device_scale_factor=dpr);page.add_init_script(GATE)
 errors=[];page.on('pageerror',lambda e:errors.append(str(e)))
 try:
  ready(page);first=stats(page);page.wait_for_timeout(1000);before=stats(page)
  assert all(b['frames']>a['frames'] and b['staticImageInstalls']==1 and not b['failed'] for a,b in zip(first['regions'],before['regions']))
  freeze(page);direct_proof(page,shape+'-idle')
  rects={name:page.locator('#offline-'+name+'-static-base').bounding_box() for name in names}
  x=capture(page,a.out,f'{shape}-combined')
  page.evaluate("()=>{const s=document.querySelector('#layered-stage');s.workshopStaticEffectsInspectNative();s.studyStaticEffectsInspectNative();}")
  assert all(visible(page,name) for name in names)
  assert all(page.locator('#offline-'+name+'-static-base').count()==0 for name in names)
  page.wait_for_timeout(200);y=capture(page,a.out,f'{shape}-native')
  metrics={}
  for name,r in rects.items():
   crop=(max(0,math.floor(r['x']*dpr)),max(0,math.floor(r['y']*dpr)),min(x.width,math.ceil((r['x']+r['width'])*dpr)),min(x.height,math.ceil((r['y']+r['height'])*dpr)))
   cx,cy=x.crop(crop),y.crop(crop);cx.save(a.out/f'{shape}-{name}-combined-close.png');cy.save(a.out/f'{shape}-{name}-native-close.png')
   metrics[name]=diff(cx,cy)
  full=diff(x,y);row={'shape':shape,'viewport':[w,h,dpr],'before':before,'after':stats(page),'full':full,'close':metrics,'errors':errors}
  result['samples'].append(row);print(row,flush=True)
  assert not errors and full['mean']<.35 and metrics['workshop']['mean']<3.7 and metrics['workshop']['fractionAbove10']<.15 and metrics['study']['mean']<.8 and metrics['study']['fractionAbove10']<.035,row
 except Exception:
  try:print('still failure',shape,page.evaluate("()=>({stage:{...document.querySelector('#layered-stage').dataset},stats:document.querySelector('#layered-stage').staticEffectCoordinatorStats?.()})"),errors,flush=True)
  except Exception:pass
  raise
 finally:page.close()
def interactions(browser):
 page=browser.new_page(viewport={'width':1536,'height':791},device_scale_factor=2.5);page.add_init_script(GATE)
 errors=[];page.on('pageerror',lambda e:errors.append(str(e)))
 try:
  ready(page)
  for id in ['lab-ivy','cabinet-drawer-0','cabinet-drawer-1']:
   assert page.locator('#layered-'+id).evaluate("c=>typeof c.restoreStaticEffectSource==='function'")
  for id,fx,fy in [('lab-gear',.5,.53),('lab-bench',.64,.75),('desk-lamp',.5,.5),('desk-mug',.5,.85)]:
   source=page.locator('#layered-'+id);r=source.bounding_box();old=source.evaluate('c=>c.toDataURL()')
   page.mouse.click(r['x']+r['width']*fx,r['y']+r['height']*fy)
   if id.startswith('desk-'):page.wait_for_function("id=>{const s=document.getElementById('layered-'+id).authoredSplitCapture();return s.age>=0&&s.age<1.0}",arg=id,timeout=10000)
   else:page.wait_for_function("args=>document.getElementById('layered-'+args.id).toDataURL()!==args.old",arg={'id':id,'old':old},timeout=10000)
   page.wait_for_timeout(120);freeze(page);direct_proof(page,id);capture(page,a.out,f'trusted-{id}');resume(page)
   assert all(r['staticImageInstalls']==1 for r in stats(page)['regions'])
  printer=page.get_by_role('button',name='3D printer status:',exact=False)
  assert printer.count()==1 and printer.evaluate("e=>e.tabIndex===0&&getComputedStyle(e).visibility==='visible'&&getComputedStyle(e).opacity==='1'")
  # Focus suspends only the affected workshop interval, not the study.
  printer.focus();expect(page.locator('#offline-workshop-static-base')).to_have_count(0,timeout=10000)
  assert visible(page,'workshop') and region(page,'study')['members']==9 and region(page,'study')['staticImageInstalls']==1
  page.keyboard.press('Enter');expect(page.locator('#printer-status')).to_be_visible(timeout=10000)
  page.keyboard.press('Escape');expect(page.locator('#printer-status')).to_be_hidden(timeout=10000)
  printer.evaluate('e=>e.blur()');page.wait_for_function(active,timeout=30000)
  # Body-only hit through the lazy alpha surface while both are active.
  r=printer.bounding_box();page.mouse.click(r['x']+r['width']*.5,r['y']+r['height']*.22)
  expect(page.locator('#printer-status')).to_be_visible(timeout=10000)
  page.mouse.click(r['x']+r['width']*.5,r['y']+r['height']*.22)
  expect(page.locator('#printer-status')).to_be_hidden(timeout=10000)
  page.locator(stage).evaluate("s=>s.classList.add('layout-editing')")
  for n in names:expect(page.locator('#offline-'+n+'-static-base')).to_have_count(0,timeout=10000);assert visible(page,n)
  page.locator(stage).evaluate("s=>s.classList.remove('layout-editing')");page.wait_for_function(active,timeout=30000)
  installs={n:region(page,n)['installs'] for n in names};cdp=page.context.new_cdp_session(page)
  cdp.send('Emulation.setDeviceMetricsOverride',{'width':1396,'height':719,'deviceScaleFactor':2.75,'mobile':False})
  page.wait_for_function("devicePixelRatio===2.75&&innerWidth===1396",timeout=10000)
  page.wait_for_function("installs=>{const r=document.querySelector('#layered-stage').staticEffectCoordinatorStats().regions;return r.every(x=>x.members>0&&x.installs>installs[x.id])}",arg=installs,timeout=35000)
  assert all(presented(page,n) for n in names);assert [r['presentedSurfaces'] for r in stats(page)['regions']]==[11,9]
  capture(page,a.out,'resized')
  # Failure in one region restores only its presentation.
  page.locator('#layered-lab-ivy').evaluate("c=>c.dispatchEvent(new Event('contextlost'))")
  expect(page.locator('#offline-workshop-static-base')).to_have_count(0,timeout=10000)
  assert visible(page,'workshop') and region(page,'study')['members']==9
  page.locator('#layered-cabinet-drawer-0').evaluate("c=>c.dispatchEvent(new Event('contextlost'))")
  expect(page.locator('#offline-study-static-base')).to_have_count(0,timeout=10000)
  assert visible(page,'study') and not errors
  result['interactions']={'gearClick':True,'benchBodyHit':True,'studyLampClick':True,'deskMugClick':True,'printerKeyboard':True,'printerHousingClick':True,'isolatedRestore':True,'editorRestore':True,'resize':True,'contextRecoveryBoth':True,'stats':stats(page),'errors':errors}
  print(result['interactions'],flush=True)
 except Exception:
  try:print('interaction failure',stats(page),errors,flush=True)
  except Exception:pass
  raise
 finally:page.close()
try:
 with sync_playwright() as pw:
  browser=pw.chromium.launch(channel='chrome')
  for shape,w,h,dpr in [('windows',1536,791,2.5),('compact',1280,720,2)]:still(browser,shape,w,h,dpr)
  interactions(browser);browser.close()
finally:
 (a.out/'results.json').write_text(json.dumps(result,indent=2)+'\n');server.shutdown();server.server_close()
