"""All three underlying architecture planes share original 1344x756
authoring geometry. Bake them into one intrinsic-resolution image, not a
4K viewport canvas, and compare exact actual browser poses on both shapes."""
import argparse,base64,hashlib,json
from io import BytesIO
from pathlib import Path
from PIL import Image
from playwright.sync_api import sync_playwright
from check_native_bistro_fidelity import GATE,diff,QUERY
from renderer_acceptance import artifact,server_for
p=argparse.ArgumentParser();p.add_argument('--root',type=Path,required=True);p.add_argument('--out',type=Path,required=True);a=p.parse_args();a.out.mkdir(parents=True,exist_ok=True)
info=artifact(a.root);assert info['revision']=='4f5aa7640429',info
server=server_for(a.root.resolve());samples=[];bodyHashes=None;media=None
CAPTURE="""()=>{const s=document.querySelector('#layered-stage'),house=document.querySelector('#layered-house'),deck=document.querySelector('#layered-deck-underside'),bay=document.querySelector('#layered-kitchen-foundation');const c=document.createElement('canvas');c.width=1344;c.height=797;const g=c.getContext('2d');g.drawImage(deck,605,751,377,46);g.drawImage(house,0,0,1344,756);g.drawImage(bay,54,294,375,223);return {png:c.toDataURL('image/png'),deck:deck.toDataURL('image/png'),bay:bay.toDataURL('image/png'),house:house.currentSrc,box:[...['left','top','width','height'].map(k=>house.style[k])],stage:s.getBoundingClientRect().toJSON()}}"""
INSTALL="""async url=>{const stage=document.querySelector('#layered-stage'),house=document.querySelector('#layered-house'),deck=document.querySelector('#layered-deck-underside'),bay=document.querySelector('#layered-kitchen-foundation');const members=[deck,house,bay];const image=new Image();image.src=url;await image.decode();image.id='canonical-foundation-proof';image.setAttribute('aria-hidden','true');Object.assign(image.style,{position:'absolute',left:'0%',top:'0%',width:'100%',height:797/756*100+'%',objectFit:'fill',pointerEvents:'none',zIndex:getComputedStyle(house).zIndex});bay.after(image);const previous=members.map(x=>x.style.visibility);for(const x of members)x.style.visibility='hidden';window.restoreCanonicalFoundation=()=>{image.remove();members.forEach((x,i)=>x.style.visibility=previous[i])};return image.getBoundingClientRect().toJSON()}"""
def raw(s):return base64.b64decode(s.split(',')[1])
try:
 with sync_playwright() as pw:
  browser=pw.chromium.launch(channel='chrome')
  for shape,w,h,dpr in [('windows',1536,791,2.5),('compact',1280,720,2),('narrow',1396,719,2.75)]:
   page=browser.new_page(viewport={'width':w,'height':h},device_scale_factor=dpr);page.add_init_script(GATE);errors=[];page.on('pageerror',lambda e:errors.append(str(e)))
   try:
    page.goto(f'http://127.0.0.1:{server.server_port}/?{QUERY}',wait_until='domcontentloaded',timeout=120000)
    page.wait_for_function("()=>{const s=document.querySelector('#layered-stage');return s.dataset.scenePainted==='true'&&s.dataset.kitchenPresentation==='settled'}",timeout=90000)
    stage=page.locator('#layered-stage');r=stage.bounding_box()
    for pose in ('idle','movement','pond-feed'):
     if pose=='movement':
      for x,y in [(620,420),(240,340),(1090,370),(600,570)]:page.mouse.move(r['x']+x*r['width']/1344,r['y']+y*r['height']/756);page.wait_for_timeout(100)
     if pose=='pond-feed':page.mouse.click(r['x']+298*r['width']/1344,r['y']+574*r['height']/756);page.wait_for_timeout(200)
     page.evaluate("document.getAnimations().forEach(a=>a.pause())")
     page.evaluate("new Promise(resolve=>requestAnimationFrame(()=>requestAnimationFrame(()=>{window.freezeAuthoredFrame=true;resolve()})))")
     cap=page.evaluate(CAPTURE);h={k:hashlib.sha256(raw(cap[k])).hexdigest() for k in ['png','deck','bay']}
     if bodyHashes is None:
      bodyHashes=h;pic=Image.open(BytesIO(raw(cap['png']))).convert('RGBA');buf=BytesIO();pic.save(buf,format='WEBP',lossless=True,exact=True,method=6);media=buf.getvalue()
      assert Image.open(BytesIO(media)).convert('RGBA').tobytes()==pic.tobytes()
      (a.out/'foundation.webp').write_bytes(media)
     assert h==bodyHashes,(h,bodyHashes)
     shot=lambda:Image.open(BytesIO(page.screenshot(scale='device',timeout=30000))).convert('RGB')
     x=shot();box=page.evaluate(INSTALL,'data:image/webp;base64,'+base64.b64encode(media).decode());page.wait_for_timeout(150);y=shot()
     full=diff(x,y);page.evaluate("restoreCanonicalFoundation()")
     row={'shape':shape,'pose':pose,'full':full,'pass':full['mean']<.25,'box':box,'hashes':h}
     samples.append(row);print(row,flush=True)
     if pose=='idle':
      x.save(a.out/f'{shape}-native.png');y.save(a.out/f'{shape}-baked.png')
     page.evaluate("window.freezeAuthoredFrame=false;document.getAnimations().forEach(a=>a.play())")
    assert not errors,errors
   finally:page.close()
  browser.close()
finally:
 result={'artifact':info,'physicalDeviceVerified':False,'samples':samples,'mediaSHA':hashlib.sha256(media).hexdigest() if media else None,'bodyHashes':bodyHashes}
 (a.out/'results.json').write_text(json.dumps(result,indent=2)+'\n');server.shutdown();server.server_close()
assert len(samples)==9 and all(x['pass'] for x in samples),samples
