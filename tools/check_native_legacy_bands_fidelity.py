"""Verify exact native legacy bands: matched pose, editor and dynamic dish."""
import argparse,json,math
from pathlib import Path
from playwright.sync_api import sync_playwright
from check_native_bistro_fidelity import GATE,capture,diff,QUERY
from renderer_acceptance import artifact,server_for

p=argparse.ArgumentParser(description=__doc__);p.add_argument('--root',type=Path,required=True);p.add_argument('--out',type=Path,required=True);a=p.parse_args()
a.out.mkdir(parents=True,exist_ok=True);server=server_for(a.root.resolve())
out={'artifact':artifact(a.root),'physicalDeviceVerified':False,'samples':[]}
STATE="""()=>{const s=document.querySelector('#layered-stage'),r=document.querySelector('#kitchen-sprites');return {mode:s.dataset.sceneV2,legacy:r.legacyKitchenBandStats(),bistro:document.querySelector('#arched-kitchen').bistroCompositeStats(),images:[...r.querySelectorAll(':scope > img[data-kitchen-part]')].map(e=>({id:e.dataset.kitchenPart,rect:e.getBoundingClientRect().toJSON(),visibility:getComputedStyle(e).visibility,hidden:e.hidden})),surfaces:[...r.querySelectorAll('[data-legacy-kitchen-band]')].map(e=>e.getBoundingClientRect().toJSON())}}"""
def ready(page):
 page.goto(f'http://127.0.0.1:{server.server_port}/?{QUERY}&measure=legacy-bands',wait_until='domcontentloaded',timeout=120000)
 page.wait_for_function("document.querySelector('#kitchen-sprites')?.legacyKitchenBandStats?.().bands>=4&&document.querySelector('#arched-kitchen')?.bistroCompositeStats?.().members===20",timeout=120000)
try:
 with sync_playwright() as pw:
  browser=pw.chromium.launch(channel='chrome')
  for name,w,h,dpr in [('windows',1536,791,2.5),('compact',1280,720,2)]:
   page=browser.new_page(viewport={'width':w,'height':h},device_scale_factor=dpr);page.add_init_script(GATE)
   errors=[];page.on('pageerror',lambda e:errors.append(str(e)))
   try:
    ready(page);page.evaluate("document.getAnimations().forEach(a=>a.pause())");page.wait_for_timeout(100)
    page.evaluate("new Promise(resolve=>requestAnimationFrame(()=>requestAnimationFrame(()=>{window.freezeAuthoredFrame=true;resolve()})))")
    before=page.evaluate(STATE);assert before['mode']=='native-fallback' and before['legacy']['members']>=12 and before['bistro']['members']==20,before
    assert len([e for e in before['images'] if e['visibility']=='hidden'])==before['legacy']['members'],before
    x=capture(page,a.out,name+'-bands')
    page.evaluate("document.querySelector('#kitchen-sprites').legacyKitchenBandInspectNative()");after=page.evaluate(STATE)
    assert after['legacy']['members']==0 and not after['surfaces'] and after['bistro']['members']==20,after
    assert all(e['visibility']=='visible' for e in after['images']),after
    assert [{k:v for k,v in e.items() if k!='visibility'} for e in before['images']]==[{k:v for k,v in e.items() if k!='visibility'} for e in after['images']]
    page.wait_for_timeout(250);y=capture(page,a.out,name+'-native')
    assert abs(x.width-w*dpr)<=1 and abs(x.height-h*dpr)<=1,(x.size,w,h,dpr)
    rr=before['surfaces'];crop=(max(0,math.floor(min(r['left'] for r in rr)*dpr)),max(0,math.floor(min(r['top'] for r in rr)*dpr)),min(x.width,math.ceil(max(r['right'] for r in rr)*dpr)),min(x.height,math.ceil(max(r['bottom'] for r in rr)*dpr)))
    cx,cy=x.crop(crop),y.crop(crop);cx.save(a.out/(name+'-bands-close.png'));cy.save(a.out/(name+'-native-close.png'))
    row={'shape':name,'before':before,'after':after,'full':diff(x,y),'close':diff(cx,cy),'errors':errors};assert not errors,errors
    out['samples'].append(row);print(name,row['full'],row['close'],flush=True)
   except Exception:
    print('failure',page.evaluate(STATE),errors,flush=True);raise
   finally:page.close();(a.out/'results.json').write_text(json.dumps(out,indent=2)+'\n')
  page=browser.new_page(viewport={'width':1536,'height':791},device_scale_factor=2.5);errors=[];page.on('pageerror',lambda e:errors.append(str(e)))
  ready(page)
  dish=page.locator('#kitchen-sprites > [data-kitchen-part=satellite-dish]');r=dish.bounding_box()
  page.mouse.click(r['x']+r['width']*.5,r['y']+r['height']*.5)
  page.wait_for_function("parseFloat(document.querySelector('#kitchen-sprites > [data-kitchen-part=satellite-dish]').style.opacity)<.5",timeout=10000)
  assert page.evaluate(STATE)['legacy']['bands']>=4
  page.wait_for_function("!document.querySelector('#kitchen-sprites > [data-kitchen-part=satellite-dish]').style.opacity||parseFloat(document.querySelector('#kitchen-sprites > [data-kitchen-part=satellite-dish]').style.opacity)===1",timeout=10000)
  page.evaluate("document.querySelector('#layered-stage').classList.add('layout-editing')")
  page.wait_for_function("document.querySelector('#kitchen-sprites').legacyKitchenBandStats().members===0",timeout=10000)
  assert all(e['visibility']=='visible' for e in page.evaluate(STATE)['images'])
  page.evaluate("document.querySelector('#layered-stage').classList.remove('layout-editing')")
  page.wait_for_function("document.querySelector('#kitchen-sprites').legacyKitchenBandStats().bands>=4",timeout=10000)
  assert not errors,errors
  out['interactions']={'trustedDish':True,'editorRestore':True,'editorExit':True,'errors':errors};browser.close()
finally:
 (a.out/'results.json').write_text(json.dumps(out,indent=2)+'\n');server.shutdown();server.server_close()
