"""Original west/east floating island proof: literal native retained textures and bounded clean base-0.
The packed RAW sky is not touched (base-0 is a separate transparent scene plate).
"""
import base64,hashlib,io,json,pathlib,sys,math
from PIL import Image,ImageChops
from playwright.sync_api import sync_playwright
P=pathlib.Path;sys.path.insert(0,str(P("native/tools").resolve()))
from renderer_acceptance import artifact,server_for
from native_device_gate import QUERY,READY
root=P("native/candidate-site").resolve();assert artifact(root)["revision"]=="66848c480d9c"
out=P("_outer_islands");out.mkdir();frozen=P("harness/labs/world/art/frozen-c75");m=json.loads((frozen/"world.json").read_text())
members=[x for x in m["captureMembers"] if x["capture"]=="base-0"]
assert ["base-0",55,206,2045,482] in m["layers"] and [(x["id"],x["z"],x["order"]) for x in members if x["z"]>0]==[("layered-west-isle",10,126),("layered-east-isle",20,128)]
assert m["painterBands"]["base"][:2]==[{"plate":"base-0"},{"effect":"sky-city"}]
specs=json.loads(r'''{"west-isle":{"id":"west-isle","box":[0,72,95,170],"art":[0,80,160,286],"phase":0,"body":[12,98,144,119],"shape":"M15 147.5L19 143.5 29 144 31.5 139Q19 137 34.5 123.5Q42 122.5 45 134.5L53 135.5 48 129.5Q50.5 121.5 59.5 125Q55.5 111 73.5 102Q84.5 100.5 96 121L87.5 129 80 129.5 80.5 135.5 92 137.5 106.5 129.5 107.5 122.5Q93 120.5 111 109.5L119.5 117.5 113.5 122 113 131Q125.5 117 141 135.5L129.5 142.5 129.5 150.5 151.5 151 146 170 137.5 182 132 179 122 194.5 116 192.5 105 213.5 90.5 199.5 79.5 195 79 158.5 60.5 159.5 60 193.5 51 192.5 40.5 178.5 33 179.5 27.5 168.5 19.5 164.5Z","water":[60,157,19,197],"bodyGrid":[23,35,290,240],"flowGrid":[33,43,17,125]},"east-isle":{"id":"east-isle","box":[1263,158,79,119],"art":[1550,160,120,186],"phase":4,"body":[1558,163,104,88],"shape":"M1569 200L1587.5 195.5 1587.5 191Q1562.5 189.5 1589.5 174L1600.5 186 1593 191 1592 197 1606 193 1609 188.5 1602 186 1609 179.5 1616.5 186Q1618.5 167.5 1630.5 166.5Q1643 164.5 1654.5 187.5L1646 195 1659 200 1652 219.5 1645.5 227.5 1638.5 225.5 1625.5 242.5 1624 209.5 1613 209 1612.5 248.5 1604.5 237.5 1599 235.5 1593 237 1584.5 218 1578.5 220Z","water":[1613,209,11,125],"bodyGrid":[15,5,210,178],"flowGrid":[39,29,13,88]}}''')
sha=lambda b:hashlib.sha256(b).hexdigest()
canonicalP=frozen/"base-0.webp";canonical=Image.open(canonicalP).convert("RGBA");assert canonical.size==(1990,276)
hosted=P("_parent/patch/test/base-0.webp");assert hosted.read_bytes()==canonicalP.read_bytes(),(sha(hosted.read_bytes()),sha(canonicalP.read_bytes()))
server=server_for(root)
def im(v):return Image.open(io.BytesIO(base64.b64decode(v))).convert("RGBA")
def bbox(x,y):
 b=[c.getbbox() for c in ImageChops.difference(x,y).split()];b=[x for x in b if x]
 return [min(x[0] for x in b),min(x[1] for x in b),max(x[2] for x in b),max(x[3] for x in b)] if b else None
def save(name,img,emit=False):
 p=out/name;img.save(p,format="PNG");data=p.read_bytes();print("ASSET",name,len(data),sha(data),base64.b64encode(data).decode() if emit else "",flush=True)
 return {"name":name,"bytes":len(data),"sha256":sha(data)}
