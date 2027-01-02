"""Pinned native cabinet drawer painter/click and overlapping local composition witness."""
import base64,hashlib,io,json,pathlib,subprocess,sys
from PIL import Image,ImageChops
from playwright.sync_api import sync_playwright
P=pathlib.Path
native=P("native").resolve();root=native/"candidate-site"
sys.path.insert(0,str(native/"tools"))
from renderer_acceptance import artifact,server_for
from native_device_gate import QUERY,READY
assert artifact(root)["revision"]=="66848c480d9c"
sha=lambda b:hashlib.sha256(b).hexdigest()
assert sha((root/"src/app/main.66848c480d9c.js").read_bytes())=="0401ca1f30390f5bb2726618bea477d0721f99324eb4b4c9ee97f50a15864c4d"
source=root/"src/engine/render/layered-editor.js"
assert source.read_bytes()==(native/"src/engine/render/layered-editor.js").read_bytes()
needle="const paint=createRoomVisualPainter({setContext:context=>{g=context},revealVisual,overridePaints,profiling,costs});"
assert source.read_text().count(needle)==1
hook="""globalThis.__cabinetOriginalCapture={
 step(a0,a1){for(const [i,a] of [[0,a0],[1,a1]]){if(!Number.isFinite(a)||a<0||a>1.9)throw Error('Invalid drawer source age');paint(visuals.get('cabinet-drawer-'+i),0,a,true);}},
 state(){return [0,1].map(i=>{const o=visuals.get('cabinet-drawer-'+i),r=o.c.getBoundingClientRect(),s=getComputedStyle(o.c);return {id:o.id,at:o.at,clock:clock.time,box:[r.x,r.y,r.width,r.height],size:[o.c.width,o.c.height],z:+s.zIndex,transform:s.transform,visible:s.visibility,canvas:o.c.toDataURL()};})}
};"""
source.write_text(source.read_text().replace(needle,needle+"\n"+hook))
(root/"index.html").write_bytes((native/"index.html").read_bytes())
subprocess.run(["node",str(native/"tools/build_runtime.mjs"),str(root),"66848c480d9c"],cwd=native,check=True)
out=P("_cabinet");out.mkdir()
frozen=P("harness/labs/world/art/frozen-c75")
canonical_path=frozen/"table-consolidated-2.webp";assert sha(canonical_path.read_bytes())=="7ce457cd2820383513842c34cdf34fd3faf6e18e0c05f60f4d81394563efd425"
selected_path=P("_selected/patch/test/study-workshop-variant/table-consolidated-2.webp");assert sha(selected_path.read_bytes())=="ec6f9428859762dbae427d9f25b25750de8d1fdaadd802b47acb527d92116cce"
canonical=Image.open(canonical_path).convert("RGBA");selected=Image.open(selected_path).convert("RGBA")
assert canonical.size==selected.size==(1793,957)
m=json.loads((frozen/"world.json").read_text());assert ["table-consolidated-2",159,219,1952,1176] in m["layers"]
members=[x for x in m["captureMembers"] if x["capture"] in [f"table-{i}" for i in range(6)]]
assert [{"id":"layered-cabinet-drawer-0","z":740,"order":114,"originalBand":"table","capture":"table-1"},{"id":"layered-cabinet-drawer-1","z":750,"order":115,"originalBand":"table","capture":"table-1"}]==[x for x in members if x["id"].startswith("layered-cabinet-drawer-")]
ids=[["layered-cabinet-drawer-0"],["layered-cabinet-drawer-1"]]
group=lambda i:[x["id"] for x in members if x["capture"]==f"table-{i}"]
under_ids=[x["id"] for x in members if x["capture"]=="table-1" and (x["z"],x["order"])<(740,114)]
post_ids=[x["id"] for x in members if x["capture"]=="table-1" and (x["z"],x["order"])>(750,115)]
assert set(under_ids+post_ids+ids[0]+ids[1])==set(group(1))
rect=(1746,696,1878,828);css={"x":1164,"y":464,"width":88,"height":88};reg=tuple(v-(159 if i%2==0 else 219) for i,v in enumerate(rect))
def mix(*images):
 im=Image.new("RGBA",(rect[2]-rect[0],rect[3]-rect[1]))
 for x in images:im.alpha_composite(x)
 return im
def extent(im):
 boxes=[x.getbbox() for x in im.split()];boxes=[x for x in boxes if x]
 return None if not boxes else [min(x[0] for x in boxes),min(x[1] for x in boxes),max(x[2] for x in boxes),max(x[3] for x in boxes)]
