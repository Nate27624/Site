"""Exact original source and painter-order capture for projector base + chart glass.
Read-only native checkout, no product or public changes. Establish actual support
before any implementation. The base no-halo witness intercepts only the exact
authored fillRect on its original canvas, not any production renderer.
"""
import base64,hashlib,io,json,pathlib,sys,math,tempfile,subprocess
from PIL import Image,ImageChops
from playwright.sync_api import sync_playwright
P=pathlib.Path
sys.path.insert(0,str(P("native/tools").resolve()))
from renderer_acceptance import artifact,server_for
from native_device_gate import QUERY,READY
root=P("native/candidate-site").resolve();assert artifact(root)["revision"]=="66848c480d9c"
out=P("_projector");out.mkdir()
frozen=P("harness/labs/world/art/frozen-c75");m=json.loads((frozen/"world.json").read_text())
assert ["house-3",258,205,1214,855] in m["layers"]
members=[x for x in m["captureMembers"] if x["capture"]=="house-3"]
assert [(x["id"],x["z"],x["order"]) for x in members[:3]]==[("layered-star-beam",390,83),("layered-star-projector",400,84),("layered-star-projector-glass",400,85)]
sha=lambda b:hashlib.sha256(b).hexdigest()
assert sha((frozen/"house-3.webp").read_bytes())=="86e9c2f7e845f7bc9c631dcdca47fa2d7f78b7e475ce9dedd2b28f8f681033b7"
server=server_for(root);region=(258,205,1214,855)
def im(v):return Image.open(io.BytesIO(base64.b64decode(v))).convert("RGBA")
def diffbox(x,y):
 d=ImageChops.difference(x,y);b=[c.getbbox() for c in d.split()];b=[x for x in b if x]
 return [min(x[0] for x in b),min(x[1] for x in b),max(x[2] for x in b),max(x[3] for x in b)] if b else None
def count(x,y):return sum(a!=b for a,b in zip(x.getdata(),y.getdata()))
def save(name,img):
 p=out/name;img.save(p,format="PNG");print("SOURCE",name,p.stat().st_size,sha(p.read_bytes()),flush=True)
 return p
CAPTURE_JS="""skip=>{
 const orig=requestAnimationFrame;window.requestAnimationFrame=f=>orig(t=>{if(!window.stopFrames)f(t)});
 const q=CanvasRenderingContext2D.prototype,draw=q.drawImage,fill=q.fillRect;
 window.projectorCapture={draws:[],halo:[],skipped:0,chart:null};
 q.drawImage=function(src,...a){
  if(this.canvas.id==='layered-star-projector-glass'&&a.length===2&&a[0]===906&&a[1]===272){
   const c=window.projectorCapture,m=this.getTransform();c.draws.push({args:a,transform:[m.a,m.b,m.c,m.d,m.e,m.f],alpha:this.globalAlpha,composite:this.globalCompositeOperation,size:[src.width,src.height]});if(c.draws.length>24)c.draws.shift();
   if(!c.chart){const d=document.createElement('canvas');d.width=src.width;d.height=src.height;draw.call(d.getContext('2d'),src,0,0);c.chart=d.toDataURL().split(',')[1];}
  }
  return draw.call(this,src,...a)
 };
 q.fillRect=function(...a){
  if(this.canvas.id==='layered-star-projector'&&a.length===4&&a[0]===919&&a[1]===281&&a[2]===70&&a[3]===70){
   const c=window.projectorCapture,m=this.getTransform();c.halo.push({rect:a,alpha:this.globalAlpha,transform:[m.a,m.b,m.c,m.d,m.e,m.f]});if(c.halo.length>24)c.halo.shift();
   if(skip){c.skipped++;return;}
  }
  return fill.apply(this,a)
 };
}"""
def open_page(b,skip=False):
 p=b.new_page(viewport={"width":1400,"height":862},device_scale_factor=1.5)
 p.add_init_script(f"({CAPTURE_JS})({str(skip).lower()})")
 p.goto(f"http://127.0.0.1:{server.server_port}/?{QUERY}")
 p.wait_for_function(READY,timeout=120000);p.wait_for_timeout(1200)
 p.wait_for_function("window.projectorCapture?.chart&&window.projectorCapture?.halo.length>0",timeout=30000)
 return p
