"""Original source capture only. No live publication."""
import base64,json,pathlib,sys,io,hashlib
from PIL import Image,ImageChops
from playwright.sync_api import sync_playwright
sys.path.insert(0,str(pathlib.Path("native/tools").resolve()))
from renderer_acceptance import artifact,server_for
from native_device_gate import QUERY,READY
root=pathlib.Path("native/candidate-site").resolve();assert artifact(root)["revision"]=="66848c480d9c"
out=pathlib.Path("_tableLight");out.mkdir()
server=server_for(root)
with sync_playwright() as pw:
 b=pw.chromium.launch(channel="chrome")
 p=b.new_page(viewport={"width":1400,"height":862},device_scale_factor=1.5)
 p.add_init_script("""const orig=requestAnimationFrame;window.requestAnimationFrame=f=>orig(t=>{if(!window.stopFrames)f(t)})""")
 p.goto(f"http://127.0.0.1:{server.server_port}/?{QUERY}")
 p.wait_for_function(READY,timeout=120000)
 p.wait_for_function("document.querySelector('#layered-blossom-tree').dataset.swayReady==='true'")
 p.wait_for_timeout(1500)
 p.evaluate("window.stopFrames=true;document.getAnimations().forEach(a=>{a.pause();if(a.animationName==='realm-water-fall')a.currentTime=0})")
 frozen=pathlib.Path("harness/labs/world/art/frozen-c75")
 m=json.loads((frozen/"world.json").read_text())
 rack=pathlib.Path("harness/labs/world/art/optional-server-rack")
 canonical=Image.open(frozen/"table-consolidated-2.webp").convert("RGBA")
 prior=Image.open(rack/"table-consolidated-2.webp").convert("RGBA")
 assert hashlib.sha256((frozen/"table-consolidated-2.webp").read_bytes()).hexdigest()=="7ce457cd2820383513842c34cdf34fd3faf6e18e0c05f60f4d81394563efd425"
 assert hashlib.sha256((rack/"table-consolidated-2.webp").read_bytes()).hexdigest()=="2249e092ca03b3de40c211508702c6f277846f5b69393fd2e7d59d6d130fa46c"
 groups=[x for x in m["captureMembers"] if x["capture"] in tuple("table-"+str(j) for j in range(6))]
 p.add_style_tag(content="html,body,body *:has(#layered-stage),#layered-stage{background:transparent!important}")
 data=p.evaluate("""groups=>{const stage=document.querySelector('#layered-stage'),table=document.querySelector('#layered-coffee-table'),light=table.nextElementSibling,clear=document.querySelector('#realm-coffee-table-clear'),r=stage.getBoundingClientRect();
 if(light?.tagName!=='CANVAS'||light.id||+getComputedStyle(light).zIndex!==550||light.nextElementSibling!==clear)throw Error("Original table-light sibling registration changed");
 const ids=new Map(groups.filter(x=>x.id).map(x=>[x.id,x.capture]));
 for(const e of stage.children)e.dataset.tableCapture=e===light?'table-0':(ids.get(e.id)??'none');
 light.dataset.qualifiedTableLight='true';
 const one=e=>{const b=e.getBoundingClientRect(),s=getComputedStyle(e);return {tag:e.tagName,id:e.id,attrs:[...e.attributes].map(x=>[x.name,x.value]),device:[b.x*devicePixelRatio,b.y*devicePixelRatio,b.width*devicePixelRatio,b.height*devicePixelRatio],world:[b.x-r.x,b.y-r.y,b.width,b.height],z:s.zIndex,visibility:s.visibility,opacity:s.opacity,size:[e.width??null,e.height??null]};};
 return {table:one(table),light:one(light),clear:one(clear),stage:[r.x,r.y,r.width,r.height],unmatched:groups.filter(x=>x.id&&!document.getElementById(x.id)).map(x=>x.id)};}""",groups)
 print("REGISTRATION",json.dumps(data),flush=True);(out/"registration.json").write_text(json.dumps(data,indent=2))
 assert not data["unmatched"],data
 p.screenshot(path=str(out/"whole.png"))
 # Reproduce exact grouped source composition, separately preserving unrelated
 # dynamic members. Compare only region of table-light where those are absent.
 def capture(group):
  style=p.add_style_tag(content=f'#layered-stage > :not([data-table-capture="{group}"]){{opacity:0!important}}')
  p.wait_for_timeout(120)
  layer=Image.open(io.BytesIO(p.screenshot(omit_background=True))).convert("RGBA")
  style.evaluate("e=>e.remove()");return layer
 rows=[capture("table-"+str(j)) for j in range(6)]
 before=Image.new("RGBA",(2100,1293))
 for layer in rows:before.alpha_composite(layer)
 p.evaluate("document.querySelector('[data-qualified-table-light]').style.setProperty('opacity','0','important')")
 noLight=capture("table-0")
 after=Image.new("RGBA",(2100,1293));after.alpha_composite(noLight)
 for layer in rows[1:]:after.alpha_composite(layer)
 def diffbox(a,b):
  boxes=[c.getbbox() for c in ImageChops.difference(a,b).split()];boxes=[q for q in boxes if q]
  return None if not boxes else (min(q[0] for q in boxes),min(q[1] for q in boxes),max(q[2] for q in boxes),max(q[3] for q in boxes))
 box=diffbox(before,after);assert box
 x,y,w,h=data["light"]["device"]
 from math import floor,ceil
 whole=(floor(x)-2,floor(y)-2,ceil(x+w)+2,ceil(y+h)+2)
 # Original tableLightDirtyRect = [50,0,225,120], in intrinsic 300x216.
 full=(floor(x+50*w/300)-2,floor(y)-2,ceil(x+275*w/300)+2,ceil(y+120*h/216)+2)
 assert full[0]<=box[0]<box[2]<=full[2] and full[1]<=box[1]<box[3]<=full[3],(box,full)
 # Complete original effect envelope: all table light art clipped to canvas;
 # take full world registered projection plus transparent gutter.
 px,py=159,219;region=(full[0]-px,full[1]-py,full[2]-px,full[3]-py)
 assert region[0]>=0 and region[1]>=0 and region[2]<=prior.width and region[3]<=prior.height
 c=canonical.crop(region);v=prior.crop(region);assert ImageChops.difference(c,v).getextrema()==((0,0),)*4,"rack changed unrelated coffee table"
 src=after.crop(full);layerOthers=Image.new("RGBA",(2100,1293))
 for layer in rows[1:]:layerOthers.alpha_composite(layer)
 others=layerOthers.crop(full)
 b0=before.crop(full)
 print("REGION",region,"SOURCE_DIFF_BOX",box,"AFTER_ALPHA",src.getchannel("A").getbbox(),"OTHERS_ALPHA",others.getchannel("A").getbbox(),"CANON_ALPHA",c.getchannel("A").getbbox(),"BEFORE_ALPHA",b0.getchannel("A").getbbox(),flush=True)
 # If other art occupies any pixels in this entire envelope, we keep exact
 # original no-light composited crop rather than setting a guessed alpha mask.
 for name,img in [("table-light-canonical",c),("table-light-native-before",b0),("table-light-native-clean",src),("table-light-other-layers",others)]:img.save(out/(name+".png"))
 raw=(out/"table-light-native-clean.png").read_bytes();print("ASSET table-light-native-clean.png",hashlib.sha256(raw).hexdigest(),base64.b64encode(raw).decode(),flush=True)
 report={"source":"465a3e0416a4e32a55339a77a1b290f27d6ffcc1","deviceRegion":full,"plateRegion":region,"differenceBox":box,"originalAfterAlphaBBox":src.getchannel("A").getbbox(),"otherLayersAlphaBBox":others.getchannel("A").getbbox(),"canonicalAlphaBBox":c.getchannel("A").getbbox(),"referenceDiff":ImageChops.difference(c,b0).getextrema(),"cleanRGBAHash":hashlib.sha256(src.tobytes()).hexdigest(),"cleanAssetSHA256":hashlib.sha256(raw).hexdigest()}
 (out/"capture-summary.json").write_text(json.dumps(report,indent=2));print("SUMMARY",json.dumps(report),flush=True)
 # Exact clean patch requires no other moving art in envelope. All remaining
 # original art must already be absent; otherwise do not blindly clear.
 assert not src.getchannel("A").getbbox() and not others.getchannel("A").getbbox(),"Nonempty clean crop needs independent overlap reconstruction"
 # The canonical/rack outside original effect envelope within its complete
 # source box must be exactly the reconstructed native no-light image.
 oldFull=prior.crop((whole[0]-px,whole[1]-py,whole[2]-px,whole[3]-py))
 cleanFull=after.crop(whole)
 inner=(full[0]-whole[0],full[1]-whole[1],full[2]-whole[0],full[3]-whole[1])
 oldFull.paste((0,0,0,0),inner);cleanFull.paste((0,0,0,0),inner)
 assert ImageChops.difference(oldFull,cleanFull).getextrema()==((0,0),)*4,"Original unrelated overlap changed"
 result=prior.copy();result.paste((0,0,0,0),region);dst=out/"table-consolidated-2-clean.webp";result.save(dst,lossless=True,method=2,exact=True)
 dec=Image.open(dst).convert("RGBA");assert ImageChops.difference(result,dec).getextrema()==((0,0),)*4
 compare=dec.copy();compare.paste(prior.crop(region),region);assert ImageChops.difference(compare,prior).getextrema()==((0,0),)*4
 report.update({"cleanPlateBytes":dst.stat().st_size,"cleanPlateSHA256":hashlib.sha256(dst.read_bytes()).hexdigest(),"outsideWholeNativeExact":True,"outsidePlateExact":True})
 (out/"capture-summary.json").write_text(json.dumps(report,indent=2));print("QUALIFIED",json.dumps(report),flush=True)
 b.close()
 server.shutdown();server.server_close()
