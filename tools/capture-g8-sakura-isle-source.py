"""Pinned native sakura floating island body/water and exact selected base clean crop.
No publication or product changes. Source art from original native callback.
"""
import base64,hashlib,io,json,pathlib,sys,math
from PIL import Image,ImageChops
from playwright.sync_api import sync_playwright
P=pathlib.Path;sys.path.insert(0,str(P("native/tools").resolve()))
from renderer_acceptance import artifact,server_for
from native_device_gate import QUERY,READY
root=P("native/candidate-site").resolve();assert artifact(root)["revision"]=="66848c480d9c"
out=P("_sakura");out.mkdir();frozen=P("harness/labs/world/art/frozen-c75");m=json.loads((frozen/"world.json").read_text())
assert ["base-consolidated-0",61,22,2058,1262] in m["layers"]
assert next(x for x in m["captureMembers"] if x["id"]=="layered-sakura-isle")=={"id":"layered-sakura-isle","z":40,"order":129,"originalBand":"base","capture":"base-1"}
members=[x for x in m["captureMembers"] if x["capture"] in ("base-1","base-2","base-3")]
assert min(x["z"] for x in members)==40
sha=lambda b:hashlib.sha256(b).hexdigest()
canonicalP=frozen/"base-consolidated-0.webp";assert sha(canonicalP.read_bytes())=="9e59ed9db971ce8520e76303c9c9ef44200d59c557fcadc9f201efb9645af1b3"
canonical=Image.open(canonicalP).convert("RGBA");assert canonical.size==(1997,1240)
server=server_for(root)
def im(v):return Image.open(io.BytesIO(base64.b64decode(v))).convert("RGBA")
def diffbox(x,y):
 d=ImageChops.difference(x,y);b=[c.getbbox() for c in d.split()];b=[x for x in b if x]
 return [min(x[0] for x in b),min(x[1] for x in b),max(x[2] for x in b),max(x[3] for x in b)] if b else None
def save(name,img,emit=False):
 p=out/name;img.save(p,format="PNG");data=p.read_bytes()
 print("ASSET",name,len(data),sha(data),base64.b64encode(data).decode() if emit else "",flush=True)
 return p
INIT="""()=>{
 const orig=requestAnimationFrame;window.requestAnimationFrame=f=>orig(t=>{if(!window.stopFrames)f(t)});
 const q=CanvasRenderingContext2D.prototype,draw=q.drawImage;window.sakura={atlas:null,water:null,draws:[]};
 q.drawImage=function(src,...a){
  if(this.canvas.id==='layered-sakura-isle'){
   const c=window.sakura,m=this.getTransform();
   if(a.length===2&&a[0]===0&&a[1]===0){c.atlas=src;c.draws.push({at:performance.now(),matrix:[m.a,m.b,m.c,m.d,m.e,m.f]});if(c.draws.length>60)c.draws.shift();}
   if(a.length===4&&a[0]===1607&&a[1]===823&&a[2]===16&&a[3]===92)c.water=src;
  }
  return draw.call(this,src,...a)
 };
}"""
SHAPE="M1552 808L1566.5 801.5 1568.5 792 1561.5 790.5 1567 782.5 1580 790 1578 803 1591 800 1597.5 792 1588.5 785 1592.5 778 1602.5 776.5 1598.5 771 1613.5 763 1623 765.5 1633 780.5 1628.5 791 1618 794.5 1618.5 805 1638 797.5 1645.5 789 1653.5 797 1648.5 805.5 1664.5 809.5 1658.5 828.5 1652 831 1647.5 849 1639.5 844 1623.5 863.5 1623 823.5 1607.5 823 1606.5 865.5 1599.5 869.5 1592.5 858.5 1589 859.5 1582.5 840.5 1579 849.5 1571.5 841.5 1569 829.5 1563 832Z"
def open_page(b):
 p=b.new_page(viewport={"width":1400,"height":862},device_scale_factor=1.5);p.add_init_script(f"({INIT})()")
 p.goto(f"http://127.0.0.1:{server.server_port}/?{QUERY}");p.wait_for_function(READY,timeout=120000);p.wait_for_function("window.sakura.atlas&&window.sakura.water",timeout=30000);p.wait_for_timeout(1200);return p
def freeze(p):p.evaluate("window.stopFrames=true;document.getAnimations().forEach(a=>{a.pause();if(a.animationName==='realm-water-fall')a.currentTime=0})");p.wait_for_timeout(100)
def registration(p):
 return p.evaluate("""()=>{const e=document.getElementById('layered-sakura-isle'),s=document.querySelector('#layered-stage'),q=s.getBoundingClientRect(),r=e.getBoundingClientRect(),c=getComputedStyle(e);return {stage:[q.x,q.y,q.width,q.height],box:[r.x-q.x,r.y-q.y,r.width,r.height],size:[e.width,e.height],z:+c.zIndex,opacity:c.opacity,transform:c.transform,visible:!e.hidden,source:e.toDataURL().split(',')[1],draws:window.sakura.draws};}""")
