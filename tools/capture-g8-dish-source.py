"""Original source browser capture only. No live publication."""
import base64,json,pathlib,sys,time
from playwright.sync_api import sync_playwright
sys.path.insert(0,str(pathlib.Path("native/tools").resolve()))
from renderer_acceptance import artifact,server_for
from native_device_gate import QUERY,READY
root=pathlib.Path("native/candidate-site").resolve();assert artifact(root)["revision"]=="66848c480d9c"
out=pathlib.Path("_dish");out.mkdir()
server=server_for(root)
with sync_playwright() as pw:
 b=pw.chromium.launch(channel="chrome")
 p=b.new_page(viewport={"width":1400,"height":862},device_scale_factor=1.5)
 p.add_init_script("""const orig=requestAnimationFrame;window.requestAnimationFrame=f=>orig(t=>{if(!window.stopFrames)f(t)})""")
 p.goto(f"http://127.0.0.1:{server.server_port}/?{QUERY}")
 p.wait_for_function(READY,timeout=120000)
 p.wait_for_timeout(1500)
 p.evaluate("window.stopFrames=true;document.getAnimations().forEach(a=>a.pause())")
 data=p.evaluate("""()=>{const root=document.querySelector('#kitchen-sprites'),stage=document.querySelector('#layered-stage'),r=stage.getBoundingClientRect();
 const rows=[...root.querySelectorAll('*')].map(el=>{const b=el.getBoundingClientRect(),s=getComputedStyle(el);return {tag:el.tagName,id:el.id,part:el.dataset.part??el.dataset.kitchenPart??null,motion:el.dataset.motion??null,attrs:[...el.attributes].map(x=>[x.name,x.value]),box:[b.x-r.x,b.y-r.y,b.width,b.height],filter:s.filter,opacity:s.opacity,display:s.display,visibility:s.visibility,size:[el.width??null,el.height??null]};});
 return {stage:[r.x,r.y,r.width,r.height],root:root.getBoundingClientRect().toJSON(),filter:getComputedStyle(root).filter,rows:rows.filter(x=>JSON.stringify(x).match(/dish|receiver|solar/i)),all:rows.map(x=>({tag:x.tag,id:x.id,part:x.part,motion:x.motion,box:x.box}))};}""")
 (out/"registration.json").write_text(json.dumps(data,indent=2));print(json.dumps({k:v for k,v in data.items() if k!="all"},indent=2))
 for i,row in enumerate(data["rows"]):
  if row["tag"]!="CANVAS":continue
  raw=p.evaluate("""i=>{const root=document.querySelector('#kitchen-sprites');const rows=[...root.querySelectorAll('*')].filter(el=>[...el.attributes].some(a=>/dish|receiver|solar/i.test(a.value)));const c=rows[i];return c?.tagName==='CANVAS'?c.toDataURL('image/png').split(',')[1]:null;}""",i)
  if raw:(out/f"part-{i}.png").write_bytes(base64.b64decode(raw))
 p.screenshot(path=str(out/"whole.png"))
 # Extract the original decoded bitmaps, not a reconstruction of their art.
 for part in ("satellite-dish","dish-receiver"):
  raw=p.evaluate("""async part=>{const e=document.querySelector('#kitchen-sprites [data-kitchen-part="'+part+'"]');await e.decode();const c=document.createElement('canvas');c.width=e.naturalWidth;c.height=e.naturalHeight;c.getContext('2d').drawImage(e,0,0);return c.toDataURL('image/png').split(',')[1]}""",part)
  (out/f"{part}.png").write_bytes(base64.b64decode(raw))
 # Reproduce the native original capture set at its original device scale.
 from PIL import Image,ImageChops
 import hashlib
 frozen=pathlib.Path("harness/labs/world/art/frozen-c75")
 m=json.loads((frozen/"world.json").read_text())
 members=[x["id"] for x in m["captureMembers"] if x["capture"] in ("base-1","base-2","base-3")]
 # Exact frozen artist capture method: remove every stage ancestor background,
 # capture each original base source independently, then alpha compose in order.
 p.add_style_tag(content="html,body,body *:has(#layered-stage),#layered-stage{background:transparent!important}")
 p.evaluate("""groups=>{const stage=document.querySelector('#layered-stage');const ids=new Map(groups.map(x=>[x.id,x.capture]));
 for(const e of stage.children)e.dataset.dishCapture=ids.get(e.id)??'none';
 document.querySelectorAll('#kitchen-sprites canvas[data-motion=clock-face],[data-kitchen-part^=cherry-stool-],[data-kitchen-part^=hanging-pan-],[data-kitchen-part=refrigerator-door]').forEach(c=>c.style.opacity='0');
 }""",[x for x in m["captureMembers"] if x["capture"] in ("base-1","base-2","base-3")])
 import io
 def compose_capture(name):
  image=Image.new("RGBA",(2100,1293))
  for group in ("base-1","base-2","base-3"):
   style=p.add_style_tag(content=f'#layered-stage > :not([data-dish-capture="{group}"]){{opacity:0!important}}')
   p.wait_for_timeout(120)
   layer=Image.open(io.BytesIO(p.screenshot(omit_background=True))).convert("RGBA")
   style.evaluate("e=>e.remove()");image.alpha_composite(layer);layer.save(out/f"{name}-{group}.png")
  image.save(out/name);return image
 before=compose_capture("base-native-before.png")
 p.evaluate("""()=>{for(const id of ['satellite-dish','dish-receiver'])document.querySelector('#kitchen-sprites [data-kitchen-part="'+id+'"]').style.setProperty('opacity','0','important');document.querySelector('#kitchen-sprites [data-motion="satellite-dish"]').style.setProperty('opacity','0','important')}""")
 after=compose_capture("base-native-without-dish.png")
 # PIL RGBA difference bbox can ignore RGB if alpha is unchanged.
 masks=ImageChops.difference(before,after).split();box=masks[0].getbbox()
 for channel in masks[1:]:
  bb=channel.getbbox()
  if bb:box=bb if not box else (min(box[0],bb[0]),min(box[1],bb[1]),max(box[2],bb[2]),max(box[3],bb[3]))
 assert box is not None
 plate=Image.open(frozen/"base-consolidated-0.webp").convert("RGBA")
 x,y,w,h=61,22,plate.width,plate.height
 region=(box[0]-x,box[1]-y,box[2]-x,box[3]-y)
 assert 0<=region[0]<region[2]<=w and 0<=region[1]<region[3]<=h,(box,region)
 native_crop=before.crop(box);canonical_crop=plate.crop(region)
 comparison=ImageChops.difference(native_crop,canonical_crop)
 extrema=comparison.getextrema()
 report={"members":members,"deviceDiffBox":box,"plateRegion":region,"canonicalVsNativeExtrema":extrema,"canonicalBytesSHA256":hashlib.sha256((frozen/"base-consolidated-0.webp").read_bytes()).hexdigest()}
 native_crop.save(out/"dish-native-reference.png");canonical_crop.save(out/"dish-canonical-reference.png");after.crop(box).save(out/"dish-native-clean.png")
 # Use native original DOM layering to obtain the transparent two-part idle
 # source, aligned with the original device-grid crop. No static background.
 p.evaluate("""()=>{const root=document.querySelector('#kitchen-sprites');
 for(const el of root.querySelectorAll('[data-kitchen-part],[data-motion]'))el.style.setProperty('opacity', ['satellite-dish','dish-receiver'].includes(el.dataset.kitchenPart)?'1':'0','important');
 }""")
 p.add_style_tag(content='#layered-stage > :not(#kitchen-sprites){opacity:0!important}')
 print("source hierarchy",p.evaluate("""()=>[...document.querySelector('#layered-stage').children].map(e=>({id:e.id,group:e.dataset.dishCapture,z:getComputedStyle(e).zIndex,opacity:getComputedStyle(e).opacity}))"""))
 p.wait_for_timeout(120)
 sprite=Image.open(io.BytesIO(p.screenshot(omit_background=True))).convert("RGBA").crop(box)
 sprite.save(out/"dish-idle-native.png")
 check=after.crop(box).copy();check.alpha_composite(sprite)
 ex=ImageChops.difference(check,native_crop).getextrema()
 report["idleCompositeExtrema"]=ex
 # Keep strict original gate; emit diagnostics of the actual failed comparison.
 wrong=[]
 for yy in range(sprite.height):
  for xx in range(sprite.width):
   a,bv=check.getpixel((xx,yy)),native_crop.getpixel((xx,yy))
   delta=abs(a[3]-bv[3])
   if delta>2:wrong.append((delta,xx,yy,a,bv,sprite.getpixel((xx,yy)),after.crop(box).getpixel((xx,yy))))
 wrong.sort(reverse=True)
 print("worst alpha",wrong[:12])
 for group in ("base-1","base-2","base-3"):
  f=Image.open(out/f"base-native-before.png-{group}.png").convert("RGBA").crop(box)
  a=Image.open(out/f"base-native-without-dish.png-{group}.png").convert("RGBA").crop(box)
  c=a.copy();c.alpha_composite(sprite)
  print("group",group,"diff",ImageChops.difference(a,f).getextrema(),"comp",ImageChops.difference(c,f).getextrema())
 report["baseRegionSources"]={group:Image.open(out/f"base-native-before.png-{group}.png").convert("RGBA").crop(box).getextrema() for group in ("base-1","base-2","base-3")}
 (out/"capture-summary.json").write_text(json.dumps(report,indent=2));print(json.dumps(report))
 for file in ("satellite-dish.png","dish-receiver.png","dish-native-clean.png","dish-native-reference.png","dish-idle-native.png"):
  data=(out/file).read_bytes()
  print("ASSET",file,hashlib.sha256(data).hexdigest(),base64.b64encode(data).decode("ascii"))
 assert all(x[1]<=1 for x in ex),ex
 assert all(x[1]==0 for x in extrema),extrema
 (out/"capture-summary.json").write_text(json.dumps(report,indent=2));print(json.dumps(report))
 b.close()
 server.shutdown();server.server_close()
