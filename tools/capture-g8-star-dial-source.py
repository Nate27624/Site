"""Pinned original observatory dial layer, isolated actual source and clean painter order."""
import base64,hashlib,io,json,pathlib,sys,math
from PIL import Image,ImageChops
from playwright.sync_api import sync_playwright
P=pathlib.Path
sys.path.insert(0,str(P("native/tools").resolve()))
from renderer_acceptance import artifact,server_for
from native_device_gate import QUERY,READY
root=P("native/candidate-site").resolve();assert artifact(root)["revision"]=="66848c480d9c"
out=P("_dial");out.mkdir()
frozen=P("harness/labs/world/art/frozen-c75");plate=frozen/"house-consolidated-1.webp"
sha=lambda b:hashlib.sha256(b).hexdigest()
assert sha(plate.read_bytes())=="1d1e04c6f163a50a66638e02435770e0f17653b62ac00737431817693a101ca1"
m=json.loads((frozen/"world.json").read_text());assert ["house-consolidated-1",184,33,1340,850] in m["layers"]
rows=[x for x in m["captureMembers"] if x["capture"] in ("house-0","house-2")]
assert any(x["id"]=="layered-star-dial" and x["capture"]=="house-2" and x["z"]==360 for x in rows)
server=server_for(root)
def bbox(image):
 boxes=[x.getbbox() for x in image.split()];boxes=[x for x in boxes if x]
 return [min(x[0] for x in boxes),min(x[1] for x in boxes),max(x[2] for x in boxes),max(x[3] for x in boxes)] if boxes else None
def png(p):return Image.open(io.BytesIO(p.screenshot(omit_background=True))).convert("RGBA")
with sync_playwright() as pw:
 b=pw.chromium.launch(channel="chrome")
 p=b.new_page(viewport={"width":1400,"height":862},device_scale_factor=1.5)
 p.add_init_script("""const raf=requestAnimationFrame;window.requestAnimationFrame=f=>raf(t=>{if(!window.stopFrames)f(t)});""")
 p.goto(f"http://127.0.0.1:{server.server_port}/?{QUERY}");p.wait_for_function(READY,timeout=120000);p.wait_for_timeout(1500)
 p.evaluate("""window.stopFrames=true;document.getAnimations().forEach(a=>{a.pause();if(a.animationName==='realm-water-fall')a.currentTime=0})""")
 source=p.evaluate("""()=>{const s=document.querySelector('#layered-stage'),e=document.querySelector('#layered-star-dial'),q=s.getBoundingClientRect(),r=e.getBoundingClientRect(),c=getComputedStyle(e);return {tag:e.tagName,stage:[q.x,q.y,q.width,q.height],box:[r.x-q.x,r.y-q.y,r.width,r.height],absolute:[r.x,r.y,r.width,r.height],size:[e.width,e.height],z:+c.zIndex,hidden:e.hidden,display:c.display,visibility:c.visibility,opacity:c.opacity,source:typeof e.toDataURL==='function'?e.toDataURL('image/png').split(',')[1]:null,children:[...e.children].map(x=>({tag:x.tagName,style:x.getAttribute('style')}))};}""")
 data=source.pop("source")
 assert source["z"]==360 and not source["hidden"] and source["visibility"]=="visible",source
 if data:(out/"native-dial-source.png").write_bytes(base64.b64decode(data))
 p.evaluate("""rows=>{const s=document.querySelector('#layered-stage'),groups=new Map(rows.map(x=>[x.id,x.capture]));
  for(const e of document.querySelectorAll('body *'))if(!e.contains(s)&&!s.contains(e))e.style.setProperty('display','none','important');
  document.querySelector('#daily-deep-dive')?.remove();
  for(const e of s.children){e.dataset.dialCapture=groups.get(e.id)??'none';}}""",rows)
 p.add_style_tag(content="html,body,body *:has(#layered-stage),#layered-stage{background:transparent!important}")
 p.add_style_tag(content='#layered-stage > :not([data-dial-capture="house-0"]):not([data-dial-capture="house-2"]){opacity:0!important}')
 p.wait_for_timeout(150);before=png(p)
 hide=p.add_style_tag(content="#layered-star-dial{opacity:0!important}");p.wait_for_timeout(120);clean=png(p)
 support=bbox(ImageChops.difference(before,clean));assert support,("no dial visible contribution",source)
 hide.evaluate("e=>e.remove()");solo=p.add_style_tag(content="#layered-stage > :not(#layered-star-dial){opacity:0!important}");p.wait_for_timeout(120);only=png(p);solo.evaluate("e=>e.remove()")
 later=p.add_style_tag(content='#layered-stage > :not(#layered-dome-harness){opacity:0!important}');p.wait_for_timeout(120);fg=png(p);later.evaluate("e=>e.remove()")
 earlier=p.add_style_tag(content='#layered-stage > :not([data-dial-capture="house-0"]){opacity:0!important}');p.wait_for_timeout(120);bg=png(p);earlier.evaluate("e=>e.remove()")
 rect=(184,33,1340,850);assert before.size==clean.size
 canonical=Image.open(plate).convert("RGBA");assert canonical.size==(1156,817)
 x,y,w,h=source["absolute"];region=(max(rect[0],math.floor(x*1.5)-3),max(rect[1],math.floor(y*1.5)-3),min(rect[2],math.ceil((x+w)*1.5)+3),min(rect[3],math.ceil((y+h)*1.5)+3))
 local=(region[0]-rect[0],region[1]-rect[1],region[2]-rect[0],region[3]-rect[1])
 assert region[0]<region[2] and region[1]<region[3]
 for name,im in [("original-canonical",canonical.crop(local)),("native-before",before.crop(region)),("native-clean",clean.crop(region)),("native-source-only",only.crop(region)),("native-later-foreground",fg.crop(region)),("native-earlier-background",bg.crop(region))]:im.save(out/(name+".png"))
 def overlap(a,b):return sum(1 for x,y in zip(a.getchannel("A").getdata(),b.getchannel("A").getdata()) if x and y)
 report={"registration":source,"captureRows":rows,"actualContribution":support,"region":region,"plateRegion":local,"sourceBounds":bbox(only),"foregroundOverlapPixels":overlap(only.crop(region),fg.crop(region)),"earlierOverlapPixels":overlap(only.crop(region),bg.crop(region)),"canonicalMatchesActualBefore":bbox(ImageChops.difference(canonical.crop(local),before.crop(region))) is None,"assets":{f.name:{"bytes":f.stat().st_size,"sha256":sha(f.read_bytes())} for f in out.glob("*.png")}}
 (out/"report.json").write_text(json.dumps(report,indent=2));print("DIAL_SOURCE",json.dumps(report),flush=True);b.close()
server.shutdown();server.server_close()
