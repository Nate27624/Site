"""Actual pinned original greenhouse shine, source/support/order and hit witnesses."""
import base64,hashlib,io,json,pathlib,sys,math
from PIL import Image,ImageChops
from playwright.sync_api import sync_playwright
P=pathlib.Path
sys.path.insert(0,str(P("native/tools").resolve()))
from renderer_acceptance import artifact,server_for
from native_device_gate import QUERY,READY
root=P("native/candidate-site").resolve();assert artifact(root)["revision"]=="66848c480d9c"
out=P("_greenhouse");out.mkdir()
m=json.loads(P("harness/labs/world/art/frozen-c75/world.json").read_text())
row=next(r for r in m["captureMembers"] if r["id"]=="layered-garden-glass")
assert row=={"id":"layered-garden-glass","z":580,"order":101,"originalBand":"table","capture":"table-1"},row
server=server_for(root)
sha=lambda b:hashlib.sha256(b).hexdigest()
def screenshot(p):return Image.open(io.BytesIO(p.screenshot(omit_background=True))).convert("RGBA")
def png(v):return Image.open(io.BytesIO(base64.b64decode(v.split(",")[-1]))).convert("RGBA")
def extent(im):
 b=[r.getbbox() for r in im.split()];b=[r for r in b if r]
 return [min(i[0] for i in b),min(i[1] for i in b),max(i[2] for i in b),max(i[3] for i in b)] if b else None
def emit(name,im):
 a=out/name;im.save(a,format="PNG");return {"name":name,"size":im.size,"bytes":a.stat().st_size,"sha256":sha(a.read_bytes())}
