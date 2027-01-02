"""Capture locally composited, source-authored satellite dish animation cels.

Pinned native build is generated first and independently verified. Instrument
only its staged copy to expose the existing original paint closure with a
controlled time. A separate trusted click verifies the original action and retrigger guard; cels use its exact source-local age. The motion
formula, authored art and original CSS/Canvas compositing are unchanged.
The generated cels replace, not overlay, the entire localized base crop.
"""
import base64, hashlib, io, json, pathlib, subprocess, sys
from PIL import Image, ImageChops
from playwright.sync_api import sync_playwright

native=pathlib.Path("native").resolve()
root=native/"candidate-site"
sys.path.insert(0,str(native/"tools"))
from renderer_acceptance import artifact,server_for
from native_device_gate import QUERY,READY
assert artifact(root)["revision"]=="66848c480d9c"
bundle=root/"src/app/main.66848c480d9c.js"
assert hashlib.sha256(bundle.read_bytes()).hexdigest()=="0401ca1f30390f5bb2726618bea477d0721f99324eb4b4c9ee97f50a15864c4d"
source=root/"src/rooms/kitchen/kitchen-legacy-motion.js"
assert source.read_bytes()==(native/"src/rooms/kitchen/kitchen-legacy-motion.js").read_bytes()
needle="  if(retained)retained.restore=()=>paint(retained.time,lastAge);"
assert source.read_text().count(needle)==1
hook="""  // Test-only capture: no modification to original painter or trusted click.
  if(id==='satellite-dish')globalThis.__dishOriginalCapture={
   started:()=>starts.get('dish'),
   step(seconds){
    // The exact original paint closure only examines age('dish') in
    // this effect. Isolate that input without unrelated pointer effects.
    if(!Number.isFinite(seconds)||seconds<0||seconds>2.65)throw new Error('Invalid source phase');
    changed=new Set();
    previous=new Set([part('satellite-dish').sprite,part('dish-receiver').sprite]);
    paint(seconds,name=>name==='dish'?seconds:Infinity);
    restoreInactive();
   }
  };
"""
source.write_text(source.read_text().replace(needle,hook+needle))
# Re-bundle staged sources only; do not modify pinned authoring checkout.
# build_runtime also transforms index; it expects the original HTML.
(root/"index.html").write_bytes((native/"index.html").read_bytes())
subprocess.run(["node",str(native/"tools/build_runtime.mjs"),str(root),"66848c480d9c"],cwd=native,check=True)

out=pathlib.Path("_dish-cels");out.mkdir()
frozen=pathlib.Path("harness/labs/world/art/frozen-c75")
m=json.loads((frozen/"world.json").read_text())
plate_path=frozen/"base-consolidated-0.webp"
assert hashlib.sha256(plate_path.read_bytes()).hexdigest()=="9e59ed9db971ce8520e76303c9c9ef44200d59c557fcadc9f201efb9645af1b3"
plate=Image.open(plate_path).convert("RGBA")
groups=[x for x in m["captureMembers"] if x["capture"] in ("base-1","base-2","base-3")]
# Strict superset of original effect canvas, dish and receiver, on even CSS
# boundaries at the actual frozen source DPR 1.5. Guard texels are included.
rect=(660,48,825,195); css={"x":440,"y":32,"width":110,"height":98}
region=tuple(v-(61 if i%2==0 else 22) for i,v in enumerate(rect))
canonical=plate.crop(region)
def bbox(a,b):
 d=ImageChops.difference(a,b); boxes=[ch.getbbox() for ch in d.split()]
 boxes=[r for r in boxes if r]
 return None if not boxes else (min(r[0] for r in boxes),min(r[1] for r in boxes),max(r[2] for r in boxes),max(r[3] for r in boxes))
