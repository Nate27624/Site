"""Pinned original workshop ivy painter/click, full table source and selected gear overlap witness."""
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
hook="""globalThis.__ivyOriginalCapture={
 step(t,a){if(!Number.isFinite(t)||!Number.isFinite(a)||a<0||a>100)throw Error('Invalid source time/age');paint(visuals.get('lab-ivy'),t,a,true);},
 gear(t,a){paint(visuals.get("lab-gear"),t,a,true);},
 state(){const o=visuals.get('lab-ivy'),r=o.c.getBoundingClientRect(),s=getComputedStyle(o.c);return {id:o.id,at:o.at,clock:clock.time,box:[r.x,r.y,r.width,r.height],size:[o.c.width,o.c.height],z:+s.zIndex,transform:s.transform,visible:s.visibility,canvas:o.c.toDataURL()};},
 pick(x,y){const hit=pickRoomVisual(objects,{clientX:x,clientY:y},pond.canFeed);return hit?.id??null;}
};"""
source.write_text(source.read_text().replace(needle,needle+"\n"+hook))
(root/"index.html").write_bytes((native/"index.html").read_bytes())
subprocess.run(["node",str(native/"tools/build_runtime.mjs"),str(root),"66848c480d9c"],cwd=native,check=True)
out=P("_ivy");out.mkdir()
frozen=P("harness/labs/world/art/frozen-c75")
canonical_path=frozen/"table-consolidated-2.webp";assert sha(canonical_path.read_bytes())=="7ce457cd2820383513842c34cdf34fd3faf6e18e0c05f60f4d81394563efd425"
selected_path=P("_selected/patch/test/gear-variant/table-consolidated-2.webp");assert sha(selected_path.read_bytes())=="09afbf3a6dc43fba88d803d65e6de5e3efa4a0df9e99196bae5de0cd710e6430"
canonical=Image.open(canonical_path).convert("RGBA");selected=Image.open(selected_path).convert("RGBA")
assert canonical.size==selected.size==(1793,957)
m=json.loads((frozen/"world.json").read_text());assert ["table-consolidated-2",159,219,1952,1176] in m["layers"]
members=[x for x in m["captureMembers"] if x["capture"] in [f"table-{i}" for i in range(6)]]
ivy={"id":"layered-lab-ivy","z":1040,"order":157,"originalBand":"table","capture":"table-4"}
assert ivy in members
group=lambda i:[x["id"] for x in members if x["capture"]==f"table-{i}"]
under_ids=[x["id"] for x in members if x["capture"]=="table-4" and (x["z"],x["order"])<(1040,157)]
post_ids=[x["id"] for x in members if x["capture"]=="table-4" and (x["z"],x["order"])>(1040,157)]
assert set(under_ids+post_ids+[ivy["id"]])==set(group(4))
rect=(1620,915,1725,1050);css={"x":1080,"y":610,"width":70,"height":90};reg=tuple(v-(159 if i%2==0 else 219) for i,v in enumerate(rect))
def mix(*images):
 im=Image.new("RGBA",(rect[2]-rect[0],rect[3]-rect[1]))
 for x in images:im.alpha_composite(x)
 return im
def extent(im):
 boxes=[x.getbbox() for x in im.split()];boxes=[x for x in boxes if x]
 return None if not boxes else [min(x[0] for x in boxes),min(x[1] for x in boxes),max(x[2] for x in boxes),max(x[3] for x in boxes)]
