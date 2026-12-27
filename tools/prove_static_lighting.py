"""Compare exact existing light artwork at both original pulse extrema and
its fixed midpoint. No animation or interaction other than the two large
opacity-only plates is modified. Retain the original click dim reaction."""
import argparse,json
from io import BytesIO
from pathlib import Path
from PIL import Image
from playwright.sync_api import sync_playwright
from check_native_bistro_fidelity import GATE,diff
from renderer_acceptance import artifact,server_for
p=argparse.ArgumentParser();p.add_argument('--root',type=Path,required=True);p.add_argument('--out',type=Path,required=True);a=p.parse_args();a.out.mkdir(parents=True,exist_ok=True)
server=server_for(a.root.resolve());result={'artifact':artifact(a.root),'physicalDeviceVerified':False,'samples':[]}
query='view=full&render=light&input=frame&kitchenMasonry=baked&batch=scene-v2-sharp-gpu-composite&canvas2d=scene&kitchenComposite=flat&measure=bistro-dirty-static-lighting'
selector='#layered-dome-lights,[data-kitchen-part=lantern-spill]'
try:
 with sync_playwright() as pw:
  browser=pw.chromium.launch(channel='chrome')
  for shape,w,h,dpr in [('windows',1536,791,2.5),('compact',1280,720,2)]:
   page=browser.new_page(viewport={'width':w,'height':h},device_scale_factor=dpr);errors=[];page.on('pageerror',lambda e:errors.append(str(e)));page.add_init_script(GATE)
   try:
    page.goto(f'http://127.0.0.1:{server.server_port}/?{query}',wait_until='domcontentloaded',timeout=120000)
    page.wait_for_function("()=>{const s=document.querySelector('#layered-stage');return s.dataset.sceneV2==='native-fallback'&&s.dataset.kitchenPresentation==='settled'&&document.querySelector('#arched-kitchen')?.bistroCompositeStats?.().members===19}",timeout=90000)
    page.wait_for_timeout(1400)
    lights=page.locator(selector)
    assert lights.count()==2
    authored=lights.evaluate_all("els=>els.map(e=>({opacity:getComputedStyle(e).opacity,animation:getComputedStyle(e).animationName,hash:e.toDataURL(),rect:e.getBoundingClientRect().toJSON()}))")
    assert all(r['opacity']=='.97' or r['opacity']=='0.97' for r in authored) and all(r['animation']=='none' for r in authored),[(r['opacity'],r['animation']) for r in authored]
    page.evaluate("document.getAnimations().forEach(a=>a.pause())")
    page.evaluate("new Promise(resolve=>requestAnimationFrame(()=>requestAnimationFrame(()=>{window.freezeAuthoredFrame=true;resolve()})))")
    def shot(stem):
     return Image.open(BytesIO(page.screenshot(path=str(a.out/f'{shape}-{stem}.png'),scale='device',timeout=60000))).convert('RGB')
    mid=shot('midpoint');reg=page.locator('#layered-stage');x=[]
    for alpha in (.94,1):
     lights.evaluate_all("(els,a)=>els.forEach(e=>e.style.setProperty('opacity',String(a),'important'))",alpha)
     # Inline important intentionally recreates original CSS opacity endpoints;
     # source pixels and every other authored scene pose remain untouched.
     assert all(abs(float(v)-alpha)<.0001 for v in lights.evaluate_all("els=>els.map(e=>getComputedStyle(e).opacity)"))
     frozen=shot(str(alpha));close=[]
     for r in authored:
      b=r['rect'];crop=(max(0,int(b['left']*dpr)),max(0,int(b['top']*dpr)),min(mid.width,int(b['right']*dpr)+1),min(mid.height,int(b['bottom']*dpr)+1))
      close.append(diff(mid.crop(crop),frozen.crop(crop)))
     x.append({'alpha':alpha,'full':diff(mid,frozen),'close':close})
    assert lights.evaluate_all("els=>els.map(e=>e.toDataURL())")==[r['hash'] for r in authored]
    lights.evaluate_all("els=>els.forEach(e=>e.style.removeProperty('opacity'))")
    page.evaluate("window.freezeAuthoredFrame=false;document.getAnimations().forEach(a=>a.play())")
    spill=page.locator('[data-kitchen-part=lantern-spill]');before=spill.evaluate('e=>e.toDataURL()')
    kitchen=page.locator('#arched-kitchen').bounding_box()
    page.mouse.click(kitchen['x']+(467-42)/488*kitchen['width'],kitchen['y']+(259-118)/388*kitchen['height'])
    page.wait_for_function("(before)=>document.querySelector('[data-kitchen-part=lantern-spill]').toDataURL()!==before",arg=before,timeout=10000)
    assert spill.evaluate('e=>getComputedStyle(e).opacity')=='0.97'
    assert not errors,errors
    row={'shape':shape,'differences':x,'originalPixelSourcesUnchanged':True,'trustedDim':True}
    result['samples'].append(row);(a.out/'results.json').write_text(json.dumps(result,indent=2)+'\n');print(shape,x,flush=True)
    assert all(r['full']['mean']<.25 and all(c['mean']<2 and c['fractionAbove10']<.02 for c in r['close']) for r in x),row
   finally:page.close()
  browser.close()
finally:server.shutdown();server.server_close()
