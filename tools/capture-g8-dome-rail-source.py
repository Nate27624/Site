"""Read-only original native dome/rail source, style and ordered support audit."""
import base64,hashlib,io,json,pathlib,sys,math
from PIL import Image,ImageChops
from playwright.sync_api import sync_playwright
P=pathlib.Path
sys.path.insert(0,str(P("native/tools").resolve()))
from renderer_acceptance import artifact,server_for
from native_device_gate import QUERY,READY
root=P("native/candidate-site").resolve();assert artifact(root)["revision"]=="66848c480d9c"
out=P("_dome");out.mkdir();frozen=P("harness/labs/world/art/frozen-c75")
sha=lambda b:hashlib.sha256(b).hexdigest()
plate=frozen/"base-consolidated-0.webp";assert sha(plate.read_bytes())=="9e59ed9db971ce8520e76303c9c9ef44200d59c557fcadc9f201efb9645af1b3"
m=json.loads((frozen/"world.json").read_text());assert ["base-consolidated-0",61,22,2058,1262] in m["layers"]
rows=[x for x in m["captureMembers"] if x["capture"] in ("base-1","base-2","base-3")]
assert [(x["id"],x["z"],x["order"]) for x in rows if x["id"] in ("layered-dome-lights","layered-observatory-rail")]==[("layered-dome-lights",80,76),("layered-observatory-rail",100,80)]
server=server_for(root)
def png(p):return Image.open(io.BytesIO(p.screenshot(omit_background=True))).convert("RGBA")
def box(im):
 b=[x.getbbox() for x in im.split()];b=[x for x in b if x];return [min(x[0] for x in b),min(x[1] for x in b),max(x[2] for x in b),max(x[3] for x in b)] if b else None