INIT="""()=>{
 const orig=requestAnimationFrame;window.requestAnimationFrame=f=>orig(t=>{if(!window.stopFrames)f(t)});
 const q=CanvasRenderingContext2D.prototype,draw=q.drawImage;window.outerIsles={};
 const targets={"layered-west-isle":[60,157,19,197],"layered-east-isle":[1613,209,11,125]};
 q.drawImage=function(src,...a){const id=this.canvas.id;
  if(targets[id]){const c=window.outerIsles[id]??=( {atlas:null,water:null,draws:[]} ),m=this.getTransform();
   if(a.length===2&&a[0]===0&&a[1]===0){c.atlas=src;c.draws.push({at:performance.now(),matrix:[m.a,m.b,m.c,m.d,m.e,m.f]});if(c.draws.length>60)c.draws.shift();}
   if(a.length===4&&targets[id].every((n,i)=>n===a[i]))c.water=src;
  }return draw.call(this,src,...a);
 };
}"""
def open_page(b):
 p=b.new_page(viewport={"width":1400,"height":862},device_scale_factor=1.5);p.add_init_script(f"({INIT})()")
 p.goto(f"http://127.0.0.1:{server.server_port}/?{QUERY}");p.wait_for_function(READY,timeout=120000);p.wait_for_function("['layered-west-isle','layered-east-isle'].every(id=>window.outerIsles[id]?.atlas&&window.outerIsles[id]?.water)",timeout=30000);p.wait_for_timeout(1200);return p
def freeze(p):p.evaluate("window.stopFrames=true;document.getAnimations().forEach(a=>{a.pause();if(a.animationName==='realm-water-fall')a.currentTime=0})");p.wait_for_timeout(100)
def registration(p,id):
 return p.evaluate("""id=>{const e=document.getElementById('layered-'+id),s=document.querySelector('#layered-stage'),q=s.getBoundingClientRect(),r=e.getBoundingClientRect(),c=getComputedStyle(e);return {stage:[q.x,q.y,q.width,q.height],box:[r.x-q.x,r.y-q.y,r.width,r.height],size:[e.width,e.height],z:+c.zIndex,opacity:c.opacity,transform:c.transform,visible:!e.hidden,source:e.toDataURL().split(',')[1],draws:window.outerIsles[e.id].draws};}""",id)
