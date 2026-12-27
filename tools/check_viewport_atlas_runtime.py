"""Bake small immutable source bodies into one lossless atlas, compose each
coherent band once at actual viewport registration, never paint static art
again for movement or click poses. Compare native vs three exact geometry
policies; one policy must pass every shape/pose, without relaxing fidelity.
"""
import argparse,base64,hashlib,json,math
from pathlib import Path
from io import BytesIO
from PIL import Image
from playwright.sync_api import sync_playwright
from check_native_bistro_fidelity import GATE,QUERY,diff
from renderer_acceptance import artifact,server_for
p=argparse.ArgumentParser();p.add_argument('--root',type=Path,required=True);p.add_argument('--out',type=Path,required=True);a=p.parse_args();a.out.mkdir(parents=True,exist_ok=True)
info=artifact(a.root)
server=server_for(a.root.resolve());out={'artifact':info,'physicalDeviceVerified':False,'samples':[],'manifests':{}}

rooms={
 'library':dict(ids=['library-arch','library-recess','library-ivy','library-vine','reading-lamp','observatory-library','library-east','lectern','open-journal'],split=['library-arch','reading-lamp','observatory-library','library-east','open-journal'],fixed=['library-recess','lectern'],poses=['idle','hover','observatory-library','open-journal']),
 'greenhouse':dict(ids=['garden-glass','garden-lamps','tomato-bed','herb-bed','garden-carpet','reading-chair','garden-table','tea-light','garden-blooms','garden-vines'],split=['garden-glass','tomato-bed','herb-bed','tea-light','garden-vines'],fixed=['garden-carpet','garden-table'],poses=['idle','garden-glass','garden-vines','tea-light'])
}
def raw(s):return base64.b64decode(s.split(',')[1])
def hashes(d):return {k:hashlib.sha256(raw(v)).hexdigest() for k,v in d.items()}
def ready(page,room):
 page.on('pageerror',lambda e:print('PAGE ERROR',str(e),flush=True))
 page.on('console',lambda e:print('CONSOLE',e.text,flush=True) if e.type in ('error','warning') else None)
 page.on('requestfailed',lambda r:print('REQUEST FAILED',r.url,r.failure,flush=True))
 page.goto(f'http://127.0.0.1:{server.server_port}/?{QUERY}&surface=offline-static-effects&measure=static-atlas',wait_until='domcontentloaded',timeout=120000)
 try:
  page.wait_for_function("document.querySelector('#layered-stage')?.dataset.scenePainted==='true'&&document.querySelector('#layered-stage')?.dataset.kitchenPresentation==='settled'",timeout=30000)
 except Exception:
  snapshot=page.evaluate("""()=>{const s=document.querySelector('#layered-stage');return {stage:{...s?.dataset},library:s?.libraryStaticEffectsStats?.(),greenhouse:s?.greenhouseStaticEffectsStats?.(),sources:[...s?.querySelectorAll('canvas')||[]].map(c=>({id:c.id,awaiting:c.dataset.awaitingPaint,visibility:c.style.visibility,width:c.width,height:c.height})),kitchen:document.querySelector('#arched-kitchen')?.bistroCompositeStats?.(),gpu:s?.sceneV2Stats?.(),build:document.documentElement.dataset.realmBuild}}""")
  print('STARTUP SNAPSHOT',json.dumps(snapshot),flush=True);raise
 try:
  page.wait_for_function("()=>{const s=document.querySelector('#layered-stage');return s.libraryStaticEffectsStats?.().members===9&&s.greenhouseStaticEffectsStats?.().members===10}",timeout=25000)
 except Exception:
  print('INSTALL SNAPSHOT',page.evaluate("""()=>{const s=document.querySelector('#layered-stage');return {stage:{...s.dataset},stats:s.staticEffectCoordinatorStats?.(),rows:[...s.children].filter(c=>c.id.startsWith('layered-')).map(c=>({id:c.id,style:c.style.cssText,width:c.width,height:c.height,control:!!c.authoredEffectController}))}}"""),flush=True);raise
 page.wait_for_function("ids=>ids.every(id=>typeof document.getElementById('layered-'+id)?.authoredSplitCapture==='function')",arg=rooms[room]['split'],timeout=30000)
def freeze(page):
 page.evaluate("document.getAnimations().forEach(a=>a.pause())")
 page.evaluate("new Promise(resolve=>requestAnimationFrame(()=>requestAnimationFrame(()=>{window.freezeAuthoredFrame=true;resolve()})))")
