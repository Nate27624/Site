"""Pinned original wall-vault source, composition, and hit witnesses. No publication."""
import base64,hashlib,io,json,pathlib,sys
from PIL import Image,ImageChops
from playwright.sync_api import sync_playwright
P=pathlib.Path
sys.path.insert(0,str(P("native/tools").resolve()))
from renderer_acceptance import artifact,server_for
from native_device_gate import QUERY,READY
root=P("native/candidate-site").resolve();assert artifact(root)["revision"]=="66848c480d9c"
out=P("_vault");out.mkdir()
frozen=P("harness/labs/world/art/frozen-c75")
rack=frozen/"base-consolidated-0.webp"
sha=lambda b:hashlib.sha256(b).hexdigest()
assert sha(rack.read_bytes())=="9e59ed9db971ce8520e76303c9c9ef44200d59c557fcadc9f201efb9645af1b3"
m=json.loads((frozen/"world.json").read_text())
assert m["captureMembers"] and ["base-consolidated-0",61,22,2058,1262] in m["layers"]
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
 p.goto(f"http://127.0.0.1:{server.server_port}/?{QUERY}")
 p.wait_for_function(READY,timeout=120000)
 p.wait_for_timeout(1500)
 p.evaluate("""window.stopFrames=true;document.getAnimations().forEach(a=>{a.pause();if(a.animationName==='realm-water-fall')a.currentTime=0})""")
 data=p.evaluate("""()=>{const s=document.querySelector('#layered-stage'),q=s.getBoundingClientRect(),e=document.querySelector('#layered-wall-vault'),r=e.getBoundingClientRect(),c=getComputedStyle(e);return {stage:[q.x,q.y,q.width,q.height],box:[r.x-q.x,r.y-q.y,r.width,r.height],size:[e.width,e.height],z:+c.zIndex,opacity:c.opacity,display:c.display,visibility:c.visibility,hidden:e.hidden,source:e.toDataURL('image/png').split(',')[1]};}""")
 original=rawpng(data.pop("source"));original.save(out/"native-idle.png");print("registration",data,flush=True)
 assert data["z"]==240 and not data["hidden"] and data["size"]==[94,145] and data["visibility"]=="visible",data
 p.evaluate("""rows=>{const s=document.querySelector('#layered-stage'),groups=new Map(rows.filter(x=>x.id).map(x=>[x.id,x.capture]));
 for(const e of document.querySelectorAll('body *'))if(!e.contains(s)&&!s.contains(e))e.style.setProperty('display','none','important');
 document.querySelector('#daily-deep-dive')?.remove();
 for(const e of s.children){e.dataset.vaultCapture=groups.get(e.id)??'none'; }
 document.querySelectorAll('#kitchen-sprites canvas[data-motion=clock-face],[data-kitchen-part^=cherry-stool-],[data-kitchen-part^=hanging-pan-],[data-kitchen-part=refrigerator-door]').forEach(c=>c.style.opacity='0');}""",m["captureMembers"])
 p.add_style_tag(content="html,body,body *:has(#layered-stage),#layered-stage{background:transparent!important}")
 def capture(label):
  image=Image.new("RGBA",(2100,1293))
  for g in ("base-1","base-2","base-3"):
   st=p.add_style_tag(content=f'#layered-stage > :not([data-vault-capture="{g}"]){{opacity:0!important}}')
   p.wait_for_timeout(120)
   layer=Image.open(io.BytesIO(p.screenshot(omit_background=True))).convert("RGBA")
   st.evaluate("e=>e.remove()");image.alpha_composite(layer)
   if g=="base-3":layer.save(out/f"{label}-{g}.png")
  image.save(out/f"{label}.png");return image
 before=capture("native-base-before")
 shelf=p.locator("#layered-wall-vault")
 hide=p.add_style_tag(content="#layered-wall-vault{opacity:0!important}")
 after=capture("native-base-clean")
 diff=ImageChops.difference(before,after);box=extent(diff)
 local=[1840,535,2000,780]
 print("full difference",box,"local difference",extent(diff.crop(tuple(local))),flush=True)
 before1=Image.open(out/"native-base-before-base-3.png").convert("RGBA")
 after1=Image.open(out/"native-base-clean-base-3.png").convert("RGBA")
 print("base3 difference",extent(ImageChops.difference(before1,after1)),flush=True)
 assert box and box[0]>=1840 and box[1]>=535 and box[2]<=2000 and box[3]<=780,box
 l,t,r,d=box;reg=[l-61,t-22,r-61,d-22];canonical=Image.open(rack).convert("RGBA")
 native=before.crop(tuple(box));clean=after.crop(tuple(box));old=canonical.crop(tuple(reg));patch=old.copy()
 changed=0;mismatch=0;peak=0;sumdelta=0
 mask=Image.new("L",old.size)
 for yy in range(old.height):
  for xx in range(old.width):
   u=native.getpixel((xx,yy));v=clean.getpixel((xx,yy))
   if u==v:continue
   o=old.getpixel((xx,yy));delta=max(abs(a-b) for a,b in zip(u,o))
   mismatch+=delta>0;peak=max(peak,delta);sumdelta+=delta;changed+=1
   patch.putpixel((xx,yy),v);mask.putpixel((xx,yy),255)
 assert changed>100
 # Mask means only original shelf-influenced pixels change. Do not erase the
 # rest of the composed plate or retain any baked moving shelf art.
 canonical.paste(patch,(reg[0],reg[1]))
 dest=out/"base-consolidated-0.webp";canonical.save(dest,lossless=True,method=2,exact=True)
 check=Image.open(dest).convert("RGBA");assert check.tobytes()==canonical.tobytes()
 oldnative=Image.open(rack).convert("RGBA")
 outdiff=extent(ImageChops.difference(oldnative,check));assert outdiff==reg,(outdiff,reg)
 for name,im in (("vault-clean-patch.png",patch),("vault-clean-mask.png",mask),("vault-native-reference.png",native),("vault-native-clean.png",clean)):
  buf=io.BytesIO();im.save(buf,format="PNG");emit(name,buf.getvalue())
 report={"registration":data,"deviceRect":box,"plateRect":reg,"affectedPixels":changed,"canonicalOriginalMismatchPixels":mismatch,"canonicalOriginalPeak":peak,"canonicalOriginalMeanMaxChannelDiff":sumdelta/changed,"cleanPlateBytes":dest.stat().st_size,"cleanPlateSha256":sha(dest.read_bytes())}
 (out/"report.json").write_text(json.dumps(report,indent=2));print("REPORT",json.dumps(report),flush=True)
 # Actual trusted click and source paint update. Capture only original source
 # motion, not generated approximations. Restore DOM paint and real clock.
 hide.evaluate("e=>e.remove()")
 p.evaluate("window.stopFrames=false")
 # Original dispatcher may not have requeued after freeze. Use a fresh page
 # for trusted gesture and actual source poses, same original route.
 p.close();p=b.new_page(viewport={"width":1400,"height":862},device_scale_factor=1.5)
 p.goto(f"http://127.0.0.1:{server.server_port}/?{QUERY}");p.wait_for_function(READY,timeout=120000)
 e=p.locator("#layered-wall-vault");bounds=e.bounding_box();assert bounds
 idle=e.evaluate("e=>e.toDataURL()")
 p.mouse.click(bounds["x"]+.5*bounds["width"],bounds["y"]+.55*bounds["height"])
 p.wait_for_timeout(300)
 active=e.evaluate("e=>e.toDataURL()");assert active!=idle,"Original trusted click did not activate"
 (out/"native-active.png").write_bytes(base64.b64decode(active.split(",")[1]))
 p.wait_for_timeout(1600);rest=e.evaluate("e=>e.toDataURL()")
 assert rest==idle,"Original trusted click did not return exact idle"
 report["actualTrustedCycle"]=True;(out/"report.json").write_text(json.dumps(report,indent=2));print("FINAL",json.dumps(report),flush=True)
 b.close()
server.shutdown();server.server_close()
