"""Pinned original study-books source, composition, and hit witnesses. No publication."""
import base64,hashlib,io,json,pathlib,sys
from PIL import Image,ImageChops
from playwright.sync_api import sync_playwright
P=pathlib.Path
sys.path.insert(0,str(P("native/tools").resolve()))
from renderer_acceptance import artifact,server_for
from native_device_gate import QUERY,READY
root=P("native/candidate-site").resolve();assert artifact(root)["revision"]=="66848c480d9c"
out=P("_beam");out.mkdir()
frozen=P("harness/labs/world/art/frozen-c75")
rack=frozen/"house-3.webp"
sha=lambda b:hashlib.sha256(b).hexdigest()
print("canonical",rack.stat().st_size,sha(rack.read_bytes()),flush=True)
m=json.loads((frozen/"world.json").read_text())
assert ["house-3",258,205,1214,855] in m["layers"]
server=server_for(root)
def rawpng(v):return Image.open(io.BytesIO(base64.b64decode(v))).convert("RGBA")
def extent(image):
 boxes=[x.getbbox() for x in image.split()];boxes=[x for x in boxes if x]
 if not boxes:return None
 return [min(x[0] for x in boxes),min(x[1] for x in boxes),max(x[2] for x in boxes),max(x[3] for x in boxes)]
def emit(name,data):
 (out/name).write_bytes(data)
 print("ASSET",name,len(data),sha(data),base64.b64encode(data).decode(),flush=True)
