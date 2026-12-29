"""Existing native bistro plane, retained dirty repaint plus independent lamp.
No added backing store, same-pose partial/full backing equality and compared
actual CSS-composited lamp to original flat presentation, then normal pacing.
"""
import argparse,json,math
from pathlib import Path
from PIL import Image,ImageChops,ImageStat
from playwright.sync_api import sync_playwright,expect
from renderer_acceptance import artifact,server_for,travel
from renderer_acceptance_metrics import percentile
from native_device_gate import QUERY,READY
from check_native_bistro_fidelity import GATE,diff
ap=argparse.ArgumentParser();ap.add_argument('--root',type=Path,required=True);ap.add_argument('--out',type=Path,required=True);args=ap.parse_args()
args.out.mkdir(parents=True,exist_ok=True)
art=artifact(args.root);server=server_for(args.root.resolve());rows=[]
S="document.querySelector('#arched-kitchen').bistroCompositeStats()"
try:
 with sync_playwright() as p:
  b=p.chromium.launch(channel='chrome')
  for shape,w,h,dpr in [('high',1536,791,2.5),('compact',1280,720,2)]:
   for mode in (['atlas-view','bistro-damage','bistro-damage','atlas-view'] if shape=='high' else ['bistro-damage','atlas-view','atlas-view','bistro-damage']):
    candidate=mode=='bistro-damage';page=b.new_page(viewport={'width':w,'height':h},device_scale_factor=dpr)
    errors=[];page.on('pageerror',lambda e:errors.append(str(e)));page.on('requestfailed',lambda r:errors.append(str(r.failure)+' '+r.url))
    page.add_init_script(GATE)
    page.add_init_script("""(()=>{window.intervals=[];let prior=performance.now();function tick(t){intervals.push(t-prior);prior=t;requestAnimationFrame(tick)}requestAnimationFrame(tick)})()""")
    stem=f'{shape}-{mode}-{len(rows)}'
    try:
     page.goto(f'http://127.0.0.1:{server.server_port}/?'+QUERY.replace('atlas-view',mode),wait_until='domcontentloaded')
     page.wait_for_function(READY,timeout=90000)
     page.wait_for_function(S+'.members===20',timeout=90000)
     before=page.evaluate(S);assert before['splitSpill']==candidate,before
     rect=page.locator('#layered-stage').bounding_box()
     page.mouse.move(rect['x']+.48*rect['width'],rect['y']+.63*rect['height'])
     page.wait_for_timeout(700);page.evaluate('intervals=[]');page.wait_for_timeout(4000)
     idle=page.evaluate('intervals.slice()');page.evaluate('intervals=[]')
     sent=travel(page,rect,[(.09,.52),(.48,.59),(.42,.78),(.66,.52),(.82,.64),(.78,.25),(.54,.31),(.21,.51)]*2,6)
     move=page.evaluate('intervals.slice()');after=page.evaluate(S)
     assert sent>60 and after['paints']>before['paints'],(sent,before,after)
     # Real click pan / stool and release before taking exact frozen artwork comparison.
     k=page.locator('#arched-kitchen')
     r=k.locator('[data-kitchen-part=hanging-pan-0]').bounding_box()
     page.mouse.click(r['x']+r['width']*.5,r['y']+r['height']*.67)
     page.wait_for_function("Math.abs(parseFloat(document.querySelector('[data-kitchen-part=hanging-pan-0]').style.rotate))>2",timeout=10000)
     anchor=page.locator('#layered-stage').evaluate('s=>s.kitchenStoolSeat(0)')
     page.mouse.click(rect['x']+rect['width']*anchor['x']/1344,rect['y']+rect['height']*anchor['y']/756)
     expect(page.locator('#layered-player')).to_have_attribute('data-seat','seated',timeout=15000)
     page.wait_for_function("Number(document.querySelector('[data-kitchen-part=cherry-stool-0]').dataset.compression)>.5",timeout=10000)
     page.mouse.move(w*.76,h*.72)
     expect(page.locator('#layered-player')).not_to_have_attribute('data-seat','seated',timeout=15000)
     row={'shape':shape,'mode':mode,'sent':sent,'before':before,'after':after,'idleFPS':1000*len(idle)/sum(idle),'moveFPS':1000*len(move)/sum(move),'moveP95':percentile(move,.95)}
     # Freeze the same normal-motion pose only for visual proof.
     page.evaluate("document.getAnimations().forEach(a=>a.pause())")
     page.wait_for_timeout(100);page.evaluate("new Promise(resolve=>requestAnimationFrame(()=>requestAnimationFrame(()=>{window.freezeAuthoredFrame=true;resolve()})))")
     if candidate:
      proof=k.evaluate('k=>k.bistroDamagePixelProof()');row['backingProof']=proof
      assert proof['changed']==0,proof
      box=k.locator('[data-bistro-composite]').bounding_box()
      shot1=args.out/f'{stem}-split.png';shot2=args.out/f'{stem}-flat.png'
      page.screenshot(path=str(shot1),scale='device')
      k.evaluate('k=>k.bistroDamageFlatProof()')
      page.wait_for_timeout(150);page.screenshot(path=str(shot2),scale='device')
      a=Image.open(shot1).convert('RGB');c=Image.open(shot2).convert('RGB')
      crop=(max(0,math.floor(box['x']*dpr)),max(0,math.floor(box['y']*dpr)),min(a.width,math.ceil((box['x']+box['width'])*dpr)),min(a.height,math.ceil((box['y']+box['height'])*dpr)))
      row['splitFull']=diff(a,c);row['splitClose']=diff(a.crop(crop),c.crop(crop))
     page.locator('#layered-stage').evaluate("s=>s.classList.add('layout-editing')")
     expect(k.locator('[data-bistro-composite]')).to_have_count(0,timeout=10000)
     assert k.evaluate("k=>[...k.querySelectorAll('canvas[data-kitchen-part]')].every(c=>getComputedStyle(c).visibility==='visible')")
     assert not errors,errors
     rows.append(row);print(json.dumps(row),flush=True)
     if candidate:
      assert row['splitFull']['mean']<.25 and row['splitFull']['fractionAbove10']<.005 and row['splitClose']['mean']<3.5 and row['splitClose']['fractionAbove10']<.15,row
    finally:
     (args.out/'result.json').write_text(json.dumps({'artifact':art,'rows':rows,'physicalDeviceVerified':False},indent=2));page.close()
  b.close()
finally:server.shutdown();server.server_close()
assert len(rows)==8
