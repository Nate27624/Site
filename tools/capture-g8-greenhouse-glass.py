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
 # Source full body and original front blockers: force only the original
 # registered controller's diagnostic restoration after trusted witnesses.
 p.evaluate("""()=>{window.stopFrames=true;document.getAnimations().forEach(a=>a.pause())}""")
 sources=p.evaluate("""()=>{const s=document.querySelector('#layered-stage'),stage=s.getBoundingClientRect(),g=document.querySelector('#layered-garden-glass'),q=g.getBoundingClientRect();const out=[];
 for(const e of s.children){if(!e.id.startsWith('layered-')||e.hidden||e.id==='layered-player'||e.id==='layered-pointer'||!e.getBoundingClientRect)continue;
 const r=e.getBoundingClientRect(),z=+getComputedStyle(e).zIndex;if(e!==g&&z<=580||r.right<=q.left||r.left>=q.right||r.bottom<=q.top||r.top>=q.bottom)continue;
 if(!e.width||!e.height)continue;
 if(e.authoredEffectController?.isActive())e.authoredEffectController.restore();
 const c=document.createElement('canvas');c.width=e.width;c.height=e.height;const ctx=c.getContext('2d',{willReadFrequently:true});try{ctx.drawImage(e,0,0)}catch(err){continue}
 out.push({id:e.id,z,box:[r.x-stage.x,r.y-stage.y,r.width,r.height],size:[c.width,c.height],hidden:e.hidden,transform:getComputedStyle(e).transform,png:c.toDataURL()});
 }return out;}""")
 source=next(r for r in sources if r["id"]=="layered-garden-glass");assert source["size"]==[281,196] and png(source["png"]).getbbox(),source
 originalBody=png(source["png"]); assets.append(emit("glass-original-body.png",originalBody))
 blockers=[]
 for r in sources:
  a=png(r.pop("png"));r["extent"]=a.getchannel("A").getbbox()
  if r["id"]!="layered-garden-glass" and r["extent"]:
   blockers.append({**r,"alpha":a.getchannel("A")})
   assets.append(emit(r["id"]+"-hit.png",a.getchannel("A")))
 # Register exact source hit and original higher-layer rejection in authored
 # world pixels. Current original art snapshots provide the actual mask.
 # Remaining dynamic blockers must be separately proven by live native routes.
 excluded={"layered-library-dust","layered-napping-cat","layered-cat-dreams","layered-portal-return","layered-pond-petals","layered-tree-roots","layered-pond-frog","layered-pond-turtle","layered-dome-crown","layered-dome-harness","layered-deck-underside","layered-lounge-beanbag","layered-lounge-media-bay","layered-lounge-wii-console","layered-lounge-snes-console","layered-cherry-soil","layered-cherry-soil-apron","layered-pond-bank-weathering"}
 def hit(a,b,wx,wy):
  x,y,w,h=b;u=(wx-x)/w;v=(wy-y)/h
  if not (0<=u<=1 and 0<=v<=1):return False
  ix=int(u*a.width);iy=int(v*a.height);rad=3*a.width/w
  box=(max(0,int(ix-rad)),max(0,int(iy-rad)),min(a.width,int(ix+rad+1)),min(a.height,int(iy+rad+1)))
  return box[2]>box[0] and box[3]>box[1] and a.crop(box).getextrema()[1]>20
 mask=Image.new("L",(281,196));a=originalBody.getchannel("A")
 for yy in range(196):
  for xx in range(281):
   wx,wy=x+xx+.5,y+yy+.5
   if hit(a,source["box"],wx,wy) and not any(r["id"] not in excluded and hit(r["alpha"],r["box"],wx,wy) for r in blockers):mask.putpixel((xx,yy),255)
 assets.append(emit("glass-hit.png",mask))
 for w in witnesses:
  wx,wy=w["world"];pred=mask.getpixel((int(wx-x),int(wy-y)))>0;actual=w["hit"]["id"]=="garden-glass";assert pred==actual,("original hit mask disagreement",w,pred)
 print("HIT_SUPPORT",json.dumps({"source":source,"blockers":[{k:v for k,v in r.items() if k!="alpha"} for r in blockers],"allowed":sum(x>0 for x in mask.getdata())}),flush=True)
 # Actual original contextual delta, same frozen source and browser frame.
 # Test algebra of a resident overlay AFTER the selected original table
 # plate, including later foreground artwork, not simply a flat shine line.
 contextual=[]
 for delay in [180,350,520,700,900]:
  q=b.new_page(viewport={"width":1400,"height":862},device_scale_factor=1.5)
  q.add_init_script("""const original=requestAnimationFrame;window.requestAnimationFrame=f=>original(t=>{if(!window.stopFrames)f(t)})""")
  q.goto(f"http://127.0.0.1:{server.server_port}/?{QUERY}");q.wait_for_function(READY,timeout=120000);q.wait_for_timeout(1200)
  q.evaluate("""rows=>{const s=document.querySelector('#layered-stage'),groups=new Map(rows.filter(x=>x.id).map(x=>[x.id,x]));for(const e of document.querySelectorAll('body *'))if(!e.contains(s)&&!s.contains(e))e.style.setProperty('display','none','important');document.querySelector('#daily-deep-dive')?.remove();for(const e of s.children){const r=groups.get(e.id);e.dataset.gardenCapture=r?.capture??'none';e.dataset.gardenOrder=r?.capture==='table-1'?(r.z>580||r.z===580&&r.order>101?'post':'under'):'none';}}""",m["captureMembers"])
  q.add_style_tag(content="html,body,body *:has(#layered-stage),#layered-stage{background:transparent!important}")
  q.add_style_tag(content='#layered-stage > :not([data-garden-capture="table-1"]){opacity:0!important}')
  q.mouse.click(sx+good["world"][0],sy+good["world"][1]);q.wait_for_timeout(delay)
  q.evaluate("""window.stopFrames=true;document.getAnimations().forEach(a=>a.pause())""")
  active=screenshot(q).crop(box)
  hide=q.add_style_tag(content="#layered-garden-glass{opacity:0!important}");base=screenshot(q).crop(box);hide.evaluate("e=>e.remove()")
  q.add_style_tag(content='#layered-stage > :not(#layered-garden-glass){opacity:0!important}');effect=screenshot(q).crop(box)
  # Remove temporary spotlight and capture the real remaining post group.
  q.evaluate("""()=>{const a=[...document.querySelectorAll("style")].findLast(x=>x.textContent.includes(":not(#layered-garden-glass)"));a.remove()}""")
  q.add_style_tag(content='#layered-stage > [data-garden-order="under"]{opacity:0!important}');post=screenshot(q).crop(box)
  for n,im in [("active",active),("base",base),("effect",effect),("post",post)]:assets.append(emit(f"context-{delay}-{n}.png",im))
  # Premultiplied source-over arithmetic. A click-only overlay of effective
  # color Ppremul + shine*(1-Palpha) retains all original foreground.
  effectPixels=list(effect.getdata());worst=0;changed=0;errors=[];outside=0
  for ac,ba,ef,po in zip(active.getdata(),base.getdata(),effectPixels,post.getdata()):
   A=ef[3]/255;Palpha=po[3]/255;Balpha=ba[3]/255;actual=[ac[k]*ac[3]/255 for k in range(3)]+[ac[3]]
   result=[A*(po[k]*Palpha+ef[k]*(1-Palpha))+(1-A)*ba[k]*Balpha for k in range(3)]+[255*A+(1-A)*ba[3]]
   err=max(abs(a-b) for a,b in zip(actual,result));errors.append(err);outside+=A==0 and ac!=ba;changed+=A>0
  errors.sort();support=[i for i,e in enumerate(effectPixels) if e[3]>0];assert changed>0,("source did not animate",delay)
  local=[]
  for i in support:
   ac,ba,ef,po=active.getdata()[i],base.getdata()[i],effectPixels[i],post.getdata()[i];A=ef[3]/255;Palpha=po[3]/255;Balpha=ba[3]/255
   actual=[ac[k]*ac[3]/255 for k in range(3)]+[ac[3]]
   result=[A*(po[k]*Palpha+ef[k]*(1-Palpha))+(1-A)*ba[k]*Balpha for k in range(3)]+[255*A+(1-A)*ba[3]]
   local.append(max(abs(a-b) for a,b in zip(actual,result)))
  local.sort();ev={"delay":delay,"activePixels":changed,"outsideChanges":outside,"localMean":sum(local)/len(local),"localP95":local[int(.95*(len(local)-1))],"peak":max(local)}
  contextual.append(ev);print("CONTEXT",json.dumps(ev),flush=True);q.close()
 # Same frozen original DOM composition. Paint only the original literal
 # source canvas with its registered source transform, then compare paired
 # actual browser compositor frames. This is a diagnostic witness, not a
 # changed product. Do not use the contaminated "source-only screenshot":
 # the native stage includes other independently presented material.
 q=b.new_page(viewport={"width":1400,"height":862},device_scale_factor=1.5)
 q.add_init_script("""const original=requestAnimationFrame;window.requestAnimationFrame=f=>original(t=>{if(!window.stopFrames)f(t)})""")
 q.goto(f"http://127.0.0.1:{server.server_port}/?{QUERY}");q.wait_for_function(READY,timeout=120000);q.wait_for_timeout(1200)
 q.evaluate("""rows=>{window.stopFrames=true;document.getAnimations().forEach(a=>{a.pause();});const s=document.querySelector('#layered-stage'),groups=new Map(rows.filter(x=>x.id).map(x=>[x.id,x]));for(const e of document.querySelectorAll('body *'))if(!e.contains(s)&&!s.contains(e))e.style.setProperty('display','none','important');document.querySelector('#daily-deep-dive')?.remove();for(const e of s.children){const r=groups.get(e.id);e.dataset.gardenCapture=r?.capture??'none';}}""",m["captureMembers"])
 q.add_style_tag(content="html,body,body *:has(#layered-stage),#layered-stage{background:transparent!important}")
 q.add_style_tag(content='#layered-stage > :not([data-garden-capture="table-1"]){opacity:0!important}')
 q.wait_for_timeout(50)
 fixed=[]
 for a in [0,.18,.24,.30,.36,.42,.48,.54,.60,.66,.72,.78,.84,.90,.96,1.02,1.08,1.14,1.2]:
  result=q.evaluate("""a=>{const e=document.querySelector('#layered-garden-glass'),g=e.getContext('2d');g.resetTransform();g.clearRect(0,0,e.width,e.height);g.save();g.scale(e.width/340,e.height/238);g.translate(-1215,-110);const f=Math.min(a/1.2,1);if(f<1){g.clip(new Path2D('M1221 296L1221 209Q1226 170 1290 151L1292 137 1300 147 1311 130 1316 141 1331 132 1334 145 1356 141 1363 127 1371 132 1373 119 1383 124 1390 114 1396 122 1408 117 1409 132 1423 128 1425 143 1469 152 1473 135 1483 146 1493 132 1494 144 1513 150 1505 157 1521 168 1517 175Q1549 196 1549 217L1549 308 1454 340Z'));g.globalAlpha=.2*Math.sin(f*Math.PI);g.strokeStyle='#fff8cd';g.lineWidth=16;g.lineCap='round';g.lineJoin='round';g.beginPath();g.moveTo(1190+460*f,114);g.lineTo(1100+460*f,306);g.stroke();}g.restore();const crop=document.createElement('canvas');crop.width=426;crop.height=299;const c=crop.getContext('2d');c.drawImage(e,2.5,2.5,421.5,294);return {raw:e.toDataURL(),projected:crop.toDataURL()}}""",a)
  q.wait_for_timeout(20);full=screenshot(q).crop(box)
  for n,im in [("actual",full),("source",png(result["raw"])),("projected",png(result["projected"]))]:assets.append(emit(f"fixed-{a:.2f}-{n}.png",im))
  fixed.append({"age":a,"sourceAlphaMax":png(result["raw"]).getchannel("A").getextrema()[1]})
 print("FIXED",json.dumps(fixed),flush=True);q.close()
 report={"fixed":fixed,"contextual":contextual,"registration":meta,"originalRow":row,"hit":good,"candidates":witnesses,"deviceBox":box,"actualPhases":times,"artifacts":assets}
 (out/"manifest.json").write_text(json.dumps(report,separators=(",",":"))+"\n")
 print("FINAL",json.dumps(report),flush=True);b.close()
server.shutdown();server.server_close()