with sync_playwright() as pw:
 b=pw.chromium.launch(channel="chrome")
 p=b.new_page(viewport={"width":1400,"height":862},device_scale_factor=1.5)
 p.add_init_script("""const orig=requestAnimationFrame;window.requestAnimationFrame=f=>orig(t=>{if(!window.stopFrames)f(t)})""")
 p.goto(f"http://127.0.0.1:{server.server_port}/?{QUERY}");p.wait_for_function(READY,timeout=120000);p.wait_for_timeout(1500)
 p.evaluate("""window.stopFrames=true;document.getAnimations().forEach(a=>{a.pause();if(a.animationName==='realm-water-fall')a.currentTime=0})""")
 data=p.evaluate("""()=>{const s=document.querySelector('#layered-stage'),q=s.getBoundingClientRect(),e=document.querySelector('#layered-star-beam'),r=e.getBoundingClientRect(),c=getComputedStyle(e);return {stage:[q.x,q.y,q.width,q.height],box:[r.x-q.x,r.y-q.y,r.width,r.height],size:[e.width,e.height],z:+c.zIndex,opacity:c.opacity,display:c.display,visibility:c.visibility,hidden:e.hidden,source:e.toDataURL('image/png').split(',')[1]};}""")
 original=rawpng(data.pop("source"));print("registration",data,flush=True);original.save(out/"native-idle.png");assert data["z"]==390 and not data["hidden"] and data["visibility"]=="visible"
 p.evaluate("""rows=>{const s=document.querySelector('#layered-stage'),groups=new Map(rows.filter(x=>x.id).map(x=>[x.id,x.capture]));
 for(const e of document.querySelectorAll('body *'))if(!e.contains(s)&&!s.contains(e))e.style.setProperty('display','none','important');
 document.querySelector('#daily-deep-dive')?.remove();
 for(const e of s.children)e.dataset.beamCapture=groups.get(e.id)??'none';}""",m["captureMembers"])
 p.add_style_tag(content="html,body,body *:has(#layered-stage),#layered-stage{background:transparent!important}")
 p.add_style_tag(content='#layered-stage > :not([data-beam-capture="house-3"]){opacity:0!important}')
 p.wait_for_timeout(120)
 before=Image.open(io.BytesIO(p.screenshot(omit_background=True))).convert("RGBA");before.save(out/"native-before.png")
 hide=p.add_style_tag(content="#layered-star-beam{opacity:0!important}");p.wait_for_timeout(120)
 after=Image.open(io.BytesIO(p.screenshot(omit_background=True))).convert("RGBA");after.save(out/"native-clean.png")
 # Beam is first member within house-3 so the clean later members are
 # composited AFTER the restored source, never underneath the source.
 box=extent(ImageChops.difference(before,after));print("difference",box,flush=True)
 # Conservatively bound every authored phase from the literal painter:
 # shaft + top halo + every possible star, plus bottom r27 halo. The
 # native source canvas is clipped at h137; include two device pixels
 # for CSS and GPU filtering. Preserve all unrelated canonical pixels.
 x,y,w,h=data["box"];sx,sy=data["stage"][:2]
 import math
 l,t,r,d=1131,373,1214,573
 region=[l,t,r,d];reg=[l-258,t-205,r-258,d-205]
 canonical=Image.open(rack).convert("RGBA");native=before.crop(tuple(region));clean=after.crop(tuple(region));old=canonical.crop(tuple(reg));patch=old.copy()
 assert canonical.size==(956,650)
 mask=Image.new("L",(r-l,d-t))
 def supported(xx,yy):
  # Map device pixel center to the original local canvas. Two device
  # pixels' margin, conservative authored full-phase support.
  X=(xx+.5)/1.5-(x+sx);Y=(yy+.5)/1.5-(y+sy)
  return (29<=X<=55 and 5<=Y<=112) or (20<=X<=64 and 12<=Y<=112) or ((X-42)**2+(Y-110)**2<=29**2) or ((X-42)**2+(Y-13)**2<=10**2) or ((X-42)**2+(Y-17)**2<=11**2)
 changed=0;outside_current=0;mismatch=0;peak=0
 for yy in range(d-t):
  for xx in range(r-l):
   before_px=native.getpixel((xx,yy));clean_px=clean.getpixel((xx,yy));prior=old.getpixel((xx,yy))
   allow=supported(l+xx,t+yy)
   if before_px!=clean_px:assert allow,("source contribution outside analytic support",xx,yy)
   if not allow:continue
   mask.putpixel((xx,yy),255);patch.putpixel((xx,yy),clean_px);changed+=prior!=clean_px
   delta=max(abs(a-b) for a,b in zip(before_px,prior));mismatch+=delta>0;peak=max(peak,delta)
   outside_current+=prior!=clean_px and before_px==clean_px
 for name,img in (("beam-clean-patch.png",patch),("beam-clean-mask.png",mask),("beam-native-reference.png",native),("beam-native-clean.png",clean),("beam-native-original.png",old)):
  buf=io.BytesIO();img.save(buf,format="PNG");emit(name,buf.getvalue())
 canonical.paste(patch,tuple(reg[:2]));dest=out/"house-3.webp";canonical.save(dest,lossless=True,method=2,exact=True);check=Image.open(dest).convert("RGBA");assert check.tobytes()==canonical.tobytes()
 d=ImageChops.difference(Image.open(rack).convert("RGBA"),check);d.paste((0,0,0,0),tuple(reg));assert not extent(d)
 report={"registration":data,"sourceContribution":box,"fullDeviceSupport":region,"plateRect":reg,"canonicalOriginalMismatchPixels":mismatch,"canonicalOriginalPeak":peak,"changedPixels":changed,"changedOutsideCurrentFrame":outside_current,"maskPixels":sum(x==255 for x in mask.getdata()),"cleanPlateSha256":sha(dest.read_bytes()),"cleanPlateBytes":dest.stat().st_size}
 print("REPORT",json.dumps(report),flush=True)
 # At matched clock measure a real trusted click: same timestamp for both
 # baseline and gesture, original visual clock frozen before click.
 p.close();p=b.new_page(viewport={"width":1400,"height":862},device_scale_factor=1.5)
 p.goto(f"http://127.0.0.1:{server.server_port}/?{QUERY}");p.wait_for_function(READY,timeout=120000)
 e=p.locator("#layered-star-beam");bounds=e.bounding_box();assert bounds
 # alpha center near lower shaft, not the projector in front.
 p.mouse.click(bounds["x"]+.5*bounds["width"],bounds["y"]+.37*bounds["height"])
 p.wait_for_timeout(100)
 original=e.evaluate("e=>e.toDataURL()")
 hit=p.evaluate("document.querySelector('#layered-stage').staticAtlasLastInteraction??null");print("trusted click witness",hit,flush=True);assert hit and hit["id"]=="star-beam",hit
 report["trustedClick"]=hit["id"]
 print("trusted click source SHA",sha(base64.b64decode(original.split(",")[1])),flush=True)
 # Native bridge screenshot and source registration prove source; original
 # click ownership still needs an actual age witness, don't infer from SHA.
 print("FINAL",json.dumps(report),flush=True)
 b.close()
server.shutdown();server.server_close()