server=server_for(root)
with sync_playwright() as pw:
 b=pw.chromium.launch(channel="chrome")
 p=b.new_page(viewport={"width":1400,"height":862},device_scale_factor=1.5)
 p.add_init_script("""const orig=requestAnimationFrame;window.requestAnimationFrame=f=>orig(t=>{if(!window.stopFrames)f(t)})""")
 p.goto(f"http://127.0.0.1:{server.server_port}/?{QUERY}");p.wait_for_function(READY,timeout=120000);p.wait_for_function("!!window.__cabinetOriginalCapture");p.wait_for_timeout(1500)
 p.evaluate("window.stopFrames=true;document.getAnimations().forEach(a=>a.pause())")
 states=p.evaluate("__cabinetOriginalCapture.state()")
 report={"registration":[{k:v for k,v in q.items() if k!="canvas"} for q in states]}
 print("REGISTRATION",json.dumps(report["registration"]),flush=True)
 assert [q["z"] for q in states]==[740,750] and all(q["visible"]=="visible" for q in states)
 p.evaluate("""()=>{const s=document.querySelector('#layered-stage');for(const e of document.querySelectorAll('body *'))if(!e.contains(s)&&!s.contains(e))e.style.setProperty('display','none','important');document.querySelector('#daily-deep-dive')?.remove();}""")
 p.add_style_tag(content="html,body,body *:has(#layered-stage),#layered-stage{background:transparent!important}")
 def capture(ids):
  p.evaluate("""ids=>{const s=document.querySelector('#layered-stage'),set=new Set(ids);for(const e of s.children)e.dataset.cabinetProof=set.has(e.id)?'1':'0';}""",ids)
  style=p.add_style_tag(content='#layered-stage > :not([data-cabinet-proof="1"]){opacity:0!important}')
  p.wait_for_timeout(34)
  im=Image.open(io.BytesIO(p.screenshot(omit_background=True,clip=css))).convert("RGBA")
  style.evaluate("e=>e.remove()")
  assert im.size==(132,132);return im
 def step(a0,a1):
  return p.evaluate("""ages=>{const allowed=[document.querySelector('#layered-cabinet-drawer-0'),document.querySelector('#layered-cabinet-drawer-1')],methods=['clearRect','fillRect','fill','stroke','drawImage','strokeRect','putImageData'],saved=new Map(),writes=[];
   for(const m of methods){const o=CanvasRenderingContext2D.prototype[m];saved.set(m,o);CanvasRenderingContext2D.prototype[m]=function(...a){writes.push({m,owner:allowed.indexOf(this.canvas)});return o.apply(this,a)}}
   try{__cabinetOriginalCapture.step(...ages)}finally{for(const [m,o] of saved)CanvasRenderingContext2D.prototype[m]=o}
   return writes;}""",[a0,a1])
 step(1.9,1.9);g0=capture(group(0));others=[capture(group(i)) for i in (2,3,4,5)]
 native_idle=mix(g0,capture(group(1)),*others)
 under=mix(g0,capture(under_ids));post=mix(capture(post_ids),*others)
 frames=[[],[]];records=[]
 for i in range(58):
  age=min(i/30,1.9);writes=step(age,age)
  assert writes and all(w["owner"] in (0,1) for w in writes),writes
  for j in range(2):frames[j].append(capture(ids[j]))
  records.append({"frame":i,"age":age,"writeOwners":sorted(set(w["owner"] for w in writes))})
 assert frames[0][0].tobytes()==frames[0][-1].tobytes() and frames[1][0].tobytes()==frames[1][-1].tobytes()
 masks=[]
 for fs in frames:
  mask=Image.new("L",fs[0].size)
  for image in fs:mask=ImageChops.lighter(mask,image.getchannel("A"))
  masks.append(mask.point(lambda x:255 if x else 0))
 union=ImageChops.lighter(*masks);bounds=union.getbbox();assert bounds
 assert bounds[0]>2 and bounds[1]>2 and bounds[2]<130 and bounds[3]<130,bounds
 tight=(bounds[0]-2,bounds[1]-2,bounds[2]+2,bounds[3]+2);assert bounds[0]>=0
 canonical_crop=canonical.crop(reg);selected_crop=selected.crop(reg)
 for ch in ImageChops.difference(canonical_crop,selected_crop).split():assert ImageChops.multiply(ch,union).getbbox() is None,"Selected triple table changed cabinet source support"
 # Canonical selected bytes outside source support are retained; no other
 # table artwork becomes dynamic. Within union, use original under/post.
 fixed_under=selected_crop.copy();fixed_under.paste(under,(0,0),union)
 fixed_post=Image.new("RGBA",post.size);fixed_post.paste(post,(0,0),union)
 results=[]
 for i,j in [(0,0),(8,0),(0,16),(18,18),(25,10),(40,25),(56,57),(57,57)]:
  step(min(i/30,1.9),min(j/30,1.9))
  actual=mix(g0,capture(group(1)),*others)
  reconstructed=mix(under,frames[0][i],frames[1][j],post)
  actual_pixel=actual.load();rec=reconstructed.load();err=[]
  for y in range(union.height):
   for x in range(union.width):
    if union.getpixel((x,y)):
     a=actual_pixel[x,y];bq=rec[x,y]
     err.extend(abs(round(a[k]*a[3]/255)-round(bq[k]*bq[3]/255)) for k in range(3));err.append(abs(a[3]-bq[3]))
  err.sort();results.append({"i":i,"j":j,"meanPremul":sum(err)/len(err),"p95":err[int(.95*(len(err)-1))],"max":max(err)})
  if (i,j)==(18,18):actual.crop(tight).save(out/"native-both.png");reconstructed.crop(tight).save(out/"reconstructed-both.png")
 assert all(q["meanPremul"]<=1.5 and q["p95"]<=4 and q["max"]<=18 for q in results),results
 # Source-layer overlap is explicit. If later original foreground exists,
 # retain its alpha as final post pass rather than overlaying drawers.
 overlap=sum(x!=0 for x in ImageChops.multiply(*masks).getdata())
 foreground=sum(x!=0 for x in ImageChops.multiply(union,post.getchannel("A")).getdata())
 support=[rect[0]+tight[0],rect[1]+tight[1],rect[0]+tight[2],rect[1]+tight[3]]
 plateSupport=[x-(159 if i%2==0 else 219) for i,x in enumerate(support)]
 cell=[tight[2]-tight[0],tight[3]-tight[1]];pad=2;stride=[cell[0]+2*pad,cell[1]+2*pad];cols=11
 cels=[x.crop(tight) for fs in frames for x in fs]+[fixed_under.crop(tight),fixed_post.crop(tight)]
 rows=(len(cels)+cols-1)//cols;atlas=Image.new("RGBA",(cols*stride[0],rows*stride[1]))
 for i,im in enumerate(cels):
  x=(i%cols)*stride[0]+pad;y=(i//cols)*stride[1]+pad;atlas.paste(im,(x,y));w,h=cell
  atlas.paste(im.crop((0,0,1,h)).resize((pad,h)),(x-pad,y));atlas.paste(im.crop((w-1,0,w,h)).resize((pad,h)),(x+w,y))
  atlas.paste(atlas.crop((x-pad,y,x+w+pad,y+1)).resize((w+2*pad,pad)),(x-pad,y-pad));atlas.paste(atlas.crop((x-pad,y+h-1,x+w+pad,y+h)).resize((w+2*pad,pad)),(x-pad,y+h))
 dest=out/"cabinet-cels.webp";atlas.save(dest,lossless=True,method=2,exact=True)
 assert Image.open(dest).convert("RGBA").tobytes()==atlas.tobytes()
 report.update({"sourceCommit":"465a3e0416a4e32a55339a77a1b290f27d6ffcc1","duration":1.9,"fps":30,"atlasSHA256":sha(dest.read_bytes()),"atlasBytes":dest.stat().st_size,"atlasSize":list(atlas.size),"deviceCrop":support,"plateCrop":plateSupport,"cell":cell,"stride":stride,"padding":pad,"cols":cols,"count":len(cels),"sourceOverlapPixels":overlap,"foregroundOverlapPixels":foreground,"sourceSupportPixels":sum(x!=0 for x in union.getdata()),"nativeCompositions":results,"records":records,"cellSHA256":[sha(x.tobytes()) for x in cels],"selectedTableSHA256":sha(selected_path.read_bytes())})
 p.close()
 # Actual original trusted clicks (normal scheduler, no controlled hook).
 p=b.new_page(viewport={"width":1400,"height":862},device_scale_factor=1.5)
 p.goto(f"http://127.0.0.1:{server.server_port}/?{QUERY}");p.wait_for_function(READY,timeout=120000)
 p.wait_for_function("!!window.__cabinetOriginalCapture");p.wait_for_timeout(400)
 baseline=p.evaluate("__cabinetOriginalCapture.state()")
 for j,y in [(0,30),(1,45)]:
  bq=baseline[j]["box"];p.mouse.click(bq[0]+bq[2]*26/61,bq[1]+bq[3]*y/72)
  p.wait_for_function("x=>__cabinetOriginalCapture.state()[x.i].at>x.old",arg={"i":j,"old":baseline[j]["at"]},timeout=10000)
  state=p.evaluate("__cabinetOriginalCapture.state()")
  assert state[1-j]["at"]==baseline[1-j]["at"],state
  p.wait_for_timeout(250);active=p.evaluate("__cabinetOriginalCapture.state()")[j]
  # Native compositor may use a registered direct-motion transform; live
  # receipt + changed rendered canvas/transform verifies the actual owner.
  assert active["canvas"]!=baseline[j]["canvas"] or active["transform"]!=baseline[j]["transform"],"Trusted drawer source did not move"
  p.mouse.click(bq[0]+bq[2]*26/61,bq[1]+bq[3]*y/72)
  p.wait_for_function("x=>__cabinetOriginalCapture.state()[x.i].at>x.old",arg={"i":j,"old":state[j]["at"]},timeout=10000)
  p.wait_for_function("x=>{const q=__cabinetOriginalCapture.state()[x.i];return q.clock-q.at>=2.0&&q.canvas===x.canvas&&q.transform===x.transform}",arg={"i":j,"canvas":baseline[j]["canvas"],"transform":baseline[j]["transform"]},timeout=20000)
  baseline=p.evaluate("__cabinetOriginalCapture.state()")
  report.setdefault("trusted",[]).append({"drawer":j,"retrigger":True,"returnExact":True})
 p.close();b.close()
(out/"cabinet-cels.json").write_text(json.dumps(report,separators=(",",":")))
print("REPORT",json.dumps({k:v for k,v in report.items() if k not in ("records","cellSHA256")}),flush=True)
server.shutdown();server.server_close()