def freeze(p):
 p.evaluate("""window.stopFrames=true;document.getAnimations().forEach(a=>{a.pause();if(a.animationName==='realm-water-fall')a.currentTime=0})""")
 p.wait_for_timeout(100)
def registration(p):
 return p.evaluate("""()=>{const s=document.querySelector('#layered-stage'),q=s.getBoundingClientRect();return {stage:[q.x,q.y,q.width,q.height],rows:['layered-star-beam','layered-star-projector','layered-star-projector-glass'].map(id=>{const e=document.getElementById(id),r=e.getBoundingClientRect(),c=getComputedStyle(e);return {id,box:[r.x-q.x,r.y-q.y,r.width,r.height],size:[e.width,e.height],z:+c.zIndex,opacity:c.opacity,display:c.display,visibility:c.visibility,hidden:e.hidden,pointer:c.pointerEvents,source:e.toDataURL('image/png').split(',')[1]}}),capture:window.projectorCapture};}""")
def screenshot(p,only=None):
 p.evaluate("""ids=>{for(const e of document.querySelectorAll('#layered-stage > [data-projector-capture="house-3"]'))e.dataset.projectorShow=(!ids||ids.includes(e.id))?"yes":"no"}""",only)
 p.wait_for_timeout(100)
 return Image.open(io.BytesIO(p.screenshot(omit_background=True))).convert("RGBA").crop(region)