with sync_playwright() as pw:
 b=pw.chromium.launch(channel="chrome");p=open_page(b);freeze(p);r=registration(p);native=im(r.pop("source"));print("REGISTRATION",json.dumps(r),flush=True);assert r["z"]==40 and r["visible"] and r["stage"]==[28,53,1344,756] and r["box"]==[1215,567,119,154] and r["size"] in ([119,154],[238,308]),r
 save("sakura-native-idle.png",native)
 # Capture the same source body crop as original retainedRasterPart:
 # source density2, host140x182, original box [1547,758,120,113], pad1.
 source=p.evaluate("""shape=>{const z=window.sakura,body=document.createElement('canvas');body.width=242;body.height=228;const g=body.getContext('2d');g.setTransform(2,0,0,2,-1530*2-33,-740*2-35);g.save();g.clip(new Path2D(shape));g.drawImage(z.atlas,0,0);g.restore();return {body:body.toDataURL().split(',')[1],water:z.water.toDataURL().split(',')[1],size:[z.atlas.naturalWidth??z.atlas.width,z.atlas.naturalHeight??z.atlas.height]};}""",SHAPE)
 body=im(source["body"]);water=im(source["water"]);assert body.size==(242,228) and water.size==(32,184);save("sakura-body-source.png",body,True);save("sakura-water-source.png",water,True)
 p.evaluate("""rows=>{const s=document.querySelector('#layered-stage'),groups=new Map(rows.filter(x=>x.id).map(x=>[x.id,x.capture]));for(const e of document.querySelectorAll('body *'))if(!e.contains(s)&&!s.contains(e))e.style.setProperty('display','none','important');document.querySelector('#daily-deep-dive')?.remove();for(const e of s.children)e.dataset.sakuraCapture=groups.get(e.id)??'none';}""",m["captureMembers"])
 p.add_style_tag(content="html,body,body *:has(#layered-stage),#layered-stage{background:transparent!important}")
 p.add_style_tag(content='#layered-stage > :not([data-sakura-capture="base-1"]):not([data-sakura-capture="base-2"]):not([data-sakura-capture="base-3"]){opacity:0!important}')
 region=(61,22,2058,1262)
 def shot():p.wait_for_timeout(100);return Image.open(io.BytesIO(p.screenshot(omit_background=True))).convert("RGBA").crop(region)
 before=shot();p.add_style_tag(content="#layered-star-projector{opacity:0!important} #layered-sakura-isle{opacity:0!important}");later=shot()
 save("sakura-group-before.png",before);save("sakura-group-later.png",later)
 # Full original native source support: body polygon inside declared bodyBox,
 # water [1607,823,16,92] with streaks up to +8, authored drift magnitude
 # <5.5 concept px, 2 device px filter guard. Clip to original parent bounds.
 def allow(x,y):
  wx=(x+61+.5)/1.5-28;wy=(y+22+.5)/1.5-53
  if not(1213.5<=wx<=1335.5 and 565.5<=wy<=722.5):return False
  cx=1530+(wx-1215)*140/119;cy=740+(wy-567)*182/154
  return (1544<=cx<=1670 and 749<=cy<=880) or (1604<=cx<=1626 and 814<=cy<=932)
 mask=Image.new("L",canonical.size);changed=outside=laterOccupied=vault= dish=0
 for y in range(canonical.height):
  for x in range(canonical.width):
   k=(x,y);ok=allow(x,y)
   if before.getpixel(k)!=later.getpixel(k) and not ok:outside+=1
   if not ok:continue
   mask.putpixel(k,255);changed+=canonical.getpixel(k)!=later.getpixel(k);laterOccupied+=later.getpixel(k)[3]>0
   vault+=1800<=x<1911 and 528<=y<740;dish+=623<=x<734 and 54<=y<159
 assert outside==0 and vault==dish==0 and changed>0,(outside,vault,dish,changed)
 rect=mask.getbbox();clean=canonical.copy();clean.paste(later,(0,0),mask)
 dest=out/"base-consolidated-0.webp";clean.save(dest,lossless=True,method=2,exact=True);assert Image.open(dest).convert("RGBA").tobytes()==clean.tobytes()
 for name,image in (("sakura-clean-patch.png",clean.crop(rect)),("sakura-clean-mask.png",mask.crop(rect)),("sakura-native-later.png",later.crop(rect)),("sakura-canonical-parent.png",canonical.crop(rect))):save(name,image,True)
 report={"registration":r,"nativeContribution":diffbox(before,later),"support":rect,"maskPixels":sum(x==255 for x in mask.getdata()),"outsideSupport":outside,"laterOccupied":laterOccupied,"vaultOverlap":vault,"dishOverlap":dish,"changed":changed,"cleanSha256":sha(dest.read_bytes()),"decodedSha256":sha(clean.tobytes()),"cleanBytes":dest.stat().st_size}
 print("CLEAN",json.dumps(report),flush=True);p.close()
 p=open_page(b);q=registration(p);src=im(q["source"]);bounds=p.locator("#layered-sakura-isle").bounding_box();assert bounds
 choices=[(x,y) for y in range(8,src.height-8,4) for x in range(8,src.width-8,4) if src.getpixel((x,y))[3]>245];assert choices
 x,y=min(choices,key=lambda v:(v[0]-src.width*.55)**2+(v[1]-src.height*.4)**2)
 wx=q["box"][0]+x*bounds["width"]/src.width;wy=q["box"][1]+y*bounds["height"]/src.height
 beforeDraws=p.evaluate("window.sakura.draws.slice(-5)");p.mouse.click(bounds["x"]+x*bounds["width"]/src.width,bounds["y"]+y*bounds["height"]/src.height);p.wait_for_timeout(550)
 hit=p.evaluate("document.querySelector('#layered-stage').staticAtlasLastInteraction??null");assert hit and hit["id"]=="sakura-isle",hit
 afterDraws=p.evaluate("window.sakura.draws.slice(-12)");report.update({"trustedPoint":[wx,wy],"trustedHit":hit,"beforeDraws":beforeDraws,"afterDraws":afterDraws});print("FINAL",json.dumps(report),flush=True)
 (out/"report.json").write_text(json.dumps(report,indent=2)+"\n")
 b.close()
server.shutdown();server.server_close()