def diff(a,b):return box(ImageChops.difference(a,b))
def overlap(a,b):return sum(1 for x,y in zip(a.getchannel("A").getdata(),b.getchannel("A").getdata()) if x and y)
canonical=Image.open(plate).convert("RGBA");assert canonical.size==(1997,1240)
with sync_playwright() as pw:
 b=pw.chromium.launch(channel="chrome")
 p=b.new_page(viewport={"width":1400,"height":862},device_scale_factor=1.5)
 p.add_init_script("""const raf=requestAnimationFrame;window.requestAnimationFrame=f=>raf(t=>{if(!window.stopFrames)f(t)});""")
 p.goto(f"http://127.0.0.1:{server.server_port}/?{QUERY}");p.wait_for_function(READY,timeout=120000);p.wait_for_function("document.querySelector('#layered-blossom-tree').dataset.swayReady==='true'");p.wait_for_timeout(1500)
 p.evaluate("""window.stopFrames=true;document.getAnimations().forEach(a=>{a.pause();if(a.animationName==='realm-water-fall')a.currentTime=0})""")
 p.evaluate("""()=>{document.querySelector('#kitchen-sprites canvas[data-motion=clock-face]').style.opacity='0';document.querySelectorAll('[data-kitchen-part^=cherry-stool-],[data-kitchen-part^=hanging-pan-],[data-kitchen-part=refrigerator-door]').forEach(c=>c.style.opacity='0')}""")
 source=p.evaluate("""()=>{const s=document.querySelector('#layered-stage'),q=s.getBoundingClientRect();return ['layered-dome-lights','layered-observatory-rail'].map(id=>{const e=document.querySelector('#'+id),r=e.getBoundingClientRect(),c=getComputedStyle(e);return {id,tag:e.tagName,stage:[q.x,q.y,q.width,q.height],box:[r.x-q.x,r.y-q.y,r.width,r.height],absolute:[r.x,r.y,r.width,r.height],size:[e.width,e.height],z:+c.zIndex,hidden:e.hidden,display:c.display,visibility:c.visibility,opacity:c.opacity,animation:c.animation,animations:e.getAnimations().map(a=>({name:a.animationName,keyframes:a.effect.getKeyframes(),timing:a.effect.getTiming(),time:a.currentTime})),source:typeof e.toDataURL==='function'?e.toDataURL('image/png').split(',')[1]:null,children:[...e.children].map(x=>({tag:x.tagName,style:x.getAttribute('style')}))};});}""")
 for val in source:
  data=val.pop("source");assert not val["hidden"] and val["visibility"]=="visible",val
  if data:(out/(val["id"]+"-source.png")).write_bytes(base64.b64decode(data))
 print("ORIGINAL_DOME_STYLE",json.dumps(source),flush=True)
 p.evaluate("""rows=>{const s=document.querySelector('#layered-stage'),groups=new Map(rows.map(x=>[x.id,x]));for(const e of document.querySelectorAll('body *'))if(!e.contains(s)&&!s.contains(e))e.style.setProperty('display','none','important');document.querySelector('#daily-deep-dive')?.remove();for(const e of s.children){const r=groups.get(e.id);e.dataset.capture=r?'yes':'no';e.dataset.band=r?.capture??'none';e.dataset.position=r?String(r.z*1000+r.order):'0';}}""",rows)
 p.add_style_tag(content="html,body,body *:has(#layered-stage),#layered-stage{background:transparent!important}")
 p.add_style_tag(content='#layered-stage > :not([data-capture="yes"]){opacity:0!important}')
 def groupComposite():
  outIm=Image.new("RGBA",(2100,1293))
  for name in ("base-1","base-2","base-3"):
   style=p.add_style_tag(content=f'#layered-stage > :not([data-band="{name}"]){{opacity:0!important}}');p.wait_for_timeout(120);im=png(p);style.evaluate("e=>e.remove()");outIm=Image.alpha_composite(outIm,im)
  return outIm
 def settime(ms):
  return p.evaluate("""ms=>{const e=document.querySelector('#layered-dome-lights'),a=e.getAnimations().find(x=>x.animationName==='realm-dome-twinkle');if(a){a.currentTime=ms;a.pause();}return {opacity:getComputedStyle(e).opacity,animation:a?.animationName??null,time:a?.currentTime??null,size:[e.width,e.height]};}""",ms)
 rect=(61,22,2058,1262);report={"registration":source,"canonicalSha256":sha(plate.read_bytes()),"captureRows":rows,"regions":{}}
 for val in source:
  id=val["id"];x,y,w,h=val["absolute"];region=(max(rect[0],math.floor(x*1.5)-3),max(rect[1],math.floor(y*1.5)-3),min(rect[2],math.ceil((x+w)*1.5)+3),min(rect[3],math.ceil((y+h)*1.5)+3));local=(region[0]-rect[0],region[1]-rect[1],region[2]-rect[0],region[3]-rect[1]);ref=canonical.crop(local)
  position=next(q["z"]*1000+q["order"] for q in rows if q["id"]==id)
  settime(0);p.wait_for_timeout(80);before=groupComposite().crop(region)
  hide=p.add_style_tag(content=f"#{id}{{opacity:0!important}}");p.wait_for_timeout(80);clean=groupComposite().crop(region);hide.evaluate("e=>e.remove()")
  solo=p.add_style_tag(content=f"#layered-stage > :not(#{id}){{opacity:0!important}}");p.wait_for_timeout(80);only=png(p).crop(region);solo.evaluate("e=>e.remove()")
  def group(before):
   ids=[q["id"] for q in rows if (q["z"]*1000+q["order"]<position if before else q["z"]*1000+q["order"]>position) and q["id"]]
   style='#layered-stage > :not('+','.join('#'+q for q in ids)+'){opacity:0!important}'
   rule=p.add_style_tag(content=style);p.wait_for_timeout(80);r=png(p).crop(region);rule.evaluate("e=>e.remove()");return r
  lower=group(True);upper=group(False)
  samples=[]
  for ms in (0,500,1000,2000,3000,4000,6000,8000):
   state=settime(ms);p.wait_for_timeout(50);im=groupComposite().crop(region);im.save(out/(f"{id}-at-{ms}.png"));samples.append({**state,"ms":ms,"changed":diff(before,im),"deltaFromCanonical":diff(ref,im)})
  for name,im in [("canonical",ref),("before",before),("clean",clean),("source-only",only),("lower",lower),("upper",upper)]:im.save(out/(id+"-"+name+".png"))
  report["regions"][id]={"plateRect":local,"absoluteRect":region,"contribution":diff(before,clean),"canonicalBeforeDelta":diff(ref,before),"lowerOverlapPixels":overlap(only,lower),"upperOverlapPixels":overlap(only,upper),"sourceSupport":box(only),"samples":samples}
 (out/"report.json").write_text(json.dumps(report,indent=2));print("DOME_SOURCE",json.dumps(report).replace("Infinity","null"),flush=True);b.close()
server.shutdown();server.server_close()