with sync_playwright() as pw:
 b=pw.chromium.launch(channel="chrome")
 p=open_page(b);freeze(p);data=registration(p);bridge=data.pop("capture")
 assert [x["z"] for x in data["rows"]]==[390,400,400] and all(not x["hidden"] and x["visibility"]=="visible" for x in data["rows"])
 print("RAW_REGISTRATION",json.dumps({"stage":data["stage"],"rows":[{k:v for k,v in r.items() if k!="source"} for r in data["rows"]]}),flush=True)
 assert data["rows"][1]["box"]==[663,232,152,120] and data["rows"][1]["size"]==[152,120] and data["rows"][2]["box"]==[663,231.984375,151.984375,119.984375] and data["rows"][2]["size"]==[304,240],data
 assert data["rows"][2]["pointer"]=="none"
 for r in data["rows"]:save(r["id"]+".png",im(r.pop("source")))
 chart=im(bridge.pop("chart"));save("projector-chart-source.png",chart);print("CHART_BASE64",base64.b64encode((out/"projector-chart-source.png").read_bytes()).decode(),flush=True);print("REGISTRATION",json.dumps(data),"DRAW",json.dumps(bridge),"CHART",chart.size,flush=True)
 # Capture the actual group at one immutable native phase. Isolated layers
 # and original ordering must be verified from source, not inferred from bounds.
 p.evaluate("""rows=>{const s=document.querySelector('#layered-stage'),groups=new Map(rows.filter(x=>x.id).map(x=>[x.id,x.capture]));for(const e of document.querySelectorAll('body *'))if(!e.contains(s)&&!s.contains(e))e.style.setProperty('display','none','important');document.querySelector('#daily-deep-dive')?.remove();for(const e of s.children)e.dataset.projectorCapture=groups.get(e.id)??'none';}""",m["captureMembers"])
 p.add_style_tag(content="html,body,body *:has(#layered-stage),#layered-stage{background:transparent!important}")
 p.add_style_tag(content='#layered-stage > :not([data-projector-capture="house-3"]),#layered-stage > [data-projector-show="no"]{opacity:0!important}')
 ids=[x["id"] for x in members];beam,base,glass=ids[:3];later=ids[3:]
 variants={"group":ids,"without-projector":[beam]+later,"without-beam":[base,glass]+later,"later":later,"beam":[beam],"base":[base],"glass":[glass],"base-glass":[base,glass]}
 imgs={}
 for name,visible in variants.items():
  imgs[name]=screenshot(p,visible);save("group-"+name+".png",imgs[name])
 supports={"beam":diffbox(imgs["group"],imgs["without-beam"]),"projector":diffbox(imgs["group"],imgs["without-projector"]),"all":diffbox(imgs["group"],imgs["later"])}
 # Count actual nonzero contribution intersection, not only bounding boxes.
 overlap=sum(a!=z and a!=y for a,z,y in zip(imgs["group"].getdata(),imgs["without-beam"].getdata(),imgs["without-projector"].getdata()))
 assert count(imgs["base"],imgs["base-glass"])>0 and imgs["glass"].getchannel("A").getbbox(),"independent glass witness"
 composite=imgs["beam"].copy();composite.alpha_composite(imgs["base"]);composite.alpha_composite(imgs["glass"]);composite.alpha_composite(imgs["later"])
 diff=[]
 for x,y in zip(composite.getdata(),imgs["group"].getdata()):
  if x[3] or y[3]:diff.extend(abs(round(x[k]*x[3]/255)-round(y[k]*y[3]/255)) for k in range(3));diff.append(abs(x[3]-y[3]))
 order={"meanPremult":sum(diff)/len(diff),"p95Premult":sorted(diff)[int(.95*(len(diff)-1))],"maxPremult":max(diff),"mismatch":count(composite,imgs["group"])}
 print("ORDER_PROOF",json.dumps(order),flush=True);assert order["meanPremult"]<=1.5 and order["p95Premult"]<=3 and order["maxPremult"]<=8
 print("SUPPORT",json.dumps({"bboxHouse3":supports,"actualOverlapPixels":overlap,"baseGlassSeparate":count(imgs["base"],imgs["base-glass"])}),flush=True)
 # The exact base and glass transforms are distinct; remove their full
 # possible source supports as an ordered group, not their bounding boxes.
 # Base halo r35 plus 3 conceptual px sampling guard. Glass original
 # rectangle, chart, scan and every star fit [897,1013]x[264,330];
 # add 5 conceptual px for source/CSS filtering at authentic half-density.
 def allowed(x,y):
  wx=(x+258+.5)/1.5-28;wy=(y+205+.5)/1.5-53
  a,d,ex,ey=.8444444537162781,.8108108043670654,-730.4444524645805,-205.13513350486755
  bx=(wx-663-ex)/a;by=(wy-232-ey)/d
  gx=((wx-663)*304/151.984375-ex)/a;gy=((wy-231.984375)*240/119.984375-ey)/d
  return (bx-954)**2+(by-316)**2<=38**2 or 892<=gx<=1018 and 259<=gy<=335
 mask=Image.new("L",(956,650));bp=Image.open(P("harness/labs/world/art/optional-star-beam/beam-clean-mask.png")).convert("L")
 assert bp.size==(83,200)
 old=imgs["without-beam"];later_image=imgs["later"];group=imgs["group"];wp=imgs["without-projector"];bi=imgs["base"];gi=imgs["glass"]
 overlap_support=threshold=outside_projector=occupancy=0
 for y in range(650):
  for x in range(956):
   ok=allowed(x,y);pixel=(x,y)
   contribution=group.getpixel(pixel)!=wp.getpixel(pixel)
   if contribution or bi.getpixel(pixel)[3] or gi.getpixel(pixel)[3]:
    if not ok:outside_projector+=1
   if not ok:continue
   mask.putpixel(pixel,255);overlap_support+=873<=x<956 and 168<=y<368 and bp.getpixel((x-873,y-168))>0
   threshold+=(377<=x<409 and 277<=y<308) or (400<=x<558 and 321<=y<405)
   occupancy+=later_image.getpixel(pixel)[3]>0
 assert outside_projector==0 and overlap_support>0 and threshold==0,(outside_projector,overlap_support,threshold)
 rect=mask.getbbox();print("FULL_SUPPORT",json.dumps({"rect":rect,"beamMaskOverlap":overlap_support,"thresholdOverlap":threshold,"outsideAuthoredSupport":outside_projector,"laterOccupiedPixels":occupancy,"maskPixels":sum(x==255 for x in mask.getdata())}),flush=True)
 with tempfile.TemporaryDirectory() as td:
  subprocess.run([sys.executable,"harness/tools/build-star-beam-variant.py","harness",td],check=True)
  beam_clean=Image.open(P(td)/"house-3.webp").convert("RGBA")
  assert sha((P(td)/"house-3.webp").read_bytes())=="e1afd64cb00001709b7a9ff307a1b4fb0b26aa63bc3197a7d6896dfc9fad4aed"
  clean=beam_clean.copy();clean.paste(later_image,(0,0),mask);dest=out/"house-3.webp";clean.save(dest,lossless=True,method=2,exact=True);assert Image.open(dest).convert("RGBA").tobytes()==clean.tobytes()
  changed=count(beam_clean,clean);forensic={"rect":rect,"maskPixels":sum(x==255 for x in mask.getdata()),"beamMaskOverlap":overlap_support,"thresholdOverlap":threshold,"laterOccupiedPixels":occupancy,"changed":changed,"decodedSHA256":sha(clean.tobytes()),"sha256":sha(dest.read_bytes()),"bytes":dest.stat().st_size}
  for x,y in ((i%956,i//956) for i in range(956*650)):
   if not mask.getpixel((x,y)):assert beam_clean.getpixel((x,y))==clean.getpixel((x,y))
  for name,image in (("projector-clean-patch.png",clean.crop(rect)),("projector-clean-mask.png",mask.crop(rect)),("projector-native-later.png",later_image.crop(rect)),("projector-beam-parent.png",beam_clean.crop(rect))):
   path=out/name;image.save(path,format="PNG");print("ASSET",name,path.stat().st_size,sha(path.read_bytes()),base64.b64encode(path.read_bytes()).decode(),flush=True)
  print("CLEAN_COMPOSITION",json.dumps(forensic),flush=True)
 p.close()
 p=open_page(b,skip=True);freeze(p);no=registration(p);w=no.pop("capture");assert w["skipped"]>0 and w["chart"]
 static=im(no["rows"][1]["source"]);save("projector-base-static.png",static);assert static.getchannel("A").getbbox() is None,"base is only the original halo"
 print("STATIC_BASE",json.dumps({"size":static.size,"bbox":static.getchannel("A").getbbox(),"skipped":w["skipped"],"halo":w["halo"][-1],"chartDraw":w["draws"][-1]}),flush=True)
 p.close()
 p=open_page(b);r=registration(p);src=im(r["rows"][1]["source"]);rect=p.locator("#layered-star-projector").bounding_box();assert rect
 # Select one well-inside opaque pixel away from the beam's x=754 axis.
 candidates=[]
 for y in range(16,src.height-16,4):
  for x in range(16,src.width-16,4):
   wx=r["rows"][1]["box"][0]+x*rect["width"]/src.width;wy=r["rows"][1]["box"][1]+y*rect["height"]/src.height
   if src.getpixel((x,y))[3]>=12:candidates.append((x,y,wx,wy,src.getpixel((x,y))[3]))
 assert candidates
 x,y,wx,wy,alpha=min(candidates,key=lambda v:((v[0]-75)**2+(v[1]-51)**2,-v[4]))
 print("CLICK_CANDIDATE",json.dumps({"point":[wx,wy],"alpha":alpha}),flush=True)
 p.mouse.click(rect["x"]+x*rect["width"]/src.width,rect["y"]+y*rect["height"]/src.height)
 p.wait_for_function("window.projectorCapture.halo.some(x=>x.alpha>.12)&&window.projectorCapture.draws.some(x=>x.alpha>.6)",timeout=30000);hit=p.evaluate("document.querySelector('#layered-stage').staticAtlasLastInteraction??null")
 print("TRUSTED",json.dumps({"point":[wx,wy],"hit":hit}),flush=True);assert hit and hit["id"]=="star-projector",hit
 freeze(p);active=registration(p);a=active.pop("capture")
 for row in active["rows"][1:]:save(row["id"]+"-active.png",im(row["source"]))
 report={"registration":data,"order":order,"composition":forensic,"support":supports,"actualOverlapPixels":overlap,"staticBaseBBox":static.getchannel("A").getbbox(),"chartSize":chart.size,"originalTransform":w["halo"][-1]["transform"],"baseHalo":w["halo"][-1],"chartDraw":w["draws"][-1],"trustedPoint":[wx,wy],"trustedHit":hit,"activeHalo":a["halo"][-1],"activeChart":a["draws"][-1],"captureOnly":True}
 (out/"report.json").write_text(json.dumps(report,indent=2)+"\n");print("FINAL",json.dumps(report),flush=True)
 b.close()
server.shutdown();server.server_close()
