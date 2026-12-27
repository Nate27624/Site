"""Capture registered immutable source art, not screenshots or generated
lookalikes. Verify real Wii, pond and mailbox interactions preserve every
selected body's exact RGBA pixels across two desktop viewport shapes."""
import argparse,base64,hashlib,json
from pathlib import Path
from io import BytesIO
from PIL import Image
from playwright.sync_api import sync_playwright
from renderer_acceptance import artifact,server_for
p=argparse.ArgumentParser();p.add_argument('--root',type=Path,required=True);p.add_argument('--out',type=Path,required=True);a=p.parse_args();a.out.mkdir(parents=True,exist_ok=True)
info=artifact(a.root);server=server_for(a.root.resolve());result={'artifact':info,'physicalDeviceVerified':False,'samples':[]}
groups={'lounge-cabinet':['lounge-media-bay','lounge-wii-console','lounge-snes-console'],'pond-soil':['pond-bank-weathering','cherry-soil'],'mail-base':['mail-post','mail-garden']}
ids=[id for g in groups.values() for id in g]
query='view=full&render=light&input=frame&kitchenMasonry=baked&batch=scene-v2-sharp-gpu-composite&canvas2d=scene&kitchenComposite=flat'
def capture(page,save=False):
 rows=page.evaluate("""ids=>ids.map(id=>{const c=document.getElementById('layered-'+id),s=getComputedStyle(c);return {id,box:['left','top','width','height'].map((k,i)=>parseFloat(c.style[k])*(i%2?756:1344)/100),z:Number(s.zIndex),width:c.width,height:c.height,png:c.toDataURL().split(',')[1],visibility:s.visibility,opacity:s.opacity,transform:s.transform}})""",ids)
 out={}
 for r in rows:
  png=base64.b64decode(r.pop('png'));im=Image.open(BytesIO(png)).convert('RGBA');assert [r['width'],r['height']]==list(im.size)
  assert r['visibility']=='visible' and r['opacity']=='1' and r['transform'] in ('none','matrix(1, 0, 0, 1, 0, 0)') and im.getbbox(),r
  r['rgbaSHA256']=hashlib.sha256(im.tobytes()).hexdigest();out[r['id']]=r
  if save:(a.out/f"{r['id']}.png").write_bytes(png)
 return out
try:
 with sync_playwright() as pw:
  b=pw.chromium.launch(channel='chrome')
  baseline=None
  for shape,w,h,dpr in [('windows',1536,791,2.5),('compact',1280,720,2)]:
   page=b.new_page(viewport={'width':w,'height':h},device_scale_factor=dpr);errors=[];page.on('pageerror',lambda e:errors.append(str(e)))
   try:
    page.goto(f'http://127.0.0.1:{server.server_port}/?{query}',wait_until='domcontentloaded',timeout=120000)
    page.wait_for_function("ids=>{const s=document.querySelector('#layered-stage');return s?.dataset.scenePainted==='true'&&s.dataset.sceneV2==='native-fallback'&&ids.every(id=>s.realmVisualReady(id))}",arg=ids,timeout=90000)
    stage=page.locator('#layered-stage');rect=stage.bounding_box();point=lambda x,y:(rect['x']+rect['width']*x/1344,rect['y']+rect['height']*y/756)
    page.wait_for_timeout(2600);first=capture(page,save=baseline is None)
    if baseline is None:baseline=first
    else:assert baseline==first,(shape,baseline,first)
    page.mouse.click(*point(255,463));page.wait_for_function("document.querySelector('#layered-stage').dataset.loungeWii==='playing'",timeout=15000)
    wii=capture(page);assert wii==first
    page.mouse.move(*point(800,570));page.wait_for_function("document.querySelector('#layered-stage').dataset.loungeWii==='idle'",timeout=15000)
    before=stage.evaluate("s=>Number(s.dataset.pondFeeds||0)");page.mouse.click(*point(298,574));page.wait_for_function("n=>Number(document.querySelector('#layered-stage').dataset.pondFeeds||0)===n",arg=before+1)
    pond=capture(page);assert pond==first
    stage.evaluate("s=>s.addEventListener('open-mailbox',()=>window.openedMailbox=true,{once:true})")
    page.mouse.click(*point(733,675));page.wait_for_function("window.openedMailbox===true",timeout=10000)
    page.wait_for_timeout(400);mail=capture(page);assert mail==first
    page.keyboard.press('Escape')
    assert not errors,errors
    result['samples'].append({'shape':shape,'sourceGeometry':list(first.values()),'exactComparisons':len(ids)*3,'trustedWii':True,'trustedPond':True,'trustedMailbox':True})
    (a.out/'results.json').write_text(json.dumps(result,indent=2)+'\n');print(shape,'exact fixed sources',len(ids),'Wii pond mailbox all preserve RGBA',flush=True)
   finally:page.close()
  b.close()
finally:server.shutdown();server.server_close()
assert len(result['samples'])==2