def sha(v):return hashlib.sha256(v).hexdigest()
server=server_for(root)
with sync_playwright() as pw:
 b=pw.chromium.launch(channel="chrome")
 p=b.new_page(viewport={"width":1400,"height":862},device_scale_factor=1.5)
 p.add_init_script("""const orig=requestAnimationFrame;window.requestAnimationFrame=f=>orig(t=>{if(!window.stopFrames)f(t)})""")
 p.goto(f"http://127.0.0.1:{server.server_port}/?{QUERY}")
 p.wait_for_function(READY,timeout=120000);p.wait_for_function("!!window.__dishOriginalCapture")
 p.wait_for_timeout(1500)
 p.evaluate("window.stopFrames=true;document.getAnimations().forEach(a=>a.pause())")
 p.add_style_tag(content="html,body,body *:has(#layered-stage),#layered-stage{background:transparent!important}")
 p.evaluate("""groups=>{const stage=document.querySelector('#layered-stage');const ids=new Map(groups.map(x=>[x.id,x.capture]));
 for(const e of stage.children)e.dataset.dishCapture=ids.get(e.id)??'none';
 document.querySelectorAll('#kitchen-sprites canvas[data-motion=clock-face],[data-kitchen-part^=cherry-stool-],[data-kitchen-part^=hanging-pan-],[data-kitchen-part=refrigerator-door]').forEach(c=>c.style.opacity='0');
 }""",groups)
 def capture(group,clip=False):
  style=p.add_style_tag(content=f'#layered-stage > :not([data-dish-capture="{group}"]){{opacity:0!important}}')
  p.wait_for_timeout(34)
  img=Image.open(io.BytesIO(p.screenshot(omit_background=True,**({"clip":css} if clip else {})))).convert("RGBA")
  style.evaluate("e=>e.remove()");return img
 const_idle=p.evaluate("""()=>['satellite-dish','dish-receiver'].map(id=>{const e=document.querySelector('#kitchen-sprites [data-kitchen-part="'+id+'"]'),r=e.getBoundingClientRect(),s=getComputedStyle(e);return [r.x,r.y,r.width,r.height,s.opacity,s.rotate,s.translate]})""")
 assert all(row[4]=="1" for row in const_idle)
 before1=capture("base-1")
 before2=capture("base-2")
 before3=capture("base-3")
 before=before1.copy();before.alpha_composite(before2);before.alpha_composite(before3)
 before_crop=before.crop(rect)
 before_diff=bbox(before_crop,canonical)
 print("idle canonical crop diff",before_diff,ImageChops.difference(before_crop,canonical).getextrema())
 before_crop.save(out/"native-phase-zero.png");canonical.save(out/"canonical-phase-zero.png")
 # Exact old dish silhouette crop must match canonical RGBA. A nearby
 # unrelated transparent antialias texel can differ in straight RGB by
 # 255 while contributing <=1 premultiplied unit; preserve canonical there.
 assert bbox(before.crop((712,93,792,173)),plate.crop((651,71,731,151))) is None
 baseline_mismatch=ImageChops.difference(before_crop,canonical)
 baseline_mask=baseline_mismatch.split()[0]
 for ch in baseline_mismatch.split()[1:]:baseline_mask=ImageChops.lighter(baseline_mask,ch)
 baseline_mask=baseline_mask.point(lambda x:255 if x else 0)
 before_crop.save(out/"native-idle.png")

 canonical.save(out/"idle.png")
 cells=[canonical];records=[]
 fixed2=before2.crop(rect);fixed3=before3.crop(rect)
 max_extent=[rect[2],rect[3],rect[0],rect[1]]
 # Original configured cooking pass is 24/30 Hz; sample 30 Hz for identical
 # duration and temporal granularity. Explicit final inactive frame.
 for i in range(1,81):
  seconds=min(i/30,2.65)
  # Source-local proof: intercept synchronous painter writes and DOM style
  # mutations; only the original motion canvas and two authored faded parts
  # may change. The native browser can alter unrelated antialias pixels
  # when opacity changes compositor layer allocation; those are recorded
  # but never baked outside the authored support boxes.
  writes=p.evaluate("""seconds=>{
   const canvas=document.querySelector('#kitchen-sprites [data-motion="satellite-dish"]'),
     dish=document.querySelector('#kitchen-sprites [data-kitchen-part="satellite-dish"]'),
     receiver=document.querySelector('#kitchen-sprites [data-kitchen-part="dish-receiver"]'),
     observer=new MutationObserver(()=>{}), records=[],methods=['clearRect','fillRect','fill','stroke','drawImage','strokeRect','putImageData'],saved=new Map();
   observer.observe(document.querySelector('#layered-stage'),{attributes:true,childList:true,subtree:true});
   for(const m of methods){const orig=CanvasRenderingContext2D.prototype[m];saved.set(m,orig);CanvasRenderingContext2D.prototype[m]=function(...a){records.push({m,owned:this.canvas===canvas});return orig.apply(this,a)};}
   try{window.__dishOriginalCapture.step(seconds);}
   finally{for(const [m,orig]of saved)CanvasRenderingContext2D.prototype[m]=orig;}
   const mutations=observer.takeRecords().map(r=>({attribute:r.attributeName,owned:r.target===dish||r.target===receiver||r.target===canvas,type:r.type}));observer.disconnect();
   const pixels=canvas.getContext('2d').getImageData(0,0,canvas.width,canvas.height).data;let minx=canvas.width,miny=canvas.height,maxx=-1,maxy=-1;
   for(let y=0;y<canvas.height;y++)for(let x=0;x<canvas.width;x++)if(pixels[(y*canvas.width+x)*4+3]){minx=Math.min(minx,x);miny=Math.min(miny,y);maxx=Math.max(maxx,x);maxy=Math.max(maxy,y);}
   const rect=canvas.getBoundingClientRect(),alpha=maxx<0?null:[Math.floor((rect.x+minx/canvas.width*rect.width)*1.5)-2,Math.floor((rect.y+miny/canvas.height*rect.height)*1.5)-2,Math.ceil((rect.x+(maxx+1)/canvas.width*rect.width)*1.5)+2,Math.ceil((rect.y+(maxy+1)/canvas.height*rect.height)*1.5)+2];
   return {records,mutations,alpha};
  }""",seconds)
  assert all(r["owned"] for r in writes["records"]),(i,writes)
  assert all(r["owned"] and r["type"]=="attributes" and r["attribute"] in ("style","hidden") for r in writes["mutations"]),(i,writes)
  full1=capture("base-1");full=full1.copy();full.alpha_composite(before2);full.alpha_composite(before3)
  native_sample=full.crop(rect)
  # The exact idle dish source support was proven against the frozen
  # canonical plate. The original painter's projected nonzero alpha
  # gives its other possible write bounds. Neither can escape crop.
  support=Image.new("L",canonical.size)
  for q in [(710,91,794,175),writes["alpha"]]:
   if q is None:continue
   assert rect[0]<=q[0]<q[2]<=rect[2] and rect[1]<=q[1]<q[3]<=rect[3],(i,q)
   support.paste(255,(q[0]-rect[0],q[1]-rect[1],q[2]-rect[0],q[3]-rect[1]))
  changed=ImageChops.difference(native_sample,before_crop).split()
  mask=changed[0]
  for ch in changed[1:]:mask=ImageChops.lighter(mask,ch)
  mask=mask.point(lambda x:255 if x else 0)
  # Never migrate any change outside demonstrably authored support.
  mask=ImageChops.multiply(mask,support)
  sample=canonical.copy();sample.paste(native_sample,(0,0),mask)
  for ch in ImageChops.difference(sample,native_sample).split():assert ImageChops.multiply(ch,mask).getbbox() is None
  for ch in ImageChops.difference(sample,canonical).split():assert ImageChops.multiply(ch,ImageChops.invert(mask)).getbbox() is None
  actual_diff=bbox(full,before)
  if actual_diff and i in (1,10,20,30,40,50,60,70,79,80):
   rawdiff=ImageChops.difference(full,before);rawdiff.paste((0,0,0,0),rect)
   print("SOURCE_COMPOSITOR_DRIFT",i,bbox(rawdiff,Image.new("RGBA",rawdiff.size)),rawdiff.getextrema(),"authored",writes["alpha"])
  # At the inactive endpoint, source returns an empty animation Canvas
  # and its two original fully visible DOM sprites. Browser compositor
  # grouping can retain tiny antialias differences after a nontrivial
  # opacity cycle; the native product returns its unchanged canonical
  # idle source instead of baking compositor-history noise into idle.
  finalSourceDrift=None
  if i==80:
   assert writes["alpha"] is None
   end=p.evaluate("""()=>['satellite-dish','dish-receiver'].map(id=>{const e=document.querySelector('#kitchen-sprites [data-kitchen-part="'+id+'"]'),r=e.getBoundingClientRect(),s=getComputedStyle(e);return [r.x,r.y,r.width,r.height,s.opacity,s.rotate,s.translate]})""")
   assert [r[:5] for r in end]==[r[:5] for r in const_idle],(end,const_idle)
   # Original restoreInactive resets rotate/transformOrigin style; 0deg
   # and none are the same visible identity at the exact registered box.
   assert all(r[5]=="none" or float(r[5].removesuffix("deg"))==0 for r in end+const_idle),(end,const_idle)
   finalSourceDrift={"bbox":bbox(sample,canonical),"extrema":ImageChops.difference(sample,canonical).getextrema()}
   print("FINAL_SOURCE_IDLE_STATE",end,finalSourceDrift)
   sample=canonical.copy()
  local=bbox(sample,canonical)
  if local:max_extent=[min(max_extent[0],local[0]+rect[0]),min(max_extent[1],local[1]+rect[1]),max(max_extent[2],local[2]+rect[0]),max(max_extent[3],local[3]+rect[1])]
  assert sample.size==canonical.size
  diff=bbox(sample,canonical)
  if diff:assert diff[0]>=2 and diff[1]>=2 and diff[2]<=sample.width-2 and diff[3]<=sample.height-2,(i,diff)
  if i==80: assert diff is None,(i,diff)
  records.append({"frame":i,"seconds":seconds,"localDiff":diff,"rgbaSHA256":sha(sample.tobytes()),"sourceAlphaRect":writes["alpha"],"sourceCanvasWrites":len(writes["records"]),"sourceDOMMutations":len(writes["mutations"]),"finalSourceCompositorDrift":finalSourceDrift})
  cells.append(sample)
 assert sum(c.tobytes()!=canonical.tobytes() for c in cells)>70
 # Independently exercise trusted original pointer action after source
 # capture. No input-side scenery drift enters the isolated authored cels.
 hit=p.locator('#kitchen-sprites [data-kitchen-part="satellite-dish"]').bounding_box()
 assert hit
 assert p.evaluate("window.__dishOriginalCapture.started()===undefined")
 p.mouse.click(hit["x"]+hit["width"]/2,hit["y"]+hit["height"]/2)
 started=p.evaluate("window.__dishOriginalCapture.started()");assert isinstance(started,(int,float)),started
 p.mouse.click(hit["x"]+hit["width"]/2,hit["y"]+hit["height"]/2)
 assert p.evaluate("window.__dishOriginalCapture.started()")==started
 p.wait_for_timeout(2700)
 p.mouse.click(hit["x"]+hit["width"]/2,hit["y"]+hit["height"]/2)
 assert p.evaluate("window.__dishOriginalCapture.started()")>started+2.65
 b.close()
 server.shutdown();server.server_close()