with sync_playwright() as pw:
 b=pw.chromium.launch(channel="chrome")
 p=b.new_page(viewport={"width":1400,"height":862},device_scale_factor=1.5)
 p.add_init_script("""const original=requestAnimationFrame;window.requestAnimationFrame=f=>original(t=>{if(!window.stopFrames)f(t)})""")
 p.goto(f"http://127.0.0.1:{server.server_port}/?{QUERY}");p.wait_for_function(READY,timeout=120000);p.wait_for_timeout(1500)
 meta=p.evaluate("""()=>{const s=document.querySelector('#layered-stage'),q=s.getBoundingClientRect(),e=document.querySelector('#layered-garden-glass'),r=e.getBoundingClientRect(),c=getComputedStyle(e);return {stage:[q.x,q.y,q.width,q.height],box:[r.x-q.x,r.y-q.y,r.width,r.height],size:[e.width,e.height],z:+c.zIndex,opacity:c.opacity,display:c.display,visibility:c.visibility,hidden:e.hidden,source:e.toDataURL()}}""")
 src=png(meta.pop("source")); assert meta["z"]==580 and not meta["hidden"] and meta["visibility"]=="visible",meta
 print("REGISTER",json.dumps(meta),flush=True)
 assets=[emit("glass-source.png",src)]
 # Real source hit selection; choose unoccluded high interior roof locations.
 x,y,w,h=meta["box"];sx,sy=meta["stage"][:2]
 witnesses=[]
 for u,v in [(0.42,0.30),(0.52,0.30),(0.65,0.34),(0.28,0.42),(0.4,0.45),(0.7,0.5),(0.2,0.75)]:
  p.mouse.click(sx+x+u*w,sy+y+v*h);p.wait_for_timeout(110)
  hit=p.evaluate("document.querySelector('#layered-stage').staticAtlasLastInteraction??null")
  witnesses.append({"world":[x+u*w,y+v*h],"hit":hit})
 print("HIT_CANDIDATES",json.dumps(witnesses),flush=True)
 good=next((r for r in witnesses if r["hit"] and r["hit"].get("id")=="garden-glass"),None);assert good,("no actual native glass route",witnesses)
 p.wait_for_timeout(1300)
 # Match all original art at one frozen clock. Expose transparent ordered
 # source groups without modifying canvas contents or original registration.
 p.evaluate("""rows=>{window.stopFrames=true;document.getAnimations().forEach(a=>a.pause());const s=document.querySelector('#layered-stage'),groups=new Map(rows.filter(x=>x.id).map(x=>[x.id,x]));for(const e of document.querySelectorAll('body *'))if(!e.contains(s)&&!s.contains(e))e.style.setProperty('display','none','important');document.querySelector('#daily-deep-dive')?.remove();for(const e of s.children){const r=groups.get(e.id);e.dataset.gardenCapture=r?.capture??'none';e.dataset.gardenOrder=r?.capture==='table-1'?(r.z>580||r.z===580&&r.order>101?'post':'under'):'none';}}""",m["captureMembers"])
 p.add_style_tag(content="html,body,body *:has(#layered-stage),#layered-stage{background:transparent!important}")
 hidden=p.add_style_tag(content='#layered-stage > :not([data-garden-capture="table-1"]){opacity:0!important}')
 p.wait_for_timeout(50);table=screenshot(p)
 under=p.add_style_tag(content='#layered-stage > [data-garden-order="post"]{opacity:0!important}')
 p.wait_for_timeout(50);lower=screenshot(p);under.evaluate("e=>e.remove()")
 post=p.add_style_tag(content='#layered-stage > [data-garden-order="under"]{opacity:0!important}')
 p.wait_for_timeout(50);upper=screenshot(p);post.evaluate("e=>e.remove()")
 box=(math.floor((sx+x)*1.5)-2,math.floor((sy+y)*1.5)-2,math.ceil((sx+x+w)*1.5)+2,math.ceil((sy+y+h)*1.5)+2)
 tc,uc,pc=map(lambda a:a.crop(box),(table,lower,upper))
 for n,im in [("table-idle.png",tc),("table-under.png",uc),("table-post.png",pc)]:assets.append(emit(n,im))
 composed=Image.alpha_composite(uc,pc);d=ImageChops.difference(tc,composed)
 print("COMPOSITION",json.dumps({"deviceBox":box,"difference":extent(d),"peak":max(max(a.getextrema()) for a in d.split())}),flush=True)
 # Exact original click causes real source motion; collect actual source
 # sample sequences with no custom painter or synthetic age.
 p.close();p=b.new_page(viewport={"width":1400,"height":862},device_scale_factor=1.5)
 p.goto(f"http://127.0.0.1:{server.server_port}/?{QUERY}");p.wait_for_function(READY,timeout=120000);p.wait_for_timeout(1400)
 e=p.locator("#layered-garden-glass"); idle=png(e.evaluate("e=>e.toDataURL()"))
 world=good["world"];p.mouse.click(sx+world[0],sy+world[1])
 actual=p.evaluate("document.querySelector('#layered-stage').staticAtlasLastInteraction??null");assert actual and actual["id"]=="garden-glass",actual
 times=[]
 import time
 start=time.monotonic()
 for i in range(11):
  p.wait_for_timeout(90);a=png(e.evaluate("e=>e.toDataURL()"));change=extent(ImageChops.difference(idle,a));times.append({"seconds":time.monotonic()-start,"changed":change,"sha":sha(a.tobytes())})
  if i in [1,4,7]:assets.append(emit("glass-active-"+str(i)+".png",a))
 p.wait_for_timeout(1350);end=png(e.evaluate("e=>e.toDataURL()"));assert end.tobytes()==idle.tobytes(),"glass did not settle to idle"
 assert sum(x["changed"] is not None for x in times)>=2,"actual source motion missing"
 report={"registration":meta,"originalRow":row,"hit":good,"candidates":witnesses,"deviceBox":box,"actualPhases":times,"artifacts":assets}
 (out/"manifest.json").write_text(json.dumps(report,separators=(",",":"))+"\n")
 print("FINAL",json.dumps(report),flush=True);b.close()
server.shutdown();server.server_close()