with sync_playwright() as pw:
 b=pw.chromium.launch(channel="chrome");p=open_page(b);freeze(p);report={"canonicalSHA256":sha(canonicalP.read_bytes()),"canonicalBytes":canonicalP.stat().st_size,"sources":[],"islands":{}}
 for id,spec in specs.items():
  r=registration(p,id);native=im(r.pop("source"));assert r["stage"]==[28,53,1344,756] and all(abs(a-b)<=1/64 for a,b in zip(r["box"],spec["box"])) and r["visible"] and r["z"]==(10 if id=="west-isle" else 20),r
  report["islands"][id]={"registration":r,"spec":spec};save(id+"-native-idle.png",native)
  source=p.evaluate("""s=>{const z=window.outerIsles['layered-'+s.id],body=document.createElement('canvas'),[l,t,w,h]=s.bodyGrid;body.width=w;body.height=h;const g=body.getContext('2d');g.setTransform(2,0,0,2,-s.art[0]*2-l,-s.art[1]*2-t);g.save();g.clip(new Path2D(s.shape));g.drawImage(z.atlas,0,0);g.restore();return {body:body.toDataURL().split(',')[1],water:z.water.toDataURL().split(',')[1]};}""",spec)
  body,water=im(source["body"]),im(source["water"]);assert body.size==tuple(spec["bodyGrid"][2:]) and water.size==tuple(n*2 for n in spec["water"][2:])
  report["sources"] += [save(id+"-body-source.png",body,True),save(id+"-water-source.png",water,True)]
 # Original base-0 contains every capture-member without an ID and z=0;
 # current native-static excludes eight live kitchen/source children present
 # in the capture's old order, so raw indices cannot be used. Match exactly
 # the original 13 unnamed zero-z painter nodes and three named anchors.
 result=p.evaluate("""rows=>{const s=document.querySelector('#layered-stage'),children=Array.from(s.children),z=e=>Number(getComputedStyle(e).zIndex)||0,unnamed=children.filter(e=>e.id===''&&z(e)===0),named=rows.filter(x=>x.id).map(x=>({expected:x.id,expectedZ:x.z,actual:children.find(e=>e.id===x.id)?.id??null,z:children.find(e=>e.id===x.id)?z(children.find(e=>e.id===x.id)):null}));return {count:children.length,unnamed:unnamed.map(e=>({index:children.indexOf(e),tag:e.tagName,box:[e.offsetLeft,e.offsetTop,e.offsetWidth,e.offsetHeight],class:e.className,visible:!e.hidden&&getComputedStyle(e).display!=='none'})),named};}""",members)
 print("MEMBER_ORDER",json.dumps(result),flush=True)
 assert len(result["unnamed"])==sum(not x["id"] for x in members) and all(x["expected"]==x["actual"] and x["z"]==x["expectedZ"] for x in result["named"]),result
 p.evaluate("""rows=>{const s=document.querySelector('#layered-stage'),children=Array.from(s.children),z=e=>Number(getComputedStyle(e).zIndex)||0,named=new Set(rows.filter(x=>x.id).map(x=>x.id));for(const e of document.querySelectorAll('body *'))if(!e.contains(s)&&!s.contains(e))e.style.setProperty('display','none','important');document.querySelector('#daily-deep-dive')?.remove();for(const e of children)if(named.has(e.id)||e.id===''&&z(e)===0)e.dataset.outerCapture='base-0';}""",members)
 p.add_style_tag(content="html,body,body *:has(#layered-stage),#layered-stage{background:transparent!important}")
 p.add_style_tag(content='#layered-stage > :not([data-outer-capture="base-0"]){opacity:0!important}')
 region=(55,206,2045,482)
 def shot():p.wait_for_timeout(100);return Image.open(io.BytesIO(p.screenshot(omit_background=True))).convert("RGBA").crop(region)
 before=shot();p.add_style_tag(content="#layered-west-isle,#layered-east-isle{opacity:0!important}");under=shot()
 save("base-0-native-before.png",before);save("base-0-native-under.png",under)
 # Drift is applied only within each original clipped host. A two-device
 # pixel transparent filtering guard covers source alpha support.
 mask=Image.new("L",canonical.size);supportRows={}
 for id,spec in specs.items():
  x,y,w,h=spec["box"];l=max(0,math.floor((x+28)*1.5)-55-2);t=max(0,math.floor((y+53)*1.5)-206-2);r=min(canonical.width,math.ceil((x+w+28)*1.5)-55+2);bb=min(canonical.height,math.ceil((y+h+53)*1.5)-206+2)
  supportRows[id]=[l,t,r,bb];mask.paste(255,(l,t,r,bb))
 outside=sum(a!=b and not c for a,b,c in zip(before.getdata(),under.getdata(),mask.getdata()))
 changed=sum(a!=b and c>0 for a,b,c in zip(canonical.getdata(),under.getdata(),mask.getdata()));occupied=sum(c>0 and b[3]>0 for b,c in zip(under.getdata(),mask.getdata()))
 assert outside==0 and changed>0,(outside,changed)
 clean=canonical.copy();clean.paste(under,(0,0),mask);dest=out/"base-0.webp";clean.save(dest,lossless=True,method=2,exact=True);assert Image.open(dest).convert("RGBA").tobytes()==clean.tobytes()
 for id,rect in supportRows.items():
  for label,img in (("clean",clean),("under",under),("parent",canonical)):report["sources"].append(save(id+"-"+label+".png",img.crop(rect),True))
 report.update({"supports":supportRows,"nativeContribution":bbox(before,under),"outsideSupport":outside,"changed":changed,"underOccupied":occupied,"cleanSHA256":sha(dest.read_bytes()),"decodedSHA256":sha(clean.tobytes()),"cleanBytes":dest.stat().st_size})
 print("CLEAN",json.dumps(report),flush=True);p.close()
 for id,spec in specs.items():
  p=open_page(b);q=registration(p,id);src=im(q["source"]);bounds=p.locator("#layered-"+id).bounding_box();assert bounds
  choices=[(x,y) for y in range(8,src.height-8,4) for x in range(8,src.width-8,4) if src.getpixel((x,y))[3]>245];assert choices
  x,y=min(choices,key=lambda v:(v[0]-src.width*.55)**2+(v[1]-src.height*.4)**2)
  wx=q["box"][0]+x*bounds["width"]/src.width;wy=q["box"][1]+y*bounds["height"]/src.height
  beforeDraws=p.evaluate("id=>window.outerIsles['layered-'+id].draws.slice(-5)",id);p.mouse.click(bounds["x"]+x*bounds["width"]/src.width,bounds["y"]+y*bounds["height"]/src.height);p.wait_for_timeout(550)
  hit=p.evaluate("document.querySelector('#layered-stage').staticAtlasLastInteraction??null");assert hit and hit["id"]==id,hit
  afterDraws=p.evaluate("id=>window.outerIsles['layered-'+id].draws.slice(-12)",id);report["islands"][id].update({"trustedPoint":[wx,wy],"trustedHit":hit,"beforeDraws":beforeDraws,"afterDraws":afterDraws});p.close()
 print("FINAL",json.dumps(report),flush=True);(out/"report.json").write_text(json.dumps(report,indent=2)+"\n");b.close()
server.shutdown();server.server_close()