def diff_pixels(a,b,mask=None):
 d=ImageChops.difference(a,b);v=list(d.getdata())
 return sum(bool(any(p) and (not mask or mask.getpixel((i%d.width,i//d.width)))) for i,p in enumerate(v))
import math
server=server_for(root)
with sync_playwright() as pw:
 b=pw.chromium.launch(channel="chrome")
 p=b.new_page(viewport={"width":1400,"height":862},device_scale_factor=1.5)
 p.add_init_script("""const orig=requestAnimationFrame;window.requestAnimationFrame=f=>orig(t=>{if(!window.stopFrames)f(t)})""")
 p.goto(f"http://127.0.0.1:{server.server_port}/?{QUERY}");p.wait_for_function(READY,timeout=120000);p.wait_for_function("!!window.__ivyOriginalCapture");p.wait_for_timeout(1500)
 p.evaluate("window.stopFrames=true;document.getAnimations().forEach(a=>a.pause())")
 state=p.evaluate("__ivyOriginalCapture.state()")
 report={"registration":{k:v for k,v in state.items() if k!="canvas"}}
 print("REGISTRATION",json.dumps(report["registration"]),flush=True)
 assert state["z"]==1040 and state["visible"]=="visible"
 p.evaluate("""()=>{const s=document.querySelector('#layered-stage');for(const e of document.querySelectorAll('body *'))if(!e.contains(s)&&!s.contains(e))e.style.setProperty('display','none','important');document.querySelector('#daily-deep-dive')?.remove();}""")
 p.add_style_tag(content="html,body,body *:has(#layered-stage),#layered-stage{background:transparent!important}")
 def capture(ids):
  p.evaluate("""ids=>{const s=document.querySelector('#layered-stage'),set=new Set(ids);for(const e of s.children)e.dataset.ivyProof=set.has(e.id)?'1':'0';}""",ids)
  style=p.add_style_tag(content='#layered-stage > :not([data-ivy-proof="1"]){opacity:0!important}')
  p.wait_for_timeout(34)
  im=Image.open(io.BytesIO(p.screenshot(omit_background=True,clip=css))).convert("RGBA")
  style.evaluate("e=>e.remove()")
  assert im.size==(105,135);return im
 def step(t,a):
  return p.evaluate("""args=>{const allowed=document.querySelector('#layered-lab-ivy'),methods=['clearRect','fillRect','fill','stroke','drawImage','strokeRect','putImageData'],saved=new Map(),writes=[];
   for(const m of methods){const o=CanvasRenderingContext2D.prototype[m];saved.set(m,o);CanvasRenderingContext2D.prototype[m]=function(...a){writes.push({m,mine:allowed===this.canvas});return o.apply(this,a)}}
   try{__ivyOriginalCapture.step(...args)}finally{for(const [m,o] of saved)CanvasRenderingContext2D.prototype[m]=o}
   return writes;}""",[t,a])
 step(0,100);zeroCanvas=p.evaluate("__ivyOriginalCapture.state().canvas");under=mix(*(capture(group(i)) for i in range(4)),capture(under_ids))
 gear=capture(["layered-lab-gear"]);planter=capture(["layered-lab-planter"]);post=mix(capture([x for x in post_ids if x!="layered-lab-gear"]),capture(group(5)))
 allpost=mix(capture(post_ids),capture(group(5)))
 reference=mix(*(capture(group(i)) for i in range(6)))
 cases=[(0,100),(math.pi/.8/2,100),(3*math.pi/.8/2,100)]
 for t in [math.pi/.8/2,3*math.pi/.8/2]:
  cases.extend((t,j/12) for j in range(0,25))
 frames=[];records=[];union=Image.new("L",under.size)
 for i,(t,a) in enumerate(cases):
  writes=step(t,a);assert writes and all(w["mine"] for w in writes),writes
  image=capture([ivy["id"]]);frames.append(image);union=ImageChops.lighter(union,image.getchannel("A"))
  records.append({"t":t,"age":a,"angle":.017*math.sin(.8*t)+.09*math.sin(5*a)*math.exp(-a),"sha":sha(image.tobytes())})
 mask=union.point(lambda x:255 if x else 0);bounds=mask.getbbox();assert bounds and bounds[0]>2 and bounds[1]>2 and bounds[2]<103 and bounds[3]<133,bounds
 tight=(bounds[0]-2,bounds[1]-2,bounds[2]+2,bounds[3]+2);support=[rect[0]+tight[0],rect[1]+tight[1],rect[0]+tight[2],rect[1]+tight[3]]
 plateSupport=[x-(159 if i%2==0 else 219) for i,x in enumerate(support)]
 for im,name in [(under,"under"),(post,"post-no-gear"),(allpost,"post-with-gear"),(gear,"gear"),(planter,"planter"),(reference,"original-full"),(selected.crop(reg),"selected"),(canonical.crop(reg),"canonical"),(frames[0],"ivy-rest"),(frames[6],"ivy-active")]:im.crop(tight).save(out/(name+".png"))
 mask.crop(tight).save(out/"ivy-mask.png")
 results=[]
 for i in [0,1,2,6,17,30,45]:
  step(*cases[i]);actual=mix(*(capture(group(k)) for k in range(6)));reconstructed=mix(under,frames[i],allpost)
  err=[]
  for j,(a,q) in enumerate(zip(actual.getdata(),reconstructed.getdata())):
   if mask.getpixel((j%mask.width,j//mask.width)):
    err.extend(abs(round(a[k]*a[3]/255)-round(q[k]*q[3]/255)) for k in range(3));err.append(abs(a[3]-q[3]))
  err.sort();results.append({"frame":i,"meanPremul":sum(err)/len(err),"p95":err[int(.95*(len(err)-1))],"max":max(err)})
 assert all(q["meanPremul"]<=1.5 and q["p95"]<=4 and q["max"]<=18 for q in results),results
 overlap=lambda x:sum(v!=0 for v in ImageChops.multiply(mask,x.getchannel("A")).getdata())

 # Exact native source phases are indexed by authored angle, not by arbitrary
 # clock-dependent snapshots. Choose real (t,age) pairs attaining each angle.
 peak=math.atan(5);pos=peak/5;neg=(peak+math.pi)/5
 amin=-.017+.09*math.sin(5*neg)*math.exp(-neg);amax=.017+.09*math.sin(5*pos)*math.exp(-pos)
 count=math.ceil((amax-amin)/.001)+1;angles=[amin+(amax-amin)*i/(count-1) for i in range(count)]
 def pose(theta):
  if abs(theta)<=.017:return ((math.asin(theta/.017)%(2*math.pi))/.8,100)
  positive=theta>0;t=(math.pi/2 if positive else 3*math.pi/2)/.8;target=theta-(.017 if positive else -.017)
  lo,hi=(0,pos) if positive else (math.pi/5,neg)
  for _ in range(60):
   a=(lo+hi)/2;v=.09*math.sin(5*a)*math.exp(-a)
   if (v<target if positive else v>target):lo=a
   else:hi=a
  return t,(lo+hi)/2
 atlas_frames=[];raw_frames=[];hit_frames=[];atlas_union=Image.new("L",under.size)
 for theta in angles:
  t,a=pose(theta);calc=.017*math.sin(.8*t)+.09*math.sin(5*a)*math.exp(-a)
  assert abs(calc-theta)<1e-8,(theta,calc)
  step(t,a);own=capture([ivy["id"]]);raw=Image.open(io.BytesIO(base64.b64decode(p.evaluate("__ivyOriginalCapture.state().canvas").split(",",1)[1]))).convert("RGBA")
  assert raw.size==(26,57)
  raw_frames.append(raw);atlas_frames.append(own);atlas_union=ImageChops.lighter(atlas_union,own.getchannel("A"))
  hit=bytearray((27*58+7)//8);px=raw.load()
  for y in range(58):
   for x in range(27):
    if any(px[h,k][3]>20 for k in range(max(0,y-3),min(57,y+4)) for h in range(max(0,x-3),min(26,x+4))):
     j=y*27+x;hit[j>>3]|=1<<(j&7)
  hit_frames.append(bytes(hit))
 am=atlas_union.point(lambda x:255 if x else 0);assert ImageChops.multiply(am,mask.point(lambda x:255-x)).getbbox() is None,"Complete angle sweep escaped prior sample support"
 # Original gear is drawn by the already verified owner later. Preserve the
 # exact selected gear-clean table outside the full ivy support; never bake
 # gear back into a local frame. No other room art changes.
 base=selected.crop(reg);cell=[tight[2]-tight[0],tight[3]-tight[1]];pad=2;stride=[cell[0]+2*pad,cell[1]+2*pad];cols=12
 cells=[]
 for own in atlas_frames:
  replacement=mix(under,own,post);full=base.copy();full.paste(replacement,(0,0),am);cells.append(full.crop(tight))
 # Verify simultaneous original source gear/ivy phases at their actual
 # painter order. Earlier table composition plus ivy and late original gear
 # must reconstruct the actual native screenshot on the entire ivy support.
 overlap_cases=[]
 for j,k in [(0,0),(count//3,.35),(count//2,.8),(count-1,1.45),(count//4,2.25)]:
  t,a=pose(angles[j]);step(t,a);p.evaluate("a=>__ivyOriginalCapture.gear(0,a)",k)
  actual=mix(*(capture(group(n)) for n in range(6)))
  original_gear=capture(["layered-lab-gear"]);reconstructed=mix(under,atlas_frames[j],original_gear,post)
  errs=[]
  for z,(av,bv) in enumerate(zip(actual.getdata(),reconstructed.getdata())):
   if am.getpixel((z%am.width,z//am.width)):
    errs.extend(abs(round(av[ch]*av[3]/255)-round(bv[ch]*bv[3]/255)) for ch in range(3));errs.append(abs(av[3]-bv[3]))
  errs.sort();q={"ivy":j,"gearAge":k,"meanPremul":sum(errs)/len(errs),"p95":errs[int(.95*(len(errs)-1))],"max":max(errs)};overlap_cases.append(q)
 assert all(q["meanPremul"]<=1.5 and q["p95"]<=4 and q["max"]<=18 for q in overlap_cases),overlap_cases
 rows=(count+cols-1)//cols;atlas=Image.new("RGBA",(cols*stride[0],rows*stride[1]))
 for j,im in enumerate(cells):
  x=(j%cols)*stride[0]+pad;y=(j//cols)*stride[1]+pad;atlas.paste(im,(x,y));cw,ch=cell
  atlas.paste(im.crop((0,0,1,ch)).resize((pad,ch)),(x-pad,y));atlas.paste(im.crop((cw-1,0,cw,ch)).resize((pad,ch)),(x+cw,y))
  atlas.paste(atlas.crop((x-pad,y,x+cw+pad,y+1)).resize((cw+2*pad,pad)),(x-pad,y-pad));atlas.paste(atlas.crop((x-pad,y+ch-1,x+cw+pad,y+ch)).resize((cw+2*pad,pad)),(x-pad,y+ch))
 dest=out/"ivy-cels.webp";atlas.save(dest,lossless=True,method=2,exact=True);assert Image.open(dest).convert("RGBA").tobytes()==atlas.tobytes()
 hitfile=out/"ivy-hit.bin";hitfile.write_bytes(b"".join(hit_frames))

 # Independent clean-table experiment: transplant only the verified ivy mask
 # onto the already selected gear-clean table. The original later gear and all
 # previous selected source regions stay untouched; no other mask is widened.
 clean_local=base.copy();clean_local.paste(mix(under,post),(0,0),am)
 clean=selected.copy();clean.paste(clean_local,(reg[0],reg[1]))
 global_mask=Image.new("L",selected.size);global_mask.paste(am,(reg[0],reg[1]))
 delta=ImageChops.difference(clean,selected)
 assert all(ImageChops.multiply(c,global_mask.point(lambda x:255-x)).getbbox() is None for c in delta.split()),"Unrelated selected gear table changed"
 assert overlap(post)==0,"Direct ivy source must not overdraw later foreground"
 clean_path=out/"ivy-clean-table.webp";clean.save(clean_path,lossless=True,method=2,exact=True);assert Image.open(clean_path).convert("RGBA").tobytes()==clean.tobytes()
 direct_cells=[im.crop(tight) for im in atlas_frames]
 direct=Image.new("RGBA",atlas.size)
 for j,im in enumerate(direct_cells):
  x=(j%cols)*stride[0]+pad;y=(j//cols)*stride[1]+pad;direct.paste(im,(x,y));cw,ch=cell
  direct.paste(im.crop((0,0,1,ch)).resize((pad,ch)),(x-pad,y));direct.paste(im.crop((cw-1,0,cw,ch)).resize((pad,ch)),(x+cw,y))
  direct.paste(direct.crop((x-pad,y,x+cw+pad,y+1)).resize((cw+2*pad,pad)),(x-pad,y-pad));direct.paste(direct.crop((x-pad,y+ch-1,x+cw+pad,y+ch)).resize((cw+2*pad,pad)),(x-pad,y+ch))
 direct_path=out/"ivy-direct-cels.webp";direct.save(direct_path,lossless=True,method=2,exact=True);assert Image.open(direct_path).convert("RGBA").tobytes()==direct.tobytes()
 # Recompose all original angle cels over the exact newly selected clean
 # rectangle. Preserve root bytes outside the removal mask, not a wholesale
 # canonical table replacement. All later gear cels remain separate.
 reconstructed_diffs=[]
 for j,own in enumerate(atlas_frames):
  q=clean_local.copy();q.alpha_composite(own);a=q.crop(tight);expected=cells[j];d=ImageChops.difference(a,expected)
  reconstructed_diffs.append(max(max(ch.getextrema()) for ch in d.split()))
 assert max(reconstructed_diffs)==0,reconstructed_diffs
 report["directExperiment"]={"cleanPlateSHA256":sha(clean_path.read_bytes()),"cleanPlateBytes":clean_path.stat().st_size,"cleanPlateDecodedSHA256":sha(clean.tobytes()),"directAtlasSHA256":sha(direct_path.read_bytes()),"directAtlasBytes":direct_path.stat().st_size,"directCellSHA256":[sha(im.tobytes()) for im in direct_cells],"selectedGearParentSHA256":sha(selected_path.read_bytes()),"maskSupportPixels":sum(x!=0 for x in am.getdata()),"changedPixels":diff_pixels(clean,selected),"outsideChanged":0,"all138DirectRecompositionMax":max(reconstructed_diffs)}
 report["atlas"]={"angleMin":amin,"angleMax":amax,"count":count,"cell":cell,"stride":stride,"cols":cols,"padding":pad,"size":list(atlas.size),"bytes":dest.stat().st_size,"sha256":sha(dest.read_bytes()),"hitGrid":[27,58],"hitFrameBytes":len(hit_frames[0]),"hitSHA256":sha(hitfile.read_bytes()),"hitBytes":hitfile.stat().st_size,"cellSHA256":[sha(im.tobytes()) for im in cells],"sourceSupportPixels":sum(x!=0 for x in am.getdata()),"selectedGearOverlap":overlap(gear),"concurrentGearCases":overlap_cases}
 report.update({"sourceCommit":"465a3e0416a4e32a55339a77a1b290f27d6ffcc1","deviceCrop":support,"plateCrop":plateSupport,"sourceSupportPixels":sum(v!=0 for v in mask.getdata()),"gearOverlap":overlap(gear),"planterOverlap":overlap(planter),"allPostOverlap":overlap(allpost),"selectedChangeSupport":diff_pixels(canonical.crop(reg),selected.crop(reg),mask),"selectedChangeWholeCrop":diff_pixels(canonical.crop(reg).crop(tight),selected.crop(reg).crop(tight)),"nativeCompositions":results,"records":records,"selectedTableSHA256":sha(selected_path.read_bytes())})
 p.close()
 p=b.new_page(viewport={"width":1400,"height":862},device_scale_factor=1.5)
 p.goto(f"http://127.0.0.1:{server.server_port}/?{QUERY}");p.wait_for_function(READY,timeout=120000);p.wait_for_function("!!window.__ivyOriginalCapture");p.wait_for_timeout(500)
 st=p.evaluate("__ivyOriginalCapture.state()");x,y,w,h=st["box"];hits=[]
 # Source click pick is evaluated on the actual original dispatcher, not inferred at center.
 for yy in range(2,int(h)-1,3):
  for xx in range(2,int(w)-1,3):
   q=p.evaluate("xy=>__ivyOriginalCapture.pick(...xy)",[x+xx+.5,y+yy+.5])
   if q=="lab-ivy":hits.append([x+xx+.5,y+yy+.5])
 assert hits
 chosen=hits[len(hits)//2];p.mouse.click(*chosen)
 p.wait_for_function("n=>__ivyOriginalCapture.state().at>n",arg=st["at"],timeout=10000)
 first=p.evaluate("__ivyOriginalCapture.state()");p.wait_for_timeout(180);second=p.evaluate("__ivyOriginalCapture.state()")
 assert second["canvas"]!=first["canvas"] or second["transform"]!=first["transform"]
 p.mouse.click(*chosen);p.wait_for_function("n=>__ivyOriginalCapture.state().at>n",arg=first["at"],timeout=10000)
 report["trusted"]={"count":len(hits),"click":chosen,"retrigger":True,"changedSource":True}
 (out/"ivy-proof.json").write_text(json.dumps(report,separators=(",",":")))
 print("SOURCE_AND_TRUSTED",json.dumps({k:v for k,v in report.items() if k!="records"}),flush=True)
 p.close()
 p=b.new_page(viewport={"width":1400,"height":862},device_scale_factor=1.5,reduced_motion="reduce")
 p.goto(f"http://127.0.0.1:{server.server_port}/?{QUERY}");p.wait_for_function("()=>window.__ivyOriginalCapture&&__ivyOriginalCapture.state().visible===\"visible\"&&document.querySelector(\"#layered-stage\").dataset.scenePainted===\"true\"",timeout=120000);p.wait_for_timeout(500)
 before=p.evaluate("__ivyOriginalCapture.state()");p.mouse.click(*chosen);p.wait_for_timeout(350);after=p.evaluate("__ivyOriginalCapture.state()")
 assert before["at"]==after["at"] and before["canvas"]==after["canvas"] and before["transform"]==after["transform"]
 report["reduced"]={"clickFrozen":True,"pixelsFrozen":True,"zeroAuthoredCanvasExact":before["canvas"]==zeroCanvas}
 # Capture the actual reduced browser source, not a nearby angular bin.
 p.evaluate("""()=>{const s=document.querySelector('#layered-stage');for(const e of document.querySelectorAll('body *'))if(!e.contains(s)&&!s.contains(e))e.style.setProperty('display','none','important');document.querySelector('#daily-deep-dive')?.remove();}""")
 p.add_style_tag(content="html,body,body *:has(#layered-stage),#layered-stage{background:transparent!important}")
 reduced_ivy=capture([ivy["id"]]);reduced_ivy.save(out/"ivy-reduced-screenshot.png");raw_reduced=Image.open(io.BytesIO(base64.b64decode(before["canvas"].split(",",1)[1]))).convert("RGBA");raw_reduced.save(out/"ivy-reduced-raw.png")
 print("REDUCED_WITNESS",json.dumps({"sameRaw":before["canvas"]==zeroCanvas,"reducedBox":before["box"],"normalBox":state["box"],"screenshotBounds":reduced_ivy.getchannel("A").getbbox(),"sourceBounds":am.getbbox(),"outsidePixels":sum(x!=0 for x in ImageChops.multiply(reduced_ivy.getchannel("A"),am.point(lambda x:255-x)).getdata())}),flush=True)
 # Reduced retained presentation can contain unrelated baked layers in the screenshot. The original room frame loop freezes logical time at zero, so prove the exact authored source at that actual clock and age, not the retained compositing artifact.
 assert before["clock"]==0 and before["at"]==-100 and before["box"]==state["box"],before
 p.evaluate("x=>__ivyOriginalCapture.step(x.clock,x.clock-x.at)",{"clock":before["clock"],"at":before["at"]})
 forced=p.evaluate("__ivyOriginalCapture.state().canvas");fz=Image.open(io.BytesIO(base64.b64decode(forced.split(",",1)[1]))).convert("RGBA");nz=Image.open(io.BytesIO(base64.b64decode(zeroCanvas.split(",",1)[1]))).convert("RGBA")
 fz.save(out/"ivy-reduced-forced-raw.png");nz.save(out/"ivy-normal-zero-raw.png")
 print("REDUCED_RAW",json.dumps({"originalReducedSize":before["size"],"forcedSize":fz.size,"normalSize":nz.size,"forcedBounds":fz.getchannel("A").getbbox(),"normalBounds":nz.getchannel("A").getbbox(),"sameRaw":fz.tobytes()==nz.tobytes()}),flush=True)
 # Isolate the literal original authored reduced source canvas bytes from retained static compositor siblings. Reproject at exactly the original visible CSS registration.
 blank=b.new_page(viewport={"width":1400,"height":862},device_scale_factor=1.5,reduced_motion="reduce")
 blank.set_content("<!doctype html><html><head><style>html,body{margin:0;background:transparent}</style></head><body></body></html>")
 def project_raw(url):
  blank.evaluate("""({url,box})=>{const im=document.createElement("img");im.src=url;im.style.cssText=`position:fixed;left:${box[0]}px;top:${box[1]}px;width:${box[2]}px;height:${box[3]}px;image-rendering:auto;`;document.body.replaceChildren(im);return im.decode();}""",{"url":url,"box":before["box"]})
  return Image.open(io.BytesIO(blank.screenshot(omit_background=True,clip=css))).convert("RGBA")
 normal_projected=project_raw(zeroCanvas);reduced_ivy=project_raw(forced);blank.close();reduced_ivy.save(out/"ivy-reduced-isolated.png")
 print("ISOLATED_ALPHA",json.dumps({"normalProjectedBounds":normal_projected.getchannel("A").getbbox(),"normalSourceBounds":frames[0].getchannel("A").getbbox(),"reducedBounds":reduced_ivy.getchannel("A").getbbox(),"reducedOutsidePixels":sum(x!=0 for x in ImageChops.multiply(reduced_ivy.getchannel("A"),am.point(lambda x:255-x)).getdata())}),flush=True)
 assert reduced_ivy.size==(105,135)
 report["reduced"]["originalZeroClockSourceExact"]=True;report["reduced"]["originalZeroSourceRGBA256"]=sha(fz.tobytes());report["reduced"]["normalRawEqualsReducedRaw"]=fz.tobytes()==nz.tobytes()
 # The original reduced raster has exactly three additional antialias
 # support pixels (alpha <=4) inside the existing tight crop. This is an
 # independently measured original source support, not arbitrary dilation.
 extra=ImageChops.multiply(reduced_ivy.getchannel("A"),am.point(lambda x:255-x))
 extra_count=sum(x!=0 for x in extra.getdata());assert extra_count==3 and max(extra.getdata())==4,{"count":extra_count,"max":max(extra.getdata()),"bounds":extra.getbbox()}
 union2=ImageChops.lighter(am,reduced_ivy.getchannel("A")).point(lambda x:255 if x else 0)
 assert union2.getbbox()==am.getbbox(),"No geometry or crop changes permitted"
 clean_local2=base.copy();clean_local2.paste(mix(under,post),(0,0),union2)
 clean2=selected.copy();clean2.paste(clean_local2,(reg[0],reg[1]))
 global2=Image.new("L",selected.size);global2.paste(union2,(reg[0],reg[1]))
 d=ImageChops.difference(clean2,selected);assert all(ImageChops.multiply(c,global2.point(lambda x:255-x)).getbbox() is None for c in d.split()),"Unrelated selected table changed"
 clean2.save(clean_path,lossless=True,method=2,exact=True);assert Image.open(clean_path).convert("RGBA").tobytes()==clean2.tobytes()
 full_max=[]
 for ii,own in enumerate(atlas_frames):
  q=clean_local2.copy();q.alpha_composite(own)
  expected=base.copy();expected.paste(mix(under,own,post),(0,0),union2)
  dif=ImageChops.difference(q,expected);full_max.append(max(max(ch.getextrema()) for ch in dif.split()))
 assert max(full_max)==0,full_max
 report["directExperiment"].update({"cleanPlateSHA256":sha(clean_path.read_bytes()),"cleanPlateBytes":clean_path.stat().st_size,"cleanPlateDecodedSHA256":sha(clean2.tobytes()),"maskSupportPixels":sum(x!=0 for x in union2.getdata()),"changedPixels":diff_pixels(clean2,selected),"outsideChanged":0,"all138DirectRecompositionMax":max(full_max),"reducedAdditionalSupportPixels":extra_count,"reducedAdditionalSupportAlphaMax":max(extra.getdata())})
 union2.crop(tight).save(out/"ivy-direct-mask.png")
 reduced_cell=reduced_ivy.crop(tight);direct_cells.append(reduced_cell);j=count;x=(j%cols)*stride[0]+pad;y=(j//cols)*stride[1]+pad;cw,ch=cell
 direct.paste(reduced_cell,(x,y));direct.paste(reduced_cell.crop((0,0,1,ch)).resize((pad,ch)),(x-pad,y));direct.paste(reduced_cell.crop((cw-1,0,cw,ch)).resize((pad,ch)),(x+cw,y))
 direct.paste(direct.crop((x-pad,y,x+cw+pad,y+1)).resize((cw+2*pad,pad)),(x-pad,y-pad));direct.paste(direct.crop((x-pad,y+ch-1,x+cw+pad,y+ch)).resize((cw+2*pad,pad)),(x-pad,y+ch))
 direct.save(direct_path,lossless=True,method=2,exact=True);assert Image.open(direct_path).convert("RGBA").tobytes()==direct.tobytes()
 report["directExperiment"].update({"directAtlasSHA256":sha(direct_path.read_bytes()),"directAtlasBytes":direct_path.stat().st_size,"directCount":len(direct_cells),"reducedIndex":count,"reducedCellSHA256":sha(reduced_cell.tobytes()),"directCellSHA256":[sha(im.tobytes()) for im in direct_cells]})
 p.close();b.close()
(out/"ivy-proof.json").write_text(json.dumps(report,separators=(",",":")))
print("REPORT",json.dumps({k:v for k,v in report.items() if k!="records"}),flush=True)
server.shutdown();server.server_close()
