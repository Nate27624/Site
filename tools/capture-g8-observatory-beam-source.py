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
 # Full registered bounds contain every phase. Replace exclusively within
 # this box, including any alternate-phase baked beam pixels.
 x,y,w,h=data["box"];sx,sy=data["stage"][:2]
 import math
 region=[math.floor((x+sx)*1.5),math.floor((y+sy)*1.5),math.ceil((x+sx+w)*1.5),math.ceil((y+sy+h)*1.5)]
 l,t,r,d=region;reg=[l-258,t-205,r-258,d-205]
 assert box and l<=box[0]<box[2]<=r and t<=box[1]<box[3]<=d,(box,region)
 canonical=Image.open(rack).convert("RGBA");native=before.crop(tuple(region));clean=after.crop(tuple(region));old=canonical.crop(tuple(reg))
 assert canonical.size==(956,650)
 # Measure local original mismatch and exact equality outside registered support.
 diff=ImageChops.difference(old,native);peak=max(v[1] for v in diff.getextrema());mismatch=sum(a!=b for a,b in zip(old.getdata(),native.getdata()))
 clean_bytes=io.BytesIO();clean.save(clean_bytes,format="PNG");emit("beam-clean-patch.png",clean_bytes.getvalue())
 for name,img in (("beam-native-reference.png",native),("beam-native-original.png",old)):
  buf=io.BytesIO();img.save(buf,format="PNG");emit(name,buf.getvalue())
 canonical.paste(clean,tuple(reg[:2]));dest=out/"house-3.webp";canonical.save(dest,lossless=True,method=2,exact=True);check=Image.open(dest).convert("RGBA");assert check.tobytes()==canonical.tobytes()
 d=ImageChops.difference(Image.open(rack).convert("RGBA"),check);d.paste((0,0,0,0),tuple(reg));assert not extent(d)
 report={"registration":data,"sourceContribution":box,"fullDeviceSupport":region,"plateRect":reg,"canonicalOriginalMismatchPixels":mismatch,"canonicalOriginalPeak":peak,"cleanPlateSha256":sha(dest.read_bytes()),"cleanPlateBytes":dest.stat().st_size}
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
