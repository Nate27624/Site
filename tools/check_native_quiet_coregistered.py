"""Exact native co-registered room groups: device-scale stills and mailbox."""
import argparse,json,math
from pathlib import Path
from playwright.sync_api import sync_playwright,expect
from check_native_bistro_fidelity import GATE,capture,diff,QUERY
from renderer_acceptance import artifact,server_for
p=argparse.ArgumentParser(description=__doc__);p.add_argument('--root',type=Path,required=True);p.add_argument('--out',type=Path,required=True);a=p.parse_args()
a.out.mkdir(parents=True,exist_ok=True);server=server_for(a.root.resolve())
out={'artifact':artifact(a.root),'physicalDeviceVerified':False,'samples':[]}
STATE="""()=>{const s=document.querySelector('#layered-stage');const ids=['mail-post','mail-garden','mailbox','mail-door','mail-flag','mail-letter','lounge-media-bay','lounge-wii-console','lounge-snes-console','crystal-cabinet','cabinet-drawer-0','cabinet-drawer-1','garden-table','tea-light'];return {mode:s.dataset.sceneV2,groups:s.nativeCoregisteredStats?.(),sources:ids.map(id=>{const e=document.getElementById('layered-'+id);return {id,rect:e.getBoundingClientRect().toJSON(),visibility:getComputedStyle(e).visibility,hidden:e.hidden}}),surfaces:[...s.querySelectorAll(':scope > [data-native-coregistered]')].map(e=>({id:e.dataset.nativeCoregistered,rect:e.getBoundingClientRect().toJSON()}))}}"""
def ready(page):
 page.goto(f'http://127.0.0.1:{server.server_port}/?{QUERY}&measure=native-coreg',wait_until='domcontentloaded',timeout=120000)
 page.wait_for_function("document.querySelector('#layered-stage')?.nativeCoregisteredStats?.().find(g=>g.id==='mail-post')?.members===6&&document.querySelector('#arched-kitchen')?.bistroCompositeStats?.().members===20",timeout=90000)
try:
 with sync_playwright() as pw:
  browser=pw.chromium.launch(channel='chrome')
  for name,w,h,dpr in [('windows',1536,791,2.5),('compact',1280,720,2)]:
   page=browser.new_page(viewport={'width':w,'height':h},device_scale_factor=dpr);page.add_init_script(GATE);errors=[];page.on('pageerror',lambda e:errors.append(str(e)))
   try:
    ready(page);page.evaluate("document.getAnimations().forEach(a=>a.pause())");page.wait_for_timeout(100)
    page.evaluate("new Promise(resolve=>requestAnimationFrame(()=>requestAnimationFrame(()=>{window.freezeAuthoredFrame=true;resolve()})))")
    before=page.evaluate(STATE);assert before['mode']=='native-fallback' and [g['members'] for g in before['groups']]==[6,3,3],before
    assert len([e for e in before['sources'] if e['visibility']=='hidden'])==sum(g['members'] for g in before['groups']),before
    assert all(e['visibility']=='visible' for e in before['sources'] if e['id'] in ('garden-table','tea-light')),before
    x=capture(page,a.out,name+'-groups')
    page.evaluate("document.querySelector('#layered-stage').nativeCoregisteredInspectNative()");after=page.evaluate(STATE)
    assert not after['surfaces'] and all(g['members']==0 for g in after['groups']),after
    assert all(e['visibility']=='visible' for e in after['sources']),after
    assert [{k:v for k,v in e.items() if k!='visibility'} for e in before['sources']]==[{k:v for k,v in e.items() if k!='visibility'} for e in after['sources']]
    page.wait_for_timeout(250);y=capture(page,a.out,name+'-native')
    assert abs(x.width-w*dpr)<=1 and abs(x.height-h*dpr)<=1,(x.size,w,h,dpr)
    crops=[]
    for surf in before['surfaces']:
     r=surf['rect'];crop=(max(0,math.floor(r['left']*dpr)),max(0,math.floor(r['top']*dpr)),min(x.width,math.ceil(r['right']*dpr)),min(x.height,math.ceil(r['bottom']*dpr)))
     cx,cy=x.crop(crop),y.crop(crop);cx.save(a.out/(name+'-'+surf['id']+'-group.png'));cy.save(a.out/(name+'-'+surf['id']+'-native.png'));crops.append({'id':surf['id'],'metrics':diff(cx,cy)})
    row={'shape':name,'before':before,'after':after,'full':diff(x,y),'crops':crops,'errors':errors};assert not errors,errors
    out['samples'].append(row);print(name,before['groups'],row['full'],crops,flush=True)
   except Exception:
    print('failure',page.evaluate(STATE),errors,flush=True);raise
   finally:page.close();(a.out/'results.json').write_text(json.dumps(out,indent=2)+'\n')
  page=browser.new_page(viewport={'width':1536,'height':791},device_scale_factor=2.5);errors=[];page.on('pageerror',lambda e:errors.append(str(e)))
  ready(page);stage=page.locator('#layered-stage');rect=stage.bounding_box()
  paints=stage.evaluate("s=>s.nativeCoregisteredStats().find(g=>g.id==='mail-post').paints")
  page.mouse.click(rect['x']+rect['width']*738/1344,rect['y']+rect['height']*663/756)
  expect(page.get_by_role('button',name='Close mailbox')).to_be_visible(timeout=10000)
  page.wait_for_function("n=>document.querySelector('#layered-stage').nativeCoregisteredStats().find(g=>g.id==='mail-post').paints>n",arg=paints,timeout=10000)
  page.get_by_role('button',name='Close mailbox').click()
  stage.evaluate("s=>s.classList.add('layout-editing')")
  page.wait_for_function("document.querySelector('#layered-stage').nativeCoregisteredStats().every(g=>g.members===0)",timeout=10000)
  assert all(e['visibility']=='visible' for e in page.evaluate(STATE)['sources'])
  stage.evaluate("s=>s.classList.remove('layout-editing')")
  page.wait_for_function("document.querySelector('#layered-stage').nativeCoregisteredStats().find(g=>g.id==='mail-post').members===6",timeout=10000)
  assert not errors,errors
  out['interactions']={'trustedMailbox':True,'authoredPaintsContinue':True,'editorRestore':True,'editorExit':True,'errors':errors};browser.close()
finally:
 (a.out/'results.json').write_text(json.dumps(out,indent=2)+'\n');server.shutdown();server.server_close()