# Lossless compact atlas using RGBA with exact RGB underneath alpha. Add
# 2px gutters for linear texture sampling; exact outer edge is frozen art.
tight=(max_extent[0]-3,max_extent[1]-3,max_extent[2]+3,max_extent[3]+3)
assert rect[0]<=tight[0]<tight[2]<=rect[2] and rect[1]<=tight[1]<tight[3]<=rect[3],(rect,tight)
crop=(tight[0]-rect[0],tight[1]-rect[1],tight[2]-rect[0],tight[3]-rect[1])
cells=[c.crop(crop) for c in cells];canonical=cells[0]
rect=tight;region=tuple(v-(61 if i%2==0 else 22) for i,v in enumerate(rect))
for record,cell in zip(records,cells[1:]):
 record["localDiff"]=bbox(cell,canonical);record["rgbaSHA256"]=sha(cell.tobytes())
w,h=canonical.size;strideW=w+4;strideH=h+4;cols=9;rows=9
atlas=Image.new("RGBA",(cols*strideW,rows*strideH))
for i,cell in enumerate(cells):
 x=(i%cols)*strideW+2;y=(i//cols)*strideH+2
 atlas.paste(cell,(x,y))
 atlas.paste(cell.crop((0,0,w,1)).resize((w,2)),(x,y-2))
 atlas.paste(cell.crop((0,h-1,w,h)).resize((w,2)),(x,y+h))
 atlas.paste(cell.crop((0,0,1,h)).resize((2,h)),(x-2,y))
 atlas.paste(cell.crop((w-1,0,w,h)).resize((2,h)),(x+w,y))
 for dx,dy,cx,cy in [(-2,-2,0,0),(w,-2,w-1,0),(-2,h,0,h-1),(w,h,w-1,h-1)]:
  atlas.paste(cell.crop((cx,cy,cx+1,cy+1)).resize((2,2)),(x+dx,y+dy))
atlas.save(out/"dish-cels.webp",lossless=True,quality=100,method=6,exact=True)
reloaded=Image.open(out/"dish-cels.webp").convert("RGBA")
assert bbox(atlas,reloaded) is None
manifest={"sourceCommit":"465a3e0416a4e32a55339a77a1b290f27d6ffcc1","sourceBundle":"0401ca1f30390f5bb2726618bea477d0721f99324eb4b4c9ee97f50a15864c4d","canonicalPlateSHA256":sha(plate_path.read_bytes()),"cropDevice":rect,"cropPlate":region,"extent":max_extent,"duration":2.65,"fps":30,"count":81,"cell":[w,h],"stride":[strideW,strideH],"padding":2,"cols":cols,"rows":rows,"atlasSize":list(atlas.size),"atlasSHA256":sha((out/"dish-cels.webp").read_bytes()),"decodedRGBABytes":len(atlas.tobytes()),"idleRGBA":sha(canonical.tobytes()),"records":records}
(out/"dish-cels.json").write_text(json.dumps(manifest,indent=2)+"\n")
print("CEL_REPORT",json.dumps({k:v for k,v in manifest.items() if k!="records"}))
# Connector retrieval of only small lossless atlas and manifest via chunked
# log records. Actual visual artifacts uploaded separately for inspection.
for filename in ("dish-cels.webp","dish-cels.json"):
 raw=(out/filename).read_bytes()
 enc=base64.b64encode(raw).decode("ascii")
 chunks=[enc[i:i+24000] for i in range(0,len(enc),24000)]
 for i,chunk in enumerate(chunks): print("CEL_ASSET",filename,i,len(chunks),sha(raw),chunk)