def resume(page):page.evaluate("window.freezeAuthoredFrame=false;document.getAnimations().forEach(a=>a.play())")
def shot(page):return Image.open(BytesIO(page.screenshot(scale='device',timeout=30000))).convert('RGB')
def act(page,pose):
 if pose=='idle':return
 if pose=='hover':
  r=page.locator('#layered-observatory-library').bounding_box();page.mouse.move(r['x']+r['width']*.45,r['y']+r['height']*.35);page.wait_for_timeout(400);return
 fx,fy={'observatory-library':(.45,.35),'open-journal':(.5,.35),'garden-glass':(.5,.2),'garden-vines':(.55,.65),'tea-light':(.53,.32)}[pose]
 r=page.locator('#layered-'+pose).bounding_box()
 for x,y in [(fx,fy),(.5,.5),(.3,.4),(.7,.4),(.2,.6),(.8,.6),(.5,.8),(.5,.3)]:
  page.mouse.click(r['x']+r['width']*x,r['y']+r['height']*y)
  try:
   page.wait_for_function("id=>{const s=document.getElementById('layered-'+id).authoredSplitCapture();return s.age>=0&&s.age<1.0}",arg=pose,timeout=1200);page.wait_for_timeout(120);return
  except Exception:pass
 raise AssertionError('no trusted click '+pose)

def stats(page,room):
 return page.evaluate("room=>document.querySelector('#layered-stage')[room+'StaticEffectsStats']()",room)
try:
 with sync_playwright() as pw:
  browser=pw.chromium.launch(channel='chrome')
  for shape,w,h,dpr in [('windows',1536,791,2.5),('compact',1280,720,2)]:
   for index in range(4):
    page=browser.new_page(viewport={'width':w,'height':h},device_scale_factor=dpr);page.add_init_script(GATE);errors=[];page.on('pageerror',lambda e:errors.append(str(e)))
    try:
     ready(page,'library')
     for room,config in rooms.items():
      pose=config['poses'][index];act(page,pose)
      page.wait_for_function("room=>document.querySelector('#layered-stage')[room+'StaticEffectsStats']().members>0",arg=room,timeout=20000)
     freeze(page)
     before=page.evaluate("()=>document.querySelector('#layered-stage').staticEffectCoordinatorStats()")
     assert before['sourceOwners']==19 and before['frameSubscribers']==before['paintSubscribers']==1,before
     assert all(r['atlas'] and r['staticImageInstalls']==1 for r in before['regions']),before
     x=shot(page)
     for room in rooms:
      st=stats(page,room);l,t,r,b=st['bounds'];crop=(max(0,math.floor(l*dpr)),max(0,math.floor(t*dpr)),min(x.width,math.ceil(r*dpr)),min(x.height,math.ceil(b*dpr)))
      page.evaluate("room=>document.querySelector('#layered-stage')[room+'StaticEffectsInspectNative']()",room)
      assert stats(page,room)['members']==0
      page.wait_for_timeout(100);y=shot(page);cx,cy=x.crop(crop),y.crop(crop)
      cx.save(a.out/f'{room}-{shape}-{index}-atlas-close.png');cy.save(a.out/f'{room}-{shape}-{index}-native-close.png')
      row={'room':room,'shape':shape,'pose':rooms[room]['poses'][index],'stats':st,'full':diff(x,y),'close':diff(cx,cy),'errors':errors.copy()}
      row['pass']=not errors and row['close']['mean']<3.5 and row['close']['fractionAbove10']<.15
      print(row,flush=True);out['samples'].append(row)
      # Use the partially restored screenshot as the next region baseline.
      assert row['full']['mean']<.25 and row['pass'],row
      x=y
    finally:
     page.close();(a.out/'results.json').write_text(json.dumps(out,indent=2)+'\n')
   page=browser.new_page(viewport={'width':w,'height':h},device_scale_factor=dpr);page.add_init_script(GATE)
   try:
    ready(page,'library');page.set_viewport_size({'width':w-60,'height':h-20})
    page.wait_for_function("()=>{const s=document.querySelector('#layered-stage');return [s.libraryStaticEffectsStats(),s.greenhouseStaticEffectsStats()].every(x=>x.members>0&&x.staticImageInstalls>=2)}",timeout=30000)
    page.evaluate("()=>document.querySelector('#offline-library-static-base').dispatchEvent(new Event('contextlost'))")
    assert stats(page,'library')['members']==0 and stats(page,'greenhouse')['members']==10
    page.evaluate("()=>document.querySelector('#layered-stage').classList.add('layout-editing')")
    page.wait_for_function("()=>document.querySelector('#layered-stage').greenhouseStaticEffectsStats().members===0",timeout=10000)
    out.setdefault('restoration',[]).append({'shape':shape,'resize':True,'contextLoss':True,'editor':True})
   finally:page.close()
  browser.close()
finally:
 (a.out/'results.json').write_text(json.dumps(out,indent=2)+'\n');server.shutdown();server.server_close()
assert len(out['samples'])==16 and len(out['restoration'])==2
