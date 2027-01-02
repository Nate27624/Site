"""Pinned original study-books source, composition, and hit witnesses. No publication."""
import base64,hashlib,io,json,pathlib,sys
from PIL import Image,ImageChops
from playwright.sync_api import sync_playwright
P=pathlib.Path
sys.path.insert(0,str(P("native/tools").resolve()))
from renderer_acceptance import artifact,server_for
from native_device_gate import QUERY,READY
root=P("native/candidate-site").resolve();assert artifact(root)["revision"]=="66848c480d9c"
out=P("_study");out.mkdir()
frozen=P("harness/labs/world/art/frozen-c75")
rack=P("harness/labs/world/art/optional-server-rack/table-consolidated-2.webp")
sha=lambda b:hashlib.sha256(b).hexdigest()
assert sha(rack.read_bytes())=="2249e092ca03b3de40c211508702c6f277846f5b69393fd2e7d59d6d130fa46c"
m=json.loads((frozen/"world.json").read_text())
assert m["captureMembers"] and m["layers"][-1]==["table-consolidated-2",159,219,1952,1176]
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
 data=p.evaluate("""()=>{const s=document.querySelector('#layered-stage'),q=s.getBoundingClientRect(),e=document.querySelector('#layered-study-books'),r=e.getBoundingClientRect(),c=getComputedStyle(e);return {stage:[q.x,q.y,q.width,q.height],box:[r.x-q.x,r.y-q.y,r.width,r.height],size:[e.width,e.height],z:+c.zIndex,opacity:c.opacity,display:c.display,visibility:c.visibility,hidden:e.hidden,source:e.toDataURL('image/png').split(',')[1]};}""")
 original=rawpng(data.pop("source"));original.save(out/"native-idle.png");print("registration",data,flush=True)
 assert data["z"]==710 and not data["hidden"] and data["size"]==[115,65] and data["box"][:2]==[893,251] and data["visibility"]=="visible",data
 atlas=p.evaluate("""async()=>{const im=new Image();im.src=new URL('assets/layered/realm-concept.webp',location.href);await im.decode();if(im.naturalWidth!==1670||im.naturalHeight!==941)throw Error('Original concept extent');const c=document.createElement('canvas');c.width=137;c.height=83;c.getContext('2d').drawImage(im,1125,314,137,83,0,0,137,83);return c.toDataURL('image/png').split(',')[1];}""")
 atlas=base64.b64decode(atlas);emit("study-source.png",atlas)
 p.evaluate("""rows=>{const s=document.querySelector('#layered-stage'),groups=new Map(rows.filter(x=>x.id).map(x=>[x.id,x.capture]));
 for(const e of document.querySelectorAll('body *'))if(!e.contains(s)&&!s.contains(e))e.style.setProperty('display','none','important');
 document.querySelector('#daily-deep-dive')?.remove();
 for(const e of s.children){e.dataset.studyCapture=groups.get(e.id)??'none';if(!e.id&&e.previousElementSibling?.id==='layered-coffee-table')e.dataset.studyCapture='table-0';}
 }""",m["captureMembers"])
 p.add_style_tag(content="html,body,body *:has(#layered-stage),#layered-stage{background:transparent!important}")
 def capture(label):
  image=Image.new("RGBA",(2100,1293))
  for g in ("table-0","table-1","table-2","table-3","table-4","table-5"):
   st=p.add_style_tag(content=f'#layered-stage > :not([data-study-capture="{g}"]){{opacity:0!important}}')
   p.wait_for_timeout(120)
   layer=Image.open(io.BytesIO(p.screenshot(omit_background=True))).convert("RGBA")
   st.evaluate("e=>e.remove()");image.alpha_composite(layer)
   if g=="table-1":layer.save(out/f"{label}-{g}.png")
  image.save(out/f"{label}.png");return image
 before=capture("native-table-before")
 shelf=p.locator("#layered-study-books")
 hide=p.add_style_tag(content="#layered-study-books{opacity:0!important}")
 after=capture("native-table-clean")
 diff=ImageChops.difference(before,after);box=extent(diff)
 local=[1379,453,1557,557]
 print("full difference",box,"local difference",extent(diff.crop(tuple(local))),flush=True)
 before1=Image.open(out/"native-table-before-table-1.png").convert("RGBA")
 after1=Image.open(out/"native-table-clean-table-1.png").convert("RGBA")
 print("table1 difference",extent(ImageChops.difference(before1,after1)),flush=True)
 assert box and box[0]>=1379 and box[1]>=453 and box[2]<=1557 and box[3]<=557,box
 l,t,r,d=box;reg=[l-159,t-219,r-159,d-219];canonical=Image.open(rack).convert("RGBA")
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
 dest=out/"table-consolidated-2.webp";canonical.save(dest,lossless=True,method=2,exact=True)
 check=Image.open(dest).convert("RGBA");assert check.tobytes()==canonical.tobytes()
 oldnative=Image.open(rack).convert("RGBA")
 outdiff=extent(ImageChops.difference(oldnative,check));assert outdiff==reg,(outdiff,reg)
 for name,im in (("study-clean-patch.png",patch),("study-clean-mask.png",mask),("study-native-reference.png",native),("study-native-clean.png",clean)):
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
 e=p.locator("#layered-study-books");bounds=e.bounding_box();assert bounds
 idle=e.evaluate("e=>e.toDataURL()")
 p.mouse.click(bounds["x"]+.5*bounds["width"],bounds["y"]+.55*bounds["height"])
 p.wait_for_timeout(1400)
 down=e.evaluate("e=>e.toDataURL()");assert down!=idle,"Original trusted click did not toggle"
 (out/"native-down.png").write_bytes(base64.b64decode(down.split(",")[1]))
 p.mouse.click(bounds["x"]+.5*bounds["width"],bounds["y"]+.55*bounds["height"])
 p.wait_for_timeout(1600);up=e.evaluate("e=>e.toDataURL()")
 assert up==idle,"Original trusted click did not return exact idle"
 report["actualTrustedToggle"]=True;(out/"report.json").write_text(json.dumps(report,indent=2));print("FINAL",json.dumps(report),flush=True)
 b.close()
server.shutdown();server.server_close()
