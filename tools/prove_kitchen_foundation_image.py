"""Export the actual authored kitchen floor patch as immutable offline art.
Use real browser-rendered canvas pixels, never reconstruct or restyle them.
Prove source invariance across viewport geometry, movement and kitchen use.
"""
import argparse,base64,hashlib,json
from pathlib import Path
from io import BytesIO
from PIL import Image
from playwright.sync_api import sync_playwright
from renderer_acceptance import artifact,server_for

p=argparse.ArgumentParser();p.add_argument('--root',type=Path,required=True);p.add_argument('--out',type=Path,required=True);a=p.parse_args()
a.out.mkdir(parents=True,exist_ok=True);info=artifact(a.root);assert info['revision']=='4f5aa7640429',info
server=server_for(a.root.resolve());rows=[];digest=None;pixels=None
query='view=full&render=light&input=frame&kitchenMasonry=baked&batch=scene-v2-sharp-gpu-composite&canvas2d=scene&kitchenComposite=flat'
def capture(page,shape,pose):
    data=page.evaluate("""()=>{const c=document.querySelector('#layered-kitchen-foundation'),h=document.querySelector('#layered-house');const s=getComputedStyle(c);return {png:c.toDataURL('image/png'),shape:[c.width,c.height],house:h.currentSrc,box:[c.style.left,c.style.top,c.style.width,c.style.height],z:s.zIndex,visible:!c.hidden&&s.visibility==='visible'}}""")
    raw=base64.b64decode(data.pop('png').split(',')[1]);pic=Image.open(BytesIO(raw)).convert('RGBA')
    assert pic.size==(375,223) and data['visible'],data
    row={**data,'shapeName':shape,'pose':pose,'sha256':hashlib.sha256(raw).hexdigest(),'pixelSHA':hashlib.sha256(pic.tobytes()).hexdigest(),'alphaBounds':pic.getchannel('A').getbbox()}
    global digest,pixels
    if digest is None:digest=row['sha256'];pixels=pic.tobytes();(a.out/'kitchen-foundation.png').write_bytes(raw);pic.save(a.out/'kitchen-foundation.webp',format='WEBP',lossless=True,exact=True,method=6)
    assert row['sha256']==digest and pic.tobytes()==pixels,row
    rows.append(row)
try:
 with sync_playwright() as pw:
  browser=pw.chromium.launch(channel='chrome')
  for shape,w,h,dpr in [('windows',1536,791,2.5),('compact',1280,720,2)]:
   page=browser.new_page(viewport={'width':w,'height':h},device_scale_factor=dpr);errors=[];page.on('pageerror',lambda e:errors.append(str(e)))
   try:
    page.goto(f'http://127.0.0.1:{server.server_port}/?{query}',wait_until='domcontentloaded',timeout=120000)
    page.wait_for_function("()=>{const s=document.querySelector('#layered-stage');return s.dataset.scenePainted==='true'&&s.dataset.kitchenPresentation==='settled'&&document.querySelector('#layered-kitchen-foundation').hidden===false}",timeout=90000)
    capture(page,shape,'idle')
    stage=page.locator('#layered-stage');rect=stage.bounding_box();point=lambda x,y:(rect['x']+x*rect['width']/1344,rect['y']+y*rect['height']/756)
    for x,y in [(310,400),(760,410),(1090,370),(180,465),(296,574)]:
     page.mouse.move(*point(x,y));page.wait_for_timeout(200)
    capture(page,shape,'moving')
    # Click a real pan and wait for its original transform; no state injection.
    pan=page.locator('[data-kitchen-part=hanging-pan-0]');rr=pan.bounding_box()
    page.mouse.click(rr['x']+rr['width']*.5,rr['y']+rr['height']*.67)
    page.wait_for_function("Math.abs(parseFloat(document.querySelector('[data-kitchen-part=hanging-pan-0]').style.rotate))>2",timeout=10000)
    capture(page,shape,'pan')
    assert not errors,errors
   finally:page.close()
  browser.close()
 # Lossless decode must be byte-exact including transparent RGBA.
 assert Image.open(a.out/'kitchen-foundation.webp').convert('RGBA').tobytes()==pixels
finally:
 result={'artifact':info,'samples':rows,'physicalDeviceVerified':False,'sourceSHA':digest}
 (a.out/'results.json').write_text(json.dumps(result,indent=2)+'\n');server.shutdown();server.server_close()
assert len(rows)==6
